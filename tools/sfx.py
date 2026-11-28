#!/usr/bin/env python3
"""SFX generatif original untuk Gimana Sih? (Fase 4, §10).

Semua SFX disintesis di sini (numpy) — TIDAK ada sampel dari sumber
luar, lisensi bersih. Tiga SFX inti + pembangun stem dari daftar cue:

  * whoosh   — transisi antar shot (noise ter-filter, sapuan naik).
  * pop      — kemunculan objek (sine blip naik + klik lembut).
  * impact   — penekanan visual ringan (thunk rendah + noise pendek).

Cue HANYA dari penanda yang bermakna (bukan di setiap gerakan):
  * whoosh  -> batas shot yang transisinya wipe/morph (dari plan.json).
  * pop     -> frasa emphasis PERTAMA tiap shot (dari phrases-final.json).
  * impact  -> tidak otomatis; hanya dari cue manual di file JSON.

Pemakaian:
  # Satu sampel, dengarkan/cek:
  python3 tools/sfx.py --sample whoosh --out whoosh.wav
  # Stem penuh dari plan + phrases (pilot):
  python3 tools/sfx.py --duration 69.75 --plan example/pilot-pesawat/plan.json \
      --phrases work/phrases-final.json --out sfx.wav
  # Stem dari daftar cue manual:
  python3 tools/sfx.py --duration 70 --cues cues.json --out sfx.wav

Format cues.json: [{"t": 11.46, "kind": "whoosh", "gain": 0.8}, ...]
Output: WAV mono 48 kHz 16-bit (stem; level akhir di tools/mix.py).
"""
import argparse
import json
import math
import wave

import numpy as np

SR = 48000
KINDS = ("whoosh", "pop", "impact")


def _noise(n, rng):
    return rng.standard_normal(n).astype(np.float32)


def _lp(x, cutoff, sr=SR):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / sr)
    X *= 1 / (1 + (f / cutoff) ** 4)
    return np.fft.irfft(X, len(x)).astype(np.float32)


def _hp(x, cutoff, sr=SR):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / sr)
    X *= 1 - 1 / (1 + (f / cutoff) ** 4)
    return np.fft.irfft(X, len(x)).astype(np.float32)


def whoosh(dur=0.6, rng=None, sr=SR):
    """Sapuan udara: noise band-pass yang frekuensinya naik lalu turun."""
    rng = rng or np.random.default_rng(7)
    n = int(dur * sr)
    t = np.arange(n) / sr
    noise = _noise(n, rng)
    # Filter sweep sederhana: dua low-pass berurutan dengan cutoff naik.
    # (Pendekatan murah: campur versi LP 800 Hz dan LP 4000 Hz dengan
    # bobot yang bergeser mengikuti t.)
    lo = _lp(noise, 800, sr)
    hi = _lp(noise, 4000, sr)
    w = np.sin(np.pi * t / dur) ** 2  # 0 -> 1 -> 0
    s = lo * (1 - w) + hi * w
    env = np.sin(np.pi * t / dur) ** 2
    return (s * env * 0.9).astype(np.float32)


def pop(dur=0.18, f0=520, f1=880, sr=SR, rng=None):
    """Blip muncul: sine yang frekuensinya naik cepat + decay pendek."""
    n = int(dur * sr)
    t = np.arange(n) / sr
    # Frekuensi naik eksponensial f0 -> f1.
    phase = 2 * np.pi * np.cumsum(
        f0 * (f1 / f0) ** (t / dur)) / sr
    s = np.sin(phase) + 0.3 * np.sin(2 * phase)
    env = np.minimum(1.0, t / 0.008) * np.exp(-t / (dur * 0.35))
    return (s * env * 0.7).astype(np.float32)


def impact(dur=0.35, f0=110, sr=SR, rng=None):
    """Penekanan ringan: thunk sine rendah + noise pendek, tanpa dentum."""
    n = int(dur * sr)
    t = np.arange(n) / sr
    tone = np.sin(2 * np.pi * f0 * t * (1 + 0.5 * np.exp(-t * 30)))
    tone *= np.exp(-t * 12)
    rng = np.random.default_rng(11)
    noise = _lp(_noise(n, rng), 900, sr) * np.exp(-t * 25) * 0.4
    return ((tone + noise) * 0.8).astype(np.float32)


SYNTH = {"whoosh": whoosh, "pop": pop, "impact": impact}


def _norm_peak(sig, target=0.9):
    """Batasi peak synth ke `target` supaya sampel tidak clipping
    sebelum sampai ke mix.py (yang mengatur level akhir)."""
    peak = float(np.max(np.abs(sig))) if len(sig) else 0.0
    if peak > target:
        return (sig * (target / peak)).astype(np.float32)
    return sig


def render_sample(kind, **kw):
    if kind not in SYNTH:
        raise ValueError(f"SFX tidak dikenal: {kind!r} (pilih {KINDS})")
    return _norm_peak(SYNTH[kind](**kw))


def cues_from_plan(plan, phrases_final=None):
    """Bangun daftar cue dari plan.json (+ phrases-final.json bila ada).

    Aturan (hemat, §10: jangan ramai):
    * whoosh di awal tiap shot yang transisinya wipe/morph — BUKAN cut.
    * pop di frasa emphasis PERTAMA tiap shot (maks 1 pop/shot).
    * impact TIDAK otomatis — hanya cue manual.
    plan: dict plan.json (punya shots[] dengan frames + motion.transition)
    atau path file. phrases_final: dict/path phrases-final.json
    (shots[] -> phrases[] dengan s + emphasis).
    """
    if isinstance(plan, str):
        plan = json.load(open(plan, encoding="utf-8"))
    if isinstance(phrases_final, str):
        phrases_final = json.load(open(phrases_final, encoding="utf-8"))
    fps = float(plan.get("fps", 30))
    cues = []
    for shot in plan.get("shots", []):
        a = shot.get("frames", {}).get("a")
        trans = (shot.get("motion") or {}).get("transition", "cut")
        if a is not None and trans in ("wipe", "morph", "matchcut", "expand"):
            cues.append({"t": round(a / fps, 3), "kind": "whoosh",
                         "gain": 0.8, "why": f"shot {shot.get('shot')} "
                         f"transition={trans}"})
    if phrases_final:
        for shot in phrases_final.get("shots", []):
            for ph in shot.get("phrases", []):
                if ph.get("emphasis"):
                    cues.append({"t": round(float(ph["s"]), 3), "kind": "pop",
                                 "gain": 0.6,
                                 "why": f"shot {shot.get('shot')} emphasis "
                                 f"pertama: {ph.get('text','')[:40]}"})
                    break  # maks 1 pop per shot
    cues.sort(key=lambda c: c["t"])
    return cues


def build_stem(duration, cues, seed=7):
    """Render stem SFX sepanjang `duration` dari daftar cue."""
    n = int(round(duration * SR))
    buf = np.zeros(n, dtype=np.float32)
    rng = np.random.default_rng(seed)
    for cue in cues:
        kind = cue.get("kind")
        if kind not in SYNTH:
            raise ValueError(f"cue kind tidak dikenal: {kind!r}")
        t0 = float(cue.get("t", 0.0))
        gain = float(cue.get("gain", 1.0))
        dur = float(cue.get("dur", 0.6 if kind == "whoosh"
                            else 0.18 if kind == "pop" else 0.35))
        sig = _norm_peak(SYNTH[kind](dur=dur, rng=rng))
        i = int(round(t0 * SR))
        j = min(n, i + len(sig))
        if i < n and j > i:
            buf[i:j] += sig[:j - i] * gain
    # Fade out 0.04 dtk di akhir (seperti stem lain).
    fade = int(0.04 * SR)
    if fade > 0 and len(buf) > 0:
        buf[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    return buf


def write_wav(path, x):
    peak = float(np.max(np.abs(x))) if len(x) else 0.0
    pcm = (np.clip(x, -1.0, 1.0) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    return len(pcm) / SR, peak


def main(argv=None):
    ap = argparse.ArgumentParser(description="SFX generatif original (Fase 4).")
    ap.add_argument("--duration", type=float,
                    help="durasi stem (detik); wajib kecuali --sample")
    ap.add_argument("--out", default="sfx.wav")
    ap.add_argument("--sample", choices=list(KINDS),
                    help="render satu SFX saja (bukan stem)")
    ap.add_argument("--cues", help="file JSON daftar cue manual")
    ap.add_argument("--plan", help="plan.json (cue otomatis dari transisi)")
    ap.add_argument("--phrases",
                    help="phrases-final.json (pop di emphasis pertama/shot)")
    ap.add_argument("--seed", type=int, default=7)
    args = ap.parse_args(argv)

    if args.sample:
        sig = render_sample(args.sample)
        dur, peak = write_wav(args.out, sig)
        print(f"sfx: sample {args.sample} durasi={dur:.2f}s peak={peak:.3f} "
              f"-> {args.out}")
        return 0

    if not args.duration:
        ap.error("--duration wajib bila bukan --sample")
    cues = []
    if args.cues:
        cues = json.load(open(args.cues, encoding="utf-8"))
    if args.plan:
        cues = cues + cues_from_plan(args.plan, args.phrases)
        cues.sort(key=lambda c: c["t"])
    buf = build_stem(args.duration, cues, seed=args.seed)
    dur, peak = write_wav(args.out, buf)
    n_nonzero = int(np.count_nonzero(np.abs(buf) > 1e-4))
    print(f"sfx: {len(cues)} cue, durasi={dur:.2f}s peak={peak:.3f} "
          f"aktif {n_nonzero / SR:.2f}s -> {args.out}")
    for c in cues:
        print(f"  cue {c['t']:6.2f}s {c['kind']:<7} gain={c.get('gain', 1.0)} "
              f"{c.get('why', '')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
