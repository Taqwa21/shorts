# Template Storyboard (PLAN.md) — Gimana Sih?

> Cara pakai: salin file ini ke `work/PLAN.md` di proyek video. Isi SATU
> BARIS per shot. Buat PLAN.md DULU, dari hasil `timing.py`
> (`work/phrases.json`) dan naskah final — SEBELUM menulis `story.js`.
> Kirim PLAN.md ke Ageel; tunggu persetujuan sebelum menulis kode.
>
> Aturan isi:
> - Frame 0 sudah gambar hook. Biasanya satu shot per frasa; gabung frasa
>   kecil ke shot berikutnya.
> - Gambarkan tiap kalimat secara harfiah. Properti yang membawa lelucon.
> - Variasikan ukuran shot: hook MCU → wide reveal → two-shot → insert
>   close-up pada objek kunci → reaction close-up → environment move
>   untuk payoff.
> - Cahaya untuk ketukan cerita: `day` untuk normal, `golden` untuk
>   penurunan/drama, `night-blue` untuk penjelasan. Lompatan waktu =
>   flash putih 6 frame.
> - Kalimat twist mendapat sting (musik berhenti, pukulan rendah,
>   push-in dengan roll). Payoff fisik di shot terakhir mendarat tepat
>   di kata terakhir.
> - Timecode diisi dari `work/phrases.json` (durasi PASTI dari audio),
>   bukan dari estimasi naskah. Frame = detik × 30.
> - Kolom Subtitle diisi dari `subtitles.srt` (satu frasa = satu unit).

## Hubungan PLAN.md → story.js (baca ini sebelum menulis kode)

| Kolom PLAN.md | Jadi apa di `story.js` |
|---|---|
| Shot + Frame awal–akhir | Entri `SHOTS`: `{ id, a, b, light }` |
| Narasi + Timecode | Komentar di atas `SHOTS` + pembagian frasa (dari `phrases.json`) |
| Visual + Cahaya | `LIGHTS` / `lightFor`, dan dunia di `worldAt(f)` |
| Gerakan kamera | Kunci kamera di `CAMS` → `camAt(f)` (pos, look, fov, roll) |
| Gerakan karakter | `actorsAt(f, T)` — pose, ekspresi, `idle`, `blinkAt` |
| Gerakan objek + efek | `worldAt(f)` (set piece) dan `fxAt(f, T)` (daun, debu, dll.) |
| Transisi | Flash / cut di `camAt` (`flash`) atau pergantian shot |
| SFX / Musik | Tabel cue di `audio.py` (frame/30), lalu `mix.py` |

Contoh yang sudah terbukti: `example/soldier/story.js` (592 frame =
19,7 detik, 8 shot). Perubahan timing setelah storyboard berarti
mengulang Tahap 3 (timing) dan Tahap 4 (storyboard).

---

## Contoh A — terisi: "The Soldier Who Never Left", shot hook

> Diambil dari `example/soldier/story.js` + `audio.py` (angka frame dan
> kamera persis dari kode; narasi dari frasa pertama).

| Shot | Frame / Timecode | Narasi | Visual | Gerakan karakter | Gerakan objek | Gerakan kamera | Transisi | Subtitle | SFX / Musik |
|---|---|---|---|---|---|---|---|---|---|
| 1 — hook | f0–87 / 0,00–2,90 dtk (frasa 0,00–2,61 dtk) | "A Roman soldier stood guard at a bridge for 30 years," | Prajurit Romawi berdiri di atas jembatan kayu, sungai di bawah, gerbang batu + banner SPQR di belakang. Cahaya `day`. | Hero (legion, stern): berdiri tegak, menatap lurus (look 0 → 0,3 setelah f30). Dua pejalan kaki (civA, civB) melintas untuk skala. | Daun musim gugur mulai berhembus melewati jembatan setelah f60 (tahun-tahun berlalu). | MCU di f0–16 (pos [-19.35, 7.42, 1.55], fov 34) → pull-back halus ke wide di f60–87 (pos [-30.5, 10.8, 12.0], fov 46). Bayangan melebar 8 → 45. | — (shot pertama, tanpa transisi masuk) | "A Roman soldier stood guard at a bridge for 30 years," | Whoosh di f18 (tarikan kamera). Musik march Am–F–G–E @104 BPM mulai dari f0. |

## Contoh B — terisi: "Gimana Sih Pesawat Bisa Terbang?", shot hook

> Diambil dari contoh di `templates/naskah-gimana-sih.md`. Timecode di
> bawah ini ESTIMASI dari naskah (11 kata ÷ 2,6 + jeda 0,5 dtk) — ganti
> dengan angka dari `work/phrases.json` setelah VO dianalisis.

| Shot | Frame / Timecode | Narasi | Visual | Gerakan karakter | Gerakan objek | Gerakan kamera | Transisi | Subtitle | SFX / Musik |
|---|---|---|---|---|---|---|---|---|---|
| 1 — hook | f0–141 / 0,00–4,70 dtk (estimasi) | "Pesawat seberat ratusan ton bisa terbang, padahal sayapnya tidak pernah mengepak." | Pesawat raksasa melayang di atas awan, sayap terlihat jelas. Kepo di sudut bawah. Cahaya `day`. | Kepo menunjuk ke pesawat, mata membesar, lalu mengangguk pelan. Idle + kedip selama hold. | Pesawat melayang tenang; awan bergerak pelan ke belakang. | MCU Kepo + pesawat di f0–30 → pull-back ke wide di f30–141, pesawat memenuhi sepertiga atas frame. | — (shot pertama) | "Pesawat seberat ratusan ton bisa terbang, padahal sayapnya tidak pernah mengepak." | Whoosh pelan saat pull-back. Musik ringan mulai dari f0. |

---

## Tabel kosong — isi untuk videomu

| Shot | Frame / Timecode | Narasi | Visual | Gerakan karakter | Gerakan objek | Gerakan kamera | Transisi | Subtitle | SFX / Musik |
|---|---|---|---|---|---|---|---|---|---|
| 1 — hook | f – / – dtk | | | | | | — | | |
| 2 — | f – / – dtk | | | | | | | | |
| 3 — | f – / – dtk | | | | | | | | |
| 4 — | f – / – dtk | | | | | | | | |
| 5 — | f – / – dtk | | | | | | | | |
| 6 — | f – / – dtk | | | | | | | | |
| 7 — | f – / – dtk | | | | | | | | |
| 8 — twist / payoff | f – / – dtk | | | | | | | | |

## Checklist sebelum PLAN.md disetujui

- [ ] Tiap frasa di `phrases.json` masuk ke tepat satu shot (tidak ada
  frasa yang terlewat, tidak ada shot tanpa narasi kecuali payoff visual).
- [ ] Frame awal shot = frame akhir shot sebelumnya + 1 (tidak ada celah
  atau tumpang tindih).
- [ ] Shot terakhir berakhir di frame terakhir audio (`frames30` dari
  `phrases.json`).
- [ ] Subtitle tiap shot cocok dengan `subtitles.srt`.
- [ ] Twist punya sting + push-in; payoff mendarat di kata terakhir.
- [ ] Tidak ada kamera yang menembus rumah/atap atau tiang yang
  melintasi wajah (cek di look check nanti).

## Checklist komposisi "Kertas Editorial" (Tahap 1)

> Komposisi per topik — JANGAN pakai satu template untuk semua video
> (matriks PROPOSAL_FINAL.md §3). Pilih SATU baris di bawah sesuai topik,
> lalu variasikan lagi di dalam baris itu (2 komposisi per topik).
>
> | Topik | Komposisi utama |
> |---|---|
> | Sains | Diagram tengah besar + 3 langkah bernomor + kutipan kunci |
> | Teknologi | SPLIT: flow vertikal kiri + ilustrasi kanan |
> | Sejarah | Timeline vertikal + peta abstrak + kartu fakta kunci |
> | Ekonomi | Grafik batang besar + alur uang melingkar + chip pemicu |
> | Psikologi | Karakter + balon pikiran + 3 langkah |
> | Sehari-hari | Objek hero besar + label bernomor di sekitarnya |
>
> Aturan yang mengikat (dicek `validateLayout` di `engine/type.js`):
> - [ ] Zona subtitle layar 1560–1780 KOSONG di semua frame (tidak ada
>   teks/diagram/elemen penting; hanya bingkai kartu yang boleh lewat).
> - [ ] Judul (maks. 3 baris) + kalimat kunci (maks. 2 baris) tidak
>   menabrak header/footer/diagram.
> - [ ] Zona cameo maskot (kanan-bawah area konten) dibiarkan kosong di
>   shot yang memakai maskot — di Tahap 1 belum ada maskot, jadi zona
>   ini boleh dipakai konten; di Tahap 2, shot bermaskot WAJIB
>   memesan zona itu (`reserveCameo: true` di `validateLayout`).
> - [ ] Grafik batang tanpa data terverifikasi WAJIB ber-cap "grafik
>   ilustrasi, bukan data nyata"; timeline tanpa tahun terverifikasi
>   TIDAK BOLEH menulis tahun; jangan memasukkan angka palsu.
> - [ ] Maks. 3 warna aksen per shot, 1 aksen dominan; teks hanya
>   charcoal di atas cream/paper.

## Aturan tema Alt 2 / Alt 3 + rotasi komposisi (Tahap 3)

> Alt 1 "Kertas Editorial" adalah identitas utama — bila ragu, kembali
> ke Alt 1. Alt 2 dan Alt 3 hanya VARIASI, bukan identitas baru.
> Implementasi: `engine/themes.js` (plug-in lewat proxy `P`);
> komposisi: `engine/layout.js` (`composeShot` + registry `PRESETS`).

### Kapan Alt 2 / Alt 3 boleh dipakai

| Tema | Cocok untuk | Batas |
|---|---|---|
| Alt 2 "Papan Biru Malam" | Teknologi / sains — "momen data": panel data, skema sistem, perbandingan kualitatif | Maks. **1 dari 3 video** berurutan; dalam 1 video maks. **1–2 shot** sebagai momen data |
| Alt 3 "Modul Geometris" | Topik yang memang punya 3 langkah/lapisan/era — blok warna per langkah | Maks. **1 dari 3 video** berurutan; dalam 1 video Alt 3, min. **1 shot** harus memakai komposisi berbeda |
| Alt 1 "Kertas Editorial" | Semua topik (default) | Tanpa batas — "rumah" channel |

- Ketiganya satu keluarga: tipografi + outline + hierarki + zona aman
  yang sama; warna kalem, tidak cerah/neon; 2D flat; TIDAK 3D /
  fotorealistik / gaya Romawi.
- Struktur 3-kartu Alt 3 DILARANG sebagai template default — hanya bila
  materi memang punya 3 langkah/lapisan/era. 2 atau 4 langkah harus
  beradaptasi (2 blok besar / 4 blok kecil), jangan potong/tambah
  langkah demi template.
- Angka di tema Alt 2/Alt 3 mengikuti aturan yang sama: HANYA angka
  terverifikasi. Contoh "9,8 kN / 250 km/jam" di mockup lama BELUM
  terverifikasi — JANGAN dipakai mentah. Sinyal wifi hanya
  KUAT/SEDANG (kualitatif), bukan dBm.

### Rotasi komposisi (anti-template, §3.4)

- [ ] Tidak ada 2 video berurutan dengan komposisi yang sama
  (kategori + varian A/B + tema) — dicek `rotationCheck(prev, next)`
  di `engine/layout.js`.
- [ ] Tidak ada 2 video berurutan dengan variasi yang sama
  (Alt 2 lalu Alt 2, atau Alt 3 lalu Alt 3).
- [ ] Tidak ada 2 shot berurutan dalam 1 video dengan layout identik.
- [ ] Alt 1 adalah "rumah" — bila ragu, kembali ke Alt 1.

### Matriks komposisi (2 per kategori — `PRESETS` di layout.js)

| Kategori | Varian A | Varian B |
|---|---|---|
| Sains | Diagram aliran penuh (`sains-a`) | Eksperimen + panel data (`sains-b`) |
| Teknologi | Skema kotak-panah (`teknologi-a`) | Potongan sistem / cutaway (`teknologi-b`) |
| Sejarah | Timeline vertikal + peta (`sejarah-a`) | Rekonstruksi + strip timeline (`sejarah-b`) |
| Ekonomi | Grafik batang + alur uang (`ekonomi-a`) | Alur uang besar (`ekonomi-b`) |
| Psikologi | Dua karakter + balon pikiran (`psikologi-a`) | Metafora tunggal (`psikologi-b`) |
| Sehari-hari | Objek familiar besar (`sehari-a`) | Adegan berurutan (`sehari-b`) |
| Tema | Momen data blueprint (`teknologi-alt2`) | Modul geometris 3 blok (`ekonomi-alt3`) |

### Checklist pra-produksi (isi per video)

- [ ] Topik + kategori: ___
- [ ] Komposisi dipakai (preset + varian): ___
- [ ] Tema: Alt 1 / Alt 2 / Alt 3 (alasan: ___)
- [ ] Komposisi + tema video sebelumnya: ___
- [ ] Jumlah shot berurutan dengan layout sama: ___ (maks. 1)
- [ ] Semua angka di layar terverifikasi (sumber dicatat): ___
- [ ] Kemunculan maskot Benih: ___ dari maks. 3 (hanya momen relevan)

## Motion per shot — aturan sistem (Tahap 3 pass 2, §5)

> Motion adalah KEMAMPUAN SISTEM (`engine/shot-motion.js`), bukan
> animasi sekali pakai per shot. Setiap shot mendeklarasikan SATU
> signature: kamera + transisi + emphasis (+ sumber timing).
> Implementasi: `cameraFor` / `transitionOffset` /
> `underlineProgress` / `describeMotion` — semua deterministik
> (motion.js, tanpa acak), 1 gerakan utama per shot.

| Kemampuan | Pilihan | Aturan |
|---|---|---|
| Kamera | `dolly` (default, z 9,5→9,3) / `push` (z→8,8 + fov→38, close-up detail) / `pan` (geser lateral kamera x −0,3→+0,3, look TETAP di tengah kartu — latar ber-parallax) / `settle` (hampir diam) | Halus (smootherstep), masuk 6–12 frame, tanpa putaran / zoom dramatis / bounce. Pan DILARANG menggeser look (pan lama look.x ±0,5 memotong judul + menyilang zona subtitle — diperbaiki pass 2). |
| Transisi | `cut` (default) / `wipe` (reveal kiri→kanan 6 frame, clip di `composeShot`) / `flash` (kilat putih 4 frame) | Sesuai fungsi: cut untuk lompat tempat/waktu, wipe untuk kelanjutan penjelasan, flash untuk lompatan waktu. Wipe DILARANG menggeser kartu (geser lama x −2,2 membuat kartu keluar layar + tepi bawah menyilang zona subtitle — diganti clip-reveal pass 2; reveal mulai 1 frame sebelum shot supaya frame pertama sudah ada selipan kartu, bukan latar kosong). |
| Draw-on | Progres 0..1 per elemen (diagram/garis mengikuti arah penjelasan) | Elemen muncul bertahap sinkron frasa — bukan semua sekaligus. |
| Penekanan | `underline` — garis bawah terracotta tumbuh di bawah 1 kata kunci judul (frame a+8..a+20) | Maks. 1 kata kunci per shot. Garis hidup DI DALAM box judul (tidak masuk `boxes` validateLayout — self-flag bila dimasukkan). |
| Karakter | idle / blink / goyang tunas / lompat kecil (sudah ada di `cast.js`) | Hemat: maks. 1 gerakan utama per shot. Benih tetap pendukung (maks. 3x/video), tidak menutupi informasi penting. |

- Gerakan tidak boleh membuat teks/diagram tidak terbaca di frame
  mana pun; zona subtitle tetap kosong di semua frame (termasuk
  frame transisi — selama wipe zona boleh menampilkan latar set,
  tapi TANPA elemen gelap: garis/teks/diagram).
- Contoh signature yang sudah dirender (story uji, 14 shot):
  `push+wipe` (cutaway sinyal), `pan+flash+underline` (rekonstruksi
  rempah), `dolly+cut+audio-driven` (alur uang), `dolly+wipe`
  (kopi sore 4 langkah).

## Arsitektur audio-driven + voice-agnostic (Tahap 3 pass 2, §6)

> Audio aktual = sumber kebenaran timing. Storyboard/animasi
> menyesuaikan VO — BUKAN VO dipaksa mengikuti durasi template.
> Ganti voice tidak boleh mengharuskan pembangunan ulang sistem
> visual. Implementasi: `engine/audio-timing.js` (diimpor
> story/layout, BUKAN main.js produksi).

```
phrases.json ──> scheduleFromPhrases ──> planToShot ──> shot (a, b, audio)
 (tools/timing.py)   (durasi + jeda        (durasi shot     (durasi + progres
  frasa + start/end   frasa -> totalFrames   + beat frasa)    draw-on mengikuti
  + jeda, tanpa       + beat per frasa)                       beat, bukan ramp
  nama voice)                                                tetap)
        │                                                        │
        └──────── audioProgress(plan, f) ── draw-on ────────────┘
```

- Input: `phrases.json` dari `tools/timing.py` —
  `{ duration, frames30, source, segments, phrases: [{ text, s, e }] }`.
  Modul ini TIDAK menganalisis audio (tidak ada whisper di sini);
  whisper multilingual end-to-end TETAP BELUM terverifikasi.
- Tempo-agnostic (terbukti angka, dummy teks sama): tempo lambat
  2,0 dtk → 60 frame, langkah muncul frame 0/21/44; tempo cepat
  1,0 dtk → 30 frame, langkah muncul frame 0/11/22. Field `voice`
  diabaikan — jadwal sama untuk voice berbeda / tanpa voice.
- `audioProgress` = 0 di awal shot, 1 di frame terakhir, monoton
  naik mengikuti beat + jeda (berbeda dari ramp linier karena jeda
  frasa menggeser beat). Shot audio-driven di story uji: shot 13
  alur-uang (60 frame, 3 beat → 3 langkah "Uang masuk / berputar /
  Dampak kembali").
- Yang BELUM disiapkan (rencana, bukan klaim lolos): analisis VO
  nyata end-to-end (whisper base ~140 MB belum di-download),
  pemakaian `emphasis` frasa untuk penekanan visual otomatis,
  sinkronisasi subtitle burn-in dengan font produksi (masih
  DejaVu Sans 42 — audit Fase A: burn-in BISA pakai Lora /
  Source Sans 3 tanpa file biner di repo, lewat decode bundle
  base64 → folder font sementara + filter `ass` `fontsdir=`;
  finalisasi di Fase B).

## Risiko + pekerjaan belum selesai (Tahap 4 Fase A, §8)

- Tahap 3 DISETUJUI Ageel 27 Nov 2026 setelah review visual
  langsung (Alt 1/2/3, komposisi, karakter, motion, transisi
  dipertahankan — jangan redesign tanpa alasan teknis kuat +
  persetujuan).
- Whisper multilingual end-to-end BELUM terverifikasi (model base
  ~140 MB belum di-download — kabari ukuran dulu sebelum download).
- Render penuh 592 frame belum pernah dijalankan (yang dirender:
  frame sampel per shot).
- Burn-in subtitle masih DejaVu Sans 42 (belum selaras Lora /
  Source Sans 3); `.woff2` kanonis TIDAK ada di repo (hanya bundle
  base64 di `engine/fonts.js` — keputusan Ageel: jangan tambah file
  biner untuk sementara). Audit Fase A: bundle MENCUKUPI untuk
  renderer (FontFace API; decode byte-identik dengan `.woff2`
  kanonis), dan burn-in terbukti BISA memakai font produksi tanpa
  file biner di repo (decode bundle → folder font sementara +
  `ass` filter `fontsdir=`; fontconfig mengindeks woff2 langsung).
  `qa_sheet.jpg` belum terverifikasi di video full-length; isi VO
  MP3 (`GimanaSih_Chris...` + `Talya.mp3`) belum dianalisis —
  Talya hanya kandidat sementara.
- `engine/roman.js` MASIH ADA di branch (push-files tidak bisa
  hapus) — penghapusan butuh `git rm` oleh Ageel:
  `git checkout tahap-0-kertas-editorial && git rm engine/roman.js
  && git commit -m "Hapus engine/roman.js (duplikat mati; sudah
  dipindah ke example/soldier/roman.js di Tahap 3)" && git push`.
  Aman dihapus: tidak ada import ke `engine/roman.js` di jalur mana
  pun (satu-satunya import Romawi di kode adalah dynamic import
  `roman-world.js` di `main.js`, hanya bila WORLD === 'soldier').
  Jalur produksi editorial sudah tidak mengimpornya (terbukti render
  tanpa roman.js/roman-world.js).
- `drawDataRow` (layout.js) DIHAPUS di Tahap 4 Fase A — terbukti
  tidak dipakai shot mana pun (hanya definisi); regresi membuktikan
  penghapusan mengubah 0 piksel.
- TEMUAN determinisme — piksel frame bergantung riwayat render
  (direproduksi ulang Tahap 4 Fase A, BUKAN regresi): f29 berbeda
  0,414% bila urutan render beda ([0,29] vs [0,24,29]), 0,706% bila
  dirender sendiri tanpa frame sebelumnya ([29]), 0% bila urutan
  sama (bit-identik dengan baseline). Dua pita yang terpengaruh:
  garis horizontal header (y layar 175–192, beda ≤16 unit —
  anti-aliasing garis 1 px) + garis chord putus-putus airfoil
  (y layar ~935–940, 383 px beda >10 unit, maks 150 — dash
  ter-raster 1–2 px lebih lebar). Terbukti di canvas 2D terisolasi:
  335 px (diag-card2, sama seperti pass 2); state konteks setelah
  draw identik. 91–99% piksel yang berbeda hanya beda 1–5 unit
  (noise JPEG) — tidak terlihat mata; 0 piksel beda di judul dan
  zona subtitle. Penyebab di level rasterizer Skia (SwiftShader),
  bukan kebocoran state kode — jangan klaim sudah diperbaiki,
  jangan ubah pipeline/desain demi kesamaan piksel.
  MITIGASI (aturan regresi mendatang): (1) driver SELALU merender
  daftar lengkap frame dalam urutan tetap; (2) regresi piksel HANYA
  valid bila urutan render sama; (3) selidiki bila diff >0,5%
  atau ada piksel beda >30 unit di luar 2 pita yang diketahui
  (header y 175–192 + chord y ~935–940); (4) determinisme dalam
  satu riwayat tetap terbukti (f330 2× identik).
- Risiko desain karakter tersisa (dari review Tahap 2): ekspresi
  "berpikir" Ilmuwan masih sedikit mengantuk; view 3/4 Benih
  beda tipis dari depan; badan karakter manusia agak lebar —
  menunggu review visual Ageel.
