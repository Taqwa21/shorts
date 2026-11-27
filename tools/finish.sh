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
#   dan Style disetel ke 1080x1920 — lihat catatan di bawah). Kalau tidak
#   ada, encode seperti dulu tanpa subtitle dan dicatat di stdout.
# Gaya subtitle: DejaVu Sans tebal, putih dengan outline hitam, rata
#   tengah bawah, margin aman untuk video vertikal 1080x1920.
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
# DejaVu Sans tebal 42 (muat 42 karakter/baris di lebar 1080 dengan
# margin 70), putih dengan outline hitam 3, rata tengah bawah,
# MarginV 150 (jarak aman dari tepi bawah). Isi SRT dibaca sebagai
# UTF-8, jadi karakter Indonesia aman tanpa escaping tambahan.
# Path ASS di-escape untuk filtergraph ('\' dan ':' karakter khusus;
# array bash dipakai supaya path berisi spasi tidak pecah).
ASS_TMP=""
VF_ARGS=()
if [[ -f "$SRT" ]]; then
  ASS_TMP="$(mktemp "${TMPDIR:-/tmp}/gimana-sub-XXXXXX.ass")"
  trap '[[ -n "$ASS_TMP" ]] && rm -f "$ASS_TMP"' EXIT
  ffmpeg -v error -y -i "$SRT" "$ASS_TMP"
  sed -i -e 's/^PlayResX: .*/PlayResX: 1080/' \
         -e 's/^PlayResY: .*/PlayResY: 1920/' \
         -e 's|^Style: Default,.*|Style: Default,DejaVu Sans,42,\&H00FFFFFF,\&H000000FF,\&H00000000,\&H80000000,-1,0,0,0,100,100,0,0,1,3,1,2,70,70,150,1|' \
         "$ASS_TMP"
  ASS_ESC="${ASS_TMP//\\/\\\\}"
  ASS_ESC="${ASS_ESC//:/\\:}"
  ASS_ESC="${ASS_ESC//\'/\\\'}"
  VF_ARGS=(-vf "ass=filename=${ASS_ESC}")
  echo "subtitle: burn-in dari $SRT"
else
  echo "catatan: tidak ada subtitle ($SRT), encode tanpa burn-in"
fi

ffmpeg -v error -y -framerate 30 -i frames/f%04d.jpg -i mix_norm.wav -map 0:v:0 -map 1:a:0 "${VF_ARGS[@]}" -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart "$F"
ffprobe -v error -show_entries format=duration -show_entries stream=width,height,r_frame_rate -of compact "$F"
echo "--- QA (empty = no black/frozen spans)"; ffmpeg -i "$F" -vf "freezedetect=n=0.0005:d=0.4,blackdetect=d=0.05" -an -f null - 2>&1 | grep -E "freeze_start|black_start" || true
ffmpeg -i "$F" -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1
ffmpeg -v error -y -i "$F" -vf "fps=2,scale=180:-1,tile=10x4" -frames:v 1 out/qa_sheet.jpg; echo "$F"
