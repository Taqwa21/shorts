# Demo FASE 1 — TEST 1 (benchmark pesawat)

Demo smoke TEST 1 (audit §9): judul sama dengan pilot —
"Kenapa Pesawat Bisa Terbang Padahal Berat Banget?" — dengan engine
FASE 1 (16 komposisi, kamera + transisi baru, partikel, Benih aktif).

Bukan video penuh: 6 shot, **405 frame @30fps (13,5 dtk)**, durasi
per shot fixed (tanpa VO/audio). Fakta hanya dari
`example/pilot-pesawat/fakta.json` + `naskah.json`.

## Shot

| Shot | Frame | Komposisi | Kamera | Transisi | Benih | Isi |
|---|---|---|---|---|---|---|
| 1 hook | 0–59 | fullscreen | dollyWide | cut | cameo 'terkejut' | 747 besar + airflow, "400 ton bisa terbang?" |
| 2 setup | 60–119 | closeup (airfoil + airflow) | push | morph | cameo 'penasaran', menunjuk | Sayap membelah udara jadi dua aliran |
| 3 tekanan | 120–194 | split (atas/bawah sayap) | pan | overlap | — | Udara atas cepat/tekanan turun vs bawah tinggi |
| 4 skala | 195–269 | scale | settle | wipe | pembanding ke-3 | 747 vs gajah vs Benih (data default visualizer) |
| 5 kecepatan | 270–344 | environmental (runway + speedometer) | tracking | expand | cameo 'khawatir' + nod | 2x cepat → 4x gaya angkat, 300 km/jam |
| 6 closing | 345–404 | wide ("MELAYANG") | reframe | overlap | kecil menonton | 400 ton pun melayang |

6 komposisi berbeda, kartu 'card' 0x, tidak ada komposisi berulang.
Kamera baru di 5 shot, transisi baru di 4 pergantian (morph, overlap
2x, expand). Partikel airflow di shot 1 (bawaan fullscreen) dan shot 2
(`S.airflow`, opt-in baru di `drawCloseup`).

## Cara render (smoke)

Dari folder kit (`tahap3/shorts`), siapkan web demo di luar kit:

```bash
D=~/workspace/gimana-sih-audit/tahap3/fase1-work
mkdir -p $D/web/lib
cp engine/*.js engine/index.html $D/web/
cp ~/workspace/gimana-sih-audit/pilot-pesawat/build/proj/web/lib/three.module.js $D/web/lib/
cp ~/workspace/gimana-sih-audit/pilot-pesawat/build/proj/web/toonbase.js $D/web/toon.js
cp example/fase1-demo/story.js $D/web/story.js
WEB=$D/web node tools/render.mjs $D/frames-demo "0,30,59,60,90,119,120,157,194,195,232,269,270,307,344,345,375,404"
```

18 frame sampel (awal/tengah/akhir tiap shot + frame transisi).
Lalu QC zona subtitle + cek visual tiap frame (lihat laporan FASE 1-E).

## Catatan

- Shot scale memakai data default `ScaleComparison` (tinggi 747 19 m /
  gajah 3 m / Benih 1 m) — sengaja TIDAK mengarang bobot per gajah;
  satu-satunya angka bobot di demo adalah 400 ton (F1, terverifikasi).
- `cameoOpts` (shot 5: nod) memakai follow-up FASE 1-E di
  `engine/cast.js` (`placeCameo` meneruskan nod/wave/react/talkLevel/
  squash/swayAmp) + `engine/compositions.js` (`S.cameoOpts`).
- Transisi morph/expand diterapkan sebagai skala aktor di `actorsAt`
  (morph 0.94→1, expand 0.6→1 selama 12 frame); overlap merender dua
  aktor (kartu lama di belakang: alpha + clip keluar dari kiri).
  Expand memakai kompensasi pivot (`y = 3.278 − 1.06875·s`) supaya
  kartu membesar dari tengah, bukan tumbuh ke bawah.

## Perbaikan dari smoke render (FASE 1-E)

1. `compositions.js` fullscreen: awan menutupi judul kecil ("terbang?")
   → awan dipindah; key digeser y 300→325 karena awan sempat menutupi
   baris pertama key.
2. `compositions.js` cameo: fade-in dimajukan `(p−0.2)/0.3` (dulu
   `(p−0.5)/0.25`) — Benih sempat hantu (alpha ~0,16) di tengah shot
   pendek.
3. `visualizers.js` ScaleComparison: label pesawat digeser +16→+32 —
   mesin (nacelle) `drawPlaneSide` menjulur ~0,09·ph ke bawah region
   dan menimpa label "BOEING 747".
4. `shot-motion.js` reframe dikalibrasi (z 9.0→9.2, look 3.0→3.14,
   fov 38→39) — amplitudo lama memotong header di akhir shot.
5. `shot-motion.js` push dikalibrasi (z 8.8→9.2, look 3.0→3.12,
   fov 38→39; `tests/test-motion.mjs` ikut diperbarui) — amplitudo
   lama memotong header + membelah Benih di tepi kanan.

## Keterbatasan yang diketahui

- ~~Selama ~8 frame entrance expand (shot 5), teks footer kecil
  ("GIMANA SIH? • EP. 01") melintas zona subtitle (maks 0,8% piksel
  zona, f0272/f0275) — teks terang kecil, subtitle tetap terbaca.
  Menghilangkannya butuh pivot skala di `main.js` (di luar mandat
  Fase 1-E); dicatat untuk Fase 2/3.~~
  DIPERBAIKI FASE 3: footer expand disembunyikan selama entrance
  (overpaint warna latar via `maskFooter` + `expandFooterAlpha` di
  `engine/shot-motion.js`, diterapkan di `story.js` + bucket key
  `-ff`) lalu fade-in 6 frame. Investigasi Fase 3 membuktikan TIDAK
  ADA pivot yang bisa menghindarinya (jendela desain di zona selama
  entrance selalu lebih lebar dari pita kosong 833-956) — pivot bawah
  malah lebih buruk (17,3% di f0270). Verifikasi smoke ulang f0270-
  f0281: zona subtitle 0,0000% piksel asing di semua frame entrance.
- Gajah di shot scale memang mungil (19 m vs 3 m) — zoom panel x7
  hanya muncul untuk Benih (objek <16 px); gajah 22 px tanpa panel.

