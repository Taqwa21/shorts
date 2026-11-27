# cartoon-short-kit — dipakai untuk kanal "Gimana Sih?"

Audio in, finished vertical cartoon short out. Renderer three.js di
headless Chromium (tanpa Remotion, tanpa GPU), kartu 2D flat
"Kertas Editorial" untuk kanal Gimana Sih?, dengan musik/SFX stem.

- `engine/` renderer: pipeline 4-pass (`main.js`), tekstur (`paint.js`),
  dan sistem editorial — palet (`palette.js`), tipografi (`type.js`),
  diagram (`diagram.js`), karakter (`cast.js`), tema Alt 2/3
  (`themes.js`), komposisi (`layout.js`), motion (`shot-motion.js`),
  jadwal audio-driven (`audio-timing.js`), font produksi (`fonts.js`),
  helper motion (`motion.js`).
- `example/editorial-test/` story uji produksi Gimana Sih?
  (14 shot / 450 frame).
- `example/soldier/` contoh lama "The Soldier Who Never Left" —
  HARNESS REGRESI test-only, bukan konten channel. `roman.js` +
  `roman-world.js` tinggal di sini; jalur editorial tidak mengimpornya.
- `tools/` setup.sh (proyek baru), timing.py (timing VO), render.mjs
  (frame), sheet.py (contact sheet), finish.sh (encode + QA), mix.py,
  subtitles.py, director.py (Director v1 — intent → pendekatan visual →
  plan.json + story.js), elevenlabs.py (klien ElevenLabs REST, estimasi
  biaya + cache hash VO).
- `config/voice.yaml` — voice utama + voice final (Talya) + pengaturan
  TTS; `.env.example` — hanya `ELEVENLABS_API_KEY=` kosong (kunci tidak
  pernah masuk repo; `.gitignore` punya baris `.env`).

Quick start: `bash tools/setup.sh ~/shorts/my-short && cd ~/shorts/my-short && python3 timing.py voice.mp3 script.txt --out work`
Built on github.com/mromidev/claude-animated-shorts (MIT): toon.ts, look values and readability rules.

## Gimana Sih?

Kanal YouTube Shorts edukasi berbahasa Indonesia — animasi 2D flat design
vertikal 9:16, subtitle wajib. Skill yang berlaku untuk kanal ini adalah
**`SKILL-ID.md`** (bukan `SKILL.md` asli yang berbahasa Inggris).

**Mode produksi (keputusan Ageel 27 Nov 2026 ~19:44 WIB): MODE 2 FULL
AUTONOMOUS.** Ageel hanya memberi judul/pertanyaan; Mus mengerjakan
sendiri sampai video final — tanpa persetujuan per tahap. Alur 12 langkah:
riset → verifikasi fakta/sumber → naskah ID → VO ElevenLabs → transkripsi
+timestamp Whisper → Director → storyboard/komposisi → animasi+sinkronisasi
VO → subtitle → render → QC → video final siap review/upload. Hanya
berhenti bila ada masalah serius atau fakta penting yang tidak dapat
diverifikasi. (Alur bertahap lama IDE → NASKAH → VO → ... dengan
persetujuan per tahap sudah DIGANTI keputusan ini.)

### Status (Tahap 4 Fase B — PILOT 1 SELESAI, 27 Nov 2026 — branch `dev`)

Tahap 3 **DISETUJUI Ageel 27 Nov 2026** setelah review visual langsung
(Alt 1/2/3, komposisi, karakter, motion, transisi dipertahankan). Tahap 4
Fase A selesai (cleanup + docs + determinisme). Konsolidasi git selesai:
`dev` (HEAD e5e3a1936, PR #1) = branch kerja utama; `main` tetap 7a96ce6d.
**Jangan merge `dev` ke `main` sebelum Ageel menyetujui laporan final
Tahap 4 + hasil Fase B.**

| Bagian | Status |
|---|---|
| Sistem visual Kertas Editorial (Alt 1 + Alt 2/3, 14 preset komposisi, motion, karakter Benih) | Sudah diimplementasikan + diuji render nyata (41 frame, regresi 0 piksel beda vs Tahap 3) |
| Audio-driven + voice-agnostic (`audio-timing.js`) | Sudah diimplementasikan + unit 21/21 + bukti tempo-agnostic (dummy slow 2,0 dtk → 60 frame vs fast 1,0 dtk → 30 frame) |
| Unit test (audio-timing 21/21, shot-motion 26/26, cast 40/40) | Lolos |
| Regresi soldier (harness terpisah, 5 frame) | Lolos, 0 piksel beda vs baseline Fase 0 |
| Determinisme render | Dalam satu riwayat render: eksak (f330 2× identik). Antar-riwayat: ada variasi rasterisasi kecil — lihat "Keterbatasan yang diketahui" |
| Whisper multilingual end-to-end + VO nyata | **SELESAI (pilot 1)** — faster-whisper `base` terinstal (venv, 419 MB) + model diunduh (~142 MB); transkripsi VO Eric 69,75 dtk berhasil (`whisper-id`, 157 kata); bug PyAV 19 diperbaiki di `timing.py` |
| ElevenLabs + voice | **SELESAI (pilot 1)** — `tools/elevenlabs.py` + `config/voice.yaml`; Talya ditemukan (`rh16DBXwtscjdPFeMBYf`) tapi terblokir 402 Free plan; pilot memakai **Eric sementara** (`cjVigY5qzO86Huf0OWal`, dipilih Ageel) — Talya tetap final setelah upgrade Starter |
| Director v1 (`tools/director.py`) | **SELESAI (pilot 1)** — rule-based deterministik: intent → pendekatan visual (maks 2/shot) → rakitan 3 tingkat → anti-template (skor relevansi − penalti + `history.json` + trace `why`); opsi `--phrases` memakai timing Whisper nyata; jeda akhir shot = gap alami VO |
| Subtitle burn-in font produksi | **SELESAI (pilot 1)** — `finish.sh` kini memakai **Source Sans 3** (dipilih setelah uji Lora vs Source Sans 3 vs DejaVu Sans); decode bundle base64 → folder font sementara + `fontsdir`, SHA-256 diverifikasi; bug sed Style (sejak Fase 1) diperbaiki |
| Render video penuh end-to-end | **SELESAI (pilot 1)** — video pertama lengkap, lihat di bawah |
| `engine/roman.js` | **DIHAPUS** 27 Nov 2026 (commit 939a74c6 via `delete_file`; duplikat mati, sudah pindah ke `example/soldier/roman.js`) |

### Video pilot 1 — "Kenapa Pesawat Bisa Terbang Padahal Berat Banget?"

Video Shorts lengkap pertama dari pipeline Mode 2 (file lokal, BUKAN di
repo — tidak di-push): `~/workspace/gimana-sih-audit/pilot-pesawat/work/encode/out/Kenapa-Pesawat-Bisa-Terbang-Padahal-Berat-Banget.mp4`
(17,7 MB, 69,75 dtk, 1080×1920 30fps, H.264 + AAC, ~2,0 Mbps).
VO Eric (sementara pilot), 6 shot / 2093 frame (render 2,31 dtk/frame),
naskah 154 kata, 7 fakta terverifikasi (F1–F7, sumber di
`pilot-pesawat/fakta.json`), subtitle 27 entri Source Sans 3 (terdeteksi
27/27), loudness −15,2 LUFS (target −14), QC **LOLOS**
(`pilot-pesawat/work/qa_report.json`): 2093/2093 frame, 0 frame hilang/
hitam, 0 layout issue, 0 error render, zona subtitle bersih (maks
0,0208% noise JPEG; 0 piksel gelap), sinkronisasi shot ≤0,01 dtk dari
frasa VO. Artefak pilot: `pilot-pesawat/` (brief/fakta/naskah/plan/
story/VO/mix/subtitle/QC).

### Yang baru di Fase 1

- `SKILL-ID.md` — skill Indonesia: naskah Bahasa Indonesia (2,6 kata/detik untuk
  estimasi durasi), subtitle wajib, alur audio stem → `mix.py` (-6,02 dB, tanpa
  ducking/kompresi), dan template naskah + storyboard.
- `tools/timing.py` — timing VO dengan `--lang id` (default, model whisper
  multilingual `base`) dan hitungan suku kata Bahasa Indonesia. `--lang en`
  memakai perilaku lama (`base.en`).
- `tools/subtitles.py` — subtitle SRT dari `work/words.json` + `work/phrases.json`
  (maks 2 baris × 42 karakter, durasi minimal 0,8 detik).
- `tools/mix.py` — mix voice + stem musik/SFX: musik tepat 50% level voice
  (-6,02 dB gated RMS), SFX ≤ 50% dengan peak ≤ 0,7× peak voice, tanpa
  ducking/kompresi, peak limiter 0,99.
- `tools/setup.sh` — sekarang ikut meng-copy `finish.sh`, `mix.py`, dan
  `subtitles.py` ke proyek baru, plus `templates/` dan `package.json`.
  Vendor `toon.ts` tidak lagi ditulis ke dalam kit (kit itu read-only);
  disimpan di cache `$HOME/.cache/gimana-sih/vendor/toon.ts` dan disalin
  ke `$P/vendor/toon.ts` di proyek baru. Error strip tipe tidak lagi
  disembunyikan, dan prasyarat (Node >= 22.6, python3, ffmpeg, git)
  diperiksa di awal. Tahap 3: story default kini
  `example/editorial-test/story.js`; `web/toon.js` = `toonbase.js`
  saja (roman.js TIDAK ikut ke proyek baru).
- `templates/naskah-gimana-sih.md` — template naskah + contoh terisi
  ("Gimana Sih Pesawat Bisa Terbang?", 68 kata, estimasi ±28,6 detik).
- `templates/PLAN.md` — template storyboard + contoh shot hook (soldier
  dan pesawat) dan pemetaan PLAN.md → `story.js`.
- `package.json` — kunci versi: three 0.160.0 exact, playwright 1.65.1
  exact, Node >= 22.6. `npm install` tidak dijalankan otomatis.

### Jujur soal jaringan

Setup BUTUH internet: mengunduh three.js r160 dan `toon.ts` bila belum ada
di cache, plus model whisper (faster-whisper/openai-whisper) yang tidak
di-download oleh `timing.py`. Klaim lama "No network is needed" itu salah
dan sudah dihapus di `SKILL-ID.md`. Kabari dulu ukuran download sebelum
menjalankan setup/install di koneksi berkuota.

### Keterbatasan yang diketahui (Tahap 4 Fase B — pilot 1)

- **VO sementara pilot:** video pilot 1 memakai **Eric** (dipilih Ageel
  27 Nov 2026 ~20:12 WIB) karena Talya terblokir 402 (`paid_plan_required`)
  di akun Free. **Talya (`rh16DBXwtscjdPFeMBYf`) TETAP voice final** —
  begitu Ageel upgrade ke Starter, VO digenerate ulang dengan Talya,
  timing Whisper diulang, video di-render ulang. Jangan pakai voice lain
  tanpa persetujuan Ageel.
- **Whisper base (faster-whisper 1.2.1, int8, CPU):** salah baca angka/kata
  Indonesia ("747"→"7.4.7", "400"→"4.3 don", "kuadrat"→"Quadrat").
  Pipeline memakai **teks dari naskah** + **timestamp dari Whisper**
  (difflib align) — bukan teks hasil Whisper mentah. Batas frasa Whisper
  vs silence-align selisih rata-rata 0,44 dtk.
- **Loudness pilot:** −15,2 LUFS (target −14) — jeda antar-frasa menarik
  rerata integrated; masih wajar untuk Shorts.
- **Subtitle #4 melewati batas shot** (10,00–12,86 dtk, shot 1→2) karena
  penggabungan frasa pendek (<0,8 dtk) — perilaku subtitle normal, bukan
  cacat.
- **Freeze spans (14×, 0,4–1 dtk):** freezedetect menandai jeda
  antar-frasa/shot dan draw-on yang sudah selesai (kartu menahan gambar
  selama VO jeda) — sesuai desain, bukan encoder macet. 0 black span.
- **Determinisme piksel antar-riwayat render:** frame yang sama dapat
  berbeda 0,414–0,706% piksel bila urutan render dalam satu sesi
  berbeda (terbukti ulang Fase A: `[0,29]` vs `[0,24,29]` vs `[29]`,
  urutan sama = 0,000%). Perbedaan terlokalisasi di 2 pita: garis
  horizontal header (y layar 175–192, beda ≤16 unit — anti-aliasing
  garis 1 px) dan garis chord putus-putus airfoil (y layar ~935–940,
  383 px beda >10 unit, maks 150 — dash ter-raster 1–2 px lebih lebar).
  91–99% piksel yang berbeda hanya beda 1–5 unit (noise JPEG); 0 piksel
  beda di area judul dan zona subtitle. State konteks canvas setelah
  draw identik — penyebab di level rasterizer Skia (SwiftShader),
  bukan kebocoran state kode. **Tidak terlihat mata; tidak mengganggu
  produksi.** Mitigasi: regresi piksel HANYA valid bila urutan render
  sama (driver merender daftar lengkap tetap); toleransi: selidiki bila
  diff >0,5% atau ada piksel >30 unit di luar 2 pita yang diketahui.
  Jangan mengubah desain/pipeline demi kesamaan piksel.
- **Font subtitle:** renderer memakai Lora + Source Sans 3 dari bundle
  base64 `engine/fonts.js` (FontFace API — terbukti aktif di semua
  frame uji); burn-in subtitle `finish.sh` **kini Source Sans 3 42**
  (pilot 1, diverifikasi di video final — 27/27 subtitle terdeteksi).
  `.woff2` kanonis TIDAK ada di repo (hanya bundle base64 + file lokal
  `engine/fonts/`) — keputusan Ageel: jangan tambah file biner ke repo
  untuk sementara. **Koreksi jujur:** bukti burn-in Fase 1/Fase A
  sebenarnya memakai fallback libass, bukan style yang dimaksud —
  sed pengganti Style di `finish.sh` rusak sejak Fase 1 (karakter `&`
  dimakan sed) sehingga subtitle tidak ter-render sama sekali pada uji
  font pertama; sudah diperbaiki di pilot (pengganti Style via python +
  decode bundle + `fontsdir`). `qa_sheet.jpg` kini terverifikasi di
  video full-length (pilot 1).
- **Lainnya:** nama maskot **"Benih" adalah FINAL** (keputusan Ageel
  27 Nov 2026 ~19:44 WIB — filosofi: pertanyaan = benih yang diolah
  jadi pengetahuan); isi VO MP3 (`GimanaSih_Chris...` + `Talya.mp3`)
  belum dianalisis (hanya metadata repo) — voice ID Talya kini diketahui
  dari API (`rh16DBXwtscjdPFeMBYf`), bukan dari MP3; `drawDataRow`
  (layout.js) DIHAPUS di Fase A karena tidak dipakai shot mana pun
  (bukan karena dipaksa terpakai); `engine/roman.js` DIHAPUS
  (commit 939a74c6).

Detail lengkap: `SKILL-ID.md` bagian "Yang belum ada / batasan".
