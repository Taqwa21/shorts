# POC 2 — BUILD NOTES (shot beranimasi ~5 dtk, 150 frame)

**Status:** SELESAI + terverifikasi (build + render 1 frame/varian + ukur gerak
3 jendela + verifikasi visual B2/B3/B4). Render 150 frame penuh + encode MP4
BUKAN tugas ini — itu tugas agen render (driver sudah siap, lihat bawah).

## File yang dibuat / diubah

| File | Peran |
|---|---|
| `engine/benih3d.js` (diubah) | Perbaikan model kanonis B2/B3/B4 + helper baru `setArmAngle` + `st.eyeScale` / `st.sproutDroop` untuk animator |
| `example/poc2-shot/web/index.html` | Sama seperti POC 1 (canvas 1080x1920) |
| `example/poc2-shot/web/main.js` | Renderer (pipeline POC 1 + timeline + ambient + mode `?static=1`) |
| `example/poc2-shot/web/story.js` | Timeline 150 frame + kamera drift + cahaya |
| `example/poc2-shot/web/ambient3d.js` | Ambient DIPERKUAT (A1) + debu/daun/rumput/bunga |
| `example/poc2-shot/web/world3d.js` | Environment POC 1 + rumput + bunga (z <= -1,5) |
| `example/poc2-shot/web/lib/three.module.js` | Salinan POC 1, SHA1 `23f5aba7…` identik |
| `example/poc2-shot/render-poc2.mjs` | Driver frame + RESUME (siap dipakai agen render) |
| `example/poc2-shot/qc-poc2.py` | QC 150 frame (freeze + pita subtitle + Benih; brightness TIDAK digate-kan, Step 0 A2) |
| `example/poc2-shot/verify-model.mjs` | Driver 8 frame statis verifikasi B2/B3/B4 |
| `example/poc2-shot/build-notes.md` | File ini |
| `example/poc2-shot/runs/verify-model/` | 8 frame statis B2/B3/B4 (frugal) |
| `example/poc2-shot/runs/verify-motion/{quiet,wave,trans}/` | 12 frame + qc.json + report.json per jendela ukur |
| `example/poc2-shot/runs/smoke/` | f0000 frugal + ink, f0105 menunjuk frugal |

TIDAK disentuh: `example/poc1-benih/`, `example/test3d-step0/`, file repo
lain. Tidak ada git init/commit/push/branch (repo kanonis lokal, bukan git).

## Perbaikan model (engine/benih3d.js)

- **B1 — KEPUTUSAN: (b) BATASI ke depan + 3/4.** Alasan: badan lathe
  simetris radial — wajah profil yang terbaca butuh geometri profil
  asimetris (`teardropProfilePath` cast.js) + fitur wajah khusus samping,
  yaitu remodel, bukan perbaikan kecil; risikonya merusak model kanonis
  yang sudah terverifikasi POC 1. `setView('samping')` tetap ada untuk
  kompatibilitas, tapi story POC 2 TIDAK memakai view samping (view depan
  sepanjang shot).
- **B2 — pipi 3/4:** akar masalah: z pipi memakai `radiusAt(y)` (radius di
  x=0), sehingga titik pipi (x=±0,4455u) berjarak sqrt(x²+z²) > R dari
  sumbu — melayang di luar siluet. Perbaikan: z = sqrt(R(y)²−x²) + 0,008
  (rumus lingkaran penampang; diterapkan juga ke alis) + pipi jauh
  (cheekR, +x) DISEMBUNYIKAN pada 3/4 dan samping (pola mata jauh).
  Verifikasi visual: `runs/verify-model/b2-34-senang.jpg` +
  `b2-34-penasaran.jpg` — tidak ada pipi melayang; hanya pipi dekat yang
  terlihat, menempel di siluet.
- **B3 — lengan lepas dari bahu:** akar masalah: posisi absolut
  (0,88u, armY+0,28u) saat menunjuk membuat ujung dalam kapsul jatuh
  0,175u DI ATAS bahu. Perbaikan: helper baru `setArmAngle(group, side,
  angle)` — pusat = bahu (±0,70u, armY) + 0,08u·arah sumbu, sehingga ujung
  dalam selalu tertanam ~0,13u di dalam badan, berapa pun sudutnya.
  `setPose` (berdiri/menunjuk/melayang) dan animator POC 2 memakai helper
  yang sama (tidak ada lompatan posisi). Verifikasi visual:
  `b3-depan-menunjuk.jpg`, `b3-depan-melayang.jpg` — lengan menempel bahu.
- **B4 — pembeda ekspresi:** berpikir: droop tunas 14° → **28°**, alis
  kiri naik 0,85 eyeR + miring 0,32, alis kanan TURUN 0,05 eyeR + miring
  −0,28, mulut datar miring 0,10 rad. Penasaran: alis kiri naik 0,55
  eyeR, miring 0,30 (hanya kiri). Menjelaskan: mulut oval 0,78/0,95
  eyeR (vs "o" penasaran 0,42), alis naik DUA-DUANYA 0,45 eyeR, lidah
  lebih besar dan MENYEMBUL di bawah oval (y −0,11u, z 0,03 — posisi
  lama y −0,05u tenggelam di belakang bola mulut, ditemukan + diperbaiki
  saat verifikasi). Verifikasi visual: `b4-depan-berpikir.jpg` vs
  `b4-depan-penasaran.jpg` (jelas beda) dan `b4-depan-penasaran.jpg` vs
  `b4-depan-menjelaskan.jpg` (mulut kecil vs oval besar + lidah).

## Desain shot (150 frame @30fps, 1080x1920, view depan)

| Frame | Waktu | Isi |
|---|---|---|
| f0–59 | 0,0–2,0 dtk | Penasaran, idle (napas + sway + tilt). Blink f19–22 |
| f60 | 2,0 dtk | Ganti ekspresi → senang |
| f60–89 | 2,0–3,0 dtk | MELAMBAI lengan kanan (ayun −0,9±0,3 rad, ~2 siklus) + MENGANGGUK (±0,06 rad). Blink f77–80 |
| f90–119 | 3,0–4,0 dtk | MENUNJUK kanan-atas (lengan kanan tahan −1,05 rad) + angguk kecil |
| f120–149 | 4,0–5,0 dtk | Lengan turun (12 frame), idle senang. Blink f135–138 |

Gerakan kontinu sepanjang shot: drift kamera multi-frekuensi
(x ±0,30 m, y ±0,15 m, z ±0,25 m — kecepatan tidak pernah nol bersamaan),
bob Benih 0,045+0,015 m, tilt ±3,5°+1°, sway daun ±0,22 rad, awan drift
±2,5 m @0,03/f, debu 24 butir, daun melayang 10 (hanya sisi frame,
|x|≥1,7 m — TIDAK menutupi wajah), rumput 8 rumpun + bunga 5 bergoyang.
Blink periode 58 frame (f19–22, 77–80, 135–138), dikalikan skala mata
dasar ekspresi (tidak menimpa).

Environment: padang hijau + 2 bukit + 2 semak + 2 batu + 3 awan (pola
POC 1) + rumput/bunga baru. Pita subtitle y 1440–1610 bersih: kamera
bidik y=1,55 m, kaki Benih di layar y~1390; rumput/bunga/debu/daun
dijaga di atas pita.

## Verifikasi (angka)

- **Load + 1 frame/varian:** halaman load tanpa PAGE/ERR; frugal 0,97
  dtk/frame, ink 1,68 dtk/frame; peak RSS Chrome ~593 MB (frugal) /
  ~691 MB (ink). Scene: **113 mesh, 13.480 tris** — tris dalam anggaran
  (<20.000); mesh di atas panduan ~60 karena partikel/rumput/bunga, tapi
  biaya terukur tetap rendah. Benih dikenali + identitas utuh di kedua
  varian (`runs/smoke/f0000-frugal.jpg`, `f0000-ink.jpg`).
- **Gerak (varian frugal, qc-poc2.py, ambang 0,5, maks beku 3 frame):**

  | Jendela | Mean diff | Min diff | Pasangan beku | Segmen beku | Verdict |
  |---|---|---|---|---|---|
  | f30–41 idle (tersulit) | **0,812** | 0,763 | 0/11 | 0 frame | LOLOS |
  | f65–76 melambai | **1,215** | 1,036 | 0/11 | 0 frame | LOLOS |
  | f55–66 transisi ekspresi | **1,298** | 0,987 | 0/11 | 0 frame | LOLOS |

  Target Step 0 (mean ≥0,5, segmen beku ≤3) TERCAPAI di semua jendela,
  termasuk jendela idle tanpa blink/aksi. Pita subtitle di ketiga
  jendela: mean ~153, piksel gelap 0,0%. Fraksi warna Benih region
  tengah min 0,886 (jendela idle).
- **Visual B2/B3/B4:** 8 frame statis diverifikasi dengan mata (lihat
  §Perbaikan model). Dua temuan saat verifikasi + sudah diperbaiki:
  (1) daun jatuh melayang di depan wajah di f0 awal → daun dibatasi ke
  sisi frame + debu dipindah ke belakang Benih (f0 re-render bersih);
  (2) lidah menjelaskan tenggelam di belakang oval mulut → posisi lidah
  digeser ke bawah-depan (re-render terverifikasi).
- **`npm test`:** exit 0, hijau (25 uji terakhir OK; seluruh rantai
  selesai tanpa error).

## Perintah untuk agen render (150 frame penuh)

```bash
cd ~/workspace/gimana-sih-audit/tahap3/shorts
# frugal dulu (hemat, ~0,95 dtk/f ≈ 2,5 menit), lalu ink (~1,7 dtk/f ≈ 4,5 menit)
node example/poc2-shot/render-poc2.mjs frugal example/poc2-shot/runs/frugal/rep1 150 0
node example/poc2-shot/render-poc2.mjs ink    example/poc2-shot/runs/ink/rep1    150 0
python3 example/poc2-shot/qc-poc2.py example/poc2-shot/runs/frugal/rep1 example/poc2-shot/runs/frugal/rep1/qc.json
python3 example/poc2-shot/qc-poc2.py example/poc2-shot/runs/ink/rep1    example/poc2-shot/runs/ink/rep1/qc.json
```

Driver RESUME: jalankan ulang perintah yang sama untuk melanjutkan
(frame yang sudah ada dilewati). Estimasi 150 frame: frugal ~2,5 menit,
ink ~4,5 menit (diukur 0,92–0,97 / 1,68 dtk per frame). JANGAN render
paralel dengan pekerjaan berat lain (loadavg sempat ~4 di Step 0).

## Yang belum terverifikasi / risiko untuk agen render

- 150 frame penuh BELUM dirender (sengaja — tugas agen render). Yang
  diukur baru 3 jendela 12 frame + 1 frame/varian + 8 frame statis.
  Risiko kecil: diff di jendela yang belum diukur (mis. f120–132 saat
  lengan turun, atau f0–18 awal) — tapi ketiga jendela terukur punya
  margin besar (0,81–1,30 vs ambang 0,5) dan gerakan ambient bersifat
  kontinu, jadi risiko gagal gate rendah.
- Biaya per frame diukur pada shot ini (frugal ~0,95, ink ~1,68 dtk/f);
  bila agen render memakai mesin berbeda, ukur ulang.
- View samping MASIH rusak (keputusan B1 (b) — sengaja tidak diperbaiki);
  jangan pakai shot samping dari model ini sebelum remodel profil.
- Rumput terlihat seperti alang-alang tinggi di tepi frame (estetika,
  bukan bug fungsional) — bila Ageel menilai mengganggu, kecilkan
  skala tuft di `world3d.js`.
- `brightness_variation` (stddev brightness global) TIDAK dipakai sebagai
  gate di qc-poc2.py (Step 0 A2: ambang salah kalibrasi); hanya dilaporkan.
