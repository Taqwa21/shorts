#!/usr/bin/env python3
"""Klien ElevenLabs TTS (REST langsung) untuk pipeline "GIMANA SIH?".

Pola kredensial mengikuti helper konektor custom.elevenlabs
(~/workspace/custom-connectors/custom.elevenlabs/bin/elevenlabs.py):
kunci API HANYA dibaca dari environment variable ELEVENLABS_API_KEY,
tidak pernah di-hardcode, tidak pernah ditulis ke file, log, atau repo.
Helper konektor (surrogate credential terdaftar) adalah jalur utama
begitu key valid; klien ini adalah jalur pipeline yang sama polanya
(env var) untuk dipakai di dalam repo / script pipeline.

Endpoint: POST /v1/text-to-speech/{voice_id}?output_format=mp3_44100_128
Autentikasi: header xi-api-key (bukan Authorization: Bearer).

Penggunaan:
    # 1. Estimasi biaya dulu (tanpa key, tanpa biaya):
    python3 tools/elevenlabs.py estimate --text-file work/<slug>/naskah.txt
    python3 tools/elevenlabs.py estimate --text "Bayangkan ini..."

    # 2. Generate HANYA dengan --confirm (tanpa itu, hanya estimasi):
    python3 tools/elevenlabs.py generate --text-file work/<slug>/naskah.txt \\
        --out work/<slug>/voice.mp3 --confirm
    #    --out boleh diisi direktori cache: bila file hash sudah ada,
    #    generate dilewati (tidak menagih karakter lagi).

    # 3. Daftar voice (butuh key valid) — untuk menemukan voice ID Talya:
    python3 tools/elevenlabs.py voices

    # 4. Cache: nama file VO = sha256(naskah + voice_id + model + settings)
    python3 tools/elevenlabs.py cache-name --text-file work/<slug>/naskah.txt

Opsi --config (default config/voice.yaml) memuat voice_id, model, dan
voice_settings default. Nilai dari flag CLI mengalahkan config.

Tarif: snapshot November 2026 (verifikasi ulang di halaman resmi
sebelum dipakai untuk anggaran). Lihat RENCANA-AI-SHORTS-PIPELINE.md §2.4.
"""
import argparse
import hashlib
import json
import os
import sys

try:
    import requests
except ImportError:  # pragma: no cover - requests terverifikasi ada (2.31.0)
    requests = None

BASE_URL = "https://api.elevenlabs.io/v1"
OUTPUT_FORMAT = "mp3_44100_128"

# Tarif snapshot November 2026 (USD per 1.000 karakter, di luar pajak).
# Sumber: RENCANA-AI-SHORTS-PIPELINE.md §2.4 — verifikasi ulang sebelum anggaran.
RATES_USD_PER_1000 = {
    "eleven_multilingual_v2": 0.08,
    "eleven_v3": 0.08,
    "eleven_v4": 0.08,
    "eleven_flash_v2_5": 0.04,
    "eleven_turbo_v2_5": 0.04,
    "eleven_v4_turbo": 0.04,
}
# Kredit per karakter di sistem kredit web: 1 untuk v2/v3/v4,
# ~0,5 untuk Flash/Turbo.
CREDITS_PER_CHAR = {
    "eleven_multilingual_v2": 1.0,
    "eleven_v3": 1.0,
    "eleven_v4": 1.0,
    "eleven_flash_v2_5": 0.5,
    "eleven_turbo_v2_5": 0.5,
    "eleven_v4_turbo": 0.5,
}
DEFAULT_MODEL = "eleven_multilingual_v2"
# Anggaran per video (§5.5 rencana): maks 1.200 karakter ≈ 75 detik.
MAX_CHARS_PER_VIDEO = 1200


class ElevenLabsError(Exception):
    """Error dari API ElevenLabs / konfigurasi klien."""


def get_api_key():
    """Baca key dari env var. Error jelas bila kosong — tanpa key,
    pipeline berhenti di Tahap 3 dengan pesan ini (bukan error samar)."""
    key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if not key:
        raise ElevenLabsError(
            "ELEVENLABS_API_KEY tidak diset (env var kosong).\n"
            "Isi dari file .env (lihat .env.example) atau export manual:\n"
            "  export ELEVENLABS_API_KEY='<key>'\n"
            "Key TIDAK PERNAH ditulis ke file repo / chat / log.\n"
            "Bila key sudah tersimpan di konektor custom.elevenlabs tapi\n"
            "API mengembalikan 401, nilai key-nya ditolak ElevenLabs —\n"
            "masukkan ulang key yang benar (diawali sk_) lewat tautan\n"
            "reconnect, jangan mengulang request yang sama."
        )
    return key


def load_config(path):
    """Muat config/voice.yaml bila ada (butuh PyYAML; bila tidak ada,
    kembalikan dict kosong dan flag CLI yang berlaku)."""
    if not path or not os.path.exists(path):
        return {}
    try:
        import yaml
    except ImportError:
        raise ElevenLabsError(
            f"PyYAML tidak terinstall, tidak bisa membaca {path}. "
            "Install PyYAML atau pakai flag CLI --voice-id/--model/--stability/dll."
        )
    with open(path, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f) or {}
    return data


def resolve_settings(config, args):
    """Gabungkan config/voice.yaml + flag CLI (flag menang).
    Mengembalikan (voice_id, model, settings dict)."""
    voice_cfg = (config or {}).get("voice", {}) or {}
    settings_cfg = (config or {}).get("settings", {}) or {}
    voice_id = args.voice_id or voice_cfg.get("voice_id") or ""
    model = args.model or voice_cfg.get("model") or DEFAULT_MODEL
    settings = {
        "stability": args.stability if args.stability is not None
                     else settings_cfg.get("stability", 0.5),
        "similarity_boost": args.similarity if args.similarity is not None
                            else settings_cfg.get("similarity_boost", 0.75),
        "style": args.style if args.style is not None
                 else settings_cfg.get("style", 0.0),
        "use_speaker_boost": settings_cfg.get("use_speaker_boost", True),
        "speed": args.speed if args.speed is not None
                 else settings_cfg.get("speed", 1.05),
    }
    return voice_id, model, settings


def estimate_cost(text, model=DEFAULT_MODEL):
    """Hitung karakter + estimasi kredit/USD dari tarif snapshot Nov 2026.

    ElevenLabs menagih per karakter (termasuk spasi). Mengembalikan dict
    dengan label tarif agar angka tidak dibaca sebagai harga resmi.
    """
    chars = len(text)
    rate = RATES_USD_PER_1000.get(model)
    credits_per_char = CREDITS_PER_CHAR.get(model)
    if rate is None or credits_per_char is None:
        raise ElevenLabsError(
            f"Model '{model}' tidak ada di tabel tarif snapshot Nov 2026. "
            f"Model yang diketahui: {sorted(RATES_USD_PER_1000)}"
        )
    credits = chars * credits_per_char
    usd = chars / 1000.0 * rate
    return {
        "characters": chars,
        "words": len(text.split()),
        "model": model,
        "credits": credits,
        "usd": round(usd, 4),
        "rate_label": "tarif snapshot Nov 2026 — verifikasi ulang sebelum anggaran",
    }


def cache_name(text, voice_id, model, settings):
    """Nama file VO dari sha256(naskah + voice_id + model + settings).

    Naskah sama + voice sama + model sama + settings sama = file sama,
    sehingga retake tidak mengulang generate yang sama (dan tidak
    menagih karakter lagi)."""
    payload = json.dumps(
        {"text": text, "voice_id": voice_id, "model": model,
         "settings": settings},
        ensure_ascii=False, sort_keys=True,
    )
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    return f"voice-{digest[:16]}.mp3"


def _headers():
    return {"xi-api-key": get_api_key(), "Content-Type": "application/json"}


def _check_requests():
    if requests is None:
        raise ElevenLabsError(
            "Modul 'requests' tidak tersedia. Install requests "
            "(pip install requests) atau pakai helper konektor "
            "custom.elevenlabs (urllib stdlib)."
        )


def list_voices():
    """GET /v1/voices — daftar voice yang bisa dipakai akun ini.
    Jalur utama menemukan voice ID Talya: cocokkan name == 'Talya'."""
    _check_requests()
    try:
        resp = requests.get(f"{BASE_URL}/voices", headers=_headers(),
                            timeout=60)
    except requests.RequestException as e:
        raise ElevenLabsError(f"Gagal menghubungi api.elevenlabs.io: {e}")
    if resp.status_code == 401:
        raise ElevenLabsError(
            "HTTP 401 Unauthorized — ElevenLabs MENOLAK nilai key yang "
            "tersimpan. Request sudah membawa kredensial di header "
            "xi-api-key ke host terdaftar; yang ditolak adalah NILAI "
            "key-nya. Masukkan ulang key yang benar (diawali sk_, disalin "
            "persis tanpa spasi, dari elevenlabs.io → API Keys) lewat "
            "tautan reconnect. JANGAN mengulang request yang sama."
        )
    if resp.status_code != 200:
        raise ElevenLabsError(
            f"HTTP {resp.status_code} dari /v1/voices: "
            f"{resp.text[:300]}"
        )
    return resp.json().get("voices", [])


def generate(text, voice_id, model=DEFAULT_MODEL, settings=None,
             out_path=None, force=False):
    """POST /v1/text-to-speech/{voice_id} — tulis MP3 ke out_path.

    Bila out_path adalah direktori, file disimpan dengan nama cache
    (sha256) di dalamnya; bila file itu sudah ada dan tidak --force,
    generate dilewati dan file lama dipakai (tanpa biaya).
    Mengembalikan path file MP3 yang ditulis/dipakai.
    """
    if not text or not text.strip():
        raise ElevenLabsError("Naskah kosong — tidak ada yang di-generate.")
    if not voice_id or voice_id.startswith("PLACEHOLDER"):
        raise ElevenLabsError(
            "voice_id belum diketahui (masih PLACEHOLDER di config/voice.yaml).\n"
            "Selesaikan dulu resolusi voice ID Talya:\n"
            "  python3 tools/elevenlabs.py voices   # cocokkan name 'Talya'\n"
            "lalu isi voice_id di config/voice.yaml. JANGAN mengarang voice ID."
        )
    if len(text) > 10000:
        raise ElevenLabsError(
            f"Naskah {len(text)} karakter melebihi batas 10.000 karakter/"
            "request model multilingual v2 — pecah naskah dulu."
        )
    if len(text) > MAX_CHARS_PER_VIDEO:
        print(f"PERINGATAN: naskah {len(text)} karakter melebihi anggaran "
              f"per video {MAX_CHARS_PER_VIDEO} karakter (§5.5) — lanjut "
              "hanya bila sudah disetujui.", file=sys.stderr)
    settings = settings or {}
    if out_path and os.path.isdir(out_path):
        out_path = os.path.join(out_path, cache_name(text, voice_id, model,
                                                     settings))
    if out_path and os.path.exists(out_path) and not force:
        print(f"Cache hit: {out_path} sudah ada — generate dilewati "
              "(tanpa biaya).", file=sys.stderr)
        return out_path
    _check_requests()
    body = {"text": text, "model_id": model,
            "voice_settings": settings}
    url = (f"{BASE_URL}/text-to-speech/{voice_id}"
           f"?output_format={OUTPUT_FORMAT}")
    try:
        resp = requests.post(url, headers=_headers(), json=body, timeout=180)
    except requests.RequestException as e:
        raise ElevenLabsError(f"Gagal menghubungi api.elevenlabs.io: {e}")
    if resp.status_code == 401:
        raise ElevenLabsError(
            "HTTP 401 Unauthorized — ElevenLabs MENOLAK nilai key yang "
            "tersimpan (lihat pesan di list_voices). Jangan generate ulang "
            "sampai key yang benar tersimpan."
        )
    if resp.status_code != 200:
        raise ElevenLabsError(
            f"HTTP {resp.status_code} dari text-to-speech: "
            f"{resp.text[:300]}"
        )
    if out_path is None:
        raise ElevenLabsError("--out wajib diisi (path file .mp3 atau "
                              "direktori cache).")
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with open(out_path, "wb") as f:
        f.write(resp.content)
    print(f"wrote {out_path} ({os.path.getsize(out_path)} bytes)",
          file=sys.stderr)
    return out_path


def _read_text(args):
    if args.text_file:
        with open(args.text_file, "r", encoding="utf-8") as f:
            return f.read()
    return args.text or ""


def _add_common(p):
    p.add_argument("--config", default="config/voice.yaml",
                   help="path config voice (default: config/voice.yaml)")
    p.add_argument("--voice-id", default=None)
    p.add_argument("--model", default=None)
    p.add_argument("--stability", type=float, default=None)
    p.add_argument("--similarity", type=float, default=None)
    p.add_argument("--style", type=float, default=None)
    p.add_argument("--speed", type=float, default=None)


def _add_text(p):
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--text", help="naskah langsung di CLI")
    g.add_argument("--text-file", help="path file berisi naskah")


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Klien ElevenLabs TTS (REST langsung) — GIMANA SIH?")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_est = sub.add_parser("estimate", help="hitung karakter + biaya (gratis)")
    _add_text(p_est)
    _add_common(p_est)

    p_gen = sub.add_parser("generate", help="generate VO MP3 (butuh --confirm)")
    _add_text(p_gen)
    _add_common(p_gen)
    p_gen.add_argument("--out", required=True,
                       help="path file .mp3 atau direktori cache")
    p_gen.add_argument("--confirm", action="store_true",
                       help="WAJIB: tanpa flag ini hanya estimasi, tidak generate")
    p_gen.add_argument("--force", action="store_true",
                       help="generate ulang meski file cache sudah ada")

    p_cache = sub.add_parser("cache-name", help="nama file cache VO (sha256)")
    _add_text(p_cache)
    _add_common(p_cache)

    sub.add_parser("voices", help="daftar voice akun ini (butuh key valid)")

    args = parser.parse_args(argv)

    if args.cmd == "voices":
        try:
            voices = list_voices()
        except ElevenLabsError as e:
            print(f"ERROR: {e}", file=sys.stderr)
            return 1
        for v in voices:
            print(f"{v.get('voice_id')}\t{v.get('name')}\t{v.get('category')}")
        print(f"total: {len(voices)}", file=sys.stderr)
        talya = [v for v in voices if (v.get("name") or "").lower() == "talya"]
        if talya:
            print(f"Talya ditemukan: voice_id={talya[0].get('voice_id')}",
                  file=sys.stderr)
        else:
            print("Talya TIDAK ditemukan di daftar voice akun ini.",
                  file=sys.stderr)
        return 0

    config = load_config(getattr(args, "config", None))
    voice_id, model, settings = resolve_settings(config, args)
    text = _read_text(args)

    if args.cmd == "estimate":
        est = estimate_cost(text, model)
        print(json.dumps(est, ensure_ascii=False, indent=2))
        return 0

    if args.cmd == "cache-name":
        print(cache_name(text, voice_id, model, settings))
        return 0

    # generate: estimasi dulu, generate HANYA bila --confirm.
    est = estimate_cost(text, model)
    print(json.dumps(est, ensure_ascii=False, indent=2))
    if not args.confirm:
        print("TIDAK generate: jalankan lagi dengan --confirm untuk "
              "benar-benar men-generate (dan menagih karakter).",
              file=sys.stderr)
        return 0
    try:
        out = generate(text, voice_id, model, settings, args.out,
                       force=args.force)
    except ElevenLabsError as e:
        print(f"ERROR: {e}", file=sys.stderr)
        return 1
    meta = {"voice_id": voice_id, "model": model, "settings": settings,
            "characters": est["characters"], "credits": est["credits"],
            "usd_estimate": est["usd"], "rate_label": est["rate_label"],
            "out": out}
    meta_path = os.path.splitext(out)[0] + ".meta.json"
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print(f"wrote {meta_path}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
