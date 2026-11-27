---
name: gimana-sih-short
description: Buat YouTube Shorts edukasi "Gimana Sih?" berbahasa Indonesia — animasi 2D flat design vertikal 9:16, subtitle wajib, dari ide sampai MP4 jadi dengan persetujuan Ageel di tiap tahap. Gunakan untuk semua produksi kanal Gimana Sih?.
---

# Gimana Sih? — ide → naskah → VO → audio → storyboard → animasi → QC

Kanal YouTube Shorts edukasi berbahasa Indonesia. Satu pertanyaan, satu jawaban
yang bisa divisualisasikan: "Gimana sih pesawat bisa terbang?", "Gimana sih
internet bekerja?", "Gimana sih uang bisa beredar?" Topik bebas — sains,
teknologi, sejarah, ekonomi, psikologi, fenomena alam, kehidupan sehari-hari —
selama jawabannya benar, bisa diceritakan, dan bisa digambar.

Tampilan: animasi 2D flat design "Kertas Editorial" (disetujui Ageel 27 Nov
2026, proposal final `~/workspace/gimana-sih-audit/redesign/PROPOSAL_FINAL.md`),
vertikal 9:16, 1080x1920, 30 fps, durasi mengikuti voiceover. Palet terpusat
di `engine/palette.js` (SATU-SATUNYA sumber warna Alt 1 — jangan mendefinisikan
warna di file lain): background Warm Cream `#E9E4D8`, panel Kertas Putih
`#F5F1E8`, teks/outline Charcoal `#30383B`, aksen Soft Terracotta `#C58F70`,
Terracotta Gelap `#A96F52`, Sage `#A8B5A0`, Muted Blue-Grey `#71869A`. Warna
kalem natural — jangan cerah/neon. Set editorial minimal di
`engine/editorial-set.js` (lantai/dinding datar krim, tanpa lanskap jauh,
tanpa prop 3D Romawi). Karakter kartu 2D bergaya flat dengan outline konsisten
di dunia 3D yang di-render headless (three.js + Chromium, tanpa GPU).
Subtitle Bahasa Indonesia WAJIB di semua video. Musik dan SFX hasil synth,
duduk di 50% level voice (-6 dB).

Skill ini adalah adaptasi Indonesia dari `SKILL.md` asli (`cartoon-audio-short`,
berbahasa Inggris). SKILL.md asli tetap ada sebagai referensi mesin render;
kalau ada yang bertentangan, **SKILL-ID.md yang berlaku** untuk kanal ini.

## Aturan yang tidak boleh dilanggar

- **Persetujuan Ageel di tiap tahap.** Alur di bawah ini BERTAHAP, bukan
  otomatis. Selesai satu tahap → berhenti, laporkan hasilnya, tunggu
  persetujuan Ageel → baru lanjut. Jangan pernah melompat dari ide langsung
  ke animasi, dan jangan membuat ulang voice-over tanpa izin.
- **Bahasa Indonesia.** Naskah, subtitle, template, dan semua teks di layar
  berbahasa Indonesia. Aturan lama "plain spoken English" dan "No captions"
  TIDAK berlaku di kanal ini.
- **Fakta harus bisa dipertanggungjawabkan.** Untuk klaim faktual, verifikasi
  dengan pencarian web sebelum ditawarkan. Jangan menyajikan legenda viral
  sebagai fakta; kalau tetap dipakai, bingkai sebagai "konon" / "menurut
  cerita". Bedakan fakta, perkiraan, dan legenda di naskah.
- **Jangan edit atau re-time voice.** Gambar yang menyesuaikan suara, bukan
  sebaliknya. Setiap reaksi visual mendarat 0-3 frame SEBELUM kata yang
  bersangkutan diucapkan.
- **Audio:** musik tepat 50% level voice (-6,02 dB, gated RMS), SFX 50% atau
  kurang DAN peak-nya maksimal 0,7x peak voice. Selalu mix dengan
  `tools/mix.py`, jangan manual. Tanpa ducking, tanpa kompresi, tanpa tanh;
  hanya satu gain linear per stem plus satu peak limiter di seluruh mix.
- **Orisinalitas.** Cerita, karakter, dan shot selalu orisinal. Jangan
  meniru video kreator lain shot demi shot. Tidak ada orang nyata yang masih
  hidup sebagai karakter, tidak ada maskot/logo merek.
- **Konsistensi visual.** Outline konsisten, palet konsisten per video
  (sumber tunggal `engine/palette.js`), subtitle dengan gaya yang sama di
  semua video. Maskot Benih (nama sementara, belum final) dipakai begitu
  desain finalnya disetujui (lihat "Yang belum ada" di bawah); sampai saat
  itu Benih hanya cameo di momen relevan, maks. 3x per video, tidak pernah
  menutupi diagram, judul, atau subtitle.

## Jujur soal jaringan (perbaikan dari klaim lama)

SKILL.md lama mengklaim "No network is needed". **Itu salah.** Setup BUTUH
internet untuk mengunduh three.js r160 dan `toon.ts` (dari
mromidev/claude-animated-shorts) bila belum ada di cache. Yang benar:
download hanya terjadi sekali saat setup; sesudahnya render jalan offline.
Karena kuota Ageel terbatas, **selalu kabari dulu ukuran download sebelum
menjalankan setup / install model** di koneksi berkuota.

## Tahap 0: Intake (selalu pertama)

Tanyakan satu hal: **"Mulai dari mana?"**
- **Voiceover sudah siap:** minta file audio + teks naskah finalnya (teks
  membuat timing jadi eksak). Lanjut ke Tahap 3 saat keduanya ada.
- **Ada naskah, belum ada VO:** rapikan naskah sesuai Tahap 2, kembalikan
  beserta tips rekaman, minta Ageel membuat VO di ElevenLabs, lalu lanjut
  ke Tahap 3 saat audio diunggah.
- **Butuh ide dan naskah:** lanjut ke Tahap 1.
Tanyakan juga target durasi bila belum disebut. Default 20-30 detik;
45-60 detik diizinkan untuk topik yang butuh penjelasan lebih panjang.

## Tahap 1: Ide dan riset — BERHENTI, tunggu Ageel memilih judul

Berikan tepat 10 ide dalam satu balasan, bernomor, dan minta Ageel membalas
dengan nomor (atau "lagi"). Tiap ide berisi:
- **Judul** (5-8 kata, memancing rasa penasaran, mis. "Gimana Sih Pesawat
  Bisa Terbang?").
- **Hook line:** kalimat pertama yang akan diucapkan — paradoks yang
  dinyatakan sebagai fakta ("Pesawat seberat ratusan ton bisa terbang,
  padahal sayapnya tidak pernah mengepak.").
- **Twist** dalam satu baris (penutup ironis yang mengakhiri video).
- **Kenapa gampang dianimasikan:** 2-3 momen visual besar (keruntuhan,
  pengungkapan, perbandingan, perubahan skala).
- **Fakta atau legenda:** sebutkan dengan jujur apakah ini fakta yang
  terdokumentasi, perkiraan ilmiah, atau cerita rakyat.

Ide yang "pas" untuk format ini: satu hal mengejutkan dengan sebab-akibat
fisik yang bisa ditunjukkan; ada tokoh biasa (atau Kepo) yang mengalami;
taruhannya naik; twist di kalimat terakhir; latar yang bisa dibangun dari
bentuk sederhana + kartu karakter. Sebar 10 ide ke berbagai tema: sains,
teknologi, sejarah, ekonomi, psikologi, alam, sehari-hari, mesin, uang,
tubuh manusia. **Jangan membuat naskah sebelum Ageel memilih judul.**

## Tahap 2: Naskah (setelah judul disetujui) — BERHENTI, tunggu VO

Gunakan `templates/naskah-gimana-sih.md`. Tulis narasi SAJA (tanpa stage
direction di teks yang diucapkan). Formula:
1. **Hook** (kalimat 1, tanpa setup): fakta yang absurd/mengejutkan.
2. **Setting** 1-2 kalimat: kapan, di mana, siapa, satu detail konkret.
3. **Eskalasi**, 2-4 ketukan, tiap ketukan lebih besar. Satu lelucon
   perbandingan yang dilebih-lebihkan ("seperti...").
4. **Misteri / pivot:** "Tapi ternyata..." / "Rahasianya..." — mekanisme
   sebenarnya, sering dengan analogi sehari-hari.
5. **Twist / payoff:** singkat, ironis, menjadi kata-kata terakhir video.

### Kecepatan kata Bahasa Indonesia (cara menghitung durasi)

Bahasa Indonesia diucapkan lebih lambat per kata daripada Inggris
(3,7 kata/detik di skill lama TIDAK berlaku). Untuk perencanaan naskah,
pakai **2,6 kata/detik** (kisaran wajar 2,4-2,8 kata/detik), lalu tambah
jeda:

```
durasi ≈ (jumlah kata ÷ 2,6) + (0,3–0,5 detik × jumlah jeda kalimat)
```

Contoh terhitung (bukan kira-kira) dari `templates/naskah-gimana-sih.md`:
68 kata, 155 suku kata → 68 ÷ 2,6 = 26,2 detik bicara murni + 6 jeda
kalimat × 0,4 detik ≈ 2,4 detik = **±28,6 detik**. Cara cek suku kata:
`tools/timing.py` memakai hitungan gugus vokal Indonesia (lihat Tahap 3) —
rata-rata narasi Indonesia sekitar 5,5-6 suku kata/detik.

Panduan jumlah kata: 20 detik ≈ 45 kata, 30 detik ≈ 68 kata,
60 detik ≈ 135 kata (sudah termasuk jeda). Kalimat 8-15 kata. Angka
ditulis sebagai kata ("tiga puluh", bukan "30"), singkatan dihindari
kecuali memang diucapkan huruf demi huruf ("AI" boleh, tapi tulis
"AI" dan ingat `timing.py` menghitungnya per huruf).

### Arahan intonasi dan jeda (untuk ElevenLabs)

Tulis di kolom arahan pada template, bukan di teks narasi: mana yang
ditekan, di mana jeda, dan nadanya. Contoh: hook dibaca pelan + jeda
0,5 detik sesudahnya; angka/fakta kunci ditekankan; pivot ("Tapi
ternyata...") nadanya naik lalu turun pelan; twist dibaca datar dan
singkat, lalu berhenti. Tips rekaman: satu suara narator yang hangat
dan konsisten di semua video; ElevenLabs — suara narator dalam,
speed sekitar 1,05-1,1, stability sekitar 45-55% (titik awal, Ageel
yang menentukan akhir); mp3 atau wav; jeda alami di akhir kalimat;
export TANPA musik.

Setelah memberikan naskah, balas dengan: naskah dalam blok yang bisa
disalin (lengkap dengan jumlah kata + estimasi durasi), satu paragraf
rencana visual (shot apa saja yang akan dianimasikan), dan tips rekaman.
Lalu **berhenti dan tunggu Ageel mengunggah audio**. Ageel yang membuat
VO di ElevenLabs; jangan membuat ulang VO tanpa izin.

## Tahap 3: Analisis voice-over — BERHENTI di akhir tahap, tunggu storyboard disetujui

Audio dari Ageel adalah sumber timing utama. Jalankan:

```bash
python3 tools/timing.py voice.mp3 naskah.txt --lang id --out work/
```

- Default `--lang id`: model whisper multilingual `base` (BUKAN `base.en`),
  dengan `language="id"`. `--lang en` memakai perilaku lama (`base.en`).
  `--model small` bisa dipakai bila `base` kurang akurat.
- **Model TIDAK di-download oleh script ini.** Pastikan faster-whisper
  atau openai-whisper + modelnya sudah terpasang; kabari dulu ukuran
  download model sebelum mengunduh.
- Tanpa whisper, script memakai jalur cadangan: deteksi jeda
  (`silencedetect` ffmpeg) + alignment DP naskah-ke-segmen, dengan
  hitungan suku kata Bahasa Indonesia (gugus vokal a/i/u/e/o; tanpa
  aturan silent-e Inggris; akronim huruf besar dihitung per huruf).
  Tanpa ASR dan tanpa naskah, script berhenti dengan `NO_ASR` (exit 2)
  — minta teks naskah final ke Ageel.
- Hasil: `work/words.json` + `work/phrases.json` (`duration`, `frames30`,
  `source`, `segments`, `phrases`). Periksa `phrases.json`: jeda harus
  jatuh di akhir kalimat. Total frame = dibulatkan (`duration × 30`).
  Selalu cocokkan frasa dengan gelombang audio; perbaiki manual bila
  sebuah frasa jatuh di jeda yang salah.

Lalu buat subtitle (WAJIB, bukan opsional):

```bash
python3 tools/subtitles.py work/words.json work/phrases.json --out subtitles.srt
```

Aturan subtitle: satu frasa = satu unit subtitle; maksimal 2 baris ×
42 karakter per baris, pecah di spasi (jangan potong kata); subtitle
yang lebih pendek dari 0,8 detik digabung dengan berikutnya bila masih
muat; timestamp naik dan tidak tumpang tindih. Output SRT dipakai untuk
burn-in di Tahap 5 (lihat catatan integrasi `finish.sh` di bawah).

## Tahap 4: Storyboard — BERHENTI, tunggu Ageel menyetujui storyboard

Buat `work/PLAN.md` DULU, dari `templates/PLAN.md`, SEBELUM menulis kode.
Satu baris per shot: frame/timecode, narasi yang sedang berlangsung,
visual, gerakan karakter, gerakan objek, gerakan kamera, transisi,
subtitle, SFX/musik. Aturan:
- Frame 0 sudah gambar hook. Biasanya satu shot per frasa; gabung frasa
  kecil ke shot berikutnya.
- Gambarkan tiap kalimat secara harfiah. Properti yang membawa lelucon.
- Variasikan ukuran shot: hook MCU → wide reveal → two-shot → insert
  close-up pada objek kunci → reaction close-up → environment move
  untuk payoff.
- Cahaya untuk ketukan cerita: day untuk normal, golden untuk penurunan
  atau drama, night-blue untuk penjelasan. Lompatan waktu = flash putih
  6 frame.
- Kalimat twist mendapat sting (musik berhenti, pukulan rendah, push-in
  dengan roll). Payoff fisik di shot terakhir mendarat tepat di kata
  terakhir.
- Kirim PLAN.md ke Ageel dan tunggu persetujuan sebelum menulis `story.js`.

### PLAN.md → story.js

`story.js` adalah PLAN.md yang diterjemahkan ke kode: `SHOTS` (id, frame
awal-akhir, cahaya), `camAt` (kunci kamera per shot), `dofAt`, `worldAt`,
`actorsAt(f, T)`, `fxAt(f, T)` — semuanya fungsi murni dari frame.
Jangan menulis `story.js` dari nol tanpa PLAN.md. Contoh yang sudah
terbukti: `example/soldier/story.js` (592 frame = 19,7 detik, 8 shot).
Perubahan timing setelah storyboard berarti mengulang Tahap 3-4.

## Tahap 5: Animasi — ikuti storyboard dan audio

Format: 2D flat design, vertikal 9:16, 1080x1920, 30 fps, durasi mengikuti
audio, subtitle Bahasa Indonesia, gerakan halus.

### Setup proyek (sekali per video)

```bash
bash tools/setup.sh ~/shorts/<slug>   # atau: npm run setup -- ~/shorts/<slug>
cd ~/shorts/<slug>
```

Yang dilakukan `setup.sh` (Fase 1): cek prasyarat (Node >= 22.6, python3,
ffmpeg, git; numpy hanya peringatan), copy engine + `story.js`/`audio.py`
contoh sebagai titik awal, copy SEMUA tools termasuk `finish.sh`,
`mix.py`, dan `subtitles.py`, copy `templates/` dan `package.json` kit,
unduh three.js r160 (npm pack dulu, fallback sparse git clone), ambil
`toon.ts` dari cache `$HOME/.cache/gimana-sih/vendor/toon.ts` (atau clone
baru bila belum ada — vendor TIDAK LAGI ditulis ke dalam kit), strip tipe
dengan Node (error tidak lagi disembunyikan; gagal = berhenti dengan
pesan jelas), gabung jadi `web/toon.js`, lalu symlink Playwright global
bila ada (bila tidak ada, beri peringatan — jangan membuat symlink
rusak). Versi dependensi dikunci di `package.json` (three 0.160.0 exact,
playwright 1.65.1 exact, Node >= 22.6); `npm install` TIDAK dijalankan
otomatis oleh setup — jalankan manual bila butuh Playwright/three.js
lokal di proyek.

### Dunia dan karakter

- Ganti dunia contoh di `web/main.js` antara marker `// ---------- world ----------`
  dan `// ---------- cards ----------`, plus bagian cerita di `worldState()`.
  Bangun dari primitif + tekstur kanvas (`paint.js`); tulis painter baru
  dengan gaya yang sama (flat dengan dark seams). Jangan memakai dunia
  Romawi contoh untuk topik non-Romawi.
- Karakter digambar di `engine/cast.js` (Tahap 2, 27 Nov 2026) — sistem
  karakter ORISINAL kanal, bukan reskin soldier: factory `makeCharacter`
  (bentuk badan, warna, tunas/aksesori, prop, ukuran), 6 ekspresi +
  4 pose + 3 view, animasi `idle`/`blinkAt` dari `motion.js`, dan
  `placeCameo()` di zona `MASCOT_CAMEO`. Maskot Benih (nama kerja —
  nama final BELUM dikunci Ageel): badan tetes sage `#A8B5A0`, tunas
  daun `#7A8B74`, perut krem, outline charcoal. Preset: `BENIH`,
  `PENANYA`, `ILMUWAN`, `PEDAGANG`. Aturan cameo: maks. 3x per video,
  maks. ~15% tinggi frame, tidak pernah menutupi diagram/judul/subtitle
  (dicek `validateLayout` + `placeCameo`). Maskot Benih (**NAMA FINAL** —
  keputusan Ageel 27 Nov 2026 ~19:44 WIB; filosofi: pertanyaan = benih
  yang diolah jadi pengetahuan): badan tetes sage `#A8B5A0`, tunas
  daun `#7A8B74`, perut krem, outline charcoal. Preset: `BENIH`,
  `PENANYA`, `ILMUWAN`, `PEDAGANG`. Aturan cameo: maks. 3x per video,
  maks. ~15% tinggi frame, tidak pernah menutupi diagram/judul/subtitle
  (dicek `validateLayout` + `placeCameo`). `engine/roman.js` + dunia
  Romawi contoh dipertahankan HANYA sebagai harness regresi pipeline
  (bukan konten channel). CATATAN Tahap 4: `engine/roman.js` **DIHAPUS**
  27 Nov 2026 (commit 939a74c6, via MCP `delete_file` — duplikat mati,
  salinan hidupnya `example/soldier/roman.js`, dipakai harness lewat
  `cat toonbase.js roman.js > toon.js`). `git rm` oleh Ageel TIDAK lagi
  diperlukan. Aman: tidak ada `import`/`require`/dynamic-import ke
  `engine/roman.js` di jalur mana pun (satu-satunya import Romawi di
  kode adalah `main.js:69` dynamic import `roman-world.js`, dan itu
  hanya berjalan bila WORLD === 'soldier').
- Gerakan: pakai `web/motion.js` (easing, spline Catmull-Rom,
  `camFromKeys`, `idle`, `blinkAt`, `walk`) — file ini sempat dead code
  di repo lama; di kanal ini ia dipakai, jangan mendefinisikan ulang
  `smooth/clamp/lerp` di `story.js`.
- Karakter tidak pernah membeku: `idle` di semua kartu, kedip `blinkAt`,
  anggukan kepala di kata yang ditekankan. Aksi = antisipasi → overshoot
  `back` → settle `spring`. Gerakan sekunder selalu ada (daun, debu,
  air, kain banner).

### Look check (sebelum render penuh)

Render stills di tengah tiap shot + transisi dan aksi kunci, buat contact
sheet (`python3 sheet.py`), periksa jebakan: frame vertikal yang sempit
(setengah lebar horizontal kecil — panggung karakter dalam kedalaman,
bukan melebar), rel/tiang melintasi wajah, kamera menembus rumah/atap,
teks terbalik, ink yang hilang (debug output edge-only). Kirim sheet ke
Ageel dengan ringkasan satu baris per shot, lalu mulai render penuh.

### Suara (`audio.py` → stem → `mix.py`)

Tulis ulang tabel cue `audio.py` untuk cerita ini; synth-nya tetap.
**`audio.py` WAJIB menulis stem saja (`music.wav`, `sfx.wav`) — bukan
campuran.** Lalu:

```bash
python3 tools/mix.py voice.mp3 music.wav sfx.wav --out mix.wav
```

`mix.py` mengunci level dengan gated RMS: musik tepat 50% voice
(-6,02 dB), SFX 50% atau kurang dengan peak ≤ 0,7x peak voice, tanpa
ducking/kompresi, hanya satu gain linear per stem + peak limiter 0,99
di seluruh mix dan fade-out 0,04 detik. Ia mencetak level yang terukur
— pastikan musik menunjukkan -6,02 dB vs voice. Kunci timing gambar
dulu sebelum membuat suara; perubahan timing berarti mengulang
`audio.py` + `mix.py`.

### Render + finish

```bash
node tools/render.mjs frames "0-<N-1>"   # RESUME=1 untuk melanjutkan
bash tools/finish.sh "Judul Video"
```

`finish.sh` menerapkan loudnorm ± -14 LUFS + limiter -1 dBFS, encode
H.264 CRF 17 + AAC, QA freeze/black + loudness, dan menulis
`out/qa_sheet.jpg`. Periksa sheet-nya: span beku ≥ 0,4 detik atau frame
hitam harus diperbaiki.

**Integrasi audio/subtitle → finish (sudah beres di Fase 1):**
`finish.sh` SUDAH diperbarui (oleh agen paralel selama Fase 1): kalau
`mix.wav` hasil `mix.py` ada, dipakai langsung dan tidak ditimpa; kalau
tidak ada tapi `mix_raw.wav` lama ada, barulah `mix_raw.wav` di-loudnorm
jadi `mix.wav` dengan peringatan; kalau keduanya tidak ada, berhenti
dengan error. Subtitle dibakar bila ada file SRT (argumen ke-2
`finish.sh "Judul" subtitles.srt`, atau `subtitles.srt` di cwd) dengan
filter `ass` ffmpeg — font produksi **Source Sans 3** tebal 42, putih +
outline hitam, tengah bawah (dipilih pilot 1 setelah uji vs Lora/
DejaVu Sans; Style ditulis via python, font didecode dari bundle
`engine/fonts.js` ke folder sementara + `fontsdir=`, SHA-256
diverifikasi; env `SUBTITLE_FONT` memilih Lora bila diinginkan);
bila tidak ada SRT, encode jalan tanpa burn-in dan dicatat.
`example/soldier/audio.py` juga SUDAH diubah: sekarang menulis
stem terpisah (`music.wav`, `sfx.wav`), bukan campuran `mix_raw.wav`.
Alur audio/subtitle di atas sudah end-to-end di level file — dan
TERBUKTI end-to-end di pilot 1 (VO Eric nyata + 2093 frame + subtitle
27/27 terdeteksi di video final).

## Tahap 6: Quality Control (sebelum diserahkan)

- [ ] Audio: VO utuh, tidak terpotong; musik -6,02 dB vs voice (cek
  output `mix.py`); tidak ada SFX yang menutupi narasi.
- [ ] Subtitle: SRT cocok dengan VO (cek `phrases.json` vs audio);
  tidak ada kata terpotong, tidak ada subtitle yang tumpang tindih;
  burn-in terbaca di 1080x1920 (cek `qa_sheet.jpg`).
- [ ] Gambar: tidak ada frame beku ≥ 0,4 detik, tidak ada frame hitam
  (cek QA `finish.sh`); tidak ada teks terbalik; Benih konsisten dengan
  character sheet (bila sudah ada).
- [ ] Sinkronisasi: reaksi visual 0-3 frame sebelum kata; payoff
  terakhir mendarat di kata terakhir; flash lompatan waktu 6 frame.
- [ ] File: MP4 1080x1920 30 fps + `qa_sheet.jpg` + `PLAN.md` final
  tersimpan. Serahkan MP4 beserta ringkasan tiap shot, lalu tawarkan
  perbaikan atau ide berikutnya dari daftar Tahap 1.

## Yang belum ada / batasan (jujur)

- **Maskot Benih — desain Tahap 2 selesai 27 Nov 2026, revisi Tahap 3
  (profil samping benar, ekspresi berpikir diperjelas, badan manusia
  dirampingkan) — MENUNGGU review Ageel** (nama kerja "Benih" belum
  final; character sheet dari engine di `character-sheet-benih.png` —
  salinan kerja, bukan di repo). Implementasi di `engine/cast.js` +
  cameo di 2 shot story uji (pesawat: menunjuk airfoil saat momen aha;
  sehari-hari: mengintip dari balik tepi panel). Shot psikologi memakai
  2 karakter cast.js (Penanya vs Ilmuwan) + balon pikiran timbangan.
  Zona cameo didefinisikan di `engine/palette.js` (`MASCOT_CAMEO`).
  Warna identitas Benih/karakter dibekukan dari `PALETTE` Alt 1
  (`ALT1`) — tidak ikut berubah bila tema shot Alt 2/Alt 3 aktif.
- **Tahap 0 selesai 27 Nov 2026:** palet terpusat (`engine/palette.js`),
  set editorial minimal (`engine/editorial-set.js`), dan `motion.js`
  sudah disambungkan ke `story.js`.
- **Tahap 1 selesai 27 Nov 2026:** tipografi + diagram
  (`engine/type.js`, `engine/diagram.js`) + font produksi Lora +
  Source Sans 3 (SIL OFL 1.1, `engine/fonts.js` + `engine/fonts/`).
  Skala 6 level, auto-fit, zona aman 9:16 (subtitle layar 1560–1780
  HARUS kosong — dicek `validateLayout` di `type.js`), 6 komposisi
  produksi di `example/editorial-test/story.js` (pesawat, teknologi,
  sejarah, ekonomi, psikologi, sehari-hari). CATATAN: review visual
  Tahap 1 oleh Ageel BELUM dilakukan (terkena limit upload) — risiko
  yang dibawa ke Tahap 2.
- **Tahap 2 selesai 27 Nov 2026:** sistem karakter + maskot Benih
  (`engine/cast.js`, lihat "Dunia dan karakter"). CATATAN: review
  visual Tahap 2 oleh Ageel BELUM dilakukan (terkena limit upload) —
  risiko yang dibawa ke Tahap 3; revisi catatan review Tahap 2
  (profil Benih, label MENGINTIP, ekspresi Ilmuwan, proporsi badan)
  dikerjakan sebagai pembuka Tahap 3.
- **Tahap 3 selesai 27 Nov 2026:** (1) revisi Tahap 2 di atas;
  (2) PEMISAHAN ROMAWI — dunia Romawi + `roman.js` pindah ke
  `example/soldier/` (harness regresi test-only); `main.js` jalur
  editorial TIDAK lagi membangun dunia Romawi (dynamic import
  `roman-world.js` hanya bila WORLD === 'soldier'); `tools/setup.sh`
  kini merakit `web/toon.js` dari `toonbase.js` saja dan story default
  adalah `example/editorial-test/story.js`; (3) variasi tema
  `engine/themes.js` (Alt 2 Papan Biru Malam + Alt 3 Modul Geometris,
  plug-in lewat proxy `P` — `palette.js` Alt 1 TIDAK diubah);
  (4) sistem komposisi `engine/layout.js` (`composeShot` + registry
  `PRESETS` 2 komposisi per kategori + `rotationCheck`) — story uji
  kini 10 shot / 300 frame (6 dasar + wifi Alt 2 + uang jajan Alt 3 +
  telur sains-B + simpul psikologi-B). Aturan pakai tema + rotasi di
  `templates/PLAN.md`. Tahap 3 DISETUJUI Ageel 27 Nov 2026 setelah
  review visual langsung; Tahap 4 (finalisasi + integrasi + uji
  end-to-end + persiapan merge) dimulai setelahnya.
- **Tahap 3 pass 2 selesai 27 Nov 2026 (§5–§10):** (1) MOTION sebagai
  kemampuan sistem — `engine/shot-motion.js` (BARU): 4 kamera
  (dolly/push/pan/settle), 3 transisi (cut/wipe/flash), underline
  tumbuh 1 kata kunci per shot; story uji kini 14 shot / 450 frame
  (shot 11 cutaway push+wipe, 12 rekonstruksi pan+flash+underline,
  13 audio-driven 60 frame, 14 sehari-b 4 langkah). REVISI selama
  pass 2: pan lama (look.x ±0,5) memotong judul + menyilang zona
  subtitle — diganti geser lateral kamera (look tetap di tengah
  kartu); wipe lama (geser kartu x −2,2) membuat kartu keluar layar
  + tepi bawah menyilang zona subtitle — diganti clip-reveal
  kiri→kanan di `composeShot`. (2) AUDIO-DRIVEN + VOICE-AGNOSTIC —
  `engine/audio-timing.js` (BARU): `scheduleFromPhrases` mengubah
  `phrases.json` (daftar frasa + start/end/durasi + jeda) menjadi
  jadwal shot/elemen tempo-agnostic (durasi shot + kemunculan elemen
  dari frasa, tanpa nama voice, tanpa asumsi kecepatan bicara);
  `audioProgress` menggerakkan draw-on shot 13 (dummy slow 2,0 dtk
  → 60 frame vs fast 1,0 dtk → 30 frame — terbukti angka). Arsitektur
  + diagram alir di `templates/PLAN.md` §6. Whisper multilingual
  end-to-end TETAP belum terverifikasi — jangan klaim analisis VO
  berhasil sebelum diuji audio nyata. (3) TEMUAN: piksel frame
  bergantung pada RIWAYAT render di sesi yang sama — f29 berbeda
  0,414% bila urutan render beda ([0,29] vs [0,24,29]), 0% bila
  urutan sama (garis chord putus-putus airfoil ter-raster 1–2 px
  berbeda; state konteks setelah draw identik — kemungkinan
  rasterizer canvas). BUKAN regresi pass 2 (kode sama menghasilkan
  kedua varian). Akibatnya: regresi piksel HANYA valid bila urutan
  render sama; determinisme dalam satu riwayat tetap terbukti
  (f330 2× identik). (4) Semua preset cadangan kini terrender
  (teknologi-b, sejarah-b, ekonomi-b, sehari-b — shot 11–14).
- **Tahap 4 Fase A selesai 27 Nov 2026 (§2 + §6 + §7 + §8, tanpa VO,
  tanpa download besar):** (1) PEMBERSIHAN — `drawDataRow`
  (layout.js) DIHAPUS karena terbukti tidak dipakai shot mana pun
  (hanya definisi + sebutan di dok; tidak dipaksa terpakai). Audit
  ekspor lain: yang tampak tak terpakai (`RULES`/`accentFor`,
  `SUBTITLE_ZONE_PX`/`toScreenX`/`toScreenY`/`fitSize`/`drawQuote`,
  `VIEWS`, `FONT_FILES`, `camFromKeys`/`walk`, `transitionInfo`)
  DIPERTAHANKAN sebagai API publik/kompatibilitas (dipakai unit test
  atau didokumentasikan di SKILL.md) — bukan mati, jadi tidak dihapus;
  `buildEditorialSet` dipertahankan sebagai alias Alt 1. Satu-satunya
  referensi kode ke dunia Romawi adalah dynamic import
  `roman-world.js` di `main.js` yang hanya berjalan bila
  WORLD === 'soldier'; `engine/roman.js` tidak diimpor apa pun —
  perintah `git rm`-nya ada di bagian "Dunia dan karakter" di atas.
  Regresi membuktikan penghapusan `drawDataRow` mengubah 0 piksel
  (41 frame editorial + 2 theme-override 0 diff vs Tahap 3 pass 2).
  (2) DETERMINISME — reproduksi ulang Fase A: riwayat render sama →
  0,000% (B `[0,24,29]` bit-identik dengan baseline); riwayat beda →
  0,414% (A `[0,29]`) / 0,706% (C `[29]` saja). Dua pita yang
  terpengaruh: garis horizontal header (y layar 175–192, beda ≤16
  unit) + garis chord putus-putus airfoil (y ~935–940, 383 px beda
  >10, maks 150); 91–99% piksel beda hanya 1–5 unit; 0 piksel beda
  di judul dan zona subtitle; state konteks setelah draw identik
  (diag-card2: diff 335 px, sama seperti pass 2). Penyebab di level
  rasterizer Skia (SwiftShader), bukan kebocoran state kode — TIDAK
  diperbaiki dengan mengubah pipeline (dilarang: hasil yang
  disetujui tidak boleh dikorbankan demi kesamaan piksel).
  Mitigasi: regresi piksel hanya valid dengan urutan render sama +
  daftar frame tetap; selidiki bila diff >0,5% atau piksel >30 unit
  di luar 2 pita yang diketahui. (3) UJI §7 — `node --check` semua
  JS lolos; `bash -n` setup.sh/finish.sh lolos; `py_compile`
  tools/*.py lolos; unit audio-timing 21/21, motion 26/26, cast
  40/40; editorial 41 frame 3,44 dtk/frame, `validateLayout`
  0 issues, zona subtitle 0,000% asing, font produksi aktif
  (lora+sourceSans3 true), determinisme f330 2× identik,
  theme-override 0 issues; soldier 5 frame 11,83 dtk/frame,
  0 diff vs baseline Fase 0; smoke test setup.sh → web/ tanpa
  roman.js/roman-world.js → render sukses. (4) FONT — audit Fase A:
  bundle base64 `engine/fonts.js` MENCUKUPI untuk renderer
  (FontFace API; decode terbukti byte-identik dengan `.woff2`
  kanonis: Lora 37.788 byte SHA ddb8c660…, SS3 28.872 byte SHA
  19143dca…); burn-in `finish.sh` TIDAK bisa memakai base64
  (ffmpeg/libass butuh file fisik via fontconfig) — TAPI terbukti
  bisa tanpa file biner di repo: decode bundle → folder font
  sementara → filter `ass` `fontsdir=` (diuji: Lora + Source Sans 3
  terbakar benar, 0 error; fontconfig mesin ini mengindeks woff2
  langsung, tanpa konversi TTF). Finalisasi subtitle di Fase B.
  (5) Yang TETAP menunggu Fase B: VO nyata, whisper end-to-end
  (model base ~140 MB), subtitle font produksi, render penuh.
- **Tahap 4 Fase B — PILOT 1 SELESAI 27 Nov 2026 (Mode 2 FULL AUTONOMOUS,
  branch `dev`):** video pertama "Kenapa Pesawat Bisa Terbang Padahal
  Berat Banget?" LENGKAP + LOLOS QC (69,75 dtk, 2093 frame, 1080×1920
  30fps, 17,7 MB; `pilot-pesawat/work/qa_report.json`). Yang baru:
  `tools/director.py` v1 rule-based deterministik (intent → pendekatan
  visual maks 2/shot → rakitan 3 tingkat A/B/C → anti-template skor +
  `history.json` + trace `why`; `--phrases` memakai timing Whisper
  nyata; jeda akhir shot = gap alami VO; `episode` dari brief.json),
  `tools/elevenlabs.py` (REST, env var `ELEVENLABS_API_KEY`, estimasi
  biaya + cache hash), `config/voice.yaml` + `.env.example` +
  baris `.env` di `.gitignore`. VO: **Eric sementara pilot**
  (`cjVigY5qzO86Huf0OWal`, dipilih Ageel) — Talya (`rh16DBXwtscjdPFeMBYf`)
  TETAP final, terblokir 402 Free plan sampai upgrade Starter.
  Whisper: faster-whisper `base` end-to-end TERBUKTI (`whisper-id`,
  157 kata; teks dari naskah + timestamp Whisper — base salah baca
  angka). **Bug yang diperbaiki pilot:** (1) `timing.py` jatuh diam-diam
  ke silence-align karena PyAV 19 menolak kwarg `metadata_errors` —
  ditambah shim `av.open`; (2) `director.py --phrases` (tanpanya video
  1,15 dtk lebih pendek dari audio); (3) nomor episode memakai nomor
  shot (EP. 01–06) → kini dari brief (EP. 01); re-render penuh;
  (4) sed pengganti Style ASS di `finish.sh` rusak SEJAK FASE 1
  (`&` dimakan sed → subtitle tidak ter-render; bukti burn-in Fase 1/
  Fase A memakai fallback libass, bukan style yang dimaksud) → diganti
  python + decode bundle font (SHA-256) + `fontsdir`; (5) ekstraksi
  base64 regex memakan kutip chunk terakhir (Lora 37.725 byte) →
  ekstraksi berbasis baris (37.788 byte, SHA cocok). Subtitle burn-in
  kini **Source Sans 3 42** (dipilih vs Lora/DejaVu Sans — paling
  terbaca di layar HP vertikal); 27/27 subtitle terdeteksi di video
  final. QC: 2093/2093 frame, 0 hilang/hitam, 0 layout issue, zona
  subtitle bersih (maks 0,0208% noise; 0 piksel gelap), sinkronisasi
  ≤0,01 dtk, loudness −15,2 LUFS (target −14), fakta F1–F7 terverifikasi
  (mitos equal-transit TIDAK dipakai). Mode produksi kini **Mode 2 FULL
  AUTONOMOUS** (keputusan Ageel 27 Nov 2026 ~19:44 WIB) — alur bertahap
  dengan persetujuan per tahap sudah diganti. Sisa: VO Talya setelah
  upgrade Starter (re-generate + re-time + re-render); merge `dev` →
  `main` hanya setelah laporan final Tahap 4 disetujui Ageel.
- **Integrasi `finish.sh` + stem SUDAH beres di Fase 1** (oleh agen
  paralel): `finish.sh` mendahulukan `mix.wav` hasil `mix.py` dan
  membakar subtitle SRT bila ada; `example/soldier/audio.py` sekarang
  menulis stem (`music.wav`, `sfx.wav`). Yang belum adalah uji
  end-to-end dengan audio dan frame sungguhan (Fase 0).
- **Validasi end-to-end SEBAGIAN sudah dilakukan (Fase 0 + Tahap 3):**
  contoh soldier terbukti ter-render (5 frame sampel, 0 diff vs
  baseline Fase 0; render penuh 592 frame belum pernah dijalankan —
  ≈1,9 jam CPU); `setup.sh` sudah diuji end-to-end (Fase 0: download
  three.js + toon.ts + Playwright Chromium; Tahap 3: smoke test
  editorial tanpa roman.js). Yang BELUM adalah uji end-to-end dengan
  VO + frame sungguhan video pertama (Fase B) — tidak ada `voice.mp3`
  contoh di repo.
- **Model whisper perlu diunduh sekali** (faster-whisper/openai-whisper
  + model `base` multilingual). Ukurannya dikabari dulu sebelum download.
- `motion.js` sempat dead code di repo lama — di skill ini ia dipakai;
  bila ada `story.js` yang mendefinisikan ulang helper motion, rapikan.

## Peta file (Fase 1)

- `SKILL-ID.md` (file ini) — skill Indonesia kanal Gimana Sih?
- `SKILL.md` — skill asli Inggris (referensi mesin render).
- `engine/palette.js` — palet terpusat Kertas Editorial (Tahap 0):
  7 warna + aturan pakai + preset LIGHTS editorial + zona cameo maskot.
  Satu-satunya sumber warna Alt 1.
- `engine/editorial-set.js` — set editorial minimal (Tahap 0): lantai/
  dinding datar krim + dot-grid samar + satu bentuk geometris samar.
- `engine/type.js` — tipografi Kertas Editorial (Tahap 1): skala 6 level
  (judul Lora 54, kicker, kalimat kunci, label, body, footer), auto-fit,
  header/judul/kunci/langkah/kutipan/footer, zona aman + `validateLayout`
  (cek tabrakan + zona subtitle kosong + zona cameo maskot). Tahap 3:
  warna `TYPE` memakai nama peran (bukan hex) supaya mengikuti tema
  aktif lewat proxy `P` di `themes.js`; `drawTitle` memakai
  `titleSpec` tema (Alt 2: SANS caps; Alt 3: SANS). Tahap 3 pass 2:
  `drawTitle` juga mengembalikan geometri kata kunci baris accent
  pertama (`accent`) + `drawTitleUnderline(g, accent, progress)` —
  garis bawah terracotta yang tumbuh (1 kata kunci per shot).
- `engine/diagram.js` — diagram fleksibel (Tahap 1): airfoil, grafik
  batang (cap "ilustrasi, bukan data nyata" bila tanpa data), timeline
  vertikal, flow node-panah, alur uang, peta abstrak, cangkir kopi,
  rumah + router, panel langkah 01/02/03, kartu kutipan. Semua menerima
  data + bounds + progress draw-on. Tahap 3: `drawCharacterMinimal`
  (placeholder Tahap 1) DIHAPUS — digantikan cast.js; komponen baru:
  `drawBlueprintGrid`, `drawExperiment`, `drawMetaphorKnot`.
- `engine/themes.js` — tema variasi (Tahap 3, BARU): Alt 2 Papan Biru
  Malam + Alt 3 Modul Geometris sebagai plug-in di atas palet Alt 1.
  `P` = proxy yang membaca warna tema aktif saat dipakai; `THEMES`
  berisi warna + set latar + cahaya/grade + `titleSpec` per tema.
  `palette.js` Alt 1 TIDAK diubah.
- `engine/layout.js` — sistem komposisi (Tahap 3, BARU): `composeShot`
  (kartu tema + header + judul + kunci + preset + footer +
  `validateLayout` otomatis) + `stackBlocks` (blok generik) +
  `drawColorBlock`/`monoLabel` + registry `PRESETS`
  (2 komposisi per kategori, matriks §3.3) + `rotationCheck`.
  Tahap 4 Fase A: `drawDataRow` DIHAPUS (tidak dipakai shot mana pun).
  Tahap 3 pass 2: hook wipe-reveal (`S.wipeProgress` → clip
  kiri→kanan, kartu tidak digeser) + hook underline tumbuh
  (`S.underlineProgress`, box garis TIDAK masuk `boxes` karena
  hidup di dalam box judul) + `contentSehariB` menerima `S.steps`
  override / `S.stepsY` (variasi jumlah elemen).
- `engine/audio-timing.js` — jadwal audio-driven (Tahap 3 pass 2,
  BARU): `scheduleFromPhrases(phrases, { fps })` →
  `{ totalFrames, beats: [{ text, startFrame, endFrame, emphasis }] }`
  (tempo-agnostic: durasi shot + kemunculan elemen dari frasa);
  `audioProgress(plan, f)` (0 di awal shot, 1 di frame terakhir,
  mengikuti beat + jeda, BUKAN ramp linier); `planToShot(plan, a,
  shotFields)`; `validatePhrases`; dummy `EXAMPLE_PHRASES_SLOW`
  (2,0 dtk → 60 frame) / `EXAMPLE_PHRASES_FAST` (1,0 dtk → 30
  frame). TIDAK bergantung nama voice; TIDAK menganalisis audio
  (inputnya `phrases.json` dari `tools/timing.py` — whisper
  end-to-end belum terverifikasi).
- `engine/shot-motion.js` — signature motion per shot (Tahap 3
  pass 2, BARU): `CAMERAS` (dolly/push/pan/settle — pan = geser
  lateral kamera, look tetap di tengah kartu), `cameraFor(S, f)`,
  `transitionOffset(S, f)` (cut / wipe-reveal 6 frame /
  flash 4 frame), `underlineProgress(S, f)` (a+8..a+20),
  `describeMotion(S)`. Semua deterministik (motion.js, tanpa acak).
- `engine/editorial-set.js` — set editorial (Tahap 0, direvisi Tahap 3):
  `buildThemeSets(scene)` membangun 1 set per tema + `showThemeSet`
  mengaktifkan 1 set per shot; `buildEditorialSet` dipertahankan
  sebagai alias Alt 1.
- `engine/main.js` — pipeline render 4-pass (Tahap 3: dunia Romawi
  dipindah ke `example/soldier/roman-world.js`, dimuat dinamis hanya
  bila WORLD === 'soldier'; jalur editorial memakai `buildThemeSets` +
  `showThemeSet` per shot; `applyLight` menjaga `waterU` bila ada).
- `example/soldier/roman.js` + `example/soldier/roman-world.js` —
  HARNESS-ONLY (Tahap 3): painter + dunia Romawi dipindah dari
  `engine/` ke sini. TIDAK diimpor jalur produksi; hanya driver uji
  soldier yang merakitnya ke `web/`.
- `example/editorial-test/story.js` — story uji 14 shot / 450 frame
  (Tahap 3 pass 2, dari 10 shot / 300 frame pass 1): 6 komposisi
  dasar (pesawat, teknologi, sejarah, ekonomi, psikologi, sehari-hari)
  + wifi (teknologi Alt 2) + uang jajan (ekonomi Alt 3) + telur
  (sains varian B) + simpul (psikologi varian B) + 4 shot baru:
  cutaway (teknologi-b, push+wipe), rekonstruksi (sejarah-b,
  pan+flash+underline), alur-uang (ekonomi-b, AUDIO-DRIVEN 60 frame
  dari jadwal frasa dummy), kopi-sore (sehari-b, 4 langkah).
  Shot 1–10 VERBATIM pass 1 (regresi bit-identik vs frames-t3).
  Story TIPIS — semua komposisi tinggal di `engine/layout.js`;
  `camAt`/`actorsAt` memakai `engine/shot-motion.js` bila
  `S.motion` ada, kalau tidak rumus VERBATIM Tahap 2.
- `engine/fonts.js` + `engine/fonts/` — font produksi (Tahap 1): Lora +
  Source Sans 3 (SIL OFL 1.1, subset latin, total 65 KB) sebagai bundle
  JS base64 + `registerProductionFonts()` (FontFace API); `.woff2`
  kanonis + teks OFL + `FONTS.md` di `engine/fonts/`. Fallback DejaVu.
- `engine/motion.js` — helper motion (Tahap 0: sudah disambungkan ke
  `story.js`; jangan mendefinisikan ulang helper di `story.js`).
- `tools/setup.sh` — setup proyek (Fase 1: copy `finish.sh`/`mix.py`/
  `subtitles.py`, vendor ke cache + proyek, error strip tidak
  disembunyikan, cek prasyarat. Tahap 3: story default kini
  `example/editorial-test/story.js`; `web/toon.js` = `toonbase.js`
  saja — roman.js TIDAK ikut ke proyek baru).
- `tools/timing.py` — timing VO (`--lang id` default, model multilingual,
  suku kata Indonesia).
- `tools/subtitles.py` — SRT dari `words.json`/`phrases.json`.
- `tools/mix.py` — mix voice + stem musik/SFX (-6,02 dB, tanpa ducking).
- `tools/render.mjs`, `tools/finish.sh`, `tools/sheet.py` — render,
  encode + QA, contact sheet.
- `templates/naskah-gimana-sih.md` — template naskah + contoh terisi.
- `templates/PLAN.md` — template storyboard + contoh terisi.
- `package.json` — kunci versi (three 0.160.0, playwright 1.65.1,
  Node >= 22.6). Catatan: `npm install` TIDAK dijalankan otomatis;
  jalankan manual bila dibutuhkan, dan kabari ukuran download dulu.
