# POC 3 — TEMUAN MENTAH AGEN RENDER + QC

**Tanggal:** 28 Nov 2026 ~09:47–12:00 WIB (render + QC + encode + inspeksi visual).
**Mesin:** Node v24.22.1, 4 CPU, RAM ~8 GB, Chromium headless SwiftShader (render CPU).
**Tugas:** render penuh 1525 frame (frugal + ink) + encode MP4 + QC + inspeksi visual.
**Bukan tugas ini:** `poc3-report.md` (koordinator), video 3D pertama penuh (belum dimulai).

---

## 1. Hasil render — waktu per frame (detik/frame, n=1525)

| Varian | Mean | Median | Min | Maks | p95 | Σ render murni | Wall-clock |
|---|---|---|---|---|---|---|---|
| frugal | 0,848 | **0,860** | 0,54 | 1,34 | 1,09 | 1292,9 dtk | 21 mnt 41 dtk (02:47:02–03:08:42 UTC) |
| ink | 1,627 | **1,580** | 1,10 | 2,82 | 2,10 | 2478,9 dtk | ~42 mnt total (dua run, lihat §1a) |

1525/1525 frame kedua varian, **0 gagal, 0 retry, 0 page error**, 0 console error.
Ink ≈ 1,92× frugal (delta median +0,72 dtk/f).

### 1a. Interupsi runtime saat render ink (bukan kegagalan render)

- Run ink 1 (03:08:45 UTC) terputus oleh **restart runtime** di ~f0330 (331 frame di disk, 330 tercatat di report.json).
- **Resume dari checkpoint berhasil**: run ink 2 (perintah sama) melewati 331 frame yang sudah ada, merender 1194 frame sisanya, selesai 03:50:41 UTC, exit 0. **0 frame hilang / dirender ulang.**
- Satu-satunya kerusakan: entri waktu frame **f0330 hilang** dari report.json ink (n detik = 1524, bukan 1525). File `f0330.jpg` sendiri VALID — terverifikasi: ukuran 135.467 byte (konsisten dengan tetangga f0329 135.637 / f0331 133.751), PIL load OK, 1080×1920 RGB. Penyebab: restart terjadi sebelum checkpoint 10-frame menulis detik f0330. Kosmetik, bukan kehilangan frame.

### 1b. Resource

| Varian | Peak RSS Chrome | Peak RSS Node | Loadavg awal → akhir (1 mnt) |
|---|---|---|---|
| frugal | 642,7 MB | 145,6 MB | 0,96 → 3,35 |
| ink | 705,7 MB | 141,0 MB | 2,20 → 0,42 |

Peak RSS Chrome maks 705,7 MB — aman untuk RAM ~8 GB; 0 OOM/crash selama render.
Loadavg sempat 4,76 (frugal) / 4,32 (ink) sesaat tanpa menggagalkan satu frame pun.
Ukuran run: frugal 130 MB, ink 192 MB (1525 JPG @1080×1920 tiap varian).

### 1c. Ekstrapolasi (median, render murni)

Video 50,82 dtk @30fps = 1525 frame: frugal ~21,5 mnt, ink ~41,3 mnt.
@60fps = 3050 frame: frugal ~43 mnt, ink ~83 mnt. Sesuai proyeksi build-notes (frugal ~20 mnt, ink ~40 mnt).

---

## 2. QC — verdict per cek

### 2a. CATATAN METODE: qc-poc3.py OOM pada run penuh

Run penuh `qc-poc3.py` (1525 frame) **di-kill OOM dua kali** (exit 137): skrip menyimpan
SEMUA frame sebagai float32 dalam dict (`frames[f] = a`, ~25 MB/frame → ~38 GB untuk
1525 frame). Di POC 2 (150 frame, ~3,7 GB) masih selamat; di video penuh tidak bisa.
**Workaround yang dipakai (metrik identik, rumus sama):** `qc-poc3.py` dijalankan per
chunk 150 frame (11 chunk: 10×150 + 1×25), lalu digabung dengan `/tmp/poc3-merge-qc.py`
+ 10 pasangan batas chunk (149→150, 299→300, …, 1499→1500) yang dihitung terpisah
dengan rumus `mean(|a-b|)` yang sama. Hasil gabungan ditulis ke `runs/<varian>/rep1/qc.json`
dengan skema sama + blok `freeze.per_shot` tambahan. Chunk 150 frame: ~24 dtk, semua lolos
kecuali frugal chunk 300–449 (lihat §2b). Rekomendasi: perbaiki `qc-poc3.py` ke streaming
(jangan simpan semua frame) sebelum video penuh berikutnya.

### 2b. FREEZE GATE (dinilai pada frugal, tanpa ink — pola POC 2) — **GAGAL (1 shot)**

| Shot | Frame | n | Mean diff | Min diff | Pasangan beku | Segmen beku terpanjang | Verdict |
|---|---|---|---|---|---|---|---|
| S1 HOOK | 0–216 | 217 | 1,194 | 0,625 | 0 | 0 f | LOLOS |
| S2 SETUP | 217–436 | 220 | 1,136 | **0,445** | 3 (f419, 420, 421) | **4 f (f419–422)** | **GAGAL (maks 3 f)** |
| S3 RAYLEIGH | 437–727 | 291 | 4,703 | 3,895 | 0 | 0 f | LOLOS |
| S4 UNGU | 728–993 | 266 | 1,493 | 0,803 | 0 | 0 f | LOLOS |
| S5 SUNSET | 994–1265 | 272 | 1,054 | 0,486 | 3 (f1008, 1249, 1250) | 3 f (f1249–1251) | LOLOS (tepat di batas) |
| S6 MITOS | 1266–1486 | 221 | 1,261 | 0,616 | 0 | 0 f | LOLOS |
| S7 CLOSING | 1487–1524 | 38 | 0,918 | 0,537 | 0 | 0 f | LOLOS |

Global frugal: mean diff **1,886**, min 0,445, 6/1524 pasangan beku (0,39%), segmen terpanjang 4 f.
Global ink (referensi): mean diff **2,934**, min 1,027, **0 pasangan beku, segmen 0 f — semua shot LOLOS**
(S1 2,588/1,380; S2 2,030/1,027; S3 5,668/4,702; S4 2,845/1,741; S5 1,750/0,873; S6 2,312/1,140; S7 1,913/1,178).

**Anatomi kegagalan S2:** bukan beku keras — penurunan mulus. Diff ekor S2 (frugal):
f410–418: 0,568→0,529; **f419: 0,479; f420: 0,445; f421: 0,489**; f422: 0,528; f423: 0,565;
f424+: 0,64–0,91. Tiga nilai di bawah 0,5 hanya selisih 0,011–0,055 dari ambang.
Strip visual f415–425 (frugal + ink): adegan tetap merayap pelan (prisma/sinar bergeser);
di ink pasangan yang sama 1,027–1,114 — **video final (ink) tidak menunjukkan beku**.
Margin S5/S7 dari smoke terkonfirmasi: S5 min 0,486 (f1008 terisolasi 0,494 + f1249–1250
di ujung shot, matahari sudah rendah, titik biru sudah memudar); S7 min 0,537 — lolos,
tapi S7 tetap margin tertipis kedua setelah S5.

### 2c. Cek lain (kedua varian)

| Cek | Frugal | Ink |
|---|---|---|
| Kelengkapan | 1525/1525, 0 hilang, 0 size-0 | 1525/1525, 0 hilang, 0 size-0 |
| Frame hitam | 0 | 0 |
| Pita subtitle y 1440–1610 | mean brightness 156,9; piksel gelap maks 2,56% | mean 152,6; piksel gelap maks 2,56% |
| Keberadaan Benih (shot 1/2/4/7) | fraksi warna Benih min **0,8760** | min **0,8610** |
| `brightness_variation` | tidak digate-kan (Step 0 A2) | tidak digate-kan |

Catatan merge: `benih_presence` sempat terbaca min 0,0000 karena chunk murni shot diagram
(S3/S5/S6) tidak punya frame Benih (min default 0,0) — sudah diperbaiki di skrip merge
(hanya chunk yang menyentuh shot Benih yang dihitung). Nilai benar: 0,8760 / 0,8610.

**Verdict QC gabungan: frugal GAGAL (hanya freeze S2, 1 frame di atas batas); ink LOLOS semua.**

### 2d. Sinkronisasi VO ↔ animasi (batas shot story.js vs phrases-final.json)

- Deviasi **awal** shot vs awal frasa pertama: **≤ 0,01 dtk di semua 7 shot** (cut jatuh
  tepat di awal frasa berikutnya; S1 0,00; S2–S7 0,00–0,01).
- Frasa terakhir tiap shot berakhir **0,44–0,74 dtk sebelum cut** (jeda alami antar frasa:
  S1→S2 0,58; S2→S3 0,50; S3→S4 0,52; S4→S5 0,74; S5→S6 0,46; S6→S7 0,44).
- **Tidak ada frasa yang terpotong tengah.** Tiga "pelanggaran" semu dari cek ketat
  (S2 frasa mulai 7,22 vs shot 7,23; S3 14,56 vs 14,57; S7 49,56 vs 49,57) hanyalah
  pembulatan 0,01 dtk = 1/3 frame di batas.
- VO 50,82 dtk vs video 1525 frame = 50,83 dtk — ekor 0,01 dtk. **Sinkronisasi LOLOS.**

### 2e. Loudness MP4 final (ffmpeg loudnorm, target −14)

- Integrated: **−22,64 LUFS**; True Peak: **−4,51 dBTP**; LRA: **1,70 LU**.
- **~8,6 LU di bawah target −14** — jauh lebih pelan dari pilot/TEST 2 (~−15,2 LUFS).
  TP aman (tidak clipping), LRA sangat sempit (narasi stabil). File VO-nya sendiri yang
  pelan (cache TEST 2, tidak dinormalisasi saat mux). **Keputusan normalisasi di tangan
  koordinator/Ageel — MP4 ini TIDAK dinormalisasi** (tugas hanya melapor).

### 2f. MP4 final — terverifikasi

`example/poc3-langit-biru/encode/out/Kenapa-Langit-Berwarna-Biru-3D.mp4`
H.264, 1080×1920, 30 fps, **1525 frame**, durasi **50,833333 dtk**, **26.412.892 byte**,
`pix_fmt=yuv420p` (**bukan yuvj420p** — catatan POC 2 §5c TERPERBAIKI via
`-vf scale=in_range=pc:out_range=tv`), AAC 44,1 kHz mono 192 kbps, faststart.
Encode: `ffmpeg -framerate 30 -i runs/ink/rep1/f%04d.jpg -i voice-….mp3 -vf
scale=in_range=pc:out_range=tv -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p
-r 30 -c:a aac -b:a 192k -shortest -movflags +faststart`.
Catatan: MP3 VO berdurasi 51,22 dtk (0,39 dtk lebih panjang dari video — ekor/padding);
`-shortest` memotong audio di akhir video; frasa terakhir berakhir 50,82 dtk, aman.

Verifikasi silang 3 frame MP4 vs JPG sumber (f0100/f0700/f1200):
- mentah: mean abs diff **1,37–1,44** (termasuk pergeseran level pc→tv; signed mean −0,79);
- setelah JPG sumber dilewatkan filter tv yang sama: **1,15–1,22 (kompresi saja)**.
Lebih tinggi dari POC 2 (0,47–0,61) karena scene POC 3 jauh lebih detail
(gradien + garis ink halus + partikel) — tetap ~0,5% skala 0–255; frame MP4 f0700
dilihat langsung: isi identik dengan JPG, level tidak wash-out. **MP4 setia terhadap render.**

### 2g. `npm test` — HIJAU

25 tes OK (0,604 dtk), dari root repo `tahap3/shorts`.

---

## 3. Inspeksi visual (dibaca sendiri — contact sheet 21 frame ink + 8 frame full-res)

Dibaca: contact sheet 7 shot × (awal/tengah/akhir) + full-res f0108 (S1), f0326/f0431 (S2),
f0582 (S3), f0860 (S4), f1129 (S5), f1376 (S6), f1505 (S7), strip beku f415–425
(frugal+ink), frame MP4 f0700.

### 3a. Per shot

- **S1 HOOK — bagus.** Benih depan penasaran (mata besar, mulut "o", alis naik, menengadah),
  matahari kuning besar kiri-atas utuh tidak terpotong, awan, padang + bukit + bunga.
  Identitas utuh (sage, perut krem, tepat 2 daun + kuncup terracotta, pipi menempel,
  outline ink rapi). Framing dekat (~37% tinggi frame) — perbaikan POC 2 §6 terasa.
  Kaki di atas pita subtitle; pita bawah tanah hijau polos.
- **S2 SETUP — terbaca, 2 catatan.** Prisma kaca biru pucat terbaca sebagai segitiga besar;
  sinar putih (batang krem) masuk dari kiri; kipas 7 warna keluar ke kanan — **tapi ujung
  kipas terpotong tepi kanan frame** (kipas tidak terlihat utuh). Cameo Benih 3/4 kiri-bawah
  menunjuk — lihat §3b (arah tunjuk). Rumput sudah lebih kecil dari POC 2, tapi rumpun
  di kiri-kanan Benih masih cukup menonjol (setinggi ~1/3 badan).
- **S3 RAYLEIGH — terbaca.** Pita atmosfer transparan + molekul (bola biru/abu/krem),
  partikel BIRU menyebar radial ke segala arah (termasuk keluar pita), sinar MERAH lurus
  horizontal menembus ke kanan. Biru-vs-merah jelas. Catatan: komposisi agak kosong —
  pita hanya ~40% tinggi frame, ruang biru polos besar di atas/bawah; sinar merah
  terpotong tepi kanan (wajar, sinar menembus).
- **S4 UNGU — bagus, terbaca.** Strip spektrum 7 warna jelas di atas; pita ozon teal;
  sinar ungu vertikal pendek berhenti + memudar di ozon; sinar biru diagonal dari segmen
  BIRU (bukan kuning — bug build #6 tidak kambuh) ke mata besar (pupil berdenyut + titik
  biru di pupil). Cameo Benih berpikir kiri-bawah: alis asimetris + mulut datar terbaca.
  Minor: satu awan menutupi sebagian strip spektrum (segmen oranye/kuning) di f0860.
- **S5 SUNSET — terbaca, paling minimal.** Langit oranye hangat, **satu matahari**
  (bug matahari ganda build #5 TIDAK kambuh; hanya cincin halo tipis), 3 pita atmosfer
  hangat diagonal, titik biru memudar + titik merah/jingga terus ke tanah, bukit siluet
  coklat. Catatan: sepertiga atas dan bawah frame = oranye polos (kosong, tapi sesuai
  desain senja + pita subtitle harus bersih).
- **S6 MITOS — terbaca.** Laut biru bawah + langit atas, ombak garis putih bergerak,
  titik biru hamburan di langit makin terang/biru. Panah "pantulan" (f1271) → **X merah
  besar** (f1376, setelah panah memudar) — bantahan mitos jelas. Pita subtitle = laut
  biru, cukup terang (QC: gelap maks 2,56%).
- **S7 CLOSING — bagus.** Benih depan senang (mata ∩, senyum besar + lidah terracotta),
  melambai + angguk, framing dekat. Minor: lengan melambai naik ~45° (tidak tinggi);
  tetap terbaca sebagai lambaian. 38 frame terasa cukup — lambaian + blink muat.

### 3b. TEMUAN VISUAL UTAMA: arah "menunjuk" S2/S4 terbalik dari diagram

Pose `menunjuk` (lengan kanan −1,05 rad) di S2 dan S4 **tampak mengarah ke kiri-atas
frame, sementara diagram (prisma S2 / spektrum+mata S4) berada di kanan-atas Benih**.
Terverifikasi di 4 frame: f0326 + f0431 (S2, 3/4) dan f0733 + f0860 (S4, depan) —
lengan yang terangkat selalu di sisi kiri frame, lengan satunya horizontal ke kanan.
Di POC 2 pose yang sama terbaca "menunjuk kanan-atas"; di POC 3 arahnya terbalik
(kemungkinan orientasi grup Benih/kamera berbeda — bukan tugas render untuk memperbaiki).
Dampak: gestur tidak terbaca sebagai "menunjuk diagram" — penonton melihat Benih
menunjuk ke ruang kosong kiri-atas. Bukan blocker pipeline, tapi perlu keputusan
koordinator/Ageel sebelum video 3D pertama (perbaiki sudut/orientasi lengan, atau
pindahkan cameo ke sisi lain diagram).

### 3c. Bug BUILD lama — tidak kambuh

- Bug #1 (properti putih — `mat()` salah argumen): **tidak kambuh**. Prisma biru pucat,
  spektrum berwarna, X merah, laut biru, titik biru — semua berwarna benar.
- Bug #5 (matahari ganda S5): **tidak kambuh** — satu matahari.
- Bug #6 (sinar biru S4 dari segmen kuning): **tidak kambuh** — dari segmen biru.
- Bug #2 (elemen keluar frame): tidak ada elemen penting yang hilang — hanya ujung
  kipas S2 dan sinar S3 yang keluar tepi kanan (by design, sinar/kiipas berlanjut).
- Tidak ada teks on-screen / subtitle burn-in (sesuai workflow). Tidak ada BGM/SFX (VO saja).

### 3d. Transisi antar shot

Hard cut di semua batas shot (f216→217, 436→437, 727→728, 993→994, 1265→1266, 1486→1487):
scene berganti total, tidak ada frame hitam/rusak di batas (QC: 0 frame hitam).
Tidak ada dissolve — sesuai desain (tidak ada transisi antar-shot yang dirancang).

---

## 4. Blocker / risiko untuk koordinator

1. **Freeze gate frugal GAGAL di S2 — 4 frame vs maks 3** (§2b). Nilai marginal
   (0,445–0,489), ink lolos semua (min 1,027), strip visual menunjukkan rayapan pelan
   bukan beku keras. Opsi: (a) terima sebagai marginal (video final = ink, tidak tampak
   beku); (b) perkuat ambient di ekor S2 (f410–423) lalu re-render S2 saja; (c) tinjau
   ulang ambang/gate. S5 juga di batas (3 f, min 0,486) — pantau di video berikutnya.
2. **Loudness −22,64 LUFS vs target −14** (§2e) — VO jauh lebih pelan dari pilot.
   Perlu keputusan: normalisasi audio saat encode final / di tahap produksi, atau terima.
3. **Arah menunjuk S2/S4 terbalik** (§3b) — gestur tidak mengarah ke diagram.
4. **qc-poc3.py OOM pada video penuh** (§2a) — wajib streaming sebelum video 3D pertama
   (atau pertahankan pola chunk 150 frame yang terbukti jalan di sini).
5. **Runtime restart** memutus render ink di f0330 — resume/checkpoint terbukti bekerja,
   0 frame hilang. Risiko proses panjang tetap ada; pola resume sudah tepat.
6. Minor visual (bukan blocker): kipas S2 terpotong tepi kanan; S3 agak kosong di luar
   pita; awan menutup sebagian spektrum S4 sesaat; lambaian S7 ~45°; rumput masih
   menonjol di sekitar Benih S2.

---

## 5. Artefak

Root kerja: `~/workspace/gimana-sih-audit/tahap3/shorts/example/poc3-langit-biru/`

- Temuan mentah ini: `run-findings.md`
- MP4 final: `encode/out/Kenapa-Langit-Berwarna-Biru-3D.mp4` (26,4 MB, 50,83 dtk)
- Frame: `runs/frugal/rep1/` (1525 JPG + `report.json` + `qc.json`),
  `runs/ink/rep1/` (1525 JPG + `report.json` + `qc.json` + `contact-sheet.jpg`)
- QC chunk mentah: `/tmp/poc3-qc/{frugal,ink}/chunk*.json` (11 chunk/varian)
- Skrip gabung QC: `/tmp/poc3-merge-qc.py`; cek sinkronisasi: `/tmp/poc3-sync-check.py`
- Strip beku f415–425 + crop Benih S2/S4: `/tmp/poc3-xcheck/`

## 6. Batasan

- Tidak ada push/branch; `engine/benih3d.js` tidak disentuh; tidak ada file di luar
  `example/poc3-langit-biru/` yang diubah (kecuali `npm test` dari root, read-only).
- Tidak ada subtitle (SRT/ASS) dibuat dan tidak ada burn-in; tidak ada BGM/SFX.
- `poc3-report.md` TIDAK ditulis (tugas koordinator). Video 3D pertama penuh TIDAK dimulai.
- Semua angka berlaku di VM ini (SwiftShader CPU, 4 CPU, ~8 GB RAM).
