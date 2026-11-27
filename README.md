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
  subtitles.py.

Quick start: `bash tools/setup.sh ~/shorts/my-short && cd ~/shorts/my-short && python3 timing.py voice.mp3 script.txt --out work`
Built on github.com/mromidev/claude-animated-shorts (MIT): toon.ts, look values and readability rules.

## Gimana Sih?

Kanal YouTube Shorts edukasi berbahasa Indonesia — animasi 2D flat design
vertikal 9:16, subtitle wajib. Skill yang berlaku untuk kanal ini adalah
**`SKILL-ID.md`** (bukan `SKILL.md` asli yang berbahasa Inggris). Alur
produksi bertahap dengan persetujuan Ageel di tiap tahap:

IDE → NASKAH → VO ElevenLabs (Ageel yang buat) → ANALISIS AUDIO → STORYBOARD → ANIMASI → QC

### Status (Tahap 4 Fase A, 27 Nov 2026 — branch `tahap-0-kertas-editorial`)

Tahap 3 **DISETUJUI Ageel 27 Nov 2026** setelah review visual langsung
(Alt 1/2/3, komposisi, karakter, motion, transisi dipertahankan).
Tahap 4 adalah finalisasi + integrasi + uji end-to-end + persiapan merge.
**Jangan merge ke `main` sebelum Ageel menyetujui laporan final Tahap 4.**

| Bagian | Status |
|---|---|
| Sistem visual Kertas Editorial (Alt 1 + Alt 2/3, 14 preset komposisi, motion, karakter Benih) | Sudah diimplementasikan + diuji render nyata (41 frame, regresi 0 piksel beda vs Tahap 3) |
| Audio-driven + voice-agnostic (`audio-timing.js`) | Sudah diimplementasikan + unit 21/21 + bukti tempo-agnostic (dummy slow 2,0 dtk → 60 frame vs fast 1,0 dtk → 30 frame) |
| Unit test (audio-timing 21/21, shot-motion 26/26, cast 40/40) | Lolos |
| Regresi soldier (harness terpisah, 5 frame) | Lolos, 0 piksel beda vs baseline Fase 0 |
| Determinisme render | Dalam satu riwayat render: eksak (f330 2× identik). Antar-riwayat: ada variasi rasterisasi kecil — lihat "Keterbatasan yang diketahui" |
| Whisper multilingual end-to-end + VO nyata | **BELUM** — model `base` ~140 MB belum di-download; VO video pertama belum tersedia. Fase B, kabari ukuran dulu |
| Subtitle burn-in font produksi | **BELUM** — masih DejaVu Sans 42. Audit Fase A membuktikan burn-in BISA memakai Lora/Source Sans 3 tanpa file biner di repo (decode bundle base64 → folder font sementara + `fontsdir` filter `ass`); finalisasi di Fase B |
| Render video penuh end-to-end | **BELUM** — baru frame sampel per shot (render penuh soldier 592 frame ≈ 1,9 jam CPU). Fase B |
| `engine/roman.js` | **MASIH ADA di branch** (duplikat mati; push-files tidak bisa hapus). Hapus dengan `git rm` oleh Ageel — lihat `SKILL-ID.md` |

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

### Keterbatasan yang diketahui (Tahap 4 Fase A)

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
  frame uji); burn-in subtitle `finish.sh` masih DejaVu Sans 42 karena
  ffmpeg/libass butuh file font fisik (fontconfig), bukan base64.
  `.woff2` kanonis TIDAK ada di repo (hanya bundle base64 + file lokal
  `engine/fonts/`) — keputusan Ageel: jangan tambah file biner ke repo
  untuk sementara. Jalur yang terbukti: decode bundle → folder font
  sementara → `ass` filter `fontsdir=` (diuji Fase A: Lora + Source
  Sans 3 terbakar dengan benar, 0 error). `qa_sheet.jpg` belum
  terverifikasi di video full-length.
- **Lainnya:** nama kerja maskot "Benih" belum final; isi VO MP3
  (`GimanaSih_Chris...` + `Talya.mp3`) belum dianalisis — Talya hanya
  kandidat sementara; `drawDataRow` (layout.js) DIHAPUS di Fase A
  karena tidak dipakai shot mana pun (bukan karena dipaksa terpakai).

Detail lengkap: `SKILL-ID.md` bagian "Yang belum ada / batasan".
