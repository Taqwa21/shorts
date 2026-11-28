#!/usr/bin/env bash
# finish3d.sh — FINISH WAJIB video 3D "Gimana Sih?" (frames + VO -> MP4 final).
#
# Jalur encode/finish AKTUAL video 3D (POC 2/3) sebelumnya adalah perintah ffmpeg
# mentah sekali-pakai di run-findings (tanpa normalisasi apa pun) — itulah
# sebabnya MP4 POC 3 keluar -22,64 LUFS dan harus diperbaiki manual oleh
# koordinator. Skrip ini MENGGANTIKAN perintah mentah itu sebagai satu-satunya
# jalur finish 3D, dan loudnorm adalah langkah WAJIB yang tidak bisa dilewati:
# tidak ada flag "tanpa normalisasi". MP4 final TIDAK PERNAH ditulis sebelum
# audio lolos gate loudness.
#
# Dua mode:
#   1) ENCODE (jalur Fase 2 — default):
#        bash tools/finish3d.sh --frames DIR --audio VO.mp3 --out OUT.mp4
#        frames (f%04d.jpg) + VO -> ukur input -> loudnorm DUA-PASS -> norm.wav
#        -> gate pra-encode -> encode H.264 + AAC -> gate akhir pada MP4 final.
#   2) RENORM (perbaikan MP4 yang sudah ter-encode tanpa normalisasi —
#      pola perbaikan koordinator POC 3, §3d):
#        bash tools/finish3d.sh --renorm IN.mp4 --out OUT.mp4
#        audio di-loudnorm, VIDEO DISALIN BIT-IDENTIK (-c:v copy, tanpa
#        re-encode) -> gate akhir + verifikasi hash stream video.
#
# Target loudness: -14 LUFS (EBU R128), true peak <= -1 dBTP.
# Gate: |I - (-14)| <= 0,5 LUFS dan TP <= -1,0 dBTP. LRA hanya dilaporkan
# (parameter loudnorm LRA=11, sama seperti perbaikan POC 3).
# Audio output SELALU stereo 48 kHz (-ar 48000 -ac 2, konvensi finish.sh):
# gain loudnorm BERGANTUNG pada jumlah kanal output — pada audio yang sama,
# output mono mendapat gain ~3 dB LEBIH BESAR daripada stereo (terukur:
# mono RMS 0,1986 vs stereo 0,1405; TP mono -1,16 dBTP vs stereo -4,41 dBTP).
# Menyeragamkan ke stereo membuat angka I/TP antar mode dan antar video
# bisa dibandingkan, dan memberi margin TP yang jauh lebih besar.
# Default DUA-PASS (diukur pada audio POC 3, lihat loudnorm-findings.md):
#   single-pass -> -14,92 LUFS (0,92 LU di bawah target, DI LUAR toleransi)
#   dua-pass    -> -14,27 LUFS (0,27 LU di bawah target, LOLOS)
# --single-pass hanya untuk perbandingan/pengujian; bila hasilnya gagal gate,
# skrip BERHENTI (exit 1) dan tidak menghasilkan MP4 final.
#
# Tanpa subtitle dalam bentuk apa pun (subtitle dikerjakan manual oleh Ageel).
# Tanpa BGM/SFX (VO saja) — bila nanti ada mix.wav dari tools/mix.py, pakai
# file itu sebagai --audio; loudnorm tetap jalan di atasnya.
#
# Keluar: laporan JSON <OUT>.loudness.json di samping MP4 final
# (pengukuran input, norm.wav, final, gate, perintah yang dijalankan).
# finish.sh 2D TIDAK disentuh — jalur ini terpisah supaya perilaku pilot/TEST
# (frames/ + mix.wav + burn-in subtitle) tidak berubah.
set -euo pipefail

TARGET_I="-14"
TARGET_TP="-1.5"
TARGET_LRA="11"
TOL_LUFS="0.5"
MAX_TP="-1.0"

FRAMES_DIR=""
AUDIO_IN=""
OUT_MP4=""
RENORM_IN=""
PATTERN="f%04d.jpg"
FPS="30"
CRF="18"
PRESET="medium"
SINGLE_PASS=0
WORKDIR=""

usage() {
  echo "Pakai: bash tools/finish3d.sh --frames DIR --audio VO --out OUT.mp4 [--single-pass] [--pattern f%04d.jpg] [--fps 30] [--crf 18] [--preset medium] [--workdir DIR]" >&2
  echo "   atau: bash tools/finish3d.sh --renorm IN.mp4 --out OUT.mp4 [--single-pass]" >&2
  exit 2
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --frames) FRAMES_DIR="$2"; shift 2 ;;
    --audio) AUDIO_IN="$2"; shift 2 ;;
    --out) OUT_MP4="$2"; shift 2 ;;
    --renorm) RENORM_IN="$2"; shift 2 ;;
    --pattern) PATTERN="$2"; shift 2 ;;
    --fps) FPS="$2"; shift 2 ;;
    --crf) CRF="$2"; shift 2 ;;
    --preset) PRESET="$2"; shift 2 ;;
    --single-pass) SINGLE_PASS=1; shift ;;
    --workdir) WORKDIR="$2"; shift 2 ;;
    *) usage ;;
  esac
done

[[ -n "$OUT_MP4" ]] || usage
if [[ -n "$RENORM_IN" ]]; then
  [[ -z "$FRAMES_DIR" && -z "$AUDIO_IN" ]] || { echo "ERROR: --renorm tidak bisa digabung dengan --frames/--audio" >&2; exit 2; }
  [[ -f "$RENORM_IN" ]] || { echo "ERROR: file renorm tidak ditemukan: $RENORM_IN" >&2; exit 1; }
else
  [[ -n "$FRAMES_DIR" && -n "$AUDIO_IN" ]] || usage
  [[ -d "$FRAMES_DIR" ]] || { echo "ERROR: folder frames tidak ditemukan: $FRAMES_DIR" >&2; exit 1; }
  [[ -f "$AUDIO_IN" ]] || { echo "ERROR: file audio tidak ditemukan: $AUDIO_IN" >&2; exit 1; }
fi

if [[ -z "$WORKDIR" ]]; then
  WORKDIR="$(mktemp -d "${TMPDIR:-/tmp}/finish3d-XXXXXX")"
  CLEANUP_WORKDIR=1
else
  mkdir -p "$WORKDIR"; CLEANUP_WORKDIR=0
fi
echo "workdir: $WORKDIR"

# --- helper: ukur loudness (I/TP/LRA) sebuah file audio/MP4 via loudnorm measure ---
# Cetak JSON satu baris: {"i":..,"tp":..,"lra":..,"thresh":..,"offset":..}
measure_loudness() {
  local file="$1"
  ffmpeg -v info -i "$file" -af "loudnorm=I=$TARGET_I:TP=$TARGET_TP:LRA=$TARGET_LRA:print_format=json" -f null - 2>&1 \
    | python3 -c 'import json,re,sys
m = re.search(r"\{[^{}]*\}", sys.stdin.read(), re.S)
if not m: sys.exit("tidak ada JSON loudnorm di output ffmpeg")
d = json.loads(m.group(0))
print(json.dumps({"i": float(d["input_i"]), "tp": float(d["input_tp"]),
                  "lra": float(d["input_lra"]), "thresh": float(d["input_thresh"]),
                  "offset": float(d["target_offset"])}))'
}

# --- helper: gate |I+14| <= 0,5 dan TP <= -1,0. Argumen: file label json ---
gate_check() {
  local label="$1" json="$2"
  python3 - "$label" "$json" <<'PYEOF'
import json, sys
label, d = sys.argv[1], json.loads(sys.argv[2])
di = abs(d["i"] - (-14.0))
ok_i = di <= 0.5
ok_tp = d["tp"] <= -1.0
print(f"gate {label}: I={d['i']:.2f} LUFS (|selisih dari -14| {di:.2f}, batas 0,50) -> {'LOLOS' if ok_i else 'GAGAL'}; "
      f"TP={d['tp']:.2f} dBTP (batas <= -1,00) -> {'LOLOS' if ok_tp else 'GAGAL'}; LRA={d['lra']:.2f} LU (info)")
sys.exit(0 if (ok_i and ok_tp) else 1)
PYEOF
}

# --- loudnorm dua-pass: pass 1 ukur, pass 2 terapkan + linear=true ---
# Argumen: input output_wav ; cetak JSON pengukuran pass 1 ke stdout (fd 3).
loudnorm_twopass() {
  local src="$1" dst="$2"
  local m1
  m1="$(measure_loudness "$src")"
  echo "pass 1 (ukur input): $m1"
  python3 - "$m1" <<'PYEOF' || exit 1
import json, sys
d = json.loads(sys.argv[1])
for k in ("i", "tp", "lra", "thresh", "offset"):
    v = d[k]
    assert v == v and abs(v) != float("inf"), f"pengukuran tidak valid ({k}={v}) — input sunyi/rusak?"
PYEOF
  local filt
  filt="$(python3 - "$m1" <<'PYEOF'
import json, sys
d = json.loads(sys.argv[1])
print("loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={i}:measured_TP={tp}:measured_LRA={lra}:measured_thresh={thresh}:offset={offset}:linear=true".format(**d))
PYEOF
)"
  echo "pass 2 (terapkan, linear=true)"
  ffmpeg -v error -y -i "$src" -af "$filt" -ar 48000 -ac 2 "$dst"
}

# --- loudnorm single-pass (hanya perbandingan/pengujian) ---
loudnorm_singlepass() {
  local src="$1" dst="$2"
  echo "single-pass (I=-14:TP=-1.5:LRA=11)"
  ffmpeg -v error -y -i "$src" -af "loudnorm=I=$TARGET_I:TP=$TARGET_TP:LRA=$TARGET_LRA" -ar 48000 -ac 2 "$dst"
}

# ================= MODE RENORM: MP4 sudah ada, video disalin bit-identik =================
if [[ -n "$RENORM_IN" ]]; then
  echo "== mode RENORM: $RENORM_IN -> $OUT_MP4 (video -c:v copy, hanya audio di-loudnorm)"
  mkdir -p "$(dirname "$OUT_MP4")"
  echo "-- ukur loudness input:"
  IN_M="$(measure_loudness "$RENORM_IN")"
  echo "input: $IN_M"
  if [[ "$SINGLE_PASS" == "1" ]]; then
    ffmpeg -v error -y -i "$RENORM_IN" -map 0:v:0 -map 0:a:0 -c:v copy \
      -af "loudnorm=I=$TARGET_I:TP=$TARGET_TP:LRA=$TARGET_LRA" \
      -ar 48000 -ac 2 -c:a aac -b:a 192k -movflags +faststart "$OUT_MP4"
  else
    # Dua-pass pada audio: pass 1 sudah diukur di atas; pass 2 terapkan.
    FILT="$(python3 - "$IN_M" <<'PYEOF'
import json, sys
d = json.loads(sys.argv[1])
print("loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={i}:measured_TP={tp}:measured_LRA={lra}:measured_thresh={thresh}:offset={offset}:linear=true".format(**d))
PYEOF
)"
    ffmpeg -v error -y -i "$RENORM_IN" -map 0:v:0 -map 0:a:0 -c:v copy \
      -af "$FILT" -ar 48000 -ac 2 -c:a aac -b:a 192k -movflags +faststart "$OUT_MP4"
  fi
  # Verifikasi 1: video stream bit-identik (hash stream video harus sama).
  HASH_IN="$(ffmpeg -v error -i "$RENORM_IN" -map 0:v:0 -c copy -f md5 -)"
  HASH_OUT="$(ffmpeg -v error -i "$OUT_MP4" -map 0:v:0 -c copy -f md5 -)"
  echo "hash video input : $HASH_IN"
  echo "hash video output: $HASH_OUT"
  [[ "$HASH_IN" == "$HASH_OUT" ]] || { echo "ERROR: stream video BERUBAH (hash tidak sama) — renorm gagal" >&2; exit 1; }
  echo "video stream: BIT-IDENTIK (hash sama, tanpa re-encode)"
  # Verifikasi 2: gate loudness akhir pada MP4 final.
  echo "-- ukur loudness final:"
  FIN_M="$(measure_loudness "$OUT_MP4")"
  echo "final: $FIN_M"
  gate_check "final $OUT_MP4" "$FIN_M" || { echo "ERROR: MP4 final GAGAL gate loudness — file tetap ada di $OUT_MP4 untuk diagnosis, JANGAN dipakai" >&2; exit 1; }
  python3 - "$IN_M" "$FIN_M" "$OUT_MP4" "$([ "$SINGLE_PASS" == "1" ] && echo single-pass || echo two-pass)" <<'PYEOF'
import json, sys
inp, fin, out, mode = json.loads(sys.argv[1]), json.loads(sys.argv[2]), sys.argv[3], sys.argv[4]
json.dump({"mode": "renorm", "loudnorm": mode, "target": {"I": -14, "TP": -1.5, "LRA": 11},
           "input": inp, "final": fin, "gate": {"lufs_tol": 0.5, "max_tp_db": -1.0, "result": "PASS"},
           "video": "copy bit-identik (hash stream sama)"},
          open(out + ".loudness.json", "w"), indent=2)
PYEOF
  echo "SELESAI (renorm, $([ "$SINGLE_PASS" == "1" ] && echo single-pass || echo two-pass)): $OUT_MP4 — laporan: $OUT_MP4.loudness.json"
  [[ "$CLEANUP_WORKDIR" == "1" ]] && rm -rf "$WORKDIR"
  exit 0
fi

# ================= MODE ENCODE: frames + VO -> MP4 final =================
echo "== mode ENCODE: frames=$FRAMES_DIR ($PATTERN) + audio=$AUDIO_IN -> $OUT_MP4"
NFRAMES="$(ls "$FRAMES_DIR"/${PATTERN/\%04d/*} 2>/dev/null | wc -l)"
echo "frame ditemukan: $NFRAMES (pola $PATTERN)"
[[ "$NFRAMES" -gt 0 ]] || { echo "ERROR: tidak ada frame cocok pola $PATTERN di $FRAMES_DIR" >&2; exit 1; }
mkdir -p "$(dirname "$OUT_MP4")"

echo "-- langkah 1: ukur loudness input (WAJIB, sebelum encode apa pun)"
IN_M="$(measure_loudness "$AUDIO_IN")"
echo "input: $IN_M"

echo "-- langkah 2: loudnorm -> norm.wav ($([ "$SINGLE_PASS" == "1" ] && echo single-pass || echo DUA-PASS))"
NORM_WAV="$WORKDIR/norm.wav"
if [[ "$SINGLE_PASS" == "1" ]]; then
  loudnorm_singlepass "$AUDIO_IN" "$NORM_WAV"
else
  loudnorm_twopass "$AUDIO_IN" "$NORM_WAV"
fi

echo "-- langkah 3: gate pra-encode pada norm.wav"
NORM_M="$(measure_loudness "$NORM_WAV")"
echo "norm.wav: $NORM_M"
gate_check "norm.wav (pra-encode)" "$NORM_M" || { echo "ERROR: norm.wav GAGAL gate — encode DIBATALKAN, tidak ada MP4 final yang ditulis" >&2; exit 1; }

echo "-- langkah 4: encode frames + norm.wav -> MP4"
# Pengaturan video = yang terbukti di POC 3 (run-findings §2f): yuv420p limited-range,
# libx264 preset medium crf 18, AAC 192k, faststart, -shortest.
ffmpeg -v error -y -framerate "$FPS" -i "$FRAMES_DIR/$PATTERN" -i "$NORM_WAV" \
  -vf "scale=in_range=pc:out_range=tv" -c:v libx264 -preset "$PRESET" -crf "$CRF" \
  -pix_fmt yuv420p -r "$FPS" -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT_MP4"

echo "-- langkah 5: verifikasi akhir MP4 final"
FIN_M="$(measure_loudness "$OUT_MP4")"
echo "final: $FIN_M"
gate_check "final $OUT_MP4" "$FIN_M" || { echo "ERROR: MP4 final GAGAL gate loudness — file tetap ada di $OUT_MP4 untuk diagnosis, JANGAN dipakai" >&2; exit 1; }
# Cek teknis video: jumlah frame + durasi + format piksel.
# (-of csv=p=0 memberi koma akhir, jadi pakai default=nokey=1 + buang spasi.)
VNB="$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of default=noprint_wrappers=1:nokey=1 "$OUT_MP4" | tr -d '[:space:]')"
VDUR="$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$OUT_MP4" | tr -d '[:space:]')"
VINFO="$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,pix_fmt -of csv=p=0 "$OUT_MP4" | tr ',' ' ')"
echo "video final: $VNB frame (sumber $NFRAMES), durasi ${VDUR} dtk, $VINFO"
[[ "$VNB" == "$NFRAMES" ]] || { echo "ERROR: jumlah frame MP4 ($VNB) != frame sumber ($NFRAMES)" >&2; exit 1; }
python3 - "$IN_M" "$NORM_M" "$FIN_M" "$OUT_MP4" "$NFRAMES" "$([ "$SINGLE_PASS" == "1" ] && echo single-pass || echo two-pass)" <<'PYEOF'
import json, sys
inp, norm, fin, out, nframes, mode = (json.loads(sys.argv[1]), json.loads(sys.argv[2]),
                                      json.loads(sys.argv[3]), sys.argv[4], int(sys.argv[5]), sys.argv[6])
json.dump({"mode": "encode", "loudnorm": mode, "target": {"I": -14, "TP": -1.5, "LRA": 11},
           "frames": nframes, "input": inp, "norm_wav": norm, "final": fin,
           "gate": {"lufs_tol": 0.5, "max_tp_db": -1.0, "result": "PASS"}},
          open(out + ".loudness.json", "w"), indent=2)
PYEOF
cp "$NORM_WAV" "${OUT_MP4%.mp4}.norm.wav"
echo "SELESAI: $OUT_MP4 ($VNB frame, ${VDUR} dtk)"
echo "  laporan: $OUT_MP4.loudness.json | norm.wav tersimpan: ${OUT_MP4%.mp4}.norm.wav"
[[ "$CLEANUP_WORKDIR" == "1" ]] && rm -rf "$WORKDIR"
