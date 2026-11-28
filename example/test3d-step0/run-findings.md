# STEP 0 — TEMUAN RENDER + QC (agen RENDER + QC)

**Tanggal run:** 28 Nov 2026, 00:41–01:07 WIB (UTC 27 Nov 17:41–18:07)
**Mesin:** Node v24.22.1, 4 CPU, RAM ~8 GB (free ~290–700 MB saat run), Chromium SwiftShader
**Scene:** `example/test3d-step0/web/` — 58 mesh, 9.464 tris, Three.js r160 (SHA1 `23f5aba79baef5db5b39183bcc5b8eb87d9a5d54`, terverifikasi cocok)
**Status eksekusi:** matriks PENUH selesai, 600/600 frame, 0 crash Chrome, 0 retry, 0 page error di semua run. Tidak ada perubahan kode scene/harness (tidak diperlukan — tidak ada bug pemblokir).

> Catatan peran: file ini berisi temuan. Laporan akhir `step0-report.md` adalah tugas koordinator, bukan file ini. POC 1 TIDAK dimulai.

## 1. Ringkasan eksekusi

| Varian | Rep | Frame | Wall-clock run | Keterangan |
|---|---|---|---|---|
| frugal | 5 | 150 | 124 dtk | varian penentu keputusan |
| ink | 3 | 90 | 162 dtk | |
| dof | 3 | 90 | 504 dtk | paling lambat kedua |
| shadow2048 | 3 | 90 | 78 dtk | |
| msaa4 | 3 | 90 | 129 dtk | |
| full | 3 | 90 | 527 dtk | paling lambat |
| **Total** | **20** | **600** | **~25,5 menit** | 00:41:42 → 01:07:15 WIB |

Definisi varian (dari `web/main.js`): frugal = tanpa ink/DoF, shadow 1024, MSAA 0; ink = ink ON; dof = DoF ON (cinf 2.0, focus 8.2); shadow2048 = shadow 2048; msaa4 = MSAA 4; full = ink + DoF + shadow 2048 + MSAA 4. Yang diukur = `renderFrame(f)` + `toDataURL` (readback), warmup frame 0–2 tanpa catat waktu, satu sesi browser per varian, varian berurutan (tidak paralel).

QC: 10 run (`qc-step0.py`, ambang default: beku bila mean abs diff < 0,5; maks 3 frame beku berturut-turut; segmen beku > 0,5 dtk = temuan): rep1 tiap varian (6) + semua 5 rep frugal (5) — frugal rep1 terhitung di keduanya, jadi 10 run unik. Semua QC selesai; contact sheet 6×5 tersimpan di tiap direktori rep.

## 2. Tabel timing per varian (detik/frame)

Statistik gabungan semua rep; per-rep median di kolom kanan.

| Varian | n | Mean | Median | Min | Maks | p95 | Median per rep |
|---|---|---|---|---|---|---|---|
| frugal | 150 | 0,80 | **0,81** | 0,70 | 0,96 | 0,90 | 0,81 / 0,80 / 0,81 / 0,78 / 0,81 |
| ink | 90 | 1,74 | **1,71** | 1,59 | 2,08 | 1,90 | 1,69 / 1,73 / 1,76 |
| dof | 90 | 5,41 | **5,38** | 4,90 | 6,31 | 5,79 | 5,41 / 5,35 / 5,36 |
| shadow2048 | 90 | 0,83 | **0,81** | 0,71 | 1,13 | 0,98 | 0,84 / 0,80 / 0,80 |
| msaa4 | 90 | 1,37 | **1,38** | 1,26 | 1,68 | 1,51 | 1,37 / 1,38 / 1,35 |
| full | 90 | 5,65 | **5,63** | 5,13 | 6,64 | 5,99 | 5,63 / 5,55 / 5,78 |

Delta vs frugal (median): ink +0,90 dtk/f (2,11×); dof **+4,57 dtk/f (6,64×)**; shadow2048 +0,00 (1,00× — praktis gratis); msaa4 +0,57 (1,70×); full +4,82 (6,95×).

**Pembacaan:** DoF adalah satu-satunya pendorong biaya besar. `full` (5,63) ≈ `dof` (5,38) + sisa kecil — ink + MSAA4 + shadow 2048 bersama-sama hanya menambah ~0,25 dtk/f di atas dof. Sebaliknya tanpa DoF, varian termahal (ink, 1,71) masih 2× lebih murah dari dof. Variansi antar-rep kecil (median per rep selisih ≤ 0,07 dtk/f di tiap varian) — pengukuran stabil dan dapat diulang.

## 3. Tabel resource

| Varian | Peak RSS Chrome | Peak RSS Node | Loadavg 1 mnt (rentang awal→akhir rep) |
|---|---|---|---|
| frugal | 618,5 MB | 137,2 MB | 0,29 → 3,55 (naik selama run; 4 CPU) |
| ink | 670,6 MB | 126,6 MB | 3,66 → 1,64 |
| dof | 617,4 MB | 121,3 MB | 0,23 → 4,05 |
| shadow2048 | 634,9 MB | 114,7 MB | 1,40 → 0,77 |
| msaa4 | 730,7 MB | 135,9 MB | 0,80 → 0,38 |
| full | 792,6 MB | 132,2 MB | 0,61 → 4,15 |

Peak RSS Chrome tertinggi 792,6 MB (full) — jauh di bawah batas sinyal awal (~1.155 MB) dan aman untuk RAM ~8 GB; tidak ada OOM/crash di satu pun dari 20 rep. Loadavg 1 mnt sesekali menyentuh ~4 (jenuh 4 CPU) tapi tidak pernah menggagalkan run.

## 4. Tabel QC per varian

Semua run: kelengkapan 30/30 frame, 0 frame hitam, pita subtitle LOLOS. Yang gagal: freeze gate dan/atau variasi brightness.

| QC run | Verdict | Pasangan beku | % beku | Segmen beku terpanjang | > 0,5 dtk | Pita subtitle mean / gelap maks | Brightness stddev |
|---|---|---|---|---|---|---|---|
| frugal rep1–rep5 (identik, deterministik) | GAGAL | 26/29 | 89,66% | 19 frame (0,63 dtk) | YA | 153,21 / 0,0% | 0,042 |
| ink rep1 | GAGAL | 0/29 | 0% | 0 frame | TIDAK | 149,46 / 0,059% | 0,036 |
| dof rep1 | GAGAL | 27/29 | 93,10% | 19 frame (0,63 dtk) | YA | 153,21 / 0,0% | 0,044 |
| shadow2048 rep1 | GAGAL | 26/29 | 89,66% | 19 frame (0,63 dtk) | YA | 153,21 / 0,0% | 0,042 |
| msaa4 rep1 | GAGAL | 26/29 | 89,66% | 19 frame (0,63 dtk) | YA | 153,21 / 0,0% | 0,043 |
| full rep1 | GAGAL | 0/29 | 0% | 0 frame | TIDAK | 149,46 / 0,059% | 0,036 |

Cek per cek (semua 10 run): completeness LOLOS, black_frames LOLOS, subtitle_band LOLOS; freeze_gate GAGAL di frugal/dof/shadow2048/msaa4, LOLOS di ink/full; brightness_variation GAGAL di **semua 10 run** (stddev 0,036–0,044 vs ambang minimum 0,5).

### Detail kebekuan (frugal rep1, representatif; 5 rep frugal identik sampai 3 desimal)

Mean abs diff antar frame berurutan (skala 0–255): rata-rata **0,406**, rentang 0,298–0,763. Hanya 3 pasangan yang lolos ambang 0,5: f18→f19 (0,647), f20→f21 (0,570), f22→f23 (0,763) — ketiganya bertepatan dengan kedip mata Benih (blink deterministik periode 58 frame, tutup 4 frame, sekitar f20–f23; sumber: `web/ambient3d.js`). Pasangan beku terpanjang: f0→f18 berurutan (18 pasangan = 19 frame = 0,63 dtk) — melebihi batas gate (>3 frame berturut-turut dan >0,5 dtk). Pola diff menurun sepanjang 30 frame (awal ~0,46 → akhir ~0,30): amplitudo gerak ambient mengecil sepanjang jendela 1 detik ini.

Perbandingan antar varian (mean diff): frugal 0,406; dof 0,306 (blur menekan diff — paling beku); msaa4 ~0,40; shadow2048 ~0,41; **ink 0,859; full 0,649**. Ink/full lolos freeze gate BUKAN karena geraknya lebih besar — gerak geometrinya identik — melainkan karena garis tepi kontras tinggi memperkuat diff piksel dari gerakan kecil yang sama. Jadi "lolos" ink/full adalah artefak metrik, bukan bukti adegan bergerak cukup; jangan dibaca sebagai "ink menyelesaikan masalah beku".

## 5. Ekstrapolasi biaya (video 50 detik)

Berdasarkan median (dan p95), waktu render murni (belum termasuk warmup/startup/encode):

| Varian | @30fps = 1.500 frame (median) | @30fps (p95) | @60fps = 3.000 frame (median) | @60fps (p95) |
|---|---|---|---|---|
| frugal | **20,2 mnt** | 22,5 mnt | **40,5 mnt** | 45,0 mnt |
| ink | 42,8 mnt | 47,5 mnt | 85,5 mnt (1,43 jam) | 95,0 mnt |
| dof | 134,5 mnt (2,24 jam) | 144,8 mnt | 269,0 mnt (4,48 jam) | 289,5 mnt |
| shadow2048 | 20,2 mnt | 24,5 mnt | 40,5 mnt | 49,0 mnt |
| msaa4 | 34,5 mnt | 37,8 mnt | 69,0 mnt (1,15 jam) | 75,5 mnt |
| full | 140,8 mnt (2,35 jam) | 149,8 mnt | 281,5 mnt (4,69 jam) | 299,5 mnt |

Konteks vs assessment §7.5 (estimasi lama 58–250 mnt @30fps; 3–8 jam @60fps): frugal/ink/shadow2048/msaa4 JAUH di bawah ujung bawah estimasi lama; dof/full masih di dalam rentang lama, tapi di ujung atas. Video 50 dtk @60fps varian hemat (frugal) ~40 menit — layak tanpa sharding.

## 6. Inspeksi visual (yang saya LIHAT, bukan asumsi)

Diperiksa: contact sheet 6×5 rep1 tiap varian + frame full-res f0000/f0015/f0029 (frugal, ink, dof, full). Semua frame 1080×1920, tidak ada frame hitam/hilang/rusak di satu pun varian.

- **frugal** — Benih langsung dikenali: badan tetes sage, perut krem, tepat 2 daun di atas kepala, mata besar + pipi terracotta, sesuai spesifikasi. Pencahayaan lembut, bayangan halus di bawah Benih. Environment konsisten: langit biru muda, awan, 2 pohon pinus low-poly, batu, tanah hijau. Gerakan antar frame NYATA tapi halus: awan bergeser perlahan, Benih bergoyang tipis, kedip mata terlihat di f0021–f0022. Pita subtitle y 1440–1610 = tanah hijau polos di semua frame, bersih (QC: mean 153,21, 0% piksel sangat gelap). Contact sheet: `runs/frugal/rep1/contact-sheet.jpg`.
- **ink** — Garis tepi gelap BENAR-BENAR ADA dan rapi: outline di sekeliling badan, perut, mata, daun, pohon, batu, awan. Tidak merusak gambar — justru paling mendekati tampilan toon yang dituju; gambar tetap tajam dan bersih. Gerakan sama seperti frugal. Contact sheet: `runs/ink/rep1/contact-sheet.jpg`.
- **dof** — Blur BENAR-BENAR ADA dan bukan no-op (full-res f0015 jelas lebih lembut dari frugal: tepi pohon, Benih, dan awan semuanya melunak). TAPI blur-nya nyaris merata ke seluruh gambar — **subjek (Benih) ikut kabur, bukan hanya latar**. Focus shader = 8,2 dengan cinf 2,0 (`web/main.js`); secara visual jarak fokusnya tidak jatuh tepat di Benih. Ini temuan kualitas + biaya: efek termahal (6,64× frugal) tapi hasil visualnya saat ini melembutkan subjek yang seharusnya tajam. Contact sheet: `runs/dof/rep1/contact-sheet.jpg`.
- **shadow2048** — Secara visual tidak bisa dibedakan dari frugal di thumbnail maupun full-res sepintas (bayangan sedikit lebih halus, tidak signifikan). Sesuai dengan biaya +0,00 dtk/f. Contact sheet: `runs/shadow2048/rep1/contact-sheet.jpg`.
- **msaa4** — Tidak bisa dibedakan dari frugal di thumbnail; di full-res tepi tampak sedikit lebih halus. Tidak ada artefak. Contact sheet: `runs/msaa4/rep1/contact-sheet.jpg`.
- **full** — Kombinasi terlihat: outline ink tetap tajam/terbaca meski ada blur DoF (ink pass jalan sebelum DoF), gambar keseluruhan sedikit lebih lembut dari ink murni tapi terasa lebih tajam dari dof murni. Tidak ada garbage/artefak. Contact sheet: `runs/full/rep1/contact-sheet.jpg`.

## 7. Verdict kriteria lanjut

- **Kriteria biaya (assessment §7.5): median frugal ≤ ~3,5 dtk/frame → LOLOS dengan margin besar.** Median frugal 0,81 dtk/f = 4,3× di bawah ambang. Bahkan varian ink (1,71) dan msaa4 (1,38) lolos ambang ini; hanya dof (5,38) dan full (5,63) yang melewatinya.
- **Gate kebekuan (assessment §8): GAGAL untuk varian hemat.** frugal/dof/shadow2048/msaa4: 89–93% pasangan beku, segmen beku terpanjang 19 frame (0,63 dtk) > batas 0,5 dtk dan > batas 3 frame berturut-turut. Ini mengonfirmasi sinyal awal (diff f0→f1 ≈ 0,29–0,46 < 0,5) pada 30 frame penuh, bukan pada 2 frame. Satu-satunya "lolos" (ink/full) adalah artefak penguatan diff oleh garis tepi — lihat §4.
- **Pita subtitle (§6.3): LOLOS di semua varian.** Pita y 1440–1610 bersih di 600/600 frame (mean 149–153, piksel sangat gelap maks 0,059%).
- **Variasi brightness: GAGAL di semua varian** (stddev 0,036–0,044 vs ambang 0,5) — lihat anomali A2 di bawah.

## 8. Anomali / risiko

- **A1 — Amplitudo ambient motion terlalu kecil (TEMUAN UTAMA).** Gerakan ada (drift awan, sway Benih, kedip) tapi mean abs diff antar frame hanya ~0,3–0,46, di bawah ambang beku 0,5 — sehingga 1 detik pertama video nyaris tampak diam meski tidak benar-benar diam. Di video nyata (50 dtk), shot statis seperti ini berisiko mengulang pelajaran TEST 2 (52% beku). Perbaikan harus di sisi scene (perkuat amplitudo: drift kamera, sway daun/Benih yang lebih besar, partikel debu/daun yang bergerak), BUKAN dengan mengubah ambang atau scene uji. Catatan: kedip mata saja tidak cukup — hanya 3 dari 29 pasangan yang lolos ambang, semuanya di sekitar blink.
- **A2 — Cek `brightness_variation` (stddev ≥ 0,5) gagal di semua varian, termasuk ink/full yang lolos freeze.** Mean brightness global hampir konstan (166,5 → 166,5; stddev 0,04) karena pencahayaan tetap dan gerakan bersifat lokal. Ambang ini kemungkinan salah kalibrasi untuk scene pencahayaan-statis — metrik ini tidak bisa membedakan "adegan hidup dengan cahaya tetap" dari "gambar diam". Rekomendasi untuk koordinator: tinjau ulang ambang/metrik ini (mis. ukur stddev diff lokal, bukan mean brightness global) — saya TIDAK mengubah ambang sendiri.
- **A3 — DoF: biaya tertinggi, manfaat visual meragukan saat ini.** +4,57 dtk/f (6,64×) untuk blur yang juga mengaburkan subjek. Sebelum dipakai di video nyata, focus harus disetel ke jarak Benih (saat ini 8,2) dan diuji ulang; bila tidak bisa tajam di subjek, DoF sebaiknya dimatikan (default OFF) dan diganti dengan cara murah lain bila perlu (mis. fog/gradasi).
- **A4 — Ink "lolos" gate kebekuan secara semu.** Bila gate dipakai apa adanya, varian ink bisa lolos QC tanpa gerakan yang benar-benar cukup. Gate sebaiknya dinilai pada varian tanpa ink (atau ambang dikalibrasi per varian) supaya tidak tertipu penguatan diff oleh garis tepi.
- **A5 — Loadavg 1 mnt sempat menyentuh ~4 (jenuh CPU) di beberapa rep** (frugal rep5, dof rep2, full rep1), tapi tidak ada run yang gagal — bukan risiko saat ini, hanya catatan kapasitas: jangan jalankan render paralel dengan pekerjaan berat lain di VM ini.
- **A6 — Diff menurun sepanjang jendela (0,46 → 0,30).** Amplitudo gerak ambient tidak konstan dalam 1 detik pertama; bila pola ini berlanjut, frame-frame akhir shot panjang bisa makin "diam". Perlu dicek pada shot yang lebih panjang di POC 2/3 (bukan blocker POC 1).

## 9. Rekomendasi untuk POC 1

**Rekomendasi: LANJUT DENGAN PERUBAHAN (lanjut ke POC 1, dengan syarat di bawah).** Biaya render terbukti sangat murah dan visual 3D Benih sudah benar — tidak ada alasan berhenti. Tapi jangan lanjut ke POC 2 (satu shot animasi ~5 dtk) sebelum A1 dibereskan.

Yang harus diubah / diputuskan sebelum atau selama POC 1–2:

1. **Perkuat ambient motion (wajib sebelum POC 2):** naikkan amplitudo sway Benih/daun, tambah drift kamera dan partikel bergerak; target verifikasi: mean abs diff antar frame ≥ 0,5 secara konsisten pada varian frugal (tanpa bantuan ink), segmen beku terpanjang ≤ 3 frame.
2. **DoF default OFF; tune dulu bila mau dipakai:** setel focus ke jarak aktual Benih dan uji ulang 30 frame — lolos hanya bila subjek tajam + latar blur + biaya masih masuk akal. Bila tidak, DoF tetap OFF.
3. **Ink ON sebagai default visual:** biaya +0,90 dtk/f (video 50 dtk @30fps ≈ 43 mnt, @60fps ≈ 86 mnt) dengan hasil toon yang paling sesuai arah visual; tetap jaga penilaian gate kebekuan pada varian tanpa ink (lihat A4).
4. **Shadow 2048 gratis — pakai 2048 sebagai default** (median identik frugal 0,81 dtk/f).
5. **MSAA 4 opsional:** +0,57 dtk/f, manfaat visual kecil di scene ini; putuskan di POC 1 berdasarkan perbandingan full-res (bila tidak terlihat bedanya, tetap 0).
6. **Tinjau ulang cek `brightness_variation`** (koordinator): ambang 0,5 tidak tercapai oleh scene mana pun; kalibrasi ulang sebelum dipakai sebagai gate.
7. **Konfigurasi hemat yang disarankan untuk POC 2/3:** ink ON + shadow 2048 + MSAA 0–4 + DoF OFF → estimasi ~1,71–2,28 dtk/f, video 50 dtk @30fps ≈ 43–57 mnt, @60fps ≈ 86–114 mnt.

## 10. Artefak (path lengkap)

Root kerja: `~/workspace/gimana-sih-audit/tahap3/shorts/example/test3d-step0/`

- Laporan temuan ini: `example/test3d-step0/run-findings.md`
- Report timing per varian (6 file): `example/test3d-step0/runs/{frugal,ink,dof,shadow2048,msaa4,full}/report.json` (+ `progress.json` di tiap folder)
- Frame render (600 file JPG 1080×1920): `example/test3d-step0/runs/<varian>/rep<N>/f0000.jpg` … `f0029.jpg`
- QC JSON (10 file): `example/test3d-step0/runs/frugal/rep{1..5}/qc.json`, `example/test3d-step0/runs/{ink,dof,shadow2048,msaa4,full}/rep1/qc.json`
- Contact sheet (10 file): `example/test3d-step0/runs/<varian>/rep<N>/contact-sheet.jpg` (grid 6×5)
- Log mentah eksekusi (sementara, di /tmp): `/tmp/step0-matrix.log`, `/tmp/step0-qc.log`, `/tmp/npm-test-step0.log`

## 11. Regresi

`npm test` dari root repo (`~/workspace/gimana-sih-audit/tahap3/shorts`) setelah seluruh run: **277 lolos, 0 gagal** (44 + 74 + 23 + 37 + 46 + 28 + 25), exit 0 — sama persis dengan baseline sebelum Step 0. Tidak ada file repo yang diubah selama tugas ini (hanya file baru di `example/test3d-step0/runs/` + `run-findings.md`).
