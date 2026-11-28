# STORYBOARD — "Gimana Sih Kalau Internet Mati Selama 7 Hari?"
## Video 3D pertama penuh (6 beat, 1251 frame @30fps, 41,69 dtk)

**Sumber timing:** VO final `audio/vo-internet-mati-7-hari.mp3` (41,69 dtk, disetujui
Ageel 28 Nov 2026 ~14:07 WIB) + `audio/phrases-final.json` (23 frasa, 6 shot,
word timestamp Whisper) + `audio/audio-analysis.md` (agen AUDIO). Cut jatuh di
AWAL frasa segmen berikutnya (jeda antar-segmen 0,5–0,7 dtk masuk ke ekor shot
yang keluar — tidak ada frasa yang terpotong tengah). **KOREKSI BATAS S4→S5:**
kata tersambung di 26,02 dtk, TAPI jeda dramatis 0,59 dtk (silencedetect
26,01–26,60) sebelum "hari ketujuh" — shot 5 efektif mulai **26,60 dtk
(f798)**, bukan 26,02; frame f781–797 adalah ekor S4 (jeda dramatis, angka
triliun tetap tampil). Tabel timing terpusat ada di `web/story.js` (`SHOTS` +
`CUES`); bila timing berubah, retime HANYA tabel itu — jangan ubah kode lain.

**Cue visual angka (word timestamp — penekanan TIDAK datang dari volume VO,
energi antar beat hampir rata −22,9 s.d. −21,2 dB; angka HARUS ditonjolkan
visual):** "229 juta" f74–113; "112 juta" f260–289; "6,2 miliar" f680–708;
"Rp660 triliun" f730–760. **Intonasi TTS relatif datar** (F0 median 94–101 Hz)
— emosi tiap beat diperkuat lewat animasi/ekspresi Benih, bukan VO.

**Aturan gaya (ATM @alifisjoe, diadaptasi ke Benih):** hook 0–3 dtk tanpa
intro/logo; 1 objek hero raksasa per beat; 1 fakta + 1 angka besar per beat;
counter hari naik (Hari 1 → 2 → 4 → 7); hard cut antar beat; twist + 1 CTA di
akhir. Benih KECIL di dunia besar, penanya/pengamat penasaran — BUKAN pelaku
eksperimen; bereaksi lewat tubuh (layu saat fakta buruk, tumbuh saat fakta
bagus). Palet kontekstual bebas per adegan (hijau daun / cokelat tanah / krem /
biru langit), tanpa palet kaku; hindari mencolok/neon/terlalu jenuh. Teks
on-screen rounded ramah, HANYA angka/fakta yang terverifikasi. JANGAN tiru
desain Dika, banner, setting warung/kos, atau angka tanpa verifikasi.

**Fakta yang mengikat (jangan diubah):** internet Indonesia 229,4 juta (APJII
2025, 80,66%) — di naskah dibulatkan "229 juta"; WhatsApp 112 juta = ESTIMASI
(bukan sensus resmi Meta — label "(estimasi)" wajib menyertai angka di layar);
QRIS 2024: 6,24 miliar transaksi, **Rp659,94 triliun** (BUKAN 659,93;
"660 triliun" hanya bila dibulatkan, dan di layar ditulis angka persisnya);
internet mati TIDAK memutus telepon/SMS — jangan imply semua komunikasi mati.

**Ekspresi yang tersedia di engine:** senang, penasaran, berpikir, terkejut,
menjelaskan. TIDAK ADA 'khawatir'/'bingung' — keduanya dipetakan ke 'berpikir'
(alis asimetris + mulut datar + tunas droop 28° = terbaca bingung/khawatir)
atau 'terkejut' (mata besar + mulut "o"). View Benih: depan + tiga-perempat
SAJA; samping DILARANG.

---

## Beat 1 — HOOK | f0–186 (6,23 dtk) | frasa 0,00–2,00 & 2,48–5,62 dtk

- **Narasi:** "Pernah bayangin kalau internet mati tujuh hari, 229 juta orang
  Indonesia langsung putus koneksi."
- **Objek hero raksasa:** simbol Wi-Fi raksasa (3 busur + titik) di kanan-atas,
  meredup lalu mati; X merah muncul menimpa simbol di tengah shot.
- **Gestur Benih:** `look-at` ke Wi-Fi (Benih mendongak, badan yaw ke target,
  lengan santai). Bukan menunjuk — ini reaksi, bukan presentasi.
- **Ekspresi Benih:** penasaran (f0–~99) → berpikir/layu (f~100–186, tunas droop
  saat "putus koneksi").
- **Kamera:** depan, Benih tengah (0, 0, 0), dolly pelan mendekat z 7,6 → 7,2;
  look (0, 1,30, 0), fov 40.
- **Teks on-screen:** "229 JUTA" besar di bawah Wi-Fi (pop-in f74–84, tepat
  saat kata "229" diucapkan f74–113; jeda dramatis 0,54 dtk sebelumnya
  f61–77) + label kecil "orang Indonesia putus koneksi". X merah menimpa
  Wi-Fi f110–125 (saat "langsung putus koneksi").
- **Ambient:** langit siang biru, awan drift, debu, rumput/bunga bergoyang;
  busur Wi-Fi berkedip meredup di ekor shot (penguat ambient ekor, temuan
  Fase 1: dip S2 POC 3 murni ambient).

## Beat 2 — HARI 1 | f187–363 (5,90 dtk) | segmen 6,24–11,50 dtk

- **Narasi:** "Hari pertama, chat gak terkirim. Padahal 112 juta orang di
  Indonesia pakai WhatsApp tiap bulan."
- **Objek hero raksasa:** HP raksasa (layar gelap) + bubble chat yang MEMBESAR
  perlahan sepanjang shot lalu gagal — centang abu-abu, tanda seru merah
  muncul di akhir; bubble yang membesar menjadi transisi visual ke beat 3.
- **Gestur Benih:** `point` (R) ke layar HP. Cameo kiri, view depan.
- **Ekspresi Benih:** berpikir (bingung — chat tidak terkirim).
- **Kamera:** Benih kiri (-1,05, 0, 0,3), HP kanan (0,75, 2,6, -2,5); z 7,2.
- **Teks on-screen:** "112 JUTA" besar + label "pengguna WhatsApp / bulan
  (estimasi)" — kata "(estimasi)" WAJIB ada. Pop-in f260–270, tepat saat kata
  "112" diucapkan (f260–289). Tanda seru merah di bubble muncul f234 (tepat
  setelah frasa "chat nggak terkirim." berakhir 7,80 dtk).
- **Ambient:** sama + bubble tumbuh (skala 0,6 → 1,15) + kedip layar.

## Beat 3 — HARI 2 | f364–538 (5,83 dtk) | segmen 12,14–17,28 dtk

- **Narasi:** "Hari kedua, pesan makanan gagal, peta online gak bisa dibuka,
  banyak orang mulai kesulitan beraktivitas."
- **Objek hero raksasa:** peta raksasa (papan jalan + rute titik-titik); rute
  PUTUS di tengah shot (titik-titik setelah titik putus memudar jadi abu-abu
  + X merah kecil di titik putus); pin lokasi bergoyang lalu terkulai.
- **Gestur Benih:** `point` (R) ke titik putus rute.
- **Ekspresi Benih:** berpikir (lunglai — droop tunas penuh).
- **Kamera:** Benih kiri, berjalan pelan (-0,9 → -0,55) lalu lunglai (bob
  mengecil di ekor); peta tengah-kanan (0,3, 2,4, -3).
- **Teks on-screen:** pill "HARI 2" kecil di atas peta + "PETA OFFLINE" kecil
  saat rute putus. Tanpa angka besar (beat ini tanpa angka — fakta kualitatif).
- **Ambient:** titik rute berdenyut, pin bergoyang, awan/debu/rumput; ekor shot
  diperkuat (drift kamera + goyang rumput naik di 25% terakhir).

## Beat 4 — HARI 4 | f539–797 (8,63 dtk) | frasa 17,96–18,44, 18,82–19,88, 20,38–21,00 & 21,36–26,02 dtk

- **Narasi:** "Hari ke-4, pembayaran digital macet. Tahun lalu aja, transaksi
  QRIS tembus 6,2 miliar kali, 660 triliun rupiah setahun."
- **Objek hero raksasa:** mesin QR raksasa offline (kode QR besar + layar
  scan + garis scan merah yang berhenti). Dua angka TIDAK tampil bersamaan:
  (a) f680–708 tampil "6,24 MILIAR" (transaksi) dulu — pop-in f680–690,
  tepat saat kata "6,2" diucapkan (f680–701); (b) garis scan gagal
  (X merah) f~610 (setelah "pembayaran digital macet." berakhir f596);
  (c) f730–760 tampil "Rp659,94 TRILIUN" — pop-in f730–740, tepat saat kata
  "660" diucapkan; headline kedua menggantikan yang pertama (yang pertama
  memudar f724–734). Ekor f781–797 = jeda dramatis 0,59 dtk sebelum Hari 7:
  angka triliun tetap tampil, Benih menahan pose berpikir.
- **Gestur Benih:** `point` (R) ke mesin QR (awal: ke layar scan; akhir,
  f724+: ke angka triliun).
- **Ekspresi Benih:** terkejut (f539–~640, "macet") → berpikir (f~640–780,
  angka besar).
- **Kamera:** Benih kiri (-1,0, 0, 0,3), mesin kanan (0,7, 2,5, -2,5); z 7,2.
- **Teks on-screen:** "6,24 MILIAR" lalu "Rp659,94 TRILIUN" (persis, bukan
  659,93); label kecil "transaksi QRIS 2024" / "nilai transaksi QRIS 2024".
  Di naskah VO "660 triliun" adalah pembulatan lisan — layar menulis angka
  persis.
- **Ambient:** garis scan bergerak lalu berhenti, kode QR berdenyut redup,
  ekor diperkuat.

## Beat 5 — HARI 7 (TWIST) | f798–1053 (8,53 dtk) | frasa 26,02–27,36, 27,52–28,38, 28,84–30,14, 30,46–31,00, 31,38–32,22 & 32,70–34,62 dtk

- **Narasi:** "Tapi hari ketujuh, ada yang mengejutkan. Orang-orang balik
  pakai uang tunai, ketemu langsung, ngobrol tanpa layar. Ternyata, dunia
  nggak berhenti tanpa internet."
- **Objek hero raksasa:** pasar tradisional — 2 lapak (atap garis) + 2 orang
  jauh LEBIH BESAR dari Benih (tinggi ~3,2 m) + tumpukan koin emas; di paruh
  kedua shot, tunas baru TUMBUH di samping Benih (kecambah kecil membesar
  f981–1053, tepat saat frasa "Ternyata dunia nggak berhenti tanpa internet."
  32,70–34,62 dtk) sebagai metafora "dunia gak berhenti".
- **Gestur Benih:** `open-palm` (R) ke arah orang/pasar (menyambut, bukan
  menunjuk) — dua lengan terbuka.
- **Ekspresi Benih:** senang (f781–~930) → senang + tegak (paruh kedua; daun
  baru tumbuh).
- **Kamera:** Benih tengah-kiri (-0,6, 0, 0,4), pasar belakang (z -4..-6);
  z 7,4, look (0, 1,35, 0). Framing lebih longgar supaya orang raksasa muat.
- **Teks on-screen:** pill "HARI 7" + "UANG TUNAI" kecil di atas lapak saat
  "balik pakai uang tunai" (pop-in f885, kata "uang tunai" ~29,5 dtk).
  Tanpa angka besar — twist kualitatif.
- **Ambient:** orang bergoyang pelan, koin berputar, kecambah tumbuh, daun
  melayang lebih banyak; ekor diperkuat.

## Beat 6 — ENDING / CTA | f1054–1250 (6,57 dtk) | segmen 35,12–37,82 + 38,32–41,36 dtk + ekor

- **Narasi:** "Tapi kita baru sadar, betapa bergantungnya kita pada internet.
  Kalau internet mati seminggu, apa hal pertama yang bakal kamu rindukan?"
- **Objek hero raksasa:** HP raksasa MENYALA LAGI (layar terang, centang
  hijau, sinyal kembali) — visual loop kembali ke hook (Wi-Fi mati → HP
  menyala), frame akhir menahan pose.
- **Gestur Benih:** `open-palm` (R) ke HP menyala (f1054–1192), lalu
  `look-at` ke kamera (f1193–1250, tepat saat pertanyaan CTA "apa hal pertama
  yang bakal kamu rindukan?" 39,78–41,36 dtk; jeda 0,54 dtk sebelumnya
  f1135–1151 dipakai Benih menegakkan badan).
- **Ekspresi Benih:** senang tegak sepanjang beat.
- **Kamera:** Benih tengah (0, 0, 0), HP kanan; z 7,2 → settle 7,0 di ekor.
- **Teks on-screen:** TANPA teks baru — pertanyaan CTA hanya di VO (subtitle
  manual Ageel). Pita subtitle y 1440–1610 bersih di semua beat.
- **Ambient:** layar HP berdenyut hangat, debu/daun, ekor shot: frame akhir
  ditahan f1241–1250 (VO habis 41,36 dtk, video 41,69 dtk).

---

## Tabel timing terpusat (salin dari `web/story.js` — sumber tunggal)

| Beat | Frame | Detik | Frasa (phrases-final.json) |
|---|---|---|---|
| 1 HOOK | 0–186 | 0,00–6,23 | 0,00–2,00 & 2,48–5,62 |
| 2 HARI 1 | 187–363 | 6,23–12,13 | 6,24–6,76, 7,18–7,80, 8,30–11,50 |
| 3 HARI 2 | 364–538 | 12,13–17,97 | 12,14–12,56, 12,88–13,82, 14,14–15,30, 15,78–17,28 |
| 4 HARI 4 | 539–797 | 17,97–26,60 | 17,96–18,44, 18,82–19,88, 20,38–21,00, 21,36–26,02 (+ jeda dramatis f781–797) |
| 5 HARI 7 | 798–1053 | 26,60–35,13 | 26,02–27,36, 27,52–28,38, 28,84–30,14, 30,46–31,00, 31,38–32,22, 32,70–34,62 |
| 6 CTA | 1054–1250 | 35,13–41,69 | 35,12–36,02, 36,24–37,82, 38,32–39,44, 39,78–41,36 |
| **Total** | **0–1250** | **41,69 dtk** | — |

## Cue angka (word timestamp — sumber: audio-analysis.md)

| Cue | Frame | Keterangan |
|---|---|---|
| "229 JUTA" pop-in | f74–84 | kata "229" f74–103, "juta" f103–113 |
| X merah Wi-Fi | f110–125 | saat "langsung putus koneksi" |
| "!" bubble chat gagal | f234 | setelah "chat nggak terkirim." berakhir f234 |
| "112 JUTA" pop-in | f260–270 | kata "112" f260–272, "juta" f272–289 |
| X merah scan QR | f~610 | setelah "pembayaran digital macet." berakhir f596 |
| "6,24 MILIAR" pop-in | f680–690 | kata "6,2" f680–701, "miliar" f701–708 |
| "Rp659,94 TRILIUN" ganti headline | f730–740 | kata "660" f730–749, "triliun" f749–760 |
| "UANG TUNAI" pop-in | f885 | frasa "balik pakai uang tunai" 28,84–30,14 dtk |
| Kecambah tumbuh | f981–1053 | frasa "Ternyata dunia nggak berhenti…" 32,70–34,62 dtk |
| Benih look-at kamera | f1193–1250 | pertanyaan CTA 39,78–41,36 dtk |
