# Analisis Audio VO — Video 1 "Gimana Sih Kalau Internet Mati Selama 7 Hari?"

- File: `vo-internet-mati-7-hari.mp3` (final, disetujui Ageel — tidak diubah)
- Voice: TTS Magnus pria deep, speed 130 (`avocado_v2:magnus, speed 130, language id`)
- Durasi file: **41,69 dtk** (ffprobe 41,688) → **1251 frame @30fps**
- Kata terakhir berakhir 41,36 dtk; ekor hening 0,33 dtk (41,36–41,69)
- Kata naskah: 105 · kata Whisper: 109
- Metode: faster-whisper base int8, `language="id"`, `word_timestamps=True`,
  input array numpy PCM 16 kHz mono f32le (decode ffmpeg — menghindari bug
  `av metadata_errors` di venv pilot-pesawat). Teks frasa dari naskah
  (difflib align, `tools/align-phrases.py`); hasil dengar Whisper hanya
  dipakai waktunya. Output: `phrases-final.json` (format sama seperti POC 3).
- Catatan align: Whisper salah dengar "macet"→"machet", "ngobrol"→"berol",
  "nggak"→"gak", "triliun"→"trilion" — semua sudah dikoreksi ke teks naskah.
  "6,2" dibaca Whisper sebagai kata "6" + ",2" (22,68–23,38); frasa
  "transaksi QRIS tembus 6,2 miliar kali — Rp660 triliun setahun."
  sempat terbelah di koma desimal oleh aligner dan sudah digabung kembali
  (21,36–26,02).

## Segmen per beat

| Shot | Beat | Start (dtk) | End (dtk) | Frame @30fps | Frasa |
|---|---|---|---|---|---|
| 1 | Hook | 0,00 | 5,62 | 0–169 | 2 |
| 2 | Hari 1 | 6,24 | 11,50 | 187–345 | 3 |
| 3 | Hari 2 | 12,14 | 17,28 | 364–518 | 4 |
| 4 | Hari 4 | 17,96 | 26,02 | 539–781 | 4 |
| 5 | Hari 7 | 26,02 | 34,62 | 781–1039 | 6 |
| 6 | Ending/CTA | 35,12 | 41,36 | 1054–1241 | 4 |

Jeda antar-beat (dari batas frasa): Hook→Hari 1 = 0,62 dtk; Hari 1→Hari 2 =
0,64 dtk; Hari 2→Hari 4 = 0,68 dtk; Hari 4→Hari 7 = 0,00 dtk (sambung
langsung di 26,02 — "setahun." langsung "Tapi hari ketujuh,");
Hari 7→CTA = 0,50 dtk.

## Jeda > 0,3 dtk (ffmpeg silencedetect, noise −40 dB, d ≥ 0,3)

| # | Jeda (dtk) | Durasi | Posisi |
|---|---|---|---|
| 1 | 2,02–2,57 | 0,54 | Hook, sebelum "229 juta…" (jeda dramatis setelah pertanyaan) |
| 2 | 5,64–6,30 | 0,66 | Antar-beat Hook → Hari 1 |
| 3 | 6,85–7,17 | 0,32 | Setelah "Hari pertama," |
| 4 | 7,80–8,35 | 0,56 | Setelah "chat nggak terkirim." |
| 5 | 11,49–12,15 | 0,65 | Antar-beat Hari 1 → Hari 2 |
| 6 | 13,82–14,14 | 0,32 | Setelah "pesan makanan gagal," |
| 7 | 15,41–15,76 | 0,36 | Setelah "peta online nggak bisa dibuka," |
| 8 | 17,45–18,00 | 0,55 | Antar-beat Hari 2 → Hari 4 |
| 9 | 18,46–18,82 | 0,36 | Setelah "Hari keempat," |
| 10 | 19,81–20,39 | 0,58 | Setelah "pembayaran digital macet." |
| 11 | 23,94–24,27 | 0,34 | Setelah "6,2 miliar kali," (sebelum "Rp660 triliun") |
| 12 | 26,01–26,60 | 0,59 | Antar-beat Hari 4 → Hari 7 — tumpang tindih dengan onset lunak kata "Tapi" (Whisper: 26,02–26,76); jeda terdengar sebelum "hari ketujuh" |
| 13 | 27,31–27,62 | 0,31 | Setelah "Tapi hari ketujuh," |
| 14 | 28,34–28,86 | 0,52 | Setelah "ada yang mengejutkan." |
| 15 | 32,20–32,76 | 0,57 | Setelah "ngobrol tanpa layar." |
| 16 | 34,65–35,16 | 0,51 | Antar-beat Hari 7 → CTA |
| 17 | 37,82–38,36 | 0,54 | Setelah "…pada internet." (sebelum pertanyaan CTA) |

Total 17 jeda > 0,3 dtk. Pola konsisten: jeda antar-beat 0,5–0,7 dtk,
jeda antar-frasa 0,3–0,6 dtk — ritme TTS rapi, tidak ada jeda aneh > 0,7 dtk.
Catatan #12: batas beat Hari 4/Hari 7 di 26,02 adalah sambungan kata
("setahun." berakhir 26,02, "Tapi" mulai 26,02 menurut Whisper), tapi
silencedetect mengukur jeda 0,59 dtk di 26,01–26,60 — onset kata "Tapi"
sangat lunak sehingga di bawah ambang −40 dB. Praktisnya: jeda dramatis
terdengar SEBELUM "hari ketujuh". Untuk storyboard: shot 5 efektif mulai
terasa di ~26,60, bukan 26,02.

## Energi per beat (RMS aktif dBFS, sampel |x| > 0,01)

| Beat | RMS aktif | Peak | % aktif |
|---|---|---|---|
| Hook | −22,87 dB | −5,87 dB | 52% |
| Hari 1 | −21,70 dB | −3,43 dB | 50% |
| Hari 2 | −21,52 dB | −5,99 dB | 55% |
| Hari 4 | −21,99 dB | −5,20 dB | 54% |
| Hari 7 | −21,24 dB | −5,31 dB | 47% |
| CTA | −21,62 dB | −4,75 dB | 50% |
| **Keseluruhan** | **−21,80 dB** | **−3,43 dB** | — |

Energi sangat rata antar beat (rentang RMS hanya 1,6 dB) — khas TTS:
tidak ada beat yang meledak atau melemah sendiri. Frasa angka penekanan
tidak lebih keras dari rata-rata (229 juta: −23,19 dB; 112 juta: −22,15 dB;
6,2 miliar/Rp660 triliun: −22,71 dB) — penekanan angka di VO ini datang
dari JEDA sebelum angka (jeda #1 0,54 dtk sebelum "229 juta"; jeda #11
0,34 dtk sebelum "Rp660 triliun"), bukan dari volume. Implikasi animasi:
tonjolkan angka secara VISUAL (teks/objek besar), jangan andalkan lonjakan
energi VO.

## Timestamp kata penekanan angka (word timestamp Whisper)

| Angka | Kata | Start–End (dtk) | Frame @30fps |
|---|---|---|---|
| 229 juta | "229" | 2,48–3,42 | 74–103 |
|  | "juta" | 3,42–3,76 | 103–113 |
| 112 juta | "112" | 8,68–9,06 | 260–272 |
|  | "juta" | 9,06–9,64 | 272–289 |
| 6,2 miliar | "6" + ",2" | 22,68–23,38 | 680–701 |
|  | "miliar" | 23,38–23,60 | 701–708 |
| Rp660 triliun | "660" | 24,32–24,98 | 730–749 |
|  | "triliun" (Whisper: "trilion") | 24,98–25,34 | 749–760 |

Frasa penekanan di `phrases-final.json` (`emphasis: true`): shot 1
"229 juta orang Indonesia langsung putus koneksi." (2,48–5,62), shot 2
"Padahal 112 juta orang di Indonesia pakai WhatsApp tiap bulan."
(8,30–11,50), shot 4 "transaksi QRIS tembus 6,2 miliar kali — Rp660 triliun
setahun." (21,36–26,02).

## Loudness VO mentah (ffmpeg loudnorm measure — CATATAN saja)

- Integrated loudness (I): **−25,22 LUFS**
- True peak (TP): **−3,42 dBTP**
- Loudness range (LRA): **2,20 LU**
- Threshold: −35,46 LUFS

VO mentah jauh di bawah target Shorts — WAJAR, ini VO mentah sebelum mix.
Normalisasi dilakukan di `finish3d.sh` saat encode (loudnorm dua-pass,
target seperti POC 3). JANGAN normalisasi file VO ini di sini.

## Intonasi / emosi (terukur kasar)

- F0 median per beat (autokorelasi, jendela 50 ms): Hook 96 Hz, Hari 1
  94 Hz, Hari 2 96 Hz, Hari 4 98 Hz, Hari 7 101 Hz, CTA 96 Hz.
- Suara dalam & stabil (khas Magnus, ~95 Hz) dengan kenaikan kecil di
  Hari 7 (+5 Hz vs rata-rata) — cocok dengan beat "mengejutkan"/twist —
  dan sedikit naik di Hari 4 (angka QRIS). CTA kembali ke 96 Hz
  (nada reflektif, sesuai pertanyaan penutup).
- Variasi F0 antar-beat kecil (7 Hz) — intonasi TTS relatif datar; emosi
  beat sebaiknya diperkuat lewat ANIMASI Benih (ekspresi/gerak), bukan
  mengandalkan variasi suara. Estimasi F0 ini kasar (autokorelasi,
  bukan analisis prosodi penuh) — pakai sebagai indikasi, bukan ukuran
  presisi.

## File keluaran (di `audio/`)

- `words.json` — 109 kata Whisper + word timestamp
- `phrases-final.json` — 23 frasa naskah (6 shot) + timestamp + emphasis,
  `duration_s` 41,69, `frames30` 1251
- `audio-analysis.md` — file ini
