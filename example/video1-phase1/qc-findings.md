# FASE 1 — QC BEKU 3 LAPIS + STREAMING (video 3D pertama penuh)

**Tanggal:** 28 Nov 2026
**Status:** SELESAI + terverifikasi pada frame POC 3 dan POC 2.
**Cakupan:** hanya tool QC + verifikasi. Fase 2 (animasi video penuh) TIDAK dimulai.
Tidak ada VO yang di-generate, tidak ada subtitle yang dibuat.

## 1. Ringkasan

Tool baru **`tools/qc3d-freeze.py`** (QC beku 3 lapis, streaming, manifest-driven)
menggantikan pola `qc-poc3.py` untuk cek kebekuan — `qc-poc3.py` lama TIDAK
diubah (tetap menjadi artefak POC 3). Verifikasi:

| Uji | Hasil |
|---|---|
| POC 3 frugal, 1525 frame penuh | **GAGAL (benar)** — S2 ter-flag persis seperti yang diketahui (f419–422, segmen 4 frame); S5/S7 marginal |
| POC 2 frugal, 150 frame (regresi) | **LOLOS** — 0 pasangan beku, mean 0,972 / min 0,701 (identik dengan qc.json lama) |
| POC 3 ink, 1525 frame (referensi) | 0 beku, mean 2,934 / min 0,873 — verdict **REFERENSI** (gate tidak otoritatif pada ink, Step 0 A4) |
| Peak memory POC 3 penuh | **181,5 MB** (vs ~38 GB OOM `qc-poc3.py`) — target < 2 GB tercapai dengan margin ~11× |

## 2. Desain 3 lapis

### Lapis A — Motion contract per shot (assessment §8)

Manifest per shot mendeklarasikan elemen yang HARUS bergerak:

- **Benih:** `benih_leaves` (tunas/daun), `benih_head` (mata/alis/mulut),
  `benih_body` (badan + perut + kaki) — tiga region terpisah.
- **Hero:** objek utama shot itu (matahari, prisma, pita Rayleigh, spektrum,
  X merah, lengan melambai, …).
- **Kamera:** `camera_probe` — region geometri STATIS tanpa objek animasi
  (tepi bukit, pita ozon, garis horizon). Gerak di sana hanya bisa berasal
  dari drift kamera. Ambang lebih rendah (default 0,2, bukan 0,5) karena
  drift atas tepi statis menghasilkan diff kecil.
- **Environment:** minimal 1 elemen environment harus bergerak per shot
  (awan, rumput, ombak, …).

Verdict per elemen memakai **mean full-series** (semua pasangan berurutan).
Mean sampled (stride 10) dilaporkan sebagai cross-check, BUKAN penentu
verdict — alasannya di §5.

### Lapis B — Freeze gate per region

Untuk tiap region (termasuk region sintetis `"frame"` = seluruh frame minus
region teks) dihitung deret mean-abs-diff **pasangan BERURUTAN**.
Ambang dipertahankan dari POC 2/3: **diff < 0,5 = beku; segmen beku
terpanjang ≤ 3 frame**. Gate dinilai pada **varian frugal (tanpa ink)**.

- Verdict shot memakai region `"frame"` — identik dengan gate
  `qc-poc2.py`/`qc-poc3.py`, sehingga hasil bisa dibandingkan langsung
  dengan laporan lama.
- Flag beku **per region** dilaporkan sebagai **diagnostik, BUKAN gate**
  (alasannya di §5: region kecil secara sah bisa "beku" belasan frame
  sementara frame global tetap bergerak — POC 2 yang lolos pun punya
  flag region 9–12 frame).
- Teks on-screen di-mask dari semua skor (region `text_regions` di
  manifest + role `text`). POC 2/3 tidak punya teks on-screen, jadi
  daftarnya kosong — tapi jalur mask-nya sudah diuji (§6).

### Lapis C — Kontinuitas gerakan

Dari deret diff per shot:

1. **Dip** — semua segmen berurutan di bawah ambang, beserta batas segmen
   (frame awal–akhir), kedalaman penurunan (ambang − diff minimum), dan
   apakah gerakan **pulih sesudahnya** (stop-then-resume).
2. **Pasangan marginal** — diff di atas ambang tapi dalam 10% dari ambang
   (default `--marginal-pct 0.10`).
3. **Tren peluruhan** — mean diff sepertiga akhir shot vs sepertiga awal;
   flag bila turun > 30% (pola Step 0 A6).

## 3. Ambang (default, bisa di-override per manifest / CLI)

| Ambang | Nilai | Sumber |
|---|---|---|
| Freeze diff | 0,5 | POC 2/3 |
| Segmen beku maks | 3 frame | POC 2/3 |
| Kontrak elemen (mean full-series) | ≥ 0,5 | POC 2/3 |
| Kontrak camera probe | ≥ 0,2 | kalibrasi §5 (drift atas tepi statis) |
| Marginal | dalam 10% di atas ambang | baru (Lapis C) |
| Peluruhan | flag bila akhir < 70% awal | baru (Lapis C, pola Step 0 A6) |
| Contract stride (cross-check sampling) | 10 pasangan | "sampling tiap 10–15 frame" |

## 4. Arsitektur streaming + peak memory terukur

Satu pass atas frame berurutan. Yang dipegang di memori pada satu waktu:
frame sebelumnya + frame sekarang (float32) + satu peta diff 2D
(1080×1920 float32). Yang disimpan: hanya statistik berjalan (deret diff
per region, akumulator kontrak, daftar dip) — **tidak pernah** seluruh
frame. `qc-poc3.py` menyimpan semua frame sebagai float32
(~25 MB/frame → ~38 GB untuk 1525 frame; di-kill 2× exit 137).

| Run | Frame | Peak RSS (ru_maxrss) | Wall-clock |
|---|---|---|---|
| POC 2 frugal | 150 | 156,6 MB | 14,4 dtk |
| POC 3 frugal | 1525 | **181,5 MB** | 165,5 dtk |
| POC 3 ink | 1525 | 181,5 MB | 115,1 dtk (cache hangat; run dingin pertama 226,7 dtk) |
| Uji mask teks (POC 2) | 150 | 156,6 MB | 33,9 dtk |

Peak RSS praktis tidak tumbuh dengan jumlah frame (150 → 1525 frame:
156,6 → 181,5 MB — selisihnya noise/alloc, bukan akumulasi frame).
Jauh di bawah target < 2 GB dan di bawah OOM ~38 GB `qc-poc3.py`
(≈ 210× lebih kecil).

## 5. Keputusan desain yang diuji (bukan asumsi)

### 5a. Gate beku HARUS pasangan berurutan — stride-10 tidak bisa melihat S2

Kontrol yang dijalankan di ekor S2 (frugal):

| Perbandingan | Nilai |
|---|---|
| f410 vs f420 (stride 10) | 1,874 |
| f415 vs f425 (stride 10) | 1,915 |
| f419 vs f429 (stride 10) | 2,417 |
| f420 vs f430 (stride 10) | 2,523 |
| f419 vs f420 (berurutan) | **0,479** |
| f420 vs f421 (berurutan) | **0,445** |
| f421 vs f422 (berurutan) | **0,489** |

Pasangan (f, f+10) mengukur gerak 10 frame sekaligus (1,87–2,52 — jauh di
atas ambang 0,5), jadi pemindaian stride-10 **tidak akan pernah** menandai
penurunan 4 frame S2. Karena itu "sampling tiap 10–15 frame" diterapkan
pada **kontrak Lapis A** (statistik gerak per elemen sepanjang shot),
sementara **gate beku Lapis B memakai pasangan berurutan**. Ini satu-satunya
cara memenuhi dua syarat sekaligus: (a) ambang 0,5 / maks 3 frame
dipertahankan, (b) S2 f419–422 tetap ter-flag.

### 5b. Verdict kontrak memakai mean full-series, bukan sampled

Pada region gerak bursty (partikel lewat sesekali, tepi statis), mean
sampled stride-10 ber-varians besar:

| Region | Mean sampled (stride 10) | Mean full-series |
|---|---|---|
| POC 3 S3 `camera_probe` | 2,665 | 0,663 |
| POC 3 S6 `x_merah` | 5,195 | 1,977 |
| POC 3 S3 `langit_luar_pita` | 2,030 | 0,479 |
| POC 3 S4 `camera_probe` | 0,291 | 0,608 |

Di kasus verifikasi ini verdict-nya sama (semua lolos di kedua basis), tapi
selisih sampai 4× berarti verdict berbasis sampling bisa terbalik di dekat
ambang. Karena menghitung region mean atas semua pasangan praktis gratis
(peta diff sudah dihitung untuk Lapis B), verdict memakai full-series;
nilai sampled tetap dilaporkan sebagai cross-check.

### 5c. Flag beku per region = diagnostik, bukan gate

Region kecil secara sah bisa "beku" lama sementara shot-nya sehat:

- POC 2 (lolos, global min 0,701): `lengan_melambai` segmen 9f (lengan
  MENAHAN pose menunjuk f90–119 — diam by design), `awan` 11f,
  `camera_probe` 12f (drift sinusoidal melewati titik balik kecepatan ~0).
- POC 3 S1 `awan` 63f, S2 `awan` 56f, S4 `awan` 114f, S5 `camera_probe`
  83f — awan bergerak lambat dan halus; di dalam region yang sebagian
  besar langit/awan polos, diff per pasangan ~0,003–0,02 untuk waktu lama.

Bila flag region dijadikan gate, POC 2 yang sudah terbukti baik pun akan
GAGAL. Gate tetap deret whole-frame (region `"frame"`).

### 5d. Camera probe: sinyalnya intermiten — itu sifat drift, bukan bug

Drift kamera sinusoidal → kecepatan sesaat melewati ~0 di titik balik.
Karena itu probe sering mencatat `min_diff` ~0,00x dan run beku panjang,
sementara mean sepanjang shot 0,59–1,85 (lolos ambang 0,2). Kontrak
menilai probe dari **mean sepanjang shot**, bukan dari pasangan individual.

## 6. Hasil verifikasi

### 6a. POC 3 frugal — 1525 frame (`example/poc3-langit-biru/runs/frugal/rep1/`)

Laporan lengkap: `example/poc3-langit-biru/qc3d-freeze-frugal.json`.
**Verdict: GAGAL (benar — mereproduksi kegagalan yang sudah diketahui).**

Global: mean **1,886**, min **0,445**, pasangan beku
**[419, 420, 421, 1008, 1249, 1250]**, segmen terpanjang **4 frame** —
**identik dengan `qc.json` mentah `qc-poc3.py`** (mean/min/pasangan beku
sama persis; mean per shot yang dihitung dari `pair_diffs` mentah juga
cocok persis: S1 1,108 · S2 0,888 · S3 4,533 · S4 1,225 · S5 0,696 ·
S6 1,060 · S7 0,918).

| Shot | Freeze mean / min | Segmen | Verdict | Kontrak | Dip (Lapis C) |
|---|---|---|---|---|---|
| S1 HOOK f0–216 | 1,108 / 0,625 | 0f | LOLOS | LOLOS (env 2/2) | — |
| S2 SETUP f217–436 | 0,888 / **0,445** | **4f** | **GAGAL** | LOLOS (env 1/1) | f419–422, min 0,445, kedalaman 0,055, **pulih** |
| S3 RAYLEIGH f437–727 | 4,533 / 3,895 | 0f | LOLOS | LOLOS (env 1/1) | — |
| S4 UNGU f728–993 | 1,225 / 0,803 | 0f | LOLOS | LOLOS (env 1/1) | — |
| S5 SUNSET f994–1265 | 0,696 / 0,486 | 3f | LOLOS (tepat di batas) | LOLOS (env 1/1) | f1008–1009 (2f, kedalaman 0,006, pulih); f1249–1251 (3f, kedalaman 0,014, pulih); **19 pasangan marginal** (min 0,511) |
| S6 MITOS f1266–1486 | 1,060 / 0,616 | 0f | LOLOS | LOLOS (env 1/1) | — |
| S7 CLOSING f1487–1524 | 0,918 / **0,537** | 0f | LOLOS | LOLOS (env 2/2) | 2 pasangan marginal (f1511–1512, min 0,537) |

**Anatomi S2 (temuan baru dari analisis per region):** di ekor S2, TIDAK
ADA SATU PUN region Benih/hero yang turun di bawah 0,5 (daun min 0,880;
kepala 1,006; badan 1,256; prisma 0,710). Penurunan itu murni ambient:
region `awan` beku f396–435 dan `camera_probe` beku f406–424. Jadi
kegagalan S2 BUKAN "Benih/prisma berhenti" — melainkan **awan + drift
kamera yang melemah di ekor shot**, sementara karakter dan diagram tetap
bergerak. Ini memperkuat rekomendasi POC 3 §6 item 1 (perkuat ambient di
ekor shot diagram) dan memberi sasaran yang presisi: ambient, bukan hero.

**S5 lebih tipis dari yang tertulis di laporan POC 3:** mean shot S5 yang
benar adalah **0,696** (bukan 1,054) dengan **19 pasangan marginal** —
S5 adalah shot dengan mean terendah kedua setelah S2, dan satu-satunya
shot selain S2 yang punya dip. Tetap LOLOS (segmen terpanjang 3f, tepat
di batas), tapi margin-nya paling tipis. Dip S5 juga ambient-driven
(hero `matahari` min 2,425; `pita_atmosfer` min 1,756; `tepi_bukit` min
0,873 — tidak ada yang beku).

**S7 marginal terkonfirmasi:** min 0,537 (2 pasangan marginal f1511–1512),
tanpa dip. Semua region Benih/hero/env tidak pernah beku.

**Tidak ada flag peluruhan > 30%** di shot mana pun (rasio akhir/awal
0,82–1,23) — pola Step 0 A6 tidak terulang di POC 3.

**Kontrak Lapis A: semua 7 shot LOLOS.** Setiap elemen required bergerak
(daun/badan/kepala Benih, hero, camera probe) + ≥1 environment per shot.
Nilai per elemen ada di `qc3d-freeze-frugal.json` → `layer_a_motion_contract`.

### 6b. POC 2 frugal — 150 frame, regresi (`example/poc2-shot/runs/frugal/rep1/`)

Laporan: `example/poc2-shot/qc3d-freeze-frugal.json`. **Verdict: LOLOS.**
Mean 0,972 / min 0,701 / 0 pasangan beku / segmen 0f — identik dengan
qc.json lama. Kontrak LOLOS (env 2/2), 0 dip, 0 marginal, tanpa peluruhan
(rasio 1,169).

### 6c. POC 3 ink — 1525 frame, referensi (`example/poc3-langit-biru/runs/ink/rep1/`)

Laporan: `example/poc3-langit-biru/qc3d-freeze-ink.json`.
**Verdict: REFERENSI** (bukan LOLOS — gate hanya otoritatif pada frugal).
Global mean 2,934 / min 0,873 / 0 beku — identik dengan angka ink di
poc3-report.md §3a. Ini sekaligus mengonfirmasi Step 0 A4: ink
menggelembungkan diff (S2 yang gagal di frugal "lolos" di ink, min 1,027
vs 0,445) — alasan gate TIDAK BOLEH dinilai pada ink.

### 6d. Uji jalur mask teks

Manifest POC 2 dengan `text_regions` palsu [[540,0,1080,160]] (menutupi
awan): global mean berubah 0,972 → 0,926 dan min 0,701 → 0,637 — mask
bekerja (region yang di-mask keluar dari skor). Efek samping yang benar:
elemen `awan` yang region-nya tertutup penuh oleh mask dilaporkan
GAGAL (diff 0,0) — bukan lolos diam-diam. **Aturan authoring manifest:
region teks tidak boleh menutupi region elemen** (bila terjadi, tool
melaporkannya sebagai gagal, bukan menyembunyikannya).

## 7. Diskrepansi yang ditemukan (bukan dari tool ini)

**Tabel per-shot di `poc3-report.md` §3a tidak cocok dengan `qc.json`
mentah untuk S1–S6** (hanya S7 yang cocok). Contoh: S5 mean 1,054 di
laporan vs **0,696** dari `pair_diffs` mentah; S2 1,136 vs 0,888; S4 1,493
vs 1,225. Tool baru cocok **persis** dengan data mentah `qc.json` pada
kedua varian (frugal dan ink: global mean/min, pasangan beku, dan mean
per shot yang dihitung ulang dari `pair_diffs`). Verdict per shot di
laporan (S2 GAGAL, lainnya LOLOS) tetap benar — yang meleset hanya angka
mean per shot di tabel laporan. Penyebabnya tidak bisa dipastikan (skrip
gabung chunk `/tmp/poc3-merge-qc.py` sudah tidak ada); data mentah yang
tersimpan adalah yang benar. Laporan JSON baru menyimpan `pair_diffs`
lengkap supaya angka per shot bisa dihitung ulang kapan pun.

## 8. Cara pakai untuk video penuh Fase 2

```bash
# 1. Tulis manifest untuk video baru (salin tools/qc-manifest.example.json):
#    - batas shot dari story/timing Whisper
#    - region tiap elemen dari inspeksi frame tengah shot (grid overlay
#      135x160 membantu membaca koordinat; region di POC 3 ditentukan
#      dengan cara ini + grid diff per shot)
#    - text_regions: isi bila ada teks on-screen; kosong bila tidak ada
# 2. Jalankan pada frame FRUGAL (gate otoritatif):
python3 tools/qc3d-freeze.py --frames-dir <dir frame frugal> \
    --manifest <manifest.json> --out <laporan.json>
#    exit 0 = LOLOS, exit 1 = GAGAL (lihat per-shot di laporan JSON)
# 3. Opsional, referensi saja (verdict REFERENSI, bukan LOLOS):
python3 tools/qc3d-freeze.py --frames-dir <dir frame ink> \
    --manifest <manifest.json> --variant ink --out <laporan-ink.json>
```

**Batasan yang diketahui:**

- Region manifest ditulis manual per video (batas shot + kotak region).
  Bila kamera/framing berubah, region harus ditulis ulang — tool tidak
  menebak posisi Benih/hero sendiri.
- `camera_probe` adalah proksi, bukan pengukuran drift kamera secara
  langsung: gerak di region geometri statis *diatribusikan* ke drift
  kamera. Bila objek bergerak masuk ke region probe, bacaannya
  terkontaminasi (nilai mentah tetap dilaporkan apa adanya).
- Cek pita subtitle / keberadaan Benih TIDAK ada di tool ini — tetap
  memakai pola `qc-poc2.py`/`qc-poc3.py` bila dibutuhkan.
- `brightness_variation` tetap tidak di-gate-kan (Step 0 A2).

## 9. Artefak

- `tools/qc3d-freeze.py` — tool QC (baru, reusable, manifest-driven)
- `tools/qc-manifest.example.json` — template + skema manifest
- `example/poc3-langit-biru/qc-manifest.json` — manifest POC 3 (7 shot)
- `example/poc2-shot/qc-manifest.json` — manifest POC 2 (1 shot)
- `example/poc3-langit-biru/qc3d-freeze-frugal.json` — laporan POC 3 frugal
- `example/poc3-langit-biru/qc3d-freeze-ink.json` — laporan POC 3 ink (referensi)
- `example/poc2-shot/qc3d-freeze-frugal.json` — laporan POC 2 frugal
- `example/video1-phase1/qc-findings.md` — dokumen ini
- `qc-poc3.py` lama TIDAK diubah.
