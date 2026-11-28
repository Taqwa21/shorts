# FASE 1 — LOUDNORM: temuan + jalur finish 3D wajib

**Tanggal:** 28 Nov 2026 ~05:10–05:25 WIB
**Status:** SELESAI + terverifikasi pada audio POC 3 (frame + VO asli, file asli tidak diubah)
**Keputusan yang diminta:** tidak ada — loudnorm dua-pass dijadikan default; skrip siap dipakai Fase 2.
**Bukan tugas ini:** Fase 2 (animasi video penuh), generate VO, subtitle dalam bentuk apa pun.

---

## 1. Masalah yang ditemukan (dari laporan POC 3 §3d + §5 item 3)

Jalur encode/finish AKTUAL video 3D bukanlah `tools/finish.sh` — melainkan perintah
ffmpeg mentah sekali-pakai yang ditulis agen render di `run-findings.md`:

- POC 2: `ffmpeg -framerate 30 -i runs/ink/rep1/f%04d.jpg -c:v libx264 -pix_fmt yuv420p -r 30 encode/out/poc2-shot.mp4`
  (tanpa audio sama sekali)
- POC 3: `ffmpeg -framerate 30 -i runs/ink/rep1/f%04d.jpg -i voice-….mp3 -vf scale=in_range=pc:out_range=tv -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -shortest -movflags +faststart`
  (VO mentah di-mux tanpa normalisasi)

Akibatnya MP4 POC 3 keluar **−22,64 LUFS** (~8,6 LU di bawah target −14) dan harus
diperbaiki manual oleh koordinator (single-pass → `*-norm.mp4`, −14,93 LUFS).
`tools/finish.sh` 2D sebenarnya SUDAH punya loudnorm single-pass (ke `mix_norm.wav`),
tapi tidak pernah dipakai di jalur 3D: ia mengharapkan `frames/f%04d.jpg` +
`mix.wav`/`mix_raw.wav` di cwd + logika burn-in subtitle — tidak cocok dengan
struktur `example/poc3-langit-biru/` (frame di `runs/ink/rep1/`, VO saja, tanpa
subtitle). Karena itu loudnorm dibuatkan jalurnya sendiri, bukan ditempel ke
finish.sh.

## 2. Keputusan arsitektur

**Skrip baru `tools/finish3d.sh`** (bukan perluasan `finish.sh`), supaya perilaku
finish.sh 2D untuk artefak pilot/TEST tidak berubah sama sekali — `finish.sh`
tidak disentuh (md5 `2b582a660b44b1dd78a459ba6d3d840c`, masih loudnorm
single-pass `LRA=7` warisan 2D). Alasan memisah, bukan menyatukan:

- Input 3D berbeda: frame dari `runs/<varian>/rep1/` (bukan `frames/`), audio =
  VO final Ageel (atau `mix.wav` bila nanti ada BGM/SFX — tetap masuk sebagai
  `--audio`), tanpa subtitle.
- Pengaturan video 3D berbeda: preset medium / crf 18 + filter
  `scale=in_range=pc:out_range=tv` yang terbukti di POC 3 (bukan preset slow /
  crf 17 + burn-in ASS).
- Gate loudness 3D lebih ketat: gagal gate = tidak ada MP4 final (finish.sh 2D
  hanya melaporkan ebur128 di akhir tanpa menghentikan apa pun).

**Di mana ia terhubung ke jalur encode/finish:**

```
render (JPG frames, runs/ink/rep1/) + VO final Ageel (MP3/WAV)
        │
        ▼
tools/finish3d.sh --frames DIR --audio VO --out OUT.mp4   (MODE ENCODE, jalur Fase 2)
  1. ukur loudness input (loudnorm measure, JSON) — WAJIB, sebelum encode apa pun
  2. loudnorm DUA-PASS -> norm.wav (48 kHz stereo)
  3. GATE pra-encode pada norm.wav: |I+14| <= 0,5 LUFS dan TP <= -1,0 dBTP
     (gagal -> exit 1, encode DIBATALKAN, tidak ada MP4 yang ditulis)
  4. encode: libx264 preset medium crf 18, yuv420p (limited-range via filter tv),
     AAC 192k, -shortest, +faststart
  5. verifikasi akhir pada MP4 final: ukur I/TP/LRA + ffprobe (jumlah frame
     harus = frame sumber, durasi, pix_fmt) + GATE akhir (gagal -> exit 1,
     file tetap ada untuk diagnosis tapi JANGAN dipakai)
  6. tulis OUT.mp4.loudness.json (input/norm/final/gate) + salinan norm.wav
        │
        ▼
MP4 final (tidak pernah ada tanpa normalisasi + pengukuran)
```

Mode kedua, **RENORM** (`--renorm IN.mp4 --out OUT.mp4`): untuk MP4 yang sudah
ter-encode tanpa normalisasi — pola perbaikan koordinator POC 3 §3d. Audio
di-loudnorm (dua-pass), video disalin dengan `-c:v copy` dan hash stream video
input vs output diverifikasi harus sama (bit-identik, tanpa re-encode).

**Tidak ada jalan pintas:** skrip tidak punya flag "tanpa normalisasi".
`--single-pass` hanya mengganti metode normalisasi (tetap loudnorm + tetap
gate); bila hasilnya gagal gate, skrip berhenti dan tidak menulis MP4 final.

## 3. Single-pass vs dua-pass — angka pada audio POC 3 yang sama

Sumber: VO POC 3 (`voice-5a7184303ebb87fe.mp3`, Eric, cache TEST 2), diukur ulang
28 Nov 2026 dengan ffmpeg 8.1.2 (`loudnorm=I=-14:TP=-1.5:LRA=11`, print_format=json).
Baseline VO mentah: **−22,64 LUFS, TP −4,51 dBTP, LRA 1,70 LU**.

| Metode (diukur pada WAV ternormalisasi, sebelum encode AAC) | I (LUFS) | Selisih dari −14 | TP (dBTP) | LRA (LU) | Gate ±0,5? |
|---|---|---|---|---|---|
| Single-pass `loudnorm=I=-14:TP=-1.5:LRA=11` | −14,92 | 0,92 | −4,51 | 1,40 | GAGAL |
| Dua-pass (ukur → terapkan + `linear=true`) | −14,27 | 0,27 | −4,51 | 1,50 | LOLOS |
| Single-pass koordinator POC 3 (MP4 `-norm.mp4`, sudah AAC) | −14,93 | 0,93 | −1,24 | 1,30 | (di luar gate baru) |

**Rekomendasi: DUA-PASS sebagai default Fase 2.** Single-pass konsisten mendarat
di ~−14,9 LUFS (pola yang sama di pilot −15,2, TEST 2 −15,07, POC 3 −14,93) —
selalu ~0,9 LU di bawah target, di luar toleransi ±0,5. Dua-pass mendarat di
−14,27/−14,29 LUFS pada dua pengukuran independen (WAV dan MP4 final), di dalam
toleransi dengan margin 0,23 LU. Biaya dua-pass: satu pass ukur tambahan (~1–2
detik untuk audio 50 detik; tidak signifikan dibanding render puluhan menit).

Catatan: TP −4,51 dBTP pada WAV ternormalisasi tampak "tidak naik" meski gain
diterapkan — itu perilaku loudnorm yang dinamis: gain terbesar jatuh pada bagian
yang pelan, sementara transient terkeras (puncak 0,595) hampir tidak di-boost,
jadi puncak tidak pernah mendekati limiter −1,5 dBTP. TP aman dengan margin besar.

## 4. Temuan tambahan: gain loudnorm bergantung jumlah kanal output

Saat menguji mode RENORM, hasil pertama TP-nya −1,16 dBTP (lolos gate tapi margin
hanya 0,16 dB), jauh lebih panas dari mode ENCODE (−4,41 dBTP) pada audio yang
sama. Penyebabnya terisolasi dengan eksperimen terkontrol (filter dan input
identik, hanya `-ac` diubah):

| Output filter loudnorm dua-pass yang sama | RMS | Peak | Keterangan |
|---|---|---|---|
| `-ac 1` (mono) | 0,1986 | 0,8417 | gain ~3 dB lebih besar |
| `-ac 2` (stereo) | 0,1405 | 0,5952 | identik dengan norm-two.wav |

Gain loudnorm memperhitungkan tata letak kanal output (mono vs dual-mono
berbeda 3 dB menurut BS.1770). Karena itu **seluruh jalur finish3d menyeragamkan
audio ke stereo 48 kHz** (`-ar 48000 -ac 2`, konvensi finish.sh) — di mode
ENCODE maupun RENORM — supaya angka I/TP antar mode dan antar video bisa
dibandingkan dan margin TP besar. Setelah perbaikan ini, RENORM mengukur
**−14,29 LUFS, TP −4,40 dBTP, LRA 1,50** (stereo 48 kHz), konsisten dengan mode
ENCODE. Jangan hapus `-ac 2` dari skrip tanpa memahami bagian ini.

## 5. Verifikasi pada audio POC 3 (file asli TIDAK diubah)

Salinan MP4 POC 3 dipakai di scratch (`/tmp/loudnorm-work/`); file asli di
`example/poc3-langit-biru/encode/out/` tidak disentuh. MP4 verifikasi ditulis ke
`example/video1-phase1/scratch/` (bukan deliverable — hanya bukti uji).

### 5a. Mode ENCODE penuh — frame ink POC 3 (1525) + VO MP3 asli

Perintah:
`bash tools/finish3d.sh --frames example/poc3-langit-biru/runs/ink/rep1 --audio example/poc3-langit-biru/voice-5a7184303ebb87fe.mp3 --out example/video1-phase1/scratch/Kenapa-Langit-Berwarna-Biru-3D-finish3d.mp4`

| Tahap | Hasil |
|---|---|
| 1. Ukur input (MP3 VO) | −22,66 LUFS, TP −4,49 dBTP, LRA 1,70 |
| 2. Dua-pass → norm.wav | pass 1 ukur, pass 2 terapkan `linear=true` |
| 3. Gate pra-encode norm.wav | **−14,29 LUFS** (selisih 0,29) / TP −4,51 / LRA 1,50 → LOLOS |
| 4. Encode (preset medium, crf 18) | 1525 frame, ~2,5 menit |
| 5. Gate akhir MP4 final | **−14,27 LUFS** (selisih 0,27) / **TP −4,41 dBTP** / **LRA 1,50 LU** → LOLOS |
| Video final | 1525/1525 frame, 50,833333 dtk, 1080×1920, yuv420p, H.264 + AAC 48 kHz stereo 192k, 26.660.989 byte |
| Ukur ulang independen (skrip ukur terpisah) | −14,27 / −4,41 / 1,50 — cocok persis dengan laporan skrip |
| Fidelitas frame (f0700 MP4 vs JPG sumber, filter tv) | mean abs diff 1,146 (skala 0–255; POC 3 asli 1,15–1,22 — kompresi saja) |

Artefak: `example/video1-phase1/scratch/Kenapa-Langit-Berwarna-Biru-3D-finish3d.mp4`
(+ `.loudness.json`, `.norm.wav`, `finish3d-encode.log` — log lengkap tiap langkah).

### 5b. Mode RENORM — salinan MP4 mentah POC 3 (−22,64 LUFS)

Perintah:
`bash tools/finish3d.sh --renorm /tmp/loudnorm-work/poc3-raw-copy.mp4 --out /tmp/loudnorm-work/poc3-renorm-test.mp4`

| Cek | Hasil |
|---|---|
| Hash stream video input vs output | `MD5=8245722340c280e11b9025cc6e5760e8` = sama → **BIT-IDENTIK, tanpa re-encode** |
| Loudness final | **−14,29 LUFS** (selisih 0,29) / **TP −4,40 dBTP** / **LRA 1,50 LU** → LOLOS |
| Ukur ulang independen | −14,29 / −4,40 / 1,50 — cocok |

### 5c. Uji negatif — single-pass harus GAGAL gate (dan memang gagal)

Perintah yang sama dengan `--single-pass`: norm.wav mengukur **−14,95 LUFS**
(selisih 0,95) → gate GAGAL → **exit 1, encode dibatalkan, tidak ada MP4 yang
ditulis**. Ini perilaku yang diinginkan: single-pass bukan jalan pintas menuju
MP4 final di bawah target.

### 5d. Insiden saat verifikasi

Satu restart runtime terjadi di tengah run encode pertama (setelah langkah 2
selesai); `/tmp` terhapus oleh restart. Skrip (`tools/finish3d.sh`) selamat
karena tinggal di workspace; seluruh pengukuran WAV diulang dari nol dan
angakanya **identik** (single −14,92; dua-pass −14,27; baseline −22,64) —
deterministik. Pelajaran untuk Fase 2: output verifikasi jangan hanya di `/tmp`;
MP4 + log + laporan verifikasi ini disimpan di `example/video1-phase1/scratch/`.

## 6. Perintah persis untuk Fase 2

Dari root repo `~/workspace/gimana-sih-audit/tahap3/shorts` (ganti `<...>` dengan
path video pertama — frame varian ink + VO final Ageel):

```bash
# Jalur utama — encode + loudnorm dua-pass + gate (WAJIB, satu perintah):
bash tools/finish3d.sh \
  --frames example/video1-internet-mati/runs/ink/rep1 \
  --audio  example/video1-internet-mati/voice-final.mp3 \
  --out    example/video1-internet-mati/encode/out/Gimana-Sih-Kalau-Internet-Mati-Selama-7-Hari.mp4
```

- Tidak ada flag loudnorm yang perlu ditambah: dua-pass adalah default.
- Bila `--audio` adalah `mix.wav` hasil `tools/mix.py` (bila nanti ada BGM/SFX),
  perintahnya sama — loudnorm tetap jalan di atas mix.
- Bila skrip exit 1 di gate pra-encode: JANGAN encode manual dengan ffmpeg
  mentah untuk "mengakali" — periksa dulu audio sumbernya (VO terlalu pelan /
  sunyi / rusak); MP4 tanpa gate yang lolos bukan MP4 final.
- Bila MP4 sudah terlanjur ter-encode tanpa normalisasi (mis. render terputus
  lalu di-encode manual), perbaiki tanpa re-encode video:
  `bash tools/finish3d.sh --renorm <mp4-mentah> --out <mp4-final>`
- Laporan loudness selalu ada di `<output>.loudness.json` — lampirkan angkanya
  (I/TP/LRA) di laporan QC Fase 2.
- Ukur ulang independen (bila ragu pada angka skrip):
  `ffmpeg -v info -i <mp4-final> -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null -`
  lalu baca `input_i` / `input_tp` / `input_lra` dari JSON di stderr.

## 7. Yang TIDAK dilakukan (sesuai tugas)

- Fase 2 tidak dimulai (tidak ada storyboard/animasi/render video penuh).
- Tidak ada VO yang di-generate (VO uji = cache TEST 2 / file Ageel yang sudah ada).
- Tidak ada subtitle dalam bentuk apa pun (ASS/SRT/burn-in) — tetap tugas manual Ageel.
- Tidak ada BGM/SFX — video ini VO saja.
- `tools/finish.sh` 2D tidak diubah; tidak ada git init/commit/push/branch;
  tidak ada file di luar `tools/finish3d.sh`, `example/video1-phase1/` (temuan +
  scratch verifikasi) yang diubah. File asli POC 3 tidak diubah.
- Engine tetap Three.js r160; tidak ada migrasi Remotion.

## 8. Artefak

- Skrip: `~/workspace/gimana-sih-audit/tahap3/shorts/tools/finish3d.sh`
- Temuan ini: `~/workspace/gimana-sih-audit/tahap3/shorts/example/video1-phase1/loudnorm-findings.md`
- Bukti verifikasi: `example/video1-phase1/scratch/` — MP4 final uji
  (`Kenapa-Langit-Berwarna-Biru-3D-finish3d.mp4`, 26,7 MB), `.loudness.json`,
  `.norm.wav`, `finish3d-encode.log`
- Referensi: `upgrade-3d/poc3-report.md` §3d/§5.3/§6.3, `upgrade-engine/handover-fase2-5.md` §1 Fase 4 + §4.4
