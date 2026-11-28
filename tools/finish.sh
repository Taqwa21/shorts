#!/usr/bin/env bash
# Encode frames + mix -> mp4 (dengan burn-in subtitle opsional), lalu QA.
#   bash finish.sh "Title Of Short" [subtitles.srt]
#
# Audio (Fase 1): mix.wav hasil tools/mix.py adalah input utama.
#   - Kalau mix.wav ada: dipakai sebagai sumber loudnorm.
#   - Kalau mix.wav tidak ada tapi mix_raw.wav ada: mix_raw.wav dipakai
#     sebagai sumber loudnorm, dengan peringatan ke stderr.
#   - Kalau keduanya tidak ada: berhenti dengan error.
#   Loudnorm SELALU ditulis ke mix_norm.wav (bukan menimpa mix.wav),
#   supaya rasio -6 dB dari mix.py tidak rusak dan input tidak tertimpa.
#   Encode memakai mix_norm.wav. Target: ~-14 LUFS (lihat QA ebur128).
#
# Subtitle: kalau file SRT ada (argumen ke-2, atau subtitles.srt di cwd),
#   dibakar ke video lewat filter ASS (SRT dikonversi ke ASS + PlayRes
#   dan Style disetel ke 1080x1920 — lihat catatan di bawah). Kalau argumen
#   ke-2 adalah file .ass (subtitle word-level dari tools/subtitles.py
#   --ass, Fase 4), file ASS itu dipakai LANGSUNG tanpa konversi ulang —
#   PlayRes/Style-nya sudah benar, hanya font yang tetap di-decode dari
#   bundle + Style Default ditulis ulang (font + MarginV) oleh Python
#   di bawah. Kalau tidak ada, encode seperti dulu tanpa subtitle dan
#   dicatat di stdout.
# Gaya subtitle: Source Sans 3 tebal 42 (default; bisa diubah lewat env
#   SUBTITLE_FONT="Lora"), putih dengan outline hitam, rata tengah bawah,
#   margin aman untuk video vertikal 1080x1920. Posisi vertikal diatur
#   env SUBTITLE_MARGIN_V (default 150 = posisi pilot). Simulator UI
#   Fase 4 (tools/shorts_ui_sim.py) membuktikan posisi 150 TERTUTUP
#   overlay UI Shorts/TikTok/Reels (94% zona subtitle tertabrak info
#   bawah) — posisi yang lolos simulasi: MarginV 350 (zona y 1460-1570).
#   Default TIDAK diubah di sini: menaikkan subtitle bisa menabrak
#   footer kartu — putuskan di TEST 1 setelah cek visual, lalu jalankan
#   dengan SUBTITLE_MARGIN_V=350. Font diambil dari bundle
#   base64 engine/fonts.js (di-decode ke folder sementara + fontsdir).
set -e; T="${1:-short}"; SRT="${2:-subtitles.srt}"; F="out/${T// /-}.mp4"
mkdir -p out

# --- audio: mix.wav (dari mix.py) didahulukan, loudnorm -> mix_norm.wav ---
if [[ -f mix.wav ]]; then
  AUDIO_IN="mix.wav"; echo "audio: memakai mix.wav (hasil mix.py)"
elif [[ -f mix_raw.wav ]]; then
  AUDIO_IN="mix_raw.wav"; echo "WARNING: mix.wav tidak ditemukan, memakai mix_raw.wav lama" >&2
else
  echo "ERROR: tidak ada mix.wav maupun mix_raw.wav di cwd ($(pwd))" >&2
  exit 1
fi
ffmpeg -v error -y -i "$AUDIO_IN" -af "loudnorm=I=-14:TP=-1.5:LRA=7" -ar 48000 -ac 2 mix_norm.wav

# --- subtitle (opsional) ---
# SRT dibakar lewat filter ASS, BUKAN filter subtitles langsung.
# Alasannya (terverifikasi saat tes): ffmpeg mengubah SRT jadi ASS dengan
# PlayRes 384x288, dan semua nilai gaya (FontSize, MarginV, Outline)
# diskalakan ke ukuran video — FontSize 56 jadi setinggi ~370 px dan
# MarginV 150 jadi ~1000 px dari bawah, sehingga teks raksasa dan
# posisinya di tengah layar. Karena itu SRT dikonversi dulu ke ASS
# (ffmpeg -i x.srt x.ass), lalu PlayRes diubah ke 1080x1920 dan baris
# Style diganti dengan gaya Gimana Sih? — semua nilai jadi piksel asli:
# Source Sans 3 tebal 42 (muat 42 karakter/baris di lebar 1080 dengan
# margin 70), putih dengan outline hitam 3, rata tengah bawah,
# MarginV 150 (jarak aman dari tepi bawah). Isi SRT dibaca sebagai
# UTF-8, jadi karakter Indonesia aman tanpa escaping tambahan.
#
# CATATAN BUG (diperbaiki Tahap 4 Fase B, pilot 1): Style JANGAN diganti
# dengan sed — '&' di warna ASS (&H00FFFFFF) dimakan sed sebagai
# "whole match" sehingga baris Style rusak (terbukti: sed lama
# menghasilkan 'Style: Default,DejaVu Sans,42,\Style: Default,Arial,...'
# dan subtitle tidak ter-render). Penggantian Style kini lewat python.
# Font produksi: bundle base64 engine/fonts.js di-decode ke folder font
# sementara (metode Fase A, SHA-256 diverifikasi) + filter ass
# fontsdir= — repo tetap tanpa file .woff2 biner. Font subtitle dipilih
# lewat env SUBTITLE_FONT (default "Source Sans 3"; "Lora" untuk serif).
# Bila decode gagal, burn-in jatuh ke font sistem (tanpa fontsdir).
# Path ASS di-escape untuk filtergraph ('\' dan ':' karakter khusus;
# array bash dipakai supaya path berisi spasi tidak pecah).
ASS_TMP=""
FONT_TMP=""
VF_ARGS=()
if [[ -f "$SRT" ]]; then
  ASS_TMP="$(mktemp "${TMPDIR:-/tmp}/gimana-sub-XXXXXX.ass")"
  FONT_TMP="$(mktemp -d "${TMPDIR:-/tmp}/gimana-fonts-XXXXXX")"
  trap '[[ -n "$ASS_TMP" ]] && rm -f "$ASS_TMP"; [[ -n "$FONT_TMP" ]] && rm -rf "$FONT_TMP"' EXIT
  # Fase 4: input .ass (word-level) dipakai langsung; SRT dikonversi dulu.
  if [[ "$SRT" == *.ass ]]; then
    cp "$SRT" "$ASS_TMP"
    echo "subtitle: memakai ASS word-level langsung dari $SRT"
  else
    ffmpeg -v error -y -i "$SRT" "$ASS_TMP"
  fi
  SUBTITLE_FONT="${SUBTITLE_FONT:-Source Sans 3}"
  SUBTITLE_MARGIN_V="${SUBTITLE_MARGIN_V:-150}"
  FONTS_OK=0
  if [[ -f engine/fonts.js ]]; then
    python3 - "$ASS_TMP" "$FONT_TMP" "$SUBTITLE_FONT" "$SUBTITLE_MARGIN_V" <<'PYEOF' && FONTS_OK=1 || true
import base64, hashlib, re, sys
ass_path, font_dir, font_name, margin_v = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
src = open("engine/fonts.js", encoding="utf-8").read()
meta = {}
for m in re.finditer(r"(\w+): \{ file: '([^']+)', family: '([^']+)', weights: '([^']+)', bytes: (\d+), sha256: '([0-9a-f]+)' \}", src):
    meta[m.group(1)] = {"file": m.group(2), "bytes": int(m.group(5)), "sha256": m.group(6)}
for var, key in (("LORA_B64", "lora"), ("SOURCE_SANS_3_B64", "sourceSans3")):
    # Ekstraksi BERBASIS BARIS (bukan regex non-greedy): regex
    # "const VAR =(.*?)';" memakan tanda kutip penutup chunk terakhir,
    # sehingga chunk terakhir hilang dari findall (Lora: 37725, bukan
    # 37788 byte — gagal assert SHA). Metode baris: kumpulkan baris
    # "'...'" sampai baris yang berakhir "';".
    _lines = src.splitlines()
    _start = next((i for i, _l in enumerate(_lines)
                   if _l.startswith(f"const {var} =")), None)
    if _start is None:
        raise SystemExit(f"bundle {var} tidak ditemukan di engine/fonts.js")
    _chunks = []
    for _l in _lines[_start + 1:]:
        _m = re.match(r"\s*'([^']*)'\s*\+?\s*;?\s*$", _l)
        if not _m:
            break
        _chunks.append(_m.group(1))
        if _l.rstrip().endswith("';"):
            break
    if not _chunks:
        raise SystemExit(f"bundle {var} kosong di engine/fonts.js")
    raw = base64.b64decode("".join(_chunks))
    info = meta[key]
    assert len(raw) == info["bytes"], f"{info['file']}: {len(raw)} != {info['bytes']} byte"
    assert hashlib.sha256(raw).hexdigest() == info["sha256"], f"{info['file']}: sha256 tidak cocok"
    open(f"{font_dir}/{info['file']}", "wb").write(raw)
lines = open(ass_path, encoding="utf-8").read().splitlines()
out = []
for ln in lines:
    if ln.startswith("PlayResX:"):
        out.append("PlayResX: 1080")
    elif ln.startswith("PlayResY:"):
        out.append("PlayResY: 1920")
    elif ln.startswith("Style: Default,"):
        out.append("Style: Default,%s,42,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3,1,2,70,70,%s,1" % (font_name, margin_v))
    else:
        out.append(ln)
open(ass_path, "w", encoding="utf-8").write("\n".join(out) + "\n")
print(f"subtitle font: {font_name} (bundle fonts.js terverifikasi sha256)")
PYEOF
  fi
  ASS_ESC="${ASS_TMP//\\/\\\\}"
  ASS_ESC="${ASS_ESC//:/\\:}"
  ASS_ESC="${ASS_ESC//\'/\\\'}"
  if [[ "$FONTS_OK" == "1" ]]; then
    VF_ARGS=(-vf "ass=filename=${ASS_ESC}:fontsdir=${FONT_TMP}")
  else
    echo "WARNING: decode bundle font gagal — burn-in pakai font sistem" >&2
    VF_ARGS=(-vf "ass=filename=${ASS_ESC}")
  fi
  echo "subtitle: burn-in dari $SRT (font: $SUBTITLE_FONT, MarginV: $SUBTITLE_MARGIN_V)"
else
  echo "catatan: tidak ada subtitle ($SRT), encode tanpa burn-in"
fi

ffmpeg -v error -y -framerate 30 -i frames/f%04d.jpg -i mix_norm.wav -map 0:v:0 -map 1:a:0 "${VF_ARGS[@]}" -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart "$F"
ffprobe -v error -show_entries format=duration -show_entries stream=width,height,r_frame_rate -of compact "$F"
echo "--- QA (empty = no black/frozen spans)"; ffmpeg -i "$F" -vf "freezedetect=n=0.0005:d=0.4,blackdetect=d=0.05" -an -f null - 2>&1 | grep -E "freeze_start|black_start" || true
ffmpeg -i "$F" -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1
ffmpeg -v error -y -i "$F" -vf "fps=2,scale=180:-1,tile=10x4" -frames:v 1 out/qa_sheet.jpg; echo "$F"
