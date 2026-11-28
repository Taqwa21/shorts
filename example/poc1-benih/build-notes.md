# POC 1 — BUILD NOTES (agen BUILD, 28 Nov 2026)

Catatan build untuk koordinator + agen RENDER+QC. BUKAN laporan akhir
(poc1-report.md ditulis koordinator). Semua path relatif ke repo kanonis
`~/workspace/gimana-sih-audit/tahap3/shorts` (BUKAN git repo).

## 1. File yang dibuat/diubah

| File | Baris | Peran |
|---|---|---|
| `engine/benih3d.js` | 535 | BARU (kanonis) — model Benih 3D final |
| `example/poc1-benih/web/index.html` | 4 | Canvas #c 1080×1920, module main.js |
| `example/poc1-benih/web/main.js` | 228 | Renderer POC 1 (ink default, DoF diperbaiki) |
| `example/poc1-benih/web/story.js` | ~70 | 20 shot LITERAL + kamera + cahaya |
| `example/poc1-benih/web/world3d.js` | 84 | Environment sederhana (tanpa pohon tepi) |
| `example/poc1-benih/web/lib/three.module.js` | — | Salinan Step 0, SHA1 `23f5aba79baef5db5b39183bcc5b8eb87d9a5d54` (identik, download 0 MB) |
| `example/poc1-benih/render-poc1.mjs` | 207 | Driver render per shot (serve repo root) |
| `example/poc1-benih/make-sheets.py` | 158 | 3 lembar perbandingan (PIL) |
| `example/poc1-benih/qc-poc1.py` | 199 | QC shot statis (tanpa freeze gate) |
| `example/poc1-benih/build-notes.md` | — | File ini |

TIDAK ada file lain yang diubah. File Step 0 / pilot / TEST 1 / TEST 2
tidak disentuh (hanya dibaca + three.module.js disalin).

## 2. Keputusan desain — model Benih (`engine/benih3d.js`)

- **Proporsi chibi (koreksi Ageel):** default `bodyH = 1.4u`, varian 2.0
  (baseline Step 0) + 1.6 didukung. Matematika sesuai tugas:
  `botY = 0,25u`, `topY = botY + bodyH`, lebar `r = 0,75u` TETAP
  (badan lebih pendek = tetes lebih bulat/gemuk, bukan diperkecil seragam).
  Profil bezier SAMA STRUKTURNYA seperti Step 0, diparameterisasi
  `topY/botY/H`. Wajah: `cy = topY − 0,62u`, `eyeDX = 0,27u`,
  `eyeR = 0,15u`, `mouthY = topY − 1,02u`. Perut:
  `y = botY + 0,175·bodyH`, `scale.y = 0,125·bodyH`. Lengan:
  `y = botY + 0,425·bodyH`. Tunas: batang 0,42u dari topY, daun di
  `topY + 0,32u`, kuncup di `topY + 0,02u`. Kaki di `y ≈ 0,07u`.
- **Posisi z dari profil aktual (bukan hardcode):** fungsi `radiusAt()`
  menginterpolasi radius profil tetes pada ketinggian y masing-masing,
  lalu tambah offset kecil (mata +0,02; pipi +0,005; mulut +0,005;
  perut pusat = radius − 0,06; hidung +0,005). Terverifikasi visual di
  smoke frame: mata/pipi/mulut menempel, tidak tenggelam/melayang.
- **Perbaikan mulut (cacat Step 0: "dua goresan kecil"):** senyum torus
  BESAR — radius 0,17u, tube 0,032u (~2× Step 0: 0,08u/0,016u) + lidah
  terracotta; grup mulut dimiringkan `rotation.x = −0,10` mengikuti
  lengkung badan. Di smoke frame senyum terbaca jelas sebagai senyum.
  Mulut senyum sempat menimpa tepi atas perut krem — terbaca baik,
  bukan cacat (mulut di depan perut, z lebih besar).
- **Alis (BARU — Step 0 tidak punya):** busur torus tipis
  (r 0,11u, tube 0,02u, arc 135°) di `browY = cy + 1,7·eyeR`;
  diangkat/dimiringkan per ekspresi via `setExpression`. Senang
  menyembunyikan alis (sesuai cast.js — senang = mata ∩ tanpa alis).
- **Ekspresi (5):** senang (mata ∩ + senyum + lidah, pipi 0,85),
  penasaran (mata ×1,15, pupil naik +0,25·eyeR, alis kiri terangkat,
  mulut "o" kecil), berpikir (mata ×1,12 vertikal, pupil naik
  +0,55·eyeR, alis asimetris, mulut garis datar, tunas droop 14°),
  terkejut (mata ×1,3, pupil relatif kecil, alis terangkat dua-duanya,
  mulut "o" besar + sparkle), menjelaskan (alis sedikit terangkat,
  mulut oval + lidah). Mekanisme §7.4: 3 mesh mulut dalam satu grup
  (senyum torus / "o" bola pipih / datar box tipis) yang di-toggle.
  KOREKSI TANDA: pupil "naik" = +y di 3D (di kanvas 2D cast.js naik =
  −y); sudah diperbaiki dari draf awal.
- **Tunas dalam sprout group** berporos di pangkal batang (topY)
  supaya droop berpikir 14° memutar batang + 2 daun + kuncup sekaligus.
- **View samping — hidung + mata jauh:** `setView('samping')` =
  `rotation.y = π/2` + `nose.visible = true` + `eyeR.visible = false`.
  Setelah rotasi +90°, eyeR jatuh di sisi jauh kamera (world z negatif)
  sehingga itulah "mata jauh" yang disembunyikan; hidung (di tepi depan
  badan, z = radius + 0,005, x = 0) menonjol ke +x melewati siluet.
  3/4 = `rotation.y = +0,6` rad (~35°, wajah menghadap kanan).
- **Keterbatasan yang didokumentasikan (bukan bug):** badan LatheGeometry
  simetris radial — profil samping TIDAK memakai bentuk asimetris
  `teardropProfilePath` cast.js (depan membulat, belakang datar, ujung
  condong). View dicapai murni lewat rotasi grup (sesuai assessment
  §7.4). Bila Ageel menilai profil samping kurang terbaca, perlu
  pemodelan badan asimetris terpisah — di luar lingkup POC 1.
- **Pose via `setPose`:** berdiri (restore transform dasar); menunjuk
  (lengan kanan posisi 0,88u / armY+0,28u, `rotation.z = −1,05` —
  diagonal ke atas); melayang (kaki +0,14u, lengan ±0,86u /
  armY+0,22u, `rotation.z = ±1,05` ke luar-atas). Transform dasar
  disimpan di `userData.benih.base` dan di-restore tiap `setPose`.
- **API:** `buildBenih(THREE, spec)` dengan
  `spec = { bodyH, bodyW, expression, pose, view }`;
  ekspor `BENIH_COLORS`, `BENIH_EXPRESSIONS`, `BENIH_POSES`,
  `BENIH_VIEWS`, `setExpression(group, name)`, `setPose(group, name)`,
  `setView(group, name)` (bonus, untuk animator).
  `g.userData.parts` berisi 19 bagian bernama (termasuk `browL`,
  `browR`, `nose`, `sparkle` — tambahan dari kontrak Step 0).
- **Statistik scene (varian ink):** 45 mesh, 10.348 tris — dalam anggaran
  assessment (< ~20.000 tris, < ~60 mesh).

## 3. Perubahan DoF (`web/main.js`) — baris yang diubah

Bug Step 0 (`web/main.js` Step 0, `renderFrame`): pass B (normal+depth
ke `rtNd`) hanya di dalam `if (V.ink)`. Pada varian dof (ink OFF), `rtNd`
tidak pernah ditulis → shader DoF membaca depth 0 → blur SERAGAM.

Perbaikan di `example/poc1-benih/web/main.js`, fungsi `renderFrame`:
```js
const needNd = V.ink || V.dof;   // BARU: pass B jalan bila ink ATAU dof
if (needNd) { /* pass B: swapForNd(true) -> render ke rtNd -> swapForNd(false) */ }
if (V.ink) { /* pass C: ink + grade; dofU.src = rtInk */ }
else { dofU.src.value = rtColor.texture; }
dofU.focus.value = 9.5; // UBAH dari 8.2: jarak kamera ke Benih (kamera z 9,5)
```
Struktur pass B/C selebihnya verbatim Step 0. Varian: `ink` (default
hemat: ink ON, shadow 2048, MSAA 0, DoF OFF), `frugal` (tanpa ink),
`dof` (DoF ON, ink OFF — kasus uji perbaikan ini), `full` (ink + DoF).
**Verifikasi DoF selektif BELUM dilakukan** (butuh render varian dof +
bandingkan ketajaman Benih vs latar) — tugas agen RENDER+QC.

## 4. Aplikasi POC 1 — hal yang harus diketahui agen RENDER+QC

- **Render STATIS:** tiap shot = 1 frame (`f = 0`); tanpa ambient —
  mata terbuka (tanpa blink), tanpa bob/tilt/sway/drift kamera. Alasan:
  POC 1 menilai bentuk/proporsi/ekspresi/pose, bukan gerakan.
  Gerakan kontinu baru diuji di POC 2. Frame yang sama di-render ulang
  harus identik (deterministik).
- **Kamera tetap semua shot:** pos `[0, 2.4, 9.5]`, bidik `[0, 1.55, 0]`,
  fov 40. Kaki Benih jatuh di layar y ≈ 1390 (di atas pita subtitle
  1440 — terverifikasi di smoke frame: pita mean 149,45, piksel gelap
  0%). Puncak Benih bodyH 2.0 di y ≈ 740.
- **Environment disederhanakan:** tanah + 2 bukit jauh + 2 semak kecil
  jauh + 2 batu kecil + 3 awan tinggi. TIDAK ADA pohon besar di tepi
  frame (temuan QC Step 0). Bukit kiri/kanan masih masuk tepi frame
  sebagai latar jauh — itu latar, bukan properti dominan.
- **Driver render:** `node example/poc1-benih/render-poc1.mjs [variant]
  <outdir> [shotId ...]` — default variant `ink`, tanpa shotId =
  semua 20 shot. Me-serve REPO ROOT (bukan web/) supaya import
  `../../../engine/benih3d.js` lolos guard 403. Satu sesi browser
  untuk semua shot (`window.setShot(id)` tanpa reload). RESUME:
  JPG yang sudah ada dilewati; `report.json` dimuat/dilanjutkan.
  Perintah smoke test (1 shot):
  `node example/poc1-benih/render-poc1.mjs ink /tmp/poc1-smoke
  prop-h14-depan-senang-berdiri` → 1,85 dtk/shot, peak RSS 678 MB.
- **QC:** `python3 example/poc1-benih/qc-poc1.py <frames-dir> <out-qc.json>`
  — cek kelengkapan (20 shot, daftar dari `web/story.js`), frame hitam,
  pita subtitle, keberadaan Benih (fraksi piksel palet Benih di region
  tengah x 340–740 / y 500–1400 ≥ 2%). **TIDAK ADA freeze gate**
  (dicatat eksplisit `pass: null` — POC statis, 1 frame/shot).
  Perhatian: `story.js` sengaja ditulis LITERAL (20 entri eksplisit)
  supaya regex QC menemukan semua id; jangan ubah ke generator
  template-literal tanpa menyesuaikan QC.
- **Lembar perbandingan:** `python3 example/poc1-benih/make-sheets.py
  <frames-dir> <out-dir>` → `proportion-comparison.jpg`
  (baseline Step 0 `runs/frugal/rep1/f0015.jpg` vs 1.6 vs 1.4),
  `views-expressions.jpg` (grid 3 view × 5 ekspresi),
  `poses.jpg` (berdiri vs menunjuk vs melayang). CATATAN: baseline
  Step 0 memakai scene + kamera Step 0 (z 8,2, bidik y 1,25) — lembar
  proporsi menilai PROPORSI Benih, bukan posisi absolut di frame.
  Frame hilang digambar kotak merah + exit 1.
- **Yang BELUM diverifikasi agen BUILD (tugas RENDER+QC):** (1) render
  ke-20 shot + QC penuh; (2) verifikasi visual tiap ekspresi/pose/view
  (agen BUILD hanya melihat 1 frame smoke: 1.4-depan-senang-berdiri —
  senyum/alis/pipi/tunas terbaca baik); (3) verifikasi DoF selektif
  varian `dof` (Benih tajam, latar blur); (4) 3 lembar perbandingan.
  Cek jalur kode 20/20 `setShot` + `renderFrame(0)` SUDAH dilakukan
  agen BUILD (skrip sementara di /tmp, 0 page error) — yang belum
  adalah penilaian VISUAL tiap varian.
- **Jangan render paralel** dengan pekerjaan berat lain (Step 0:
  loadavg sempat menyentuh ~4). Estimasi: ~1,85 dtk/shot varian ink
  → 20 shot ≈ 40 dtk + warmup/startup.
