# POC 1 — RENDER FINDINGS (agen RENDER + QC, 28 Nov 2026)

Temuan mentah render + QC POC 1 (Benih 3D final, 20 shot statis).
Bukan laporan akhir — `poc1-report.md` ditulis koordinator.
Semua path relatif ke repo kanonis `~/workspace/gimana-sih-audit/tahap3/shorts`
(BUKAN git repo; tidak ada git init/commit/push/branch yang dilakukan).
Tidak ada file di luar `example/poc1-benih/` yang diubah; `engine/benih3d.js`
TIDAK diubah (temuan di bawah adalah catatan desain, bukan perbaikan kode).

## 1. Ringkasan run

| Item | Hasil |
|---|---|
| Shot dirender (varian `ink`) | 20/20, 0 gagal, 0 retry |
| Waktu render per shot | median 1,78 dtk; min 1,66; maks 1,89; total 35,57 dtk |
| Wall-clock run ink (termasuk warmup + startup browser) | 38,5 dtk (01:30:25 → 01:31:03 UTC) |
| Peak RSS Chrome (ink) | 707,5 MB; Node 135,2 MB |
| Scene stats (`window.__stats`) | 45 mesh, 10.348 tris, varian ink |
| Verifikasi DoF (varian `dof`, 1 shot hero) | 5,11 dtk; peak RSS 661,3 MB |
| Pembanding frugal (1 shot hero) | 0,90 dtk; peak RSS 634,4 MB |
| QC `qc-poc1.py` (varian ink) | **LOLOS** — completeness 20/20, 0 frame hitam, pita subtitle lolos 20/20, Benih hadir 20/20 |
| Lembar perbandingan | 3/3 lengkap, 0 frame hilang |
| `npm test` pasca-run | exit 0, 0 gagal (lihat §6) |
| Determinisme | `m14-depan-senang-berdiri.jpg` SHA256 IDENTIK dengan `prop-h14-depan-senang-berdiri.jpg` (konfigurasi sama) — render deterministik terkonfirmasi |

Outdir: `example/poc1-benih/runs/ink/` (20 JPG + `report.json` + `qc.json` +
`sheets/`), `example/poc1-benih/runs/dof/` (1 JPG hero + `report.json`),
`example/poc1-benih/runs/frugal/` (1 JPG hero + `report.json`).

## 2. Tabel timing per shot (varian ink, dari `report.json`)

| Shot | dtk | Shot | dtk |
|---|---|---|---|
| prop-h20-depan-senang-berdiri | 1,82 | m14-34-berpikir-berdiri | 1,82 |
| prop-h16-depan-senang-berdiri | 1,78 | m14-34-terkejut-berdiri | 1,87 |
| prop-h14-depan-senang-berdiri | 1,70 | m14-34-menjelaskan-berdiri | 1,77 |
| m14-depan-senang-berdiri | 1,77 | m14-samping-senang-berdiri | 1,73 |
| m14-depan-penasaran-berdiri | 1,81 | m14-samping-penasaran-berdiri | 1,78 |
| m14-depan-berpikir-berdiri | 1,80 | m14-samping-berpikir-berdiri | 1,79 |
| m14-depan-terkejut-berdiri | 1,81 | m14-samping-terkejut-berdiri | 1,89 |
| m14-depan-menjelaskan-berdiri | 1,66 | m14-samping-menjelaskan-berdiri | 1,78 |
| m14-34-senang-berdiri | 1,75 | pose14-depan-senang-menunjuk | 1,77 |
| m14-34-penasaran-berdiri | 1,79 | pose14-depan-senang-melayang | 1,68 |

Tidak ada shot yang gagal; tidak ada page error di log driver.

## 3. Hasil QC numerik per shot (`qc.json`, verdict LOLOS)

Pita subtitle y 1440–1610: mean 149,45 & piksel sangat gelap 0,0% di SEMUA
20 shot (ambang: mean ≥ 60, gelap ≤ 10%). Mean brightness frame 174,41–
174,94. Fraksi piksel warna Benih di region tengah (x 340–740, y 500–1400):
0,8263–0,8530 (ambang ≥ 0,02 — terlampaui jauh). 0 frame hitam.
Freeze gate + brightness variation: `pass: null` (tidak dinilai — POC statis,
sesuai kontrak).

## 4. Inspeksi visual per shot (semua 20 frame full-res 1080×1920 dibaca)

Legenda: LOLOS = identitas + fitur yang diuji terbaca baik; CATATAN = lolos
dengan temuan minor; GAGAL = fitur yang diuji tidak terbaca / artefak nyata.

### 4a. Perbandingan proporsi (depan, senang, berdiri)

| Shot | Verdict | Catatan |
|---|---|---|
| prop-h20-depan-senang-berdiri | LOLOS | Tetes tinggi ramping (baseline Step 0). Senyum besar + lidah terbaca jelas — cacat Step 0 ("dua goresan") SUDAH hilang. 2 daun + batang + kuncup terracotta, pipi terracotta, perut krem, kaki menyentuh tanah, bayangan lembut. |
| prop-h16-depan-senang-berdiri | LOLOS | Lebih bulat dari 2.0, masih jelas tetes. Semua penanda identitas utuh. |
| prop-h14-depan-senang-berdiri | LOLOS | Paling bulat/gemuk, jelas lebih lucu dari 2.0 dan 1.6, tetap langsung dikenali sebagai Benih. Ujung bawah senyum menyentuh tepi atas perut krem — terbaca baik, bukan cacat (mulut di depan perut). |

### 4b. Matriks 1.4 — depan (berdiri)

| Shot | Verdict | Catatan |
|---|---|---|
| m14-depan-senang-berdiri | LOLOS | Mata ∩ + senyum besar + lidah, pipi 0,85; alis tersembunyi sesuai desain. Identik dengan prop-h14 (SHA sama). |
| m14-depan-penasaran-berdiri | LOLOS | Mata besar, pupil naik, alis terangkat, mulut "o" kecil. Jelas beda dari senang. |
| m14-depan-berpikir-berdiri | CATATAN | Mulut garis datar + pupil naik + tunas droop terbaca; TAPI alis asimetris nyaris tidak terlihat (kedua alis tampak simetris di frame), dan droop tunas 14° sangat halus. Pembeda utama vs penasaran hanya mulut (datar vs "o"). |
| m14-depan-terkejut-berdiri | LOLOS | Mata paling besar + mulut "o" besar + alis terangkat dua-duanya + sparkle (belah ketupat oranye) terlihat di kanan kepala. Paling mudah dibedakan. |
| m14-depan-menjelaskan-berdiri | CATATAN | Mulut oval vertikal + alis sedikit terangkat terbaca; TAPI mulutnya mirip mulut "o" penasaran (hanya sedikit lebih besar) — bila berdiri sendiri tanpa pembanding, penasaran vs menjelaskan mudah tertukar. |

### 4c. Matriks 1.4 — view 3/4 (berdiri)

Wajah menghadap kanan ~35°, kedua mata masih terlihat, ekspresi tetap
terbaca di kelima shot (senang/penasaran/berpikir/terkejut/menjelaskan).
CATATAN (berlaku untuk SEMUA 5 shot 3/4): **pipi jauh (kanan) melayang di
luar siluet badan** — titik terracotta kecil yang terpisah dari badan oleh
celah latar (jelas di zoom 1,6×; di `m14-34-senang-berdiri` pipi kanan
menggantung di udara di kanan mulut). Selain itu, pada menjelaskan dan
terkejut, mata jauh (kanan) terpotong sebagian oleh tepi siluet badan.
Perut krem bergeser ke kanan mengikuti rotasi — wajar. Verdict per shot:
CATATAN (bukan gagal — wajah tetap terbaca, tapi pipi melayang adalah
artefak nyata yang terlihat di ukuran penuh).

### 4d. Matriks 1.4 — view samping (berdiri) — TEMUAN UTAMA

| Shot | Verdict | Catatan |
|---|---|---|
| m14-samping-senang-berdiri | GAGAL (wajah) | Mata ∩ menjadi **goresan hitam vertikal yang melayang di luar siluet** (bukan mata). Senyum menjadi **batang hitam vertikal + titik lidah yang melayang** di luar tepi badan (bukan senyum). Hidung TIDAK terbaca (lihat bawah). Lengan dekat tampak sebagai **kapsul vertikal di tengah perut** — terbaca seperti goresan/parut, bukan lengan. Kaki tampak bertumpuk vertikal (2 elips gelap satu di atas lain — efek perspektif, kaki jauh vs dekat). |
| m14-samping-penasaran-berdiri | GAGAL (wajah) | Satu mata (putih + pupil) menonjol sebagai oval putih di tepi kanan badan — terbaca sebagai mata, tapi pupil menempel di rim luarnya dan ovalnya tampak menempel lepas dari badan. **Alis menjadi 2 goresan hitam vertikal yang melayang di atas/di luar badan.** Mulut "o" jadi titik hitam kecil di tepi. Pipi jadi titik terracotta yang melayang di bawah. Hidung tidak terbaca. |
| m14-samping-berpikir-berdiri | GAGAL (wajah) | Sama seperti penasaran: alis melayang, mata oval putih menonjol di tepi, mulut datar jadi goresan kecil, pipi melayang. |
| m14-samping-terkejut-berdiri | GAGAL (wajah) | Sama; tambahan: sparkle + alis tampak sebagai 3 goresan kecil yang melayang di atas kanan badan — terbaca seperti serpihan, bukan bagian wajah. |
| m14-samping-menjelaskan-berdiri | GAGAL (wajah) | Sama; mulut oval jadi gumpalan hitam di tepi bawah mata. |

Yang BENAR di view samping: mata jauh tersembunyi (hanya 1 mata tampil),
2 daun tetap terlihat dari samping (batang + daun menipis, bukan topi),
perut krem terlihat di tepi kanan, warna tidak berubah.

**Hidung tidak terbaca di semua shot samping** (dicek dengan zoom 3× pada
tepi kanan wajah `m14-samping-penasaran-berdiri` dan
`m14-samping-senang-berdiri`): hidung di `engine/benih3d.js` hanya
0,07u × 0,06u × 0,05u, warna sage sama dengan badan, menonjol ~0,05u
(~10 px) melewati permukaan — di zoom hanya tampak sebagai benjolan kecil
sewarna badan di tepi siluet, tidak terbaca sebagai hidung oleh mata telanjang.

Akar masalah (analisis dari kode + frame): fitur wajah dirancang sebagai
mesh datar/tonjolan kecil di permukaan depan badan; rotasi Y 90° membuat
semuanya tampil edge-on (torus mata/alis/mulut menjadi goresan vertikal)
atau jatuh di luar siluet (pipi, alis). Lengan dekat (x ±0,70u, z 0)
setelah rotasi jatuh di z +0,70u — tepat di depan tengah badan — sehingga
tampak sebagai kapsul vertikal di tengah perut.

### 4e. Pose (1.4, depan, senang)

| Shot | Verdict | Catatan |
|---|---|---|
| pose14-depan-senang-menunjuk | LOLOS (catatan minor) | Lengan kanan terangkat diagonal ke atas — pose menunjuk TERBACA jelas. Minor: di zoom, ujung dalam lengan tampak sedikit lepas dari bahu (celah kecil antara kapsul lengan dan tepi badan) karena lengan berputar di sekitar pusatnya. |
| pose14-depan-senang-melayang | LOLOS (catatan minor) | Kedua lengan ke luar-atas + kaki terangkat (+0,14u) — celah jelas antara kaki dan bayangan — pose melayang TERBACA jelas. Minor: sama, lengan kiri tampak sedikit lepas dari bahu di zoom. |

### 4f. Cek umum (semua 20 frame)

- Benih dikenali di semua shot: tetes sage, perut krem, tepat 2 daun,
  pipi terracotta, mata + alis (depan & 3/4). Tunas jelas bukan topi.
- Pencahayaan lembut, bayangan halus di tanah, langit gradien + awan.
  Tidak ada pohon besar di tepi frame (temuan Step 0 sudah dibereskan).
- Pita subtitle y 1440–1610 bersih di semua frame (tanah hijau polos;
  dikonfirmasi QC: mean 149,45, gelap 0,0%).
- Tidak ada bagian yang tenggelam/melayang pada view depan & 3/4 (selain
  pipi jauh di 3/4, §4c); daun tidak menembus badan; kaki menyentuh tanah
  pada pose berdiri; mulut/pipi/mata menempel pada view depan.
- Kosmetik lembar: label em-dash ("—") tampil sebagai kotak tofu di font
  default PIL pada ketiga lembar (mis. "Step 0 □ bodyH 2.0") — hanya label,
  bukan frame.

## 5. Verdict DoF selektif — YA, BUG STEP 0 SEMBUH

Perbandingan shot hero yang sama (`prop-h14-depan-senang-berdiri`):
varian `dof` vs `frugal` (baseline tajam, tanpa ink) vs `ink`.

- Visual: pada frame `dof`, Benih tetap tajam (mata ∩, senyum, outline
  badan tegas) sementara latar jelas blur — bukit kehilangan outline ink
  yang tajam, batu kehilangan faset tajamnya, awan melunak. Berbeda total
  dari Step 0 (blur merata, Benih ikut kabur).
- Angka (energi gradien rata-rata, |dI/dx|+|dI/dy|): Benih 2,78 (`dof`)
  vs 2,86 (`frugal`) = **97% ketajaman dipertahankan**; bukit 0,80 vs 1,11
  (72%); batu 1,33 vs 1,78 (75%); awan 1,50 vs 2,21 (68%). Latar melembut
  ~25–32%, subjek praktis utuh. (Angka `ink` tidak dipakai sebagai
  pembanding ketajaman karena outline ink menggelembungkan gradien:
  Benih 6,04.)
- Biaya: 5,11 dtk/shot (`dof`) vs 1,78 (`ink`) vs 0,90 (`frugal`) —
  ~2,9× ink, ~5,7× frugal. Perbaikan pass B (`needNd = V.ink || V.dof`,
  focus 9,5) TERBUKTI bekerja.
- Rekomendasi: DoF tetap OFF sebagai default (biaya), dipakai selektif
  bila shot butuh pemisahan subjek/latar.

## 6. Rekomendasi proporsi — bodyH 1.4

**Direkomendasikan: bodyH 1.4.**

Alasan terkuat: pada lembar `proportion-comparison.jpg`, 1.4 adalah yang
paling bulat/lucu secara kasatmata dibanding 2.0 (baseline Step 0, tinggi
ramping) dan 1.6 (setengah jalan — tampak seperti 2.0 yang sedikit
dipadatkan, bukan karakter yang berbeda), sementara SEMUA penanda identitas
tetap utuh dan langsung terbaca — ujung tetes di puncak, tepat 2 daun +
kuncup, perut krem, pipi terracotta, senyum besar. 1.4 TIDAK terlalu
pendek/aneh: proporsi wajah (jarak mata–mulut, ukuran mata terhadap badan)
tetap seimbang, kaki tetap menyentuh tanah, tidak ada distorsi bentuk.
Satu-satunya konsekuensi 1.4: ujung bawah senyum menyentuh tepi atas perut
krem — terbaca baik, bukan cacat. Koreksi Ageel (Benih Step 0 terlalu
tinggi, minta lebih pendek supaya lucu) TERBUKTI terjawab oleh 1.4.

## 7. Blocker / risiko untuk POC 2

1. **B1 — View samping tidak layak pakai (blocker bila POC 2 butuh shot
   samping).** Wajah samping tidak terbaca sama sekali: mata/alis/mulut
   menjadi goresan yang melayang di luar siluet, hidung tak terlihat,
   lengan dekat menjadi parut vertikal di perut. Opsi perbaikan (di luar
   lingkup agen ini): (a) fitur wajah khusus samping (hidung lebih besar
   + kontras, mata samping sebagai oval menempel di tepi, sembunyikan
   alis/mulut depan dan ganti mulut profil), (b) batasi video nyata ke
   depan + 3/4 sampai model samping diperbaiki. Jangan pakai shot samping
   di video nyata sebelum diperbaiki.
2. **B2 — Pipi jauh melayang di view 3/4.** Perbaiki offset z pipi jauh
   atau sembunyikan pipi jauh pada 3/4 (pola yang sama seperti mata jauh
   yang disembunyikan pada view samping).
3. **B3 — Lengan terangkat tampak sedikit lepas dari bahu** (menunjuk &
   melayang). Perbaiki pivot/posisi lengan saat rotasi supaya ujung dalam
   tetap menempel di badan.
4. **B4 — Pembeda ekspresi lemah di dua pasang.** Berpikir: alis
   asimetris + droop tunas nyaris tak terlihat — perkuat salah satunya.
   Penasaran vs menjelaskan: mulut "o" kecil vs oval hanya beda ukuran —
   perkuat (mis. mulut menjelaskan lebih besar + lidah, atau alis
   penasaran lebih terangkat).
5. **B5 — Ambient motion (temuan utama Step 0, A1) belum diuji di POC 1**
   (statis by design). Tetap menjadi risiko utama POC 2: target mean abs
   diff antar frame ≥ 0,5 pada varian frugal, segmen beku ≤ 3 frame.
   Gate kebekuan harus dinilai pada varian tanpa ink (pelajaran Step 0 A4).
6. **Minor:** label lembar memakai em-dash "—" yang jadi tofu di font
   default PIL — ganti ke "-" biasa di `make-sheets.py` bila lembar
   diregenerasi.
7. **Catatan `npm test`:** exit 0, 0 gagal. Hitungan eksplisit dari log
   (`/tmp/poc1-npm-test.log`): 44 baris PASS suite Node + 53 tes unittest
   Python (28 + 25) berstatus OK. Angka "277 tes" pada laporan Step 0
   tidak dapat direkonsiliasi dari log ini (kemungkinan Step 0 menghitung
   sub-assertion dengan cara berbeda) — bukan indikasi kegagalan, hanya
   perbedaan cara hitung; seluruh 7 file tes dalam rantai `npm test`
   selesai tanpa error.

## 8. Artefak

- Frame: `example/poc1-benih/runs/ink/` (20 JPG + `report.json` + `qc.json`)
- Frame DoF/frugal hero: `example/poc1-benih/runs/dof/`,
  `example/poc1-benih/runs/frugal/` (masing-masing 1 JPG + `report.json`)
- Lembar: `example/poc1-benih/runs/ink/sheets/proportion-comparison.jpg`,
  `views-expressions.jpg`, `poses.jpg` (ketiganya terverifikasi terbaca,
  lengkap, 0 frame hilang)
- Temuan ini: `example/poc1-benih/render-findings.md`
- Log `npm test`: `/tmp/poc1-npm-test.log` (sementara)
