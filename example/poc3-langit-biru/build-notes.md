# POC 3 — BUILD NOTES (agen BUILD-3D, 28 Nov 2026)

Aplikasi video 3D lengkap "Kenapa Langit Berwarna Biru?" — 7 shot, **1525 frame
@30fps / 50,82 dtk** (re-time Whisper, lihat § Re-time). Pola POC 2; engine
Three.js r160 + Playwright/SwiftShader dipertahankan. `engine/benih3d.js`
TIDAK disentuh (final POC 2, 609 baris). JANGAN render penuh di sini (tugas
agen RENDER+QC); JANGAN tulis `poc3-report.md` (tugas koordinator).

## File

| File | Peran |
|---|---|
| `web/index.html` | Canvas #c 1080×1920 (salinan POC 2) |
| `web/main.js` | Renderer hemat + `?variant=` frugal/ink; perbaikan bug DoF pass B (pass B bila ink ATAU dof); grup properti per shot LAZY + ditukar saat cut; `window.__stats` per shot aktif |
| `web/story.js` | 7 shot, TOTAL 1525, ekspresi/pose/kamera/cahaya per shot (SUDAH re-time Whisper) |
| `web/ambient3d.js` | Gerakan kontinu (§8): Benih bob/tilt/sway/blink + dunia bersama + ticks per shot |
| `web/world3d.js` | Padang + bukit + semak + batu + awan + rumput DIPERKECIL + bunga |
| `web/sky3d.js` | Properti S1 (matahari), S2 (prisma), S4 (ozon+mata), S5 (sunset), S6 (laut+mitos) |
| `web/rayleigh3d.js` | S3 HAMBURAN RAYLEIGH (shot kritis) |
| `web/lib/three.module.js` | Salinan POC 2, SHA1 `23f5aba79baef5db5b39183bcc5b8eb87d9a5d54` — download 0 MB |
| `render-poc3.mjs` | Driver RESUME/checkpoint pola render-poc2 (default 1525 frame) |
| `qc-poc3.py` | QC pola qc-poc2 + cek Benih hanya shot Benih (`--benih-shots 1,2,4,7`) |
| `smoke-analyze.py` | Orkestrasi smoke: QC 1 frame/shot/varian + motion 10 frame/shot |
| `runs/smoke/contact-sheet.jpg` | Contact sheet 7 shot × 2 varian (frame uji smoke) |

## Re-time Whisper (follow-up koordinator, 28 Nov 2026)

Sumber: `phrases-final.json` (VO Eric, 50,82 dtk, 1525 frame). Aturan batas:
cut di awal frasa pertama shot berikut (dibulatkan ke frame).

| Shot | Plan-est | Whisper | Δ |
|---|---|---|---|
| S1 HOOK | 0–221 (222f) | 0–216 (217f) | −5f (−0,17 dtk) |
| S2 SETUP | 222–419 (198f) | 217–436 (220f) | +22f (+0,73 dtk) |
| S3 RAYLEIGH | 420–661 (242f) | 437–727 (291f) | **+49f (+1,63 dtk)** — lebih panjang, bagus untuk Rayleigh |
| S4 UNGU | 662–921 (260f) | 728–993 (266f) | +6f (+0,20 dtk) |
| S5 SUNSET | 922–1170 (249f) | 994–1265 (272f) | +23f (+0,77 dtk) |
| S6 MITOS | 1171–1399 (229f) | 1266–1486 (221f) | −8f (−0,27 dtk) |
| S7 CLOSING | 1400–1483 (84f) | 1487–1524 (38f) | **−46f (−1,53 dtk)** — ujaran hanya 1,26 dtk; lambaian S7 muat dalam 38 frame (blend masuk 8 frame) |
| TOTAL | 1484 | **1525** | +41f (+1,37 dtk) |

Penyesuaian animasi ikut durasi baru: pan S3 `lf/270`, turun matahari S5
`lf/272`, look S5 `lf/260`. Struktur shot tidak berubah. Catatan agen AUDIO
(ElevenLabs 401 di GET /v1/user dan /v1/voices — key tersimpan ditolak):
TIDAK menghalangi POC 3 (VO sudah ada dari cache TEST 2, 0 kredit) — hanya
dicatat untuk laporan akhir; reconnect via parent.

## Desain per shot (fakta sudah terverifikasi TEST 2, tidak diubah)

- **S1 HOOK** (217f): Benih depan, penasaran, menengadah (pitch −0,14 rad);
  matahari low-poly kiri-atas + awan. Kamera dolly 7,6→7,0 m.
- **S2 SETUP** (220f): prisma segitiga (kaca biru pucat) — sinar putih masuk
  dari kiri, kipas 7 warna keluar ke kanan (tumbuh 30 frame pertama);
  cameo Benih 3/4 skala 0,6 kiri-bawah menunjuk ke prisma.
- **S3 RAYLEIGH** (291f, KRITIS): sinar putih masuk atmosfer (pita tembus
  pandang + 24 molekul), 48 partikel BIRU memancar radial dari molekul ke
  segala arah (loop, memudar seiring menjauh), 14 partikel + sinar MERAH
  lurus menembus. Pan kamera mengikuti sinar. Diuji visual khusus (bukan
  dari nama komposisi): frame uji menunjukkan biru menyebar / merah lurus.
- **S4 UNGU** (266f): strip spektrum horizontal di atas; pita ozon teal;
  sinar ungu vertikal pendek berhenti + partikel ungu memudar di ozon;
  sinar biru diagonal dari segmen biru lolos ke mata (pupil berdenyut);
  cameo Benih berpikir skala 0,55 kiri-bawah.
- **S5 SUNSET** (272f): matahari oranye rendah turun perlahan + 3 pita
  atmosfer hangat; titik biru habis tersebar di perjalanan (memudar),
  titik merah/jingga terus ke tanah; bukit siluet senja.
- **S6 MITOS** (221f): laut biru bawah + langit atas; panah "pantulan"
  muncul lalu dicoret X merah (muncul f70–90, panah memudar f80–110);
  titik biru hamburan di langit makin terang; ombak bergerak.
- **S7 CLOSING** (38f): Benih depan, senang, melambai + angguk.

## Keputusan desain

- **Framing lebih dekat** (temuan POC 2 §6): kamera Benih z 6,9–7,6 (POC 2:
  9,5); Benih ~37% tinggi frame. Supaya kaki tetap di atas pita subtitle,
  look y ~1,3–1,5 m. Benih skala cameo 0,55–0,6.
- **Rumput diperkecil** (temuan POC 2 §6): skala tuft 0,5–0,65× POC 2
  (bilah maks ~0,55 m, bukan alang-alang setengah badan).
- **Judul on-screen ("Gimana sih langit biru") DI-SKIP**: tidak dimasukkan
  — risiko merusak kualitas scene (teks 3D di atas diagram padat) lebih
  besar dari manfaatnya; judul sudah ada di narasi + metadata.
- **Subtitle: TIDAK dibuat dalam bentuk apa pun** (workflow baru); pita
  y 1440–1610 dijaga bersih di semua shot (tanah/laut latar saja).
- **Warna kontekstual bebas** (§9, koreksi Ageel): siang biru, senja hangat,
  laut biru; saturasi tinggi hanya aksen kecil (spektrum, titik, X merah).
- **View Benih: depan + 3/4 saja** (keputusan POC 2 B1 — samping DILARANG).
- **Grup shot lazy**: dibangun sekali per shot, di-cache, dilepas dari scene
  saat cut — `window.__stats` per shot tetap < 20.000 tris.

## Sumber gerak per shot (karakter / kamera / partikel / lingkungan)

| Shot | character_motion | camera_motion | particle_motion | environment_motion |
|---|---|---|---|---|
| S1 | bob/tilt/sway daun, blink, menengadah | dolly 7,6→7,0 + drift multi-frek | debu 24, daun 10 | awan ±2,5 m, rumput/bunga goyang, sinar matahari berdenyut |
| S2 | bob/tilt/sway, blink, menunjuk (blend 10f) | settle + drift | debu/daun | awan, rumput/bunga; kipas spektrum tumbuh + bergoyang |
| S3 | — (tanpa Benih) | pan −0,4→+0,4 + drift | biru radial 48, merah lurus 14 | molekul bergetar, sinar putih berdenyut |
| S4 | bob/tilt/sway, blink, menunjuk | settle + drift | ungu memudar di ozon 8, biru ke mata 10, pupil berdenyut | awan, rumput/bunga; debu/daun |
| S5 | — | pan + look turun + drift | biru memudar 16, merah/jingga 12 | matahari turun, pita atmosfer bergeser |
| S6 | — | pan + drift diperbesar | biru hamburan 22 (denyut) | ombak 6 bergerak + berdenyut |
| S7 | bob/tilt/sway, blink, melambai, angguk | settle + drift | debu/daun | awan, rumput/bunga |

## Hasil smoke test (1 frame/shot/varian + 10 frame berurutan/shot, frugal)

Semua 14 frame tunggal + 7 sampel motion **LOLOS** QC (kelengkapan, 0 frame
hitam, pita subtitle bersih, Benih hadir di shot 1/2/4/7). Motion frugal
(mean abs diff, target ≥ 0,5; segmen beku terpanjang 0 di semua shot):

| Shot | mean diff | min diff | | Shot | mean diff | min diff |
|---|---|---|---|---|---|---|
| S1 | 1,219 | 1,094 | | S5 | 0,753 | 0,637 |
| S2 | 0,846 | 0,748 | | S6 | 1,422 | 1,365 |
| S3 | 4,819 | 4,298 | | S7 | 0,729 | 0,537 |
| S4 | 1,195 | 1,129 | | | | |

Waktu render: frugal 0,58–1,09 dtk/frame (median per shot), ink 1,02–2,08
dtk/frame; peak RSS Chrome maks ~706 MB. Ekstrapolasi kasar video penuh
1525 frame (median): frugal ~20 menit, ink ~40 menit (untuk agen RENDER).

## Statistik scene per shot (`window.__stats`, frugal)

| Shot | mesh | tris | | Shot | mesh | tris |
|---|---|---|---|---|---|---|
| S1 | 115 | 12.124 | | S5 | 35 | 3.512 |
| S2 | 114 | 11.940 | | S6 | 35 | 2.854 |
| S3 | 91 | 7.820 | | S7 | 101 | 11.360 |
| S4 | 136 | 13.368 | | **maks** | | **13.368 < 20.000 ✓** |

## Masalah yang ditemukan + diperbaiki saat build (inspeksi visual frame uji)

1. **Bug `mat()` di sky3d.js** — helper lokal `(color, extra)` dipanggil
   `(grad, color, extra)` sehingga `color` = objek DataTexture → semua
   material sky3d jadi putih/krem (prisma, spektrum, X, laut, titik biru
   semua putih). Diperbaiki: helper terima `(g, color, extra)`.
2. **Diagram terlalu lebar untuk frame vertikal** — lebar setengah frame
   hanya ~0,205×jarak kamera. S3 (sinar ±5 m), S4 (strip + mata ±2,6 m)
   dan cameo Benih S2/S4 jatuh di luar frame. Diperbaiki: layout Rayleigh
   dipadatkan (±1,7 m), S4 ditulis ulang (strip horizontal + mata),
   kamera/cameo digeser ke dalam frame, pan S3 dipersempit ±0,4.
3. **S6 freeze gate GAGAL awal** (mean diff 0,308, 10/10 pasangan beku):
   laut datar + langit gradien nyaris tak bergerak oleh drift kecil.
   Diperbaiki: ombak 6 garis bergerak + titik biru lebih cepat + drift
   kamera diperbesar → mean 1,422 (angka final, setelah perluasan laut).
4. **S6 laut hanya setrip tipis** — bidang laut berakhir di z −1,75, bawah
   frame jadi langit pucat. Diperbaiki: bidang 16×16 di z −3 (mengisi
   sampai bawah frame). Pita subtitle S6: mean 105,5 (masih ≥ 60, gelap 0%).
5. **S5 matahari ganda** — glow shader + mesh matahari bertumpuk jadi blob
   pucat besar. Diperbaiki: sunSize shader S5 = 0 (matahari mesh saja).
6. **S4 sinar biru salah segmen** — awalnya dari segmen kuning (x −0,44).
   Diperbaiki: dari segmen biru (x 0,44) ke mata.
7. **S1 matahari terpotong** tepi frame. Diperbaiki: (−3,4, 5,6) → (−2,2, 5,0).
8. **`window.__stats` basi satu shot** — dihitung di `switchShot` sebelum
   visibilitas dunia/Benih diatur (S7 sempat terbaca 1 mesh). Diperbaiki:
   dihitung di akhir `renderFrame`.
9. **S2 margin motion tipis awal** (0,609) — kipas prisma hampir statis.
   Diperbaiki: goyangan kipas absolut ±0,015 rad → 0,846.

## Risiko / catatan untuk RENDER+QC dan koordinator

- **Margin motion tertipis: S7 (min 0,537) dan S5 (min 0,637)** — lolos di
  sampel 10 frame tengah shot, tapi segmen lain shot (awal/akhir) bisa
  lebih rendah; QC penuh harus mengukur freeze per shot penuh, bukan
  hanya sampel tengah.
- **S7 hanya 38 frame** — lambaian + angguk + blink harus muat; bila QC
  menemukan S7 terasa terpotong, itu konsekuensi timing Whisper (ujaran
  1,26 dtk), bukan bug build.
- **Cek Benih QC adalah heuristik warna** (fraksi piksel dekat palet):
  pernah false-positive 0,98 di S2 saat prisma masih putih (bug #1) —
  setelah perbaikan warna, angka Benih S2 0,93 adalah Benih sungguhan
  (terverifikasi visual). Koordinator tetap diminta inspeksi visual.
- **S3 Rayleigh**: gerakan biru-vs-merah terverifikasi visual di frame
  tengah; QC penuh sebaiknya cek juga frame awal shot (molekul + sinar
  sudah lengkap sejak lf 0 — tidak ada reveal bertahap di S3).
- **Tidak ada teks on-screen** di video ini (judul di-skip, subtitle oleh
  Ageel) — bila koordinator/Ageel meminta judul, tambahkan sebagai
  plane canvas-texture di luar pita subtitle pada S1 saja.
- `npm test` hijau (25 tes OK). Tidak ada push/branch; `benih3d.js` utuh.
