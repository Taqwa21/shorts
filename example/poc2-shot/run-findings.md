# POC 2 — RUN FINDINGS (render 150 frame + encode + QC)

**Status:** SELESAI — render 150/150 kedua varian + MP4 + QC LOLOS semua cek.
**Tanggal run:** 28 Nov 2026, 02:11–02:21 WIB.
**Mesin:** Node v24.22.1, 4 CPU, RAM ~8 GB, Chromium headless SwiftShader (render CPU, tanpa GPU).
**Scene:** 113 mesh, 13.480 tris (dari `window.__stats`, kedua varian sama).
**Tugas ini TIDAK mencakup:** laporan akhir `poc2-report.md` (tugas koordinator), POC 3 (belum dimulai).

## 1. Perintah + waktu eksekusi

Dijalankan dari root repo `~/workspace/gimana-sih-audit/tahap3/shorts`:

| # | Perintah | Mulai–selesai (WIB) | Hasil |
|---|---|---|---|
| 1 | `node example/poc2-shot/render-poc2.mjs frugal example/poc2-shot/runs/frugal/rep1 150 0` | 02:11:48–02:14:09 | exit 0; 150 frame, 0 gagal, 0 retry, 0 page error |
| 2 | `node example/poc2-shot/render-poc2.mjs ink example/poc2-shot/runs/ink/rep1 150 0` | 02:14:11–02:18:49 | exit 0; 150 frame, 0 gagal, 0 retry, 0 page error |
| 3 | `python3 example/poc2-shot/qc-poc2.py example/poc2-shot/runs/frugal/rep1 example/poc2-shot/runs/frugal/rep1/qc.json` | ~02:19 | verdict LOLOS |
| 4 | `python3 example/poc2-shot/qc-poc2.py example/poc2-shot/runs/ink/rep1 example/poc2-shot/runs/ink/rep1/qc.json` | ~02:19–02:20 | verdict LOLOS |
| 5 | `ffmpeg -framerate 30 -i runs/ink/rep1/f%04d.jpg -c:v libx264 -pix_fmt yuv420p -r 30 encode/out/poc2-shot.mp4` | 02:20:36–02:20:49 (~13 dtk) | OK, 1.636.276 byte |
| 6 | `npm test` (root repo) | ~02:21 | exit 0, hijau |

Tidak ada interupsi — driver RESUME tidak terpakai (0 frame dilewati di kedua run, semua dari nol dalam satu sesi). Tidak ada file di luar `example/poc2-shot/` yang diubah; `example/poc1-benih/` dan `example/test3d-step0/` tidak disentuh.

## 2. Timing per varian (detik/frame, n=150, dari `report.json`)

| Varian | Mean | Median | Min | Maks | p95 | Σ render murni | Wall-clock run |
|---|---|---|---|---|---|---|---|
| frugal | 0,918 | **0,910** | 0,780 | 1,160 | 1,050 | 137,7 dtk | 139,5 dtk (2 mnt 20 dtk) |
| ink | 1,820 | **1,810** | 1,560 | 2,390 | 1,980 | 273,1 dtk | 276,0 dtk (4 mnt 36 dtk) |

Ink ≈ 1,99× frugal (delta median +0,90 dtk/f — sama persis dengan delta Step 0). Variansi kecil dan stabil; tidak ada frame outlier ekstrem (maks ink 2,39 dtk/f).

## 3. Resource

| Varian | Peak RSS Chrome | Peak RSS Node | Loadavg awal → akhir (1 mnt) |
|---|---|---|---|
| frugal | 624,3 MB | 136,9 MB | 0,71 → 2,26 |
| ink | 681,6 MB | 119,3 MB | 2,32 → 4,57 |

Peak RSS Chrome maks 681,6 MB — aman untuk RAM ~8 GB; 0 OOM/crash. Loadavg ink sempat menyentuh 4,57 di akhir run (CPU jenuh sesaat) tanpa menggagalkan satu frame pun. Ukuran run: frugal 14 MB, ink 21 MB (150 JPG @1080×1920 tiap varian).

## 4. Ekstrapolasi biaya video 50 detik (render murni, median; belum termasuk warmup/startup/encode)

| Varian | @30fps = 1.500 frame (median) | @30fps (p95) | @60fps = 3.000 frame (median) | @60fps (p95) |
|---|---|---|---|---|
| frugal | 22,8 mnt | 26,3 mnt | 45,5 mnt | 52,5 mnt |
| ink | 45,3 mnt | 49,5 mnt | 90,5 mnt (1,51 jam) | 99,0 mnt (1,65 jam) |

Konteks vs Step 0: frugal 0,91 vs 0,81 dtk/f (+12% — scene POC 2 lebih ramai: 113 mesh / 13.480 tris vs 58 mesh / 9.464 tris); ink 1,81 vs 1,71 dtk/f (+6%). Video 50 dtk @60fps varian ink ~1,5 jam — layak tanpa sharding.

## 5. QC — verdict per cek

### 5a. FREEZE GATE (dinilai pada frugal, tanpa ink — pelajaran Step 0 A4) — LOLOS

| Metrik | Frugal (gate) | Ink (referensi) |
|---|---|---|
| Pasangan dievaluasi | 149 | 149 |
| Mean abs diff | **0,972** (ambang ≥ 0,5) | 2,320 |
| Min abs diff | **0,701** | 1,656 |
| Pasangan beku (< 0,5) | **0/149 (0,0%)** | 0/149 (0,0%) |
| Segmen beku terpanjang | **0 frame** (maks 3) | 0 frame |

Per segmen (frugal): idle f0–59 mean 0,839 (min 0,701); melambai f60–89 mean 1,208 (min 1,010); menunjuk f90–119 mean 0,931 (min 0,795); settle f120–149 mean 0,991 (min 0,722). **Seluruh 150 frame lolos ambang dengan margin besar, termasuk segmen idle tersulit** — temuan utama Step 0 (A1: mean 0,406, 89,66% beku, segmen 19 frame) TERSELESAIKAN. Tidak ada penurunan diff di akhir shot (masalah Step 0 A6 tidak terulang: segmen settle justru 0,991 > idle 0,839).

### 5b. Cek lain (kedua varian LOLOS)

| Cek | Frugal | Ink |
|---|---|---|
| Kelengkapan | 150/150, 0 hilang, 0 size-0 | 150/150, 0 hilang, 0 size-0 |
| Frame hitam | 0 | 0 |
| Pita subtitle y 1440–1610 | mean brightness 153,2; piksel gelap maks 0,00% | mean 149,5; piksel gelap maks 0,00% |
| Keberadaan Benih (region tengah) | fraksi warna Benih min 0,8337 | min 0,8073 |
| `brightness_variation` | tidak digate-kan (Step 0 A2) | tidak digate-kan (Step 0 A2) |
| **Verdict QC** | **LOLOS** | **LOLOS** |

### 5c. MP4 — terverifikasi

`example/poc2-shot/encode/out/poc2-shot.mp4` — H.264, 1080×1920, 30 fps, 150 frame, durasi 5,000000 dtk, 1.636.276 byte. Verifikasi silang: 3 frame diekstrak dari MP4 (f20/f75/f105) dibandingkan ke JPG sumber — mean abs diff 0,47–0,61 (kompresi saja), jadi MP4 setia terhadap frame render. Catatan kecil: ffprobe melaporkan `pix_fmt=yuvj420p` (full-range) karena input JPG — masih keluarga yuv420p, bukan blocker.

### 5d. `npm test` — HIJAU

Exit 0 dari root repo; seluruh rantai selesai tanpa error (suite terakhir: 25 tes, OK).

## 6. Temuan visual video (MP4 + frame kunci ink, dibaca langsung)

Dibaca: f0020 (blink), f0021 (blink puncak), f0060 (ganti ekspresi), f0075 (melambai), f0095 + f0105 (menunjuk), f0130 (lengan turun) + contact sheet 15 frame (tiap 10 frame).

- **Gerakan natural, tidak patah-patah:** contact sheet menunjukkan drift kamera kontinu (bukit/awan bergeser halus antar kolom), posisi Benih bergeser lembut, tidak ada lompatan antar frame. Diff antar frame konsisten 0,70–1,36 (frugal) di semua segmen — tidak ada segmen yang "diam".
- **Benih on-model di semua frame kunci:** badan tetes sage, perut krem, tepat 2 daun + kuncup terracotta, pipi terracotta menempel di siluet (B2 terverifikasi visual — tidak ada pipi melayang), outline ink rapi. Identitas utuh f0–f149.
- **Ekspresi terbaca, transisi jelas:** f20 penasaran (alis terangkat, mulut "o" kecil, mata besar) → f60 senang (mata ∩ tertutup bahagia, senyum besar + lidah) — bedanya langsung terlihat tanpa membandingkan berdampingan. Blink f21 jelas (mata jadi celah tipis) dan tidak merusak ekspresi.
- **Melambai jelas (f75):** lengan kanan terangkat ke samping, menempel di bahu (B3 terverifikasi — tidak ada celah bahu), ekspresi senang dipertahankan.
- **Menunjuk jelas (f95, f105):** lengan kanan lurus ke kanan, menempel di bahu. CATATAN MINOR: di still, arah tunjuk terbaca lebih ke kanan-horizontal daripada kanan-atas (desain: tahan −1,05 rad); gesturnya sendiri tidak ambigu, tapi bila Ageel mau "ke atas" lebih tegas, sudut lengan perlu dinaikkan sedikit di POC 3. Bukan blocker POC 2.
- **Lengan turun (f130):** kedua lengan kembali ke sisi badan, idle senang — transisi f120–132 bersih, tidak ada pose menggantung.
- **Tidak ada artefak:** 0 frame hitam/rusak; tidak ada daun/debu menutupi wajah di frame kunci mana pun; pita subtitle (y 1440–1610) tanah hijau polos di semua frame yang dibaca.
- **Catatan estetika (diteruskan dari BUILD, terkonfirmasi):** rumput di tepi frame memang terlihat seperti alang-alang tinggi — rumpun kerucut hijau runcing yang menjulang setinggi ~setengah badan Benih, menonjol di kiri-kanan setiap frame. Bukan bug fungsional; bila Ageel menilai mengganggu, kecilkan skala tuft di `world3d.js` (POC 3).

## 7. Blocker / risiko

- **Tidak ada blocker.** Semua gate LOLOS; 0 frame gagal; MP4 valid.
- View samping MASIH rusak by design (keputusan B1 (b) — tidak diperbaiki, tidak dipakai di shot ini). Jangan pakai shot samping dari model ini sebelum remodel profil.
- Loadavg sempat 4,57 di akhir run ink — hanya catatan kapasitas; jangan render paralel dengan pekerjaan berat lain.
- `yuvj420p` (full-range) pada MP4 — kosmetik; bila pipeline hilir menuntut `yuv420p` limited-range eksplisit, tambahkan `-vf scale=in_range=pc:out_range=tv` saat encode final nanti.

## 8. Artefak

Root: `~/workspace/gimana-sih-audit/tahap3/shorts/example/poc2-shot/`

- Laporan ini: `run-findings.md`
- Frame: `runs/frugal/rep1/` (150 JPG + `report.json` + `qc.json`), `runs/ink/rep1/` (150 JPG + `report.json` + `qc.json` + `contact-sheet.jpg`)
- MP4: `encode/out/poc2-shot.mp4` (5,00 dtk, 150 frame, 1080×1920, H.264, 1,6 MB)
- Build notes agen BUILD: `build-notes.md` (tidak diubah)
