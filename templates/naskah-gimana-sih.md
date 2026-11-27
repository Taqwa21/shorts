# Template Naskah — Gimana Sih?

> Cara pakai: salin file ini ke proyek video (`naskah.txt` untuk teks narasi
> saja, atau simpan file ini sebagai `work/naskah.md`). Isi bagian "NASKAH"
> di bawah. JANGAN menulis stage direction di dalam teks narasi — arahan
> intonasi/jeda ditulis di kolom "Arahan" pada tabel, bukan di kalimat yang
> diucapkan. Setelah naskah disetujui Ageel, Ageel membuat VO di ElevenLabs
> dari teks di blok "TEKS NARASI (untuk ElevenLabs)".

## Info video

| Field | Isi |
|---|---|
| Judul | _(mis. Gimana Sih Pesawat Bisa Terbang?)_ |
| Topik / kategori | _(mis. sains — gaya angkat)_ |
| Target durasi | _(mis. 20–30 detik)_ |
| Jumlah kata | _(hitung setelah naskah jadi)_ |
| Estimasi durasi | _(lihat rumus di bawah)_ |
| Fakta kunci + sumber | _(1–2 kalimat + sumber yang diverifikasi)_ |
| Fakta / legenda? | _(fakta terdokumentasi / perkiraan / legenda)_ |

## Rumus estimasi durasi (Bahasa Indonesia)

```
durasi ≈ (jumlah kata ÷ 2,6) + (0,3–0,5 detik × jumlah jeda kalimat)
```

Pakai **2,6 kata/detik** untuk perencanaan (kisaran wajar 2,4–2,8).
Jangan pakai 3,7 kata/detik dari skill Inggris lama — itu terlalu cepat
untuk Bahasa Indonesia. Panduan jumlah kata: 20 detik ≈ 45 kata,
30 detik ≈ 68 kata, 60 detik ≈ 135 kata (sudah termasuk jeda).
Kalimat 8–15 kata. Angka ditulis sebagai kata ("tiga puluh", bukan "30").
Durasi PASTI baru diketahui dari `tools/timing.py` setelah VO jadi —
estimasi ini hanya untuk mengukur naskah sebelum rekaman.

## Struktur naskah (isi tabelnya)

| # | Bagian | Narasi (teks yang diucapkan) | Kata | Arahan intonasi / jeda (untuk ElevenLabs) |
|---|---|---|---|---|
| 1 | Hook | _(kalimat 1, tanpa setup: fakta absurd)_ | | _(pelan, tekan kata kunci, jeda 0,5 detik sesudahnya)_ |
| 2 | Setting | _(kapan, di mana, siapa, 1 detail konkret)_ | | _(nada normal, mengalir)_ |
| 3 | Eskalasi 1 | _(ketukan pertama, mulai membesar)_ | | |
| 4 | Eskalasi 2 | _(ketukan kedua, lebih besar + 1 lelucon perbandingan)_ | | |
| 5 | Misteri / pivot | _("Tapi ternyata..." / "Rahasianya..." — mekanisme sebenarnya + analogi sehari-hari)_ | | _(nada naik di "tapi ternyata", lalu turun pelan saat menjelaskan)_ |
| 6 | Twist / payoff | _(singkat, ironis, kata-kata terakhir video)_ | | _(datar, singkat, lalu berhenti — jangan ditambah kalimat sesudahnya)_ |
| **Total** | | | **__ kata** | **Estimasi: __ detik** |

## TEKS NARASI (untuk ElevenLabs)

```text
(Tulis di sini HANYA kalimat yang diucapkan, satu kalimat per baris.
Tidak ada nomor, tidak ada arahan, tidak ada stage direction.)
```

## Tips rekaman (ElevenLabs)

- Satu suara narator yang hangat dan konsisten di semua video.
- Titik awal: suara narator dalam, speed sekitar 1,05–1,1,
  stability sekitar 45–55%. Ageel yang menentukan nilai akhir.
- mp3 atau wav, export TANPA musik. Jeda alami di akhir kalimat.
- Kalau ada kata yang pengucapannya ragu-ragu, tulis ejaannya di kolom
  arahan (mis. "AI — dibaca A-I").

---

## CONTOH TERISI — "Gimana Sih Pesawat Bisa Terbang?"

> Contoh ini SUDAH DIHITUNG, bukan kira-kira: 68 kata, 155 suku kata
> (dihitung dengan aturan `timing.py`: gugus vokal Indonesia).
> 68 ÷ 2,6 = 26,2 detik bicara murni + 6 jeda kalimat × 0,4 detik
> ≈ 2,4 detik = **estimasi ±28,6 detik** (target 20–30 detik).

| # | Bagian | Narasi | Kata | Suku kata | Arahan intonasi / jeda |
|---|---|---|---|---|---|
| 1 | Hook | Pesawat seberat ratusan ton bisa terbang, padahal sayapnya tidak pernah mengepak. | 11 | 27 | Pelan, tekan "ratusan ton" dan "tidak pernah mengepak". Jeda 0,5 detik sesudahnya. |
| 2 | Setting | Rahasianya ada di bentuk sayapnya: melengkung di atas, datar di bawah. | 11 | 23 | Nada normal, mengalir. Tekan "melengkung di atas". |
| 3 | Eskalasi 1 | Saat pesawat melaju, udara di atas sayap bergerak lebih cepat, tekanannya pun turun. | 13 | 29 | Sedikit lebih cepat, seolah mempercepat pesawatnya. |
| 4 | Eskalasi 2 | Di bawah sayap, udara bergerak lebih lambat, jadi tekanannya lebih besar. | 11 | 25 | Turunkan nada di "lebih lambat", naik lagi di "lebih besar". |
| 5 | Misteri / pivot | Selisih tekanan ini mendorong sayap ke atas. Itulah gaya angkat. | 10 | 23 | "Selisih tekanan ini" — nada naik; "Itulah gaya angkat" — pelan dan jelas, ini jawaban intinya. |
| 6 | Twist / payoff | Jadi pesawat tidak didorong ke atas, melainkan diangkat oleh udara itu sendiri. | 12 | 28 | Datar, singkat, yakin. Berhenti setelah "sendiri" — jangan tambah kalimat. |
| **Total** | | | **68 kata** | **155 suku kata** | **Estimasi: ±28,6 detik** |

### TEKS NARASI contoh (untuk ElevenLabs)

```text
Pesawat seberat ratusan ton bisa terbang, padahal sayapnya tidak pernah mengepak.
Rahasianya ada di bentuk sayapnya: melengkung di atas, datar di bawah.
Saat pesawat melaju, udara di atas sayap bergerak lebih cepat, tekanannya pun turun.
Di bawah sayap, udara bergerak lebih lambat, jadi tekanannya lebih besar.
Selisih tekanan ini mendorong sayap ke atas. Itulah gaya angkat.
Jadi pesawat tidak didorong ke atas, melainkan diangkat oleh udara itu sendiri.
```

### Rencana visual (satu paragraf, untuk storyboard)

Hook: Kepo menunjuk pesawat raksasa yang melayang di atas awan. Setting:
close-up sayap terpotong yang menunjukkan lengkung atas dan datar bawah.
Eskalasi: garis-garis aliran udara — cepat dan tipis di atas, lambat dan
tebal di bawah — plus panah tekanan. Pivot: panah besar ke atas mengangkat
sayap. Twist: pesawat melayang tenang, Kepo tersenyum mengangguk.
