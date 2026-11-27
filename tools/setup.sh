#!/usr/bin/env bash
# Creates a new short project:  bash tools/setup.sh <project_dir>
# Gimana Sih? — Fase 1 (lihat SKILL-ID.md).
#
# Perilaku yang dipertahankan dari setup.sh lama:
#   - copy engine/ ke $P/web/, story.js + audio.py contoh sebagai titik awal
#     (WAJIB ditulis ulang untuk cerita baru),
#   - unduh three.js r160 (npm pack dulu, fallback sparse git clone),
#   - strip tipe toon.ts dengan Node >= 22.6 lalu gabung jadi web/toon.js,
#   - symlink Playwright global bila ada.
#
# Yang DIPERBAIKI di Fase 1:
#   1. tools/finish.sh SEKARANG ikut di-copy (dulu tertinggal — SKILL §4.8
#      menyuruh `bash finish.sh` di proyek, tapi file-nya tidak ada di sana).
#      tools/mix.py dan tools/subtitles.py juga di-copy BILA ADA di kit;
#      keduanya dibuat di Fase 1 — kalau belum ada, setup TIDAK gagal,
#      tapi memberi PERINGATAN yang jelas (lihat bawah).
#   2. Vendor toon.ts TIDAK LAGI ditulis ke dalam kit ($KIT/vendor) — kit
#      itu read-only. Lokasi barunya, sesuai urutan pencarian:
#        a. cache:  $HOME/.cache/gimana-sih/vendor/toon.ts  (dipakai ulang
#           antar proyek, tidak perlu clone ulang),
#        b. proyek: $P/vendor/toon.ts  (salinan per proyek, hasil copy dari
#           cache / dari clone baru — inilah yang dibaca langkah strip),
#        c. fallback lama: $KIT/vendor/toon.ts — HANYA dibaca bila sudah
#           ada dari setup versi lama, dengan peringatan deprecated.
#      Kalau tidak ada di mana pun, setup clone mromidev/claude-animated-shorts
#      lalu menyimpan ke cache (a) dan menyalin ke proyek (b).
#   3. Error stripTypeScriptTypes TIDAK LAGI disembunyikan (dulu 2>/dev/null).
#      Kalau gagal, setup berhenti dengan pesan yang menjelaskan penyebabnya
#      (biasanya Node < 22.6).
#   4. Pengecekan prasyarat di awal (node, python3, ffmpeg, git) dengan
#      pesan yang jelas bila ada yang hilang.
#   5. templates/ (bila ada di kit) dan package.json kit ikut di-copy ke
#      proyek baru, supaya proyek baru langsung punya template + versi
#      dependensi yang terkunci.
#
# JUJUR SOAL JARINGAN: setup ini BUTUH internet — untuk three.js r160 dan
# untuk toon.ts (bila belum ada di cache). Klaim lama "No network is needed"
# itu salah dan sudah dihapus di SKILL-ID.md. Kabari dulu ukuran download
# sebelum menjalankan ini di koneksi berkuota.
set -euo pipefail

KIT="$(cd "$(dirname "$0")/.." && pwd)"
P="${1:?usage: bash tools/setup.sh <project_dir>}"

# Guard self-copy (Fase 0 — insiden pilot): setup TIDAK boleh dijalankan
# dengan proyek == kit itu sendiri, atau proyek DI DALAM kit. `cp -r
# "$KIT/templates/." "$P/templates/"` abort bila P == KIT ("cannot copy a
# directory into itself"), dan copy engine/ ke $P/web akan mengotori kit.
# Guard ini dicek SEBELUM prasyarat, supaya gagal cepat + jelas.
KIT_REAL="$(realpath -m "$KIT")"
P_REAL="$(realpath -m "$P")"
if [ "$P_REAL" = "$KIT_REAL" ] || [[ "$P_REAL" == "$KIT_REAL/"* ]]; then
  echo "ERROR: project_dir tidak boleh sama dengan kit, atau di dalam kit." >&2
  echo "  kit:     $KIT_REAL" >&2
  echo "  diminta: $P_REAL" >&2
  echo "  Buat proyek di luar folder kit, misalnya: bash tools/setup.sh ~/shorts/my-short" >&2
  exit 1
fi

# ---------- prasyarat ----------
missing=""
for cmd in node python3 ffmpeg git; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    missing="$missing $cmd"
    echo "ERROR: perintah '$cmd' tidak ditemukan di PATH." >&2
  fi
done
if [ -n "$missing" ]; then
  echo "ERROR: prasyarat belum terpenuhi:$missing" >&2
  echo "  Pasang dulu: Node >= 22.6, Python 3 (+ numpy), ffmpeg, git." >&2
  echo "  Playwright + Chromium: npm i -g playwright && npx playwright install chromium" >&2
  exit 1
fi
# Node >= 22.6 (dibutuhkan module.stripTypeScriptTypes). Cek eksplisit di sini
# supaya pesannya jelas — jangan tunggu gagal di langkah strip nanti.
if ! node -e "const [maj, min] = process.versions.node.split('.').map(Number); if (maj < 22 || (maj === 22 && min < 6)) { console.error('Node ' + process.versions.node + ' terlalu lama.'); process.exit(1); }"; then
  echo "ERROR: butuh Node >= 22.6 untuk stripTypeScriptTypes (versi sekarang: $(node --version))." >&2
  exit 1
fi
# numpy dibutuhkan timing.py / audio.py — peringatan saja, bukan fatal,
# supaya setup tetap bisa jalan di mesin yang belum pasang numpy.
if ! python3 -c "import numpy" >/dev/null 2>&1; then
  echo "PERINGATAN: Python numpy belum terpasang — timing.py dan audio.py akan gagal nanti."
  echo "  Pasang dengan: pip install numpy pillow"
fi

# Tahap 3 — PEMISAHAN ROMAWI:
#   - Story default kini example/editorial-test/story.js (produksi Gimana
#     Sih?), bukan contoh soldier. Contoh soldier + roman.js +
#     roman-world.js TIDAK di-copy ke proyek baru — mereka harness regresi
#     test-only (lihat example/soldier/roman-world.js).
#   - web/toon.js kini HANYA toonbase.js (Pen library mromidev, tanpa
#     roman.js). Harness soldier merakit toon.js sendiri
#     (cat toonbase.js roman.js > toon.js) di driver ujinya.
mkdir -p "$P/web/lib" "$P/work" "$P/stills" "$P/out" "$P/vendor" "$P/templates"
cp "$KIT"/engine/*.js "$KIT"/engine/index.html "$P/web/"
cp "$KIT"/example/editorial-test/story.js "$P/web/story.js"  # starting point: rewrite for the new story
cp "$KIT"/example/soldier/audio.py "$P/audio.py"            # starting point: rewrite the cue table (Tahap 3: audio.py soldier hanya titik awal)

# tools inti — wajib ada; bila salah satu hilang, cp gagal dan setup berhenti.
cp "$KIT"/tools/render.mjs "$KIT"/tools/sheet.py "$KIT"/tools/timing.py "$P/"
cp "$KIT"/tools/finish.sh "$P/"   # Fase 1: dulu file ini TIDAK ikut di-copy.
# tools Fase 1 yang masih dibuat agen lain — copy bila ada, beri peringatan bila belum ada.
for f in mix.py subtitles.py; do
  if [ -f "$KIT/tools/$f" ]; then
    cp "$KIT/tools/$f" "$P/"
    echo "disalin: tools/$f"
  else
    echo "PERINGATAN: tools/$f belum ada di kit (masih dibuat di Fase 1)."
    echo "  Proyek tetap dibuat, tapi langkah mix/subtitle belum bisa dijalankan"
    echo "  sampai $f ditambahkan — salin manual dari kit saat sudah tersedia."
  fi
done

# templates + package.json kit (bila ada) ikut ke proyek baru.
if [ -d "$KIT/templates" ]; then
  cp -r "$KIT/templates/." "$P/templates/"
  echo "disalin: templates/ ($(ls "$KIT/templates" | tr '\n' ' '))"
else
  echo "PERINGATAN: folder templates/ belum ada di kit — lewati."
fi
if [ -f "$KIT/package.json" ]; then
  cp "$KIT/package.json" "$P/package.json"
  echo "disalin: package.json (jalankan 'npm install' di proyek bila butuh Playwright/three.js lokal)"
fi
if [ -f "$KIT/.gitignore" ]; then
  cp "$KIT/.gitignore" "$P/.gitignore"
  echo "disalin: .gitignore (out/, frames/, work/, vendor/, *.wav/*.mp3 tidak masuk git)"
fi

# three.js r160 (module build). npm first, then a sparse git clone (works where only GitHub is reachable).
if [ ! -f "$P/web/lib/three.module.js" ]; then
  echo "mengunduh three.js r160 (butuh internet)..."
  ( cd /tmp && rm -rf _three && mkdir _three && cd _three && npm pack three@0.160.0 >/dev/null 2>&1 && tar xzf three-0.160.0.tgz && cp package/build/three.module.js "$P/web/lib/" ) \
  || ( cd /tmp && rm -rf _t3 && git clone -q --depth 1 --filter=blob:none --sparse --branch r160 https://github.com/mrdoob/three.js _t3 && cd _t3 && git sparse-checkout set build && cp build/three.module.js "$P/web/lib/" ) \
  || { echo "ERROR: gagal mengunduh three.js r160 (npm pack dan git clone sama-sama gagal)." >&2; echo "  Periksa koneksi internet, lalu jalankan ulang setup.sh." >&2; exit 1; }
fi

# toon base: the Pen / head / face library from mromidev/claude-animated-shorts, types stripped.
# LOKASI BARU (Fase 1): cache di $HOME, salinan per proyek di $P/vendor/.
# JANGAN tulis ke $KIT/vendor — kit itu read-only.
VENDOR_CACHE="$HOME/.cache/gimana-sih/vendor/toon.ts"
TOON_SRC=""
if [ -f "$VENDOR_CACHE" ]; then
  TOON_SRC="$VENDOR_CACHE"
  echo "toon.ts: memakai cache $VENDOR_CACHE"
elif [ -f "$KIT/vendor/toon.ts" ]; then
  TOON_SRC="$KIT/vendor/toon.ts"
  echo "PERINGATAN: memakai vendor lama di kit ($KIT/vendor/toon.ts)."
  echo "  Lokasi itu deprecated (kit seharusnya read-only) — file ini tetap dibaca"
  echo "  supaya proyek lama tidak rusak, tapi setup baru menyimpan ke cache:"
  echo "  $VENDOR_CACHE"
else
  echo "mengunduh toon.ts dari mromidev/claude-animated-shorts (butuh internet)..."
  git clone -q --depth 1 https://github.com/mromidev/claude-animated-shorts /tmp/_cas \
    || { echo "ERROR: gagal clone mromidev/claude-animated-shorts." >&2; echo "  Periksa koneksi internet, lalu jalankan ulang setup.sh." >&2; exit 1; }
  mkdir -p "$(dirname "$VENDOR_CACHE")"
  cp /tmp/_cas/templates/bridge/toon.ts "$VENDOR_CACHE"
  TOON_SRC="$VENDOR_CACHE"
  echo "toon.ts: disimpan ke cache $VENDOR_CACHE"
fi
cp "$TOON_SRC" "$P/vendor/toon.ts"
echo "toon.ts: disalin ke $P/vendor/toon.ts"

# Strip tipe TypeScript — error TIDAK disembunyikan (Fase 1: dulu 2>/dev/null).
# Path dilewatkan lewat environment supaya aman untuk path yang mengandung spasi.
if ! TOON_TS="$P/vendor/toon.ts" TOON_OUT="$P/web/toonbase.js" node -e "const m=require('node:module'),fs=require('fs');fs.writeFileSync(process.env.TOON_OUT,m.stripTypeScriptTypes(fs.readFileSync(process.env.TOON_TS,'utf8'),{mode:'transform'}))"; then
  echo "ERROR: gagal strip tipe toon.ts dengan Node $(node --version)." >&2
  echo "  module.stripTypeScriptTypes butuh Node >= 22.6." >&2
  echo "  Perbarui Node, lalu jalankan ulang setup.sh." >&2
  exit 1
fi
# Tahap 3: toon.js = Pen library SAJA (tanpa roman.js). Harness soldier
# merakit sendiri: cat web/toonbase.js web/roman.js > web/toon.js.
cp "$P/web/toonbase.js" "$P/web/toon.js"

# playwright: use a global install if there is one; otherwise WARN, don't create a dangling symlink.
if command -v npm >/dev/null 2>&1 && [ -e "$(npm root -g)/playwright" ]; then
  mkdir -p "$P/node_modules"
  ln -sf "$(npm root -g)/playwright" "$P/node_modules/playwright"
  echo "playwright: memakai instalasi global"
else
  echo "PERINGATAN: Playwright global tidak ditemukan — render.mjs belum bisa jalan."
  echo "  Pasang dengan: npm i -g playwright && npx playwright install chromium"
  echo "  atau di dalam proyek: npm install   (package.json sudah di-copy bila ada)"
fi

echo "ready: $P   (toon.js kini hanya Pen library — roman.js tidak ikut; harness soldier merakit toon.js sendiri)"
echo "langkah berikut: isi templates/naskah-gimana-sih.md -> VO ElevenLabs -> python3 timing.py voice.mp3 script.txt --out work"
