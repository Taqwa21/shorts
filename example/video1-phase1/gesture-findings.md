# TEMUAN GESTUR LEVEL SISTEM — FASE 1 VIDEO 3D PERTAMA
("Gimana Sih Kalau Internet Mati Selama 7 Hari?")

**Status:** SELESAI + terverifikasi (angka + inspeksi visual frame).
**Tanggal:** 28 Nov 2026 ~12:10-12:40 WIB.
**Mesin:** Node v24.22.1, 4 CPU, RAM ~8 GB, Chromium headless SwiftShader.
**Scope:** HANYA gestur level sistem + tes 3 arah. Fase 2 (animasi video penuh)
TIDAK dimulai. Tanpa VO, tanpa subtitle.

---

## 1. Akar bug (yang diperbaiki)

Pose `menunjuk` lama (`benih3d.js` `setPose('menunjuk')`, lengan kanan
-1,05 rad) di-set di ruang pose LOKAL tanpa tahu di mana target sebenarnya
di layar. Di POC 2 pose itu terbaca "menunjuk kanan-atas"; di POC 3 S2/S4
orientasi grup/kamera berbeda sehingga lengan yang sama tampak mengarah ke
KIRI-ATAS padahal diagram (prisma/spektrum) ada di KANAN-ATAS
(poc3-report.md §4a, dikonfirmasi di f0326). Di POC 2 pose yang sama juga
terbaca "lebih horizontal daripada kanan-atas" (poc2-report.md §6).

## 2. Desain solusi — `engine/gestures.js` (baru, 400+ baris)

Model kanonis `engine/benih3d.js` TIDAK diubah (API `buildBenih` /
`setExpression` / `setPose` / `setView` tetap jalan; `setPose('menunjuk')`
lama tetap -1,05 rad untuk kompatibilitas). Modul baru hanya memanggil API
publik `setArmAngle` + membaca `userData.benih` / `userData.parts`.
THREE diteruskan sebagai argumen (pola `buildBenih(THREE, spec)`).

**Algoritma `solvePointAim` (per gestur menunjuk):**
1. Proyeksikan target (posisi WORLD) ke screen (piksel).
2. Konversi balik ke world-space: titik T' pada sinar kamera yang melewati
   target, pada kedalaman bahu (jarak bahu sepanjang arah pandang kamera).
   T' memproyeksikan ke titik layar YANG SAMA dengan target, jadi arah
   bahu -> T' adalah arah world yang sinar layarnya tepat ke target.
3. Konversi arah itu ke koordinat LOKAL grup Benih (invers kuaternion world),
   proyeksikan ke bidang XY lokal (satu-satunya bidang yang dicapai
   `rotation.z` via `setArmAngle`) -> sudut analitik
   `a = atan2(-nx, ny)`.
4. Refine: pencarian lokal 1D (±0,6 rad, langkah 0,004 + golden-section)
   yang meminimalkan error sudut LAYAR (dihitung ulang lewat proyeksi
   ujung jari); bila error masih > 0,5°, pindai satu putaran penuh.
5. Validasi `validateAim`: terapkan sudut ke mesh lengan AKTUAL, ukur ulang
   dari ujung jari hasil render — error sudut (derajat) + error piksel
   (jarak tegak lurus target ke garis sinar) + jarak sepanjang sinar
   (harus positif).

**API:**
```js
applyGesture(THREE, benih, camera, {
  type: 'point' | 'open-palm' | 'look-at',
  target: new THREE.Vector3(x, y, z), // posisi WORLD target — wajib
  side: 'R' | 'L',                    // lengan penunjuk (default 'R')
  width: 1080, height: 1920,          // ukuran layar px
})
// -> laporan JSON: { type, side, angle (rad), errorDeg, errorPx,
//    errorPxAlong, planeLoss, yawApplied, shoulderScreen,
//    fingertipScreen, targetScreen, ... }
```
- **point** — satu lengan terentang ke target (solver); lengan satunya
  santai; badan ikut menghadap target sedikit (yaw maks ±0,15 rad dari view
  story).
- **open-palm** — lengan penunjuk tetap mengarah ke target (solver yang
  sama); lengan satunya ikut terangkat menyambut (cermin ±1,0 rad) + lean
  badan kecil (0,04 rad) ke arah target. Pembeda dari point: dua lengan
  terbuka, bukan satu. (Lengan kapsul tanpa telapak — tidak ada mesh
  telapak; perbedaan diwujudkan lewat konfigurasi lengan.)
- **look-at** — lengan santai (posisi dasar berdiri); yaw grup PENUH ke
  target (dibatasi ±0,65 rad supaya tetap di keluarga view depan/3/4) +
  sedikit lean ke belakang bila target tinggi di layar. Benih tidak punya
  kepala terpisah, jadi tatapan diwujudkan lewat yaw badan.
- Story MEMILIH gestur per shot — modul tidak memaksa menunjuk di tiap shot.
- Kontrak pemakaian (penting untuk Fase 2): tiap frame, pemanggil WAJIB
  memanggil `setView` + `setExpression` + `setPose('berdiri')` SEBELUM
  `applyGesture` (reset), dan kamera harus sudah di-set SEBELUM
  `applyGesture` (solver butuh matriks kamera final). Target di luar depan
  kamera / menumpuk bahu di layar -> laporan `ok: false` (lengan tetap di
  posisi dasar; story bisa memilih gestur lain).

**Debug visual — `GestureDebug` (dev only, default MATI):**
garis silinder magenta dari ujung jari ke target + marker oktahedron amber
di target. `show()` eksplisit untuk menampilkan; `hide()` / tidak pernah
`show()` = tidak tampil. Mesh memakai `userData.ndSkip = true` supaya pass
normal+depth (ink/DoF) TIDAK menggambarnya — debug tidak mencemari pass ink
maupun frame final. Konfigurasi render FINAL harus debug OFF (lihat §4).

**Batasan yang didokumentasikan di modul:** lengan hanya berotasi di bidang
XY lokal grup; bila target jauh dari bidang itu, solver memproyeksikan arah
lalu me-refine; sisa error dilaporkan di `planeLoss` + `errorDeg`. View
samping tetap DILARANG (keputusan POC 2 B1).

## 3. Aplikasi tes — `example/video1-phase1/gesture-test/`

| File | Peran |
|---|---|
| `web/index.html` | Canvas #c 1080x1920 (salinan POC 2) |
| `web/main.js` | Renderer 4-pass pola POC 2 (ink ON, shadow 2048, MSAA 0, DoF OFF) + gestur + marker target + debug |
| `web/story.js` | 9 frame statis (lihat §4) |
| `web/world3d.js` | Environment POC 2 (salinan, tanpa perubahan) |
| `web/lib/three.module.js` | Salinan POC 2, SHA1 `23f5aba7…` identik |
| `render-gesture.mjs` | Driver: 9 frame + `gesture-report.json` |
| `qc-gesture.py` | QC: kelengkapan, pita subtitle, laporan solver, debug on/off |

Target diwujudkan sebagai marker oktahedron emas di posisi world target,
supaya arah menunjuk bisa dibaca langsung dari frame. Kamera statis
(0, 2,4, 9,5), bidik (0, 1,55, 0), fov 40 — sama semua frame supaya arah
hanya dipengaruhi gestur. Scene: 82 mesh / 11.568 tris.
Render varian ink: 9/9 frame, 0 gagal, wall 36,5 dtk (frame pertama 6,55 dtk
warmup; sisanya 2,69-4,38 dtk/frame).

## 4. Hasil tes per arah (angka + frame)

Target: kanan-atas (1,6, 3,4, 0) -> layar (990, 441); kiri-atas
(-1,6, 3,4, 0) -> layar (90, 441); tengah (0, 3,6, 0) -> layar (540, 384).
Semua error diukur ulang dari mesh lengan AKTUAL (`validateAim`).

| Frame | Shot | Sudut lengan | Error sudut | Error piksel | Sepanjang sinar | Verifikasi visual |
|---|---|---|---|---|---|---|
| f0000 | point kanan-atas, depan, R | -0,3689 rad | 0,0000012° | 0,00001 px | 782,2 px | Lengan kanan naik curam ke kanan-atas; sumbu lengan bila diperpanjang mengenai marker emas (crop diperbesar dibaca) |
| f0001 | point kiri-atas, depan, L | +0,3689 rad | 0,0000009° | 0,00001 px | 782,2 px | Cermin f0000: lengan kiri ke kiri-atas, mengenai marker |
| f0002 | point tengah, depan, R | +0,2183 rad | 0° | 0,00001 px | 810,2 px | Lengan kanan menyilang sedikit ke kiri menuju target tengah-atas (wajar: bahu kanan di x +0,63 m, target di x 0) |
| f0003 | = f0000, debug ON | -0,3689 rad | 0,0000012° | 0,00001 px | 782,2 px | Garis magenta dari ujung jari TEPAT ke marker emas (lihat frame) |
| f0004 | = f0001, debug ON | +0,3689 rad | 0,0000009° | 0,00001 px | 782,2 px | Garis magenta ke marker kiri-atas |
| f0005 | = f0002, debug ON | +0,2183 rad | 0° | 0,00001 px | 810,2 px | Garis magenta ke marker tengah |
| f0006 | open-palm kanan-atas, depan, R | -0,3689 rad | 0,0000012° | 0,00001 px | 782,2 px | Dua lengan terbuka (kanan ke target, kiri menyambut ke kiri-atas); terbaca beda dari point |
| f0007 | look-at kiri-atas, depan | — (lengan santai) | — | — | — | Badan yaw -0,65 rad ke kiri, wajah menghadap target kiri-atas, lengan di sisi; terbaca sebagai menatap, bukan menunjuk |
| f0008 | point kanan-atas, TIGA-PEREMPAT, R | -0,5413 rad | 0,0000009° | 0,00001 px | 784,5 px | **Regresi konfigurasi POC 3 S2/S4 yang dulu terbalik: kini lengan kanan naik curam ke kanan-atas menuju marker; wajah 3/4 utuh, identitas terjaga.** Sudut solver (-0,54) JAUH dari -1,05 rad lama yang terbalik. `planeLoss` 0,18 (terbesar — bidang lengan 3/4 paling miring terhadap layar) tapi error layar tetap ~0 |

Catatan angka:
- `planeLoss` (komponen arah yang hilang saat proyeksi ke bidang XY lokal):
  depan 0,03 / tengah 0,09 / tiga-perempat 0,18 — refine 1D menutup sisanya
  sampai error layar ~0 di semua kasus.
- `yawApplied`: point/open-palm +0,15 rad (kanan) / -0,15 rad (kiri) —
  badan sedikit menghadap target; tengah 0; look-at -0,65 rad (clamp di
  batas view; yaw mentah ke target -1,57 rad).
- Panjang sinar bahu->ujung-jari di layar: 67-71 px (lengan pendek 0,26 m)
  — arah terbaca dari sumbu lengan, bukan dari ujung yang menyentuh target.
- Pita subtitle y 1440-1610: BERSIH di semua 9 frame (QC: mean terang,
  piksel gelap < 1% — tanah hijau polos, seperti POC 2).

## 5. Verifikasi debug-visual on/off

- `qc-gesture.py`: SEMUA LOLOS — frame debug-on (f0003-0005)
  `debugVisibleAfter=true`, frame debug-off (f0000-0002, f0006-0008)
  `debugVisibleAfter=false`; tidak ada garis magenta di frame debug-off
  (dicek visual: f0000/f0006 bersih, f0003 bergaris magenta).
- Unit test (`tests/test-gestures.mjs`): debug default SEMBUNYI, `show()`
  -> tampil, `hide()` -> sembunyi, `show()` titik sama -> tetap sembunyi,
  line + marker `ndSkip=true`.
- Frame final (debug OFF) identik bersih: bandingkan f0000 vs f0003 —
  satu-satunya perbedaan adalah garis debug.

## 6. Regresi

- `npm test` — HIJAU, exit 0 (8 suite): test-cast 44, test-motion 74,
  test-audio-timing 23, **test-gestures 45 (baru)**, test-tts-normalize 37,
  test-audio 46, test-director OK, test-generate OK. 0 gagal.
- `tests/test-gestures.mjs` (baru, 45 tes): solver 3 arah + 3/4, determinisme
  (dua kali = sudut sama), negatif (target di belakang kamera -> ok=false;
  gestur tak dikenal / tanpa target -> throw), 3 jenis gestur, debug,
  API model kanonis utuh (`setPose('menunjuk')` lama tetap -1,05 rad,
  `setView('tiga-perempat')` tetap 0,6 rad).
- Smoke POC 2: `render-poc2.mjs frugal /tmp/poc2-regress 1 0` — 1 frame
  dirender, 0 gagal (f0000.jpg 85.144 byte, 113 mesh / 13.480 tris),
  peak RSS Chrome 607,7 MB. Aplikasi shot POC 2 tetap load/render.
- `engine/benih3d.js` TIDAK disentuh (tidak ada perubahan file).
  `package.json` hanya + `node tests/test-gestures.mjs` di skrip `test`.
- Bug build yang ditemukan + diperbaiki saat tes: `gesture-test` satu level
  lebih dalam dari `poc2-shot`, jadi import `../../../engine/` 404 —
  diperbaiki ke `../../../../engine/` di `web/main.js` + `web/world3d.js`
  (render pertama gagal timeout 180 dtk karena ini; setelah perbaikan
  9/9 frame jalan).

## 7. Catatan untuk Fase 2 (story/animator video penuh)

1. Pakai `applyGesture()` per shot, JANGAN sudut lengan hardcode.
   Contoh pemakaian ada di `web/main.js` tes ini (reset -> kamera ->
   `applyGesture` -> render).
2. Pilih gestur per shot sesuai naskah: `point` untuk menunjuk diagram/
   objek (Hook Wi-Fi, Hari 1 HP, Hari 2 peta, Hari 4 mesin QR);
   `open-palm` untuk mempersembahkan/menyambut (Hari 7 pasar, CTA);
   `look-at` untuk reaksi menatap tanpa menunjuk. Jangan paksa menunjuk
   di tiap shot.
3. Target gestur = posisi world objek yang ditunjuk di shot itu (diagram /
   objek hero) — solver menghitung sisanya dari kamera aktif shot itu.
   Bila kamera bergerak antar frame, panggil `applyGesture` tiap frame
   (sudut dihitung ulang dari matriks kamera saat itu).
4. Debug visual HARUS OFF di konfigurasi render final (default sudah OFF;
   jangan panggil `show()` di story produksi).
5. Sisa keterbatasan (bukan blocker): lengan pendek (0,26 m) — arah terbaca
   dari sumbu lengan; untuk target yang sangat jauh di layar, pertimbangkan
   framing lebih dekat atau objek hero lebih besar supaya gestur makin
   terbaca. `look-at` yaw mentah bisa melebihi batas view (di-clamp ±0,65
   rad) — untuk target di sisi ekstrem, badan hanya menghadap sebagian;
   itu disengaja (menjaga view depan/3/4).

## 8. Artefak

Root kerja: `~/workspace/gimana-sih-audit/tahap3/shorts/`

- Modul: `engine/gestures.js`
- Tes unit: `tests/test-gestures.mjs` (45 tes) + `package.json` (skrip test)
- Aplikasi tes: `example/video1-phase1/gesture-test/` (web/, render-gesture.mjs,
  qc-gesture.py, laporan ini)
- Frame: `example/video1-phase1/gesture-test/runs/ink/rep1/`
  (f0000.jpg..f0008.jpg + `report.json` + `gesture-report.json`)
- Laporan ini: `example/video1-phase1/gesture-findings.md`

## 9. Batasan

- Tes statis (9 frame, tanpa animasi/VO/subtitle) by design: yang diuji
  arah gestur, bukan freeze gate (itu urusan shot beranimasi Fase 2).
- Semua angka berlaku di VM ini (SwiftShader CPU, 4 CPU, ~8 GB RAM).
- Fase 2 TIDAK dimulai. Tidak ada push/branch; `engine/benih3d.js` dan
  file POC 2/3 tidak diubah.
