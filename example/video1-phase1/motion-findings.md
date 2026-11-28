# TEMUAN MOTION TEST — FASE 1 VIDEO 3D PERTAMA
("Gimana Sih Kalau Internet Mati Selama 7 Hari?")

**Status:** SELESAI — freeze gate LOLOS di semua jendela + keseluruhan,
gestur terbaca di semua jenis + arah. 0 putaran perbaikan diperlukan.
**Tanggal:** 28 Nov 2026 ~12:40–13:10 WIB.
**Mesin:** Node v24.22.1, 4 CPU, RAM ~8 GB, Chromium headless SwiftShader.
**Scope:** HANYA shot uji motion (180 frame) + frame kunci ink. Fase 2
TIDAK dimulai. Tanpa VO, tanpa subtitle.

---

## 1. Desain shot — `example/video1-phase1/motion-test/`

Satu shot 180 frame @30fps (6 detik), Benih melakukan 3 jenis gestur
level sistem (`engine/gestures.js`, tanpa perubahan modul) ke arah
berbeda + ambient motion kontinu pola POC 2. Target diwujudkan sebagai
marker oktahedron emas di posisi world target (alat tes saja, bukan
bagian video final).

| Segmen | Frame | Gestur | View | Ekspresi | Target world |
|---|---|---|---|---|---|
| point-kanan-atas | f0–29 | point | depan | menjelaskan | (1,6, 3,4, 0) |
| point-kiri-atas | f30–59 | point | depan | menjelaskan | (-1,6, 3,4, 0) |
| point-tengah-34 | f60–89 | point | tiga-perempat | menjelaskan | (0, 3,6, 0) |
| open-palm-kanan | f90–119 | open-palm | depan | senang | (1,6, 3,4, 0) |
| look-at-kiri-atas | f120–149 | look-at | depan | penasaran | (-1,6, 3,4, 0) |
| point-tengah-tutup | f150–179 | point | depan | senang | (0, 3,6, 0) |

Kamera pola POC 2 / gesture-test: pos (0, 2,4, 9,5), bidik (0, 1,55, 0),
fov 40 + drift multi-frekuensi. Konfigurasi hemat: ink ON + shadow 2048
+ MSAA 0 + DoF OFF (frugal = tanpa ink, shadow 1024).

**Transisi antar segmen (baru di shot ini):** sudut lengan + yaw + posisi
marker di-lerp menuju solusi solver tiap frame (faktor 0,4 → konvergen
~8 frame), supaya tidak ada pop satu frame di batas segmen. Selama hold,
sudut TERAPAK ≈ sudut solver (selisih < 0,005 rad di frame kunci).
`applyGesture` dipanggil tiap frame SETELAH kamera di-set dan setelah
reset `setView` + `setExpression` + `setPose('berdiri')` (kontrak modul);
ambient (`updateAmbient`) jalan SETELAH gestur — tilt ditambahkan (+=)
supaya tidak menimpa lean open-palm, nod kecil ditambahkan (+=) setelah
gestur karena `applyGesture` men-set `rotation.x` sendiri.

**File aplikasi** (semua baru di `example/video1-phase1/motion-test/`):

| File | Peran |
|---|---|
| `web/index.html` | Canvas #c 1080×1920 (salinan POC 2) |
| `web/main.js` | Renderer 4-pass pola POC 2 + gestur + smoothing + marker + debug (tidak pernah show) |
| `web/story.js` | 6 segmen, TOTAL 180, camAt, lightFor, nodAt |
| `web/ambient3d.js` | Salinan POC 2 TANPA lengan/nod (lengan = modul gestur) |
| `web/world3d.js` | Salinan POC 2 (import path disesuaikan, 1 level lebih dalam) |
| `web/lib/three.module.js` | Salinan POC 2, SHA1 `23f5aba7…` identik |
| `render-motion.mjs` | Driver RESUME/checkpoint pola render-poc2 + `gesture-report.json` |
| `qc-motion.py` | QC pola qc-poc2 + freeze gate PER JENDELA 2 detik + diff STREAMING (pelajaran OOM POC 3 — tidak lagi memuat semua frame float32) |

**Statistik scene** (`window.__stats`): **116 mesh, 13.520 tris**
(POC 2: 113 mesh / 13.480 tris — dalam anggaran < ~20.000 tris).

## 2. Hasil render — waktu per frame

| Varian | Frame | Mean | Median | Min | Maks | Σ render murni | Wall-clock |
|---|---|---|---|---|---|---|---|
| frugal (penuh) | 180 | 1,022 | **1,00** | 0,70 | 1,46 | 184,0 dtk | ~189 dtk (3 mnt 9 dtk) |
| ink (kunci, 6×8 frame) | 48 | ~2,04 | **2,00–2,08** | — | — | ~98 dtk | ~128 dtk (6 run incl. startup) |

180/180 frugal + 48/48 ink, 0 gagal, 0 retry, 0 page error.
Peak RSS Chrome: frugal 638,3 MB; ink 703–713 MB. Node maks 140,3 MB.
Loadavg frugal 1,67 → 4,70 (sesaat) tanpa frame gagal.

**Ekstrapolasi video penuh (median, render murni):** 40–45 dtk @30fps =
1.200–1.350 frame → frugal ~20–23 menit, ink ~41–46 menit.

## 3. QC — FREEZE GATE (dinilai pada frugal, tanpa ink) — LOLOS SEMUA

| Jendela | Frame | Mean diff | Min diff | Pasangan beku | Segmen beku terpanjang | Verdict |
|---|---|---|---|---|---|---|
| awal | f0–59 | **0,912** | 0,709 | 0 | **0 frame** | LOLOS |
| tengah | f60–119 | **1,166** | 0,826 | 0 | **0 frame** | LOLOS |
| akhir | f120–179 | **1,072** | 0,739 | 0 | **0 frame** | LOLOS |
| **keseluruhan** | f0–179 | **1,066** | 0,709 | **0/179 (0,0%)** | **0 frame** (maks 3) | **LOLOS** |

Ambang: mean ≥ 0,5, segmen beku ≤ 3 frame. Margin terkecil di jendela
awal (min 0,709 — masih 42% di atas ambang). **Tidak ada jendela yang
gagal — 0 putaran perbaikan diperlukan.** Ekor shot (f120–179, tempat
POC 3 S2 melemah) justru mean 1,072 — masalah ekor TIDAK terulang di
shot ini (ambient + transisi gestur menjaga gerakan sampai frame akhir).

Cek lain (frugal, semua LOLOS): kelengkapan 180/180; 0 frame hitam;
pita subtitle y 1440–1610 mean brightness 153,2, piksel gelap maks
0,00%; keberadaan Benih (region tengah) fraksi warna min 0,8231.
`brightness_variation` dilaporkan, tidak digate-kan (Step 0 A2).

## 4. Keterbacaan gestur — angka solver + inspeksi visual

**Angka solver** (`gesture-report.json`, 180/180 frame): semua `ok: true`,
error re-proyeksi maks **1,9e-06°** (~0 px) di semua segmen point /
open-palm — diukur ulang dari mesh lengan AKTUAL. Sudut terapan di frame
kunci (hold, sudah konvergen) ≈ sudut solver (selisih ≤ 0,001 rad):
f15 R −0,3611 (solver −0,3609); f45 L +0,3714 (+0,3706); f75 R +0,2147
(+0,2153, view 3/4, yaw terapan 0,45); f105 R −0,3716 + L +0,9999
(open-palm, dua lengan); f135 look-at yaw −0,65 (clamp batas view),
lengan di dasar; f165 R +0,2205 (+0,2205).

**Inspeksi visual (saya LIHAT sendiri — crop zoom + contact sheet,
varian ink):**

| Gestur | Frame acuan | Hasil |
|---|---|---|
| point kanan-atas | f15 ink (zoom) | Lengan kanan naik curam ke kanan-atas; sumbu lengan bila diperpanjang mengenai marker emas (bahu layar 692,1168 → ujung jari 717,1103 → marker 969,448). Terbaca menunjuk target, bukan ruang kosong. |
| point kiri-atas | f45 ink (contact sheet) | Cermin f15: lengan kiri ke kiri-atas menuju marker (layar 90,432). Terbaca. |
| point tengah, 3/4 | f75 ink (zoom) | **Regresi kasus POC 3 S2/S4 yang dulu terbalik: kini lengan kanan naik ke tengah-atas menuju marker (layar 552,370), BUKAN ke sisi berlawanan.** Wajah 3/4 utuh, identitas terjaga. Catatan: marker sebagian tertutup awan (tetap terlihat); lengan 3/4 agak foreshortening tapi arah tidak ambigu. |
| open-palm kanan | f105 ink (zoom) | Dua lengan terbuka (kanan ke marker, kiri menyambut ke kiri-atas) + senyum lebar + lidah; jelas beda dari point. Terbaca. |
| look-at kiri-atas | f135 ink (zoom) | Badan yaw ke kiri, wajah menghadap kiri-atas (arah marker, layar 94,453), lengan di sisi santai, ekspresi penasaran. Terbaca sebagai menatap, bukan menunjuk. |
| point tengah (closing) | f165 ink (contact sheet) | Lengan kanan ke tengah-atas menuju marker (layar 557,395), ekspresi senang. Terbaca. |

Benih on-model di semua frame kunci (badan tetes sage, perut krem,
tepat 2 daun + kuncup terracotta, pipi menempel siluet, outline ink
rapi). Pita subtitle bersih di semua frame yang dilihat (tanah hijau
polos). **Tidak ada garis magenta / marker amber debug di frame mana
pun** (lihat §5).

## 5. Verifikasi debug-visual MATI

- `GestureDebug.show()` TIDAK PERNAH dipanggil di shot ini (hanya
  `hide()` tiap frame); `debugVisibleAfter=false` di **180/180** laporan
  gestur frugal dan semua laporan ink.
- Verifikasi piksel independen: fraksi piksel magenta `#E0218A` (±40)
  = **0,0000 di semua 180 frame frugal + 48 frame ink** (0 piksel).

## 6. Regresi — `npm test` HIJAU

Exit 0, 8 suite, 0 gagal (dijalankan 2× independen): test-cast,
test-motion, test-audio-timing, test-gestures (45 tes), test-tts-normalize,
test-audio, test-director (28 tes), test-generate (25 tes).
`engine/benih3d.js` dan `engine/gestures.js` TIDAK disentuh; tidak ada
file POC 2/3 atau repo lain yang diubah. (Satu-satunya kemunculan kata
"FAIL" di log adalah nama tes `*_fails` yang semuanya lulus.)

## 7. Catatan untuk Fase 2 (story/animator video penuh)

1. **Pakai pola main.js shot ini** (reset → kamera → `applyGesture` →
   smoothing 0,4/frame → nod/ambient) untuk transisi gestur tanpa pop.
   Jangan sudut lengan hardcode.
2. **Regresi POC 3 §4a TERTUTUP:** point 3/4 kini mengarah benar ke
   target (f75) — solver per frame dari kamera aktif shot itu adalah
   perbaikan yang bekerja, bukan hanya di tes statis.
3. **Framing:** kamera z 9,5 dipakai di sini supaya target x ±1,6 m
   tetap di frame (setengah lebar layar di z 9,5 ≈ 1,95 m). Bila di
   Fase 2 target adalah objek hero di dalam shot (Wi-Fi/HP/peta/mesin
   QR), framing bisa lebih dekat (POC 3: z 6,9–7,6, Benih ~37% tinggi
   frame) karena posisi target mengikuti objek, bukan ±1,6 m tetap.
4. **Awan bisa menutupi marker/target sesaat** (f75) — di Fase 2,
   jaga jalur pandang Benih→objek hero bebas awan, atau terima sebagai
   gerakan latar (target tetap terbaca).
5. **QC streaming wajib dipertahankan** untuk video penuh
   (`qc-motion.py` sudah streaming; pola chunk POC 3 tidak diperlukan
   lagi bila streaming dipakai).
6. Lengan tetap pendek (0,26 m) — arah terbaca dari sumbu lengan,
   bukan ujung yang menyentuh target (catatan gesture-test §7, masih
   berlaku).

## 8. Artefak

Root kerja: `~/workspace/gimana-sih-audit/tahap3/shorts/example/video1-phase1/motion-test/`

- Laporan ini: `example/video1-phase1/motion-findings.md`
- Aplikasi: `example/video1-phase1/motion-test/web/` (index, main, story,
  ambient3d, world3d, lib/three.module.js), `render-motion.mjs`,
  `qc-motion.py`
- Frame frugal: `runs/frugal/rep1/` (180 JPG + `report.json` +
  `gesture-report.json` + `qc.json` + `contact-sheet.jpg` +
  `keyframes-crop.jpg`)
- Frame ink kunci: `runs/ink/keyframes/` (48 JPG: 6×8 frame berakhir di
  f15/f45/f75/f105/f135/f165 + `gesture-report-f<kf>.json` per kunci +
  `keyframes-crop.jpg` + `zoom-f*.jpg`)
- Log regresi: `/tmp/motion-npm-test.log`

## 9. Batasan

- Shot uji 6 detik, 1 scene, tanpa VO/subtitle (sesuai workflow:
  VO + subtitle oleh Ageel). Freeze gate diukur pada frugal; ink hanya
  keyframe (bukan gate).
- Marker emas adalah alat tes — bukan bagian video final Fase 2.
- Semua angka berlaku di VM ini (SwiftShader CPU, 4 CPU, ~8 GB RAM).
- Fase 2 TIDAK dimulai. Tidak ada push/branch; tidak ada file repo di
  luar `example/video1-phase1/motion-test/` yang diubah.
