#!/usr/bin/env python3
"""Uji unit normalisasi TTS Bahasa Indonesia (Fase 4, §8).

Pemakaian: python3 tests/test-tts-normalize.py   (dari root repo)
           npm test  (juga menjalankan file ini)
Keluar 1 bila ada yang gagal. Kasus di sini adalah kontrak §8 master
prompt + kalimat pilot (TEST 1 poin 9).
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "tools"))
from tts_normalize import normalize, normalize_naskah, number_to_words  # noqa: E402

PASS = 0
FAIL = 0


def check(name, got, want):
    global PASS, FAIL
    if got == want:
        PASS += 1
        print(f"  ok   {name}")
    else:
        FAIL += 1
        print(f"  GAGAL {name}\n         dapat: {got!r}\n         mau  : {want!r}")


def tts(text):
    return normalize(text)["tts"]


print("== angka: kuantitas vs tahun vs kode ==")
check("400 -> empat ratus (kuantitas + ton)",
      tts("beratnya hampir 400 ton"), "beratnya hampir empat ratus ton")
check("747 -> tujuh empat tujuh (kode, sesudah Boeing)",
      tts("Pesawat Boeing 747"), "Pesawat Boeing tujuh empat tujuh")
check("747 sesudah 'nomor' -> digit demi digit",
      tts("nomor penerbangan 747"), "nomor penerbangan tujuh empat tujuh")
check("747 sebagai kuantitas -> kardinal",
      tts("ada 747 gajah di sana"), "ada tujuh ratus empat puluh tujuh gajah di sana")
check("2026 -> dua ribu dua puluh enam (tahun)",
      tts("Pada 2026"), "Pada dua ribu dua puluh enam")
check("2026 diikuti satuan -> kuantitas",
      tts("2026 ton muatan"), "dua ribu dua puluh enam ton muatan")
check("300 kilometer per jam (satuan majemuk)",
      tts("300 km/jam"), "tiga ratus kilometer per jam")
check("1.000 -> seribu (titik = ribuan)",
      tts("1.000 surat"), "seribu surat")
check("10.000 -> sepuluh ribu", tts("10.000"), "sepuluh ribu")
check("1.500.000 -> satu juta lima ratus ribu",
      tts("1.500.000"), "satu juta lima ratus ribu")
check("100 -> seratus, 1000 -> seribu",
      number_to_words(100) + "/" + number_to_words(1000), "seratus/seribu")

print("== desimal / persen / pengali / suhu ==")
check("3,5 -> tiga koma lima", tts("3,5 ton"), "tiga koma lima ton")
check("3.5 -> tiga koma lima", tts("3.5"), "tiga koma lima")
check("25% -> dua puluh lima persen", tts("naik 25%"), "naik dua puluh lima persen")
check("% berdiri sendiri -> persen", tts("berapa % naiknya?"), "berapa persen naiknya?")
check("2x -> dua kali", tts("2x lebih cepat"), "dua kali lebih cepat")
check("4× -> empat kali", tts("4× lebih besar"), "empat kali lebih besar")
check("36,5°C -> derajat Celsius",
      tts("suhu 36,5°C"), "suhu tiga puluh enam koma lima derajat Celsius")
check("90° -> sembilan puluh derajat", tts("sudut 90°"), "sudut sembilan puluh derajat")

print("== tanggal / jam / mata uang ==")
check("26 November 2026",
      tts("26 November 2026"),
      "dua puluh enam November dua ribu dua puluh enam")
check("26/11/2026", tts("26/11/2026"),
      "dua puluh enam November dua ribu dua puluh enam")
check("pukul 02.00 -> pukul dua", tts("pukul 02.00"), "pukul dua")
check("Rp2.500.000 -> rupiah",
      tts("harga Rp2.500.000"), "harga dua juta lima ratus ribu rupiah")
check("$5 -> dolar", tts("biaya $5"), "biaya lima dolar")

print("== singkatan / akronim / simbol ==")
check("kuadrat tidak berubah", tts("kuadrat kecepatan"), "kuadrat kecepatan")
check("BNPB dieja", tts("BNPB mencatat"), "B N P B mencatat")
check("dll. -> dan lain-lain", tts("apel, mangga, dll."),
      "apel, mangga, dan lain-lain")
check("GA402 -> kode alfanumerik", tts("penerbangan GA402"),
      "penerbangan G A empat nol dua")
check("² -> kuadrat", tts("x²"), "x kuadrat")

print("== kalimat pilot lengkap (TEST 1 poin 9) ==")
check("shot 1 pilot",
      tts("Bayangkan ini. Pesawat Boeing 747 beratnya hampir 400 ton — "
          "setara puluhan gajah dewasa. Tapi benda sebesar itu bisa terbang. "
          "Kok bisa?"),
      "Bayangkan ini. Pesawat Boeing tujuh empat tujuh beratnya hampir "
      "empat ratus ton — setara puluhan gajah dewasa. Tapi benda sebesar "
      "itu bisa terbang. Kok bisa?")
check("shot 5 pilot",
      tts("Gaya angkat naik mengikuti kuadrat kecepatan — dua kali lebih "
          "cepat, empat kali lebih besar. Makanya pesawat harus berlari "
          "sampai sekitar 300 kilometer per jam sebelum lepas landas."),
      "Gaya angkat naik mengikuti kuadrat kecepatan — dua kali lebih "
      "cepat, empat kali lebih besar. Makanya pesawat harus berlari "
      "sampai sekitar tiga ratus kilometer per jam sebelum lepas landas.")

print("== teks asli tetap tersimpan terpisah ==")
res = normalize("Boeing 747 beratnya 400 ton")
check("original utuh", res["original"], "Boeing 747 beratnya 400 ton")
check("replacements tercatat", len(res["replacements"]), 2)
check("replacement 747 berjenis kode",
      res["replacements"][0]["kind"], "code")
naskah = {"shots": [{"shot": 1, "role": "hook",
                     "text": "Boeing 747 beratnya 400 ton"}]}
out = normalize_naskah(naskah)
check("naskah: text asli tidak berubah",
      out["shots"][0]["text"], "Boeing 747 beratnya 400 ton")
check("naskah: tts_text terisi",
      out["shots"][0]["tts_text"],
      "Boeing tujuh empat tujuh beratnya empat ratus ton")
check("naskah: input dict tidak dimutasi",
      naskah["shots"][0].get("tts_text") is None, True)

print(f"\n{PASS} lolos, {FAIL} gagal")
sys.exit(1 if FAIL else 0)
