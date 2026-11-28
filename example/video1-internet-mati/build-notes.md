# Build Notes — Fase 2: "Gimana Sih Kalau Internet Mati Selama 7 Hari?"

Agen BUILD, 28 Nov 2026. Storyboard + aplikasi 6 beat sampai loadable + smoke
test per shot LOLOS. Render penuh 1251 frame + laporan akhir BUKAN tugas ini.

## 1. File yang dibuat (semua di `example/video1-internet-mati/`)

| File | Isi |
|---|---|
| `storyboard.md` | 6 beat: frame/detik, narasi, hero raksasa, gestur, ekspresi, kamera, teks, ambient |
| `web/index.html` | Canvas #c 1080×1920 (salinan POC 3) |
| `web/lib/three.module.js` | Salinan POC 3, SHA1 `23f5aba79baef5db5b39183bcc5b8eb87d9a5d54` |
| `web/story.js` | TOTAL 1251; tabel timing terpusat `SHOTS` + `CUES`; `shotAt/localF/expressionAt/viewAt/benihAt/gestureAt/nodAt/camAt/lightFor` |
| `web/main.js` | Pipeline 4-pass (ink ON, shadow 2048, MSAA 0–4, DoF OFF, `?variant=` frugal/ink); smoothing 0,4/frame yaw + lengan; `window.__gestureReport[f]`; GestureDebug tidak pernah show() |
| `web/heroes3d.js` | `makeTextPlane` (pill rounded, `userData.ndSkip=true`) + builder wifi/phone/map/QR/market; `HERO_BUILDERS` |
| `web/ambient3d.js` | Drift kamera multi-frekuensi, bob, tilt, sway daun, awan, debu, rumput+bunga + **tail boost** (amplitudo 1→1,6 di 25% akhir shot) |
| `web/world3d.js` | Environment low-poly (salinan motion-test, import path diperbaiki) |
| `render-video1.mjs` | Driver RESUME/checkpoint pola render-poc3; menulis `gesture-report.json` per run + `report.json` |
| `smoke-check.py` | Cek 1 frame/shot/varian: tidak hitam, pita subtitle bersih, Benih hadir (region per shot + palet ketat), gestur ok |
| `qc-manifest.json` | Manifest `tools/qc3d-freeze.py`: 6 shot, 42 elemen; region dikalibrasi dari frame smoke (§5) |
| `runs/smoke/frugal/` + `runs/smoke/ink/` | Frame smoke + `gesture-f<frame>.json` per frame + `gesture-report.json` gabungan |

`engine/gestures.js` dan `engine/benih3d.js` TIDAK disentuh. Tidak ada file di
luar `example/video1-internet-mati/` yang dibuat/diubah (kecuali log sementara
`/tmp/video1-npm-test.log`).

## 2. Timing (re-time dari `audio/phrases-final.json` + `words.json`)

- Total 1251 frame @30fps (f0–f1250), 41,69 dtk. Potong di awal frasa pertama
  shot berikutnya; jeda antar-beat (0,5–0,7 dtk) masuk ekor shot yang keluar.
- S1 HOOK f0–186 · S2 HARI 1 f187–363 · S3 HARI 2 f364–538 ·
  S4 HARI 4 f539–797 · S5 HARI 7 f798–1053 · S6 CTA f1054–1250.
- **Koreksi batas S4→S5:** kata tersambung di 26,02 dtk, tapi ada jeda dramatis
  0,59 dtk sebelum "hari ketujuh" — S5 efektif mulai ~26,60 dtk (f798), bukan
  26,02. Frasa terakhir S4 berakhir f781; f781–797 = jeda dramatis, angka
  triliun tetap tampil.
- **Cue angka** (penekanan TIDAK dari volume — energi antar-beat hampir rata
  −22,9 s.d. −21,2 dB; angka harus ditonjolkan visual): "229" f74, Wi-Fi X f110,
  chat gagal f234, "112" f260, scan gagal f610, "6,2" f680, "660" f730,
  "UANG TUNAI" f885, kecambah baru f981, look-at CTA f1193.
- Frasa "6,2 miliar…" digabung agen AUDIO (21,36–26,02) — jangan dipecah:
  "6,24 MILIAR" tampil f680, diganti "Rp659,94 TRILIUN" f730 (satu headline
  angka pada satu waktu).
- Intonasi TTS relatif datar (F0 median 94–101 Hz) — emosi tiap beat dari
  animasi/ekspresi Benih, bukan VO.

## 3. Keputusan desain

- **Benih cameo vs hero:** S2/S3/S4 Benih skala 0,6/0,65 di tepi kiri (dunia
  besar, Benih kecil); S1/S5/S6 skala 1,0. View depan + 3/4 saja; samping
  dilarang. Ekspresi: S1 penasaran→berpikir, S2 berpikir, S3 berpikir, S4
  terkejut→berpikir, S5 senang + daun baru tumbuh (kecambah kecil muncul f981
  di samping Benih), S6 senang tegak.
- **Gestur (semua via `applyGesture`, kontrak setView+setExpression+
  setPose('berdiri') sebelum applyGesture, kamera sebelum applyGesture):**
  S1 look-at Wi-Fi, S2 point HP (f≥234), S3 point rute putus, S4 point mesin
  QR lalu point angka (f≥680), S5 open-palm, S6 open-palm→look-at kamera f1193.
- **Aturan z-order teks:** pill teks HARUS di depan badan hero (z −2,3 vs
  depan HP −2,42 / mesin QR −2,35), kalau tidak tertutup badan hero.
  `makeTextPlane` bg kini opak `#FFFBEF` (bukan rgba 0,94) supaya header HP
  tidak tembus (ghosting).
- **Fakta on-screen persis:** "6,24 MILIAR / transaksi QRIS 2024" lalu
  "Rp659,94 TRILIUN / nilai transaksi QRIS 2024" (bukan 659,93; "660 triliun"
  hanya bila dibulatkan); "112 JUTA / pengguna WhatsApp / bulan (estimasi)"
  — label "(estimasi)" wajib. Tidak ada imply telepon/SMS ikut mati.
- **Ambient ekor shot diperkuat** (temuan Fase 1: dip S2 POC 3 murni ambient
  — awan + drift kamera melemah di ekor shot).
- **Tanpa subtitle dalam bentuk apa pun** (Ageel manual) — pita y 1440–1610
  dijaga bersih; tanpa BGM/SFX (VO saja).

## 4. Bug yang ditemukan & diperbaiki saat smoke test

1. `THREE is not defined` di `phoneScreenTexture`/`qrTexture` (heroes3d.js
   pakai THREE tanpa menerima parameter) — diperbaiki dengan passing THREE.
   Awalnya 3 dari 6 frame frugal gagal (f275, f668, f1152).
2. Busur Wi-Fi terpotong di tepi atas frame — pusat y 3,9→3,2, radius
   0,6/0,95/1,3→0,55/0,85/1,15, x 1,1→1,3; target gestur ikut [1.3, 3.2, -4].
   Penyebab: kamera menunduk, jadi tepi atas frame di bidang jauh lebih tinggi
   dari hitungan lookY datar (tepi atas y ≈ 2,3 + 0,234·Δz).
3. Benih cameo skala 1,0 terpotong di tepi kiri — cameo kini 0,6 (S2 x −0,8,
   S4 x −0,85) / 0,65 (S3 jalan −0,7→−0,35), kamera S2 look x −0,15.
4. Pill teks tertutup badan hero (z sama) — semua pill angka dipindah ke
   z −2,3 (depan); angka S4 digabung jadi pill dua baris (label di dalam pill).
5. Pill "112 JUTA" / "Rp659,94 TRILIUN" / "UANG TUNAI" terpotong tepi kanan —
   x digeser ke 0,3/0,7, widthM dikecilkan (2,8→2,6; 2,9→2,6; 3,1→2,7),
   hPx 340→320 (S4); "UANG TUNAI" y 2,6→3,15 (di atas kepala orang).
6. Badge "!" terlalu kecil — canvas 1024px, font 700px, widthM 0,4, disc r 0,28.
7. Label S2 dipendekkan/dipindah: widthM 2,4, x 0,4 — teks penuh
   "pengguna WhatsApp / bulan (estimasi)" kini muat.

## 5. Hasil smoke test (LOLOS)

- `python3 smoke-check.py runs/smoke/frugal runs/smoke/ink` → **SMOKE: LOLOS**
  (exit 0). 12/12 frame: tidak hitam (mean 126–171), pita subtitle bersih
  (band mean 109–153, piksel gelap ≤1,94%), Benih hadir semua shot
  (fraksi 0,08–0,46, ambang 1%).
- Gestur: 12/12 `ok:true`, `debugVisibleAfter=false`, error solver maks
  1,7e-06°. Laporan per frame di `runs/smoke/{frugal,ink}/gesture-f*.json`
  (digabung ke `gesture-report.json` tiap dir).
- Frame smoke diverifikasi visual: f93, f275, f451, f460 ("PETA OFFLINE"),
  f668, f690, f740, f925, f1152, f1210 (look-at CTA). Semua teks terbaca penuh.
- Kecepatan: frugal ~0,8–1,1 dtk/frame, ink ~1,7–2,7 dtk/frame; peak RSS
  Chrome 610–710 MB. Estimasi render penuh: frugal ~20 menit, ink ~45 menit
  (@30fps, 1251 frame) — hitung ulang dari run aktual.
- Scene: maks 150 mesh / 16.244 tris (S5, ink) — di bawah anggaran 20.000.
- `npm test` (root repo): exit 0, hijau (8 suite).

### qc-manifest.json — keputusan text_regions

`tools/qc3d-freeze.py` menerapkan SATU mask teks global untuk semua frame
(bukan per-shot). Setiap kotak teks video ini menutupi region elemen di shot
lain (mis. pill "229 JUTA" menutupi peta S3 + pasar S5 + mesin QR S4), jadi
`text_regions` global dikosongkan dengan sengaja — memasukkannya akan merusak
pengukuran Lapis A shot lain (temuan Fase 1 §3d: elemen tertutup penuh mask
= gagal palsu). Kotak teks per-shot disimpan di kunci non-standar
`text_regions_by_shot` + di bawah ini, untuk tool yang mendukung mask per-shot.
Dampak tanpa mask: pop-in teks hanya 10–20 frame/shot dan hanya MENAMBAH
diff — tidak bisa menyebabkan gagal palsu pada freeze gate (gate gagal pada
diff RENDAH).

Kotak teks per-shot [x0,y0,x1,y1]: S1 "229 JUTA" [235,385,965,580], label
[225,585,975,670]; S2 "112 JUTA" [275,70,985,260], label [370,950,1010,1010];
S3 "HARI 2" [390,130,780,230], "PETA OFFLINE" [330,860,830,960]; S4 angka
[180,40,950,290]; S5 "HARI 7" [350,130,730,230], "UANG TUNAI"
[450,330,970,450]; S6 tidak ada teks. Region elemen di manifest dikalibrasi
dari frame smoke (bukan estimasi): hero S2/S4 dipotong di bawah pill angka
supaya tidak tumpang-tindih dengan kotak teksnya sendiri.

## 6. Risiko / catatan untuk agen RENDER+QC

1. **Resume dari batas shot, bukan tengah shot.** Smoothing lengan/yaw
   0,4/frame butuh ~8 frame untuk konvergen dari state awal — frame smoke
   tunggal menunjukkan lengan di tengah lerp (bukan bug; render sekuensial
   konvergen). Bila driver resume di tengah shot, ~8 frame pertama setelah
   titik resume bisa menunjukkan lengan melayang — resume dari batas shot
   bila memungkinkan.
2. **Orang pasar S5 tanpa wajah/lengan** — kapsul raksasa tanpa fitur, sengaja
   sebagai latar low-poly; keputusan estetika (bila Ageel keberatan, tambah
   wajah sederhana — bukan bug render).
3. **Rumput tampak seperti alang-alang tinggi** (catatan estetika POC 2,
   belum diperbaiki) — bukan blocker.
4. **Partikel debu** kadang tampak seperti blob krem di dekat pill teks —
   kosmetik; awan kadang menutupi busur Wi-Fi bagian atas — kosmetik.
5. **Benih S4 sangat dekat tepi kiri** (lengan kiri menyentuh x~5 di f740) —
   lolos smoke, tapi QC visual penuh harap cek ulang; bila terpotong di frame
   lain, geser Benih S4 x −0,85→−0,75.
6. **Encode WAJIB `tools/finish3d.sh`** (loudnorm dua-pass) — jangan ffmpeg
   mentah (pelajaran POC 3: mux mentah −22,64 LUFS vs target −14).
7. Frame akhir f1241–1250 menahan pose CTA; frame f1193 adalah awal look-at
   (transisi open-palm→look-at, ~8 frame lerp).

## 7. Yang TIDAK dikerjakan (di luar tugas BUILD)

- Render penuh 1251 frame (tugas agen RENDER+QC).
- Laporan akhir `video1-phase2-report.md` (tugas koordinator).
- Tidak ada git init/commit/push/branch (repo kanonis bukan git repo).

## 8. Perintah untuk agen RENDER+QC

```bash
cd ~/workspace/gimana-sih-audit/tahap3/shorts
# Frugal dulu (QC freeze), lalu ink:
node example/video1-internet-mati/render-video1.mjs frugal example/video1-internet-mati/runs/full/frugal
node example/video1-internet-mati/render-video1.mjs ink   example/video1-internet-mati/runs/full/ink
python3 tools/qc3d-freeze.py --frames-dir example/video1-internet-mati/runs/full/frugal \
  --manifest example/video1-internet-mati/qc-manifest.json
# Encode: tools/finish3d.sh (dua-pass loudnorm), audio:
#   example/video1-internet-mati/audio/vo-internet-mati-7-hari.mp3
```
