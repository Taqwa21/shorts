#!/usr/bin/env python3
"""Normalisasi teks Bahasa Indonesia untuk TTS (Gimana Sih? — Fase 4, §8).

Teks ASLI tidak pernah ditimpa: fungsi normalize() mengembalikan
{"original", "tts", "replacements"} dan CLI naskah.json menulis file
BARU dengan field `tts_text` per shot (naskah asli tetap utuh).

Klasifikasi angka BERBASIS KONTEKS — bukan penggantian membabi buta:

  * kuantitas  : "400 ton"            -> "empat ratus ton"
  * tahun      : "2026" (1900-2099, tanpa satuan) -> "dua ribu dua puluh enam"
  * kode/nomor : "Boeing 747", "nomor 747", "kode GA402"
                 -> "tujuh empat tujuh" / "G A empat nol dua"
  * persentase : "25%"                -> "dua puluh lima persen"
  * desimal    : "3,5" / "3.5"        -> "tiga koma lima"
  * ribuan     : "1.000"              -> "seribu"   (titik = pemisah ribuan)
  * satuan     : "300 km/jam"         -> "tiga ratus kilometer per jam"
  * pengali    : "2x" / "4×"          -> "dua kali" / "empat kali"
  * suhu       : "36,5°C"             -> "tiga puluh enam koma lima derajat Celsius"
  * mata uang  : "Rp2.500.000"        -> "dua juta lima ratus ribu rupiah"
  * tanggal    : "26 November 2026"   -> "dua puluh enam November dua ribu dua puluh enam"
  * singkatan  : "dll." -> "dan lain-lain", "BNPB" -> "B N P B"

Pemakaian:
  python3 tools/tts_normalize.py --text "Boeing 747 beratnya 400 ton"
  python3 tools/tts_normalize.py example/pilot-pesawat/naskah.json --out work/naskah-tts.json
  python3 tools/tts_normalize.py naskah.txt --out naskah-tts.txt   (teks polos)
"""
import argparse
import json
import re
import sys

# ---------------------------------------------------------------------------
# Angka -> kata (Bahasa Indonesia)
# ---------------------------------------------------------------------------
_ONES = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam",
         "tujuh", "delapan", "sembilan"]
_DIGITS = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam",
           "tujuh", "delapan", "sembilan"]


def _under_1000(n):
    """0 <= n < 1000 -> kata. 100 -> 'seratus', bukan 'satu ratus'."""
    if n < 10:
        return _ONES[n]
    if n < 20:
        if n == 10:
            return "sepuluh"
        if n == 11:
            return "sebelas"
        return _ONES[n - 10] + " belas"
    if n < 100:
        tens, rest = divmod(n, 10)
        return _ONES[tens] + " puluh" + ((" " + _under_1000(rest)) if rest else "")
    hundreds, rest = divmod(n, 100)
    head = "seratus" if hundreds == 1 else _ONES[hundreds] + " ratus"
    return head + ((" " + _under_1000(rest)) if rest else "")


def number_to_words(n):
    """Bilangan bulat 0..999.999.999.999 -> kata Indonesia.

    1000 -> 'seribu', 1.000.000 -> 'satu juta' (bukan 'sejuta', supaya
    TTS melafalkan jelas). Bilangan negatif diawali 'minus'.
    """
    if n < 0:
        return "minus " + number_to_words(-n)
    if n < 1000:
        return _under_1000(n)
    groups = [("triliun", 10 ** 12), ("miliar", 10 ** 9),
              ("juta", 10 ** 6), ("ribu", 10 ** 3)]
    for name, size in groups:
        if n >= size:
            head, rest = divmod(n, size)
            if name == "ribu" and head == 1:
                head_words = "seribu"
            else:
                head_words = number_to_words(head) + " " + name
            return head_words + ((" " + number_to_words(rest)) if rest else "")
    return _under_1000(n)  # tidak terjangkau


def digits_to_words(s):
    """'747' -> 'tujuh empat tujuh' (kode/nomor, bukan kuantitas)."""
    return " ".join(_DIGITS[int(ch)] for ch in s if ch.isdigit())


def _parse_id_number(s):
    """'1.500.000' -> 1500000 ; '3,5' -> (3, '5') desimal ; '3.5' -> (3,'5').

    Aturan Indonesia: titik = pemisah ribuan (kelompok tepat 3 digit),
    koma = pemisah desimal. '3.5' (satu digit sesudah titik) dibaca
    desimal, '1.000' (tiga digit) dibaca ribuan.
    Mengembalikan ('int', n) atau ('dec', int_part, frac_digits).
    """
    s = s.strip()
    if "," in s:
        ip, fp = s.split(",", 1)
        ip = ip.replace(".", "")
        return ("dec", int(ip) if ip else 0, fp)
    parts = s.split(".")
    if len(parts) == 2 and len(parts[1]) != 3:
        # '3.5' / '3.25' -> desimal (bukan ribuan, karena kelompok != 3 digit)
        return ("dec", int(parts[0]) if parts[0] else 0, parts[1])
    return ("int", int(s.replace(".", "")))


# ---------------------------------------------------------------------------
# Konteks & kosakata
# ---------------------------------------------------------------------------
MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
          "Agustus", "September", "Oktober", "November", "Desember"]
MONTHS_SHORT = {"Jan": "Januari", "Feb": "Februari", "Mar": "Maret",
                "Apr": "April", "Jun": "Juni", "Jul": "Juli",
                "Agu": "Agustus", "Sep": "September", "Okt": "Oktober",
                "Nov": "November", "Des": "Desember"}

# Satuan yang menandakan angka di depannya adalah KUANTITAS.
UNITS = {
    "km/jam": "kilometer per jam", "km/j": "kilometer per jam",
    "km": "kilometer", "m/s": "meter per detik", "cm": "sentimeter",
    "mm": "milimeter", "m": "meter", "kg": "kilogram", "gram": "gram",
    "g": "gram", "mg": "miligram", "liter": "liter", "l": "liter",
    "ml": "mililiter", "ton": "ton", "kw": "kilowatt", "watt": "watt",
    "detik": "detik", "menit": "menit", "jam": "jam", "hari": "hari",
    "minggu": "minggu", "bulan": "bulan", "tahun": "tahun",
    "orang": "orang", "ekor": "ekor", "buah": "buah", "butir": "butir",
    "lembar": "lembar", "kaki": "kaki", "inci": "inci", "hz": "hertz",
    "mb": "megabyte", "gb": "gigabyte", "tb": "terabyte",
    "persen": "persen", "%": "persen", "derajat": "derajat",
    "kali": "kali", "rpm": "rpm", "km²": "kilometer persegi",
    "m²": "meter persegi", "cm²": "sentimeter persegi",
    "km/jam".lower(): "kilometer per jam",
}
# Kata sebelum angka yang menandakan angka itu KODE / NOMOR, bukan kuantitas.
CODE_PREV = {"boeing", "airbus", "seri", "model", "tipe", "kode", "nomor",
             "no", "pesawat", "mobil", "motor", "kereta", "kapal",
             "penerbangan", "maskapai", "episode", "ep", "pasal", "ayat",
             "versi", "edisi", "jilid", "bab", "halaman", "gelombang",
             "angkatan", "kelas", "ruang", "kamar", "gedung", "lantai"}
# 'episode'/'ep' sebenarnya nomor urut yang lazim dibaca kardinal
# ("episode dua belas"), jadi dikeluarkan dari digit-by-digit di bawah.
CODE_PREV_DIGITS = CODE_PREV - {"episode", "ep"}

# Akronim yang dieja huruf demi huruf oleh TTS.
ACRONYMS = {"BNPB", "NASA", "TNI", "POLRI", "PLN", "DPR", "KPK", "BMKG",
            "BPJS", "PBB", "WHO", "RI", "AS", "UNESCO", "UNICEF", "ASEAN",
            "OJK", "BI", "BUMN", "PT", "CV", "UD", "SMA", "SMP", "SD",
            "TK", "PAUD", "UIN", "UI", "ITB", "UGM", "KPU", "Bawaslu",
            "MK", "MA", "KY", "MPR", "DPD", "DPRD", "BPK", "LAN", "LIPI",
            "BRIN", "Kemdikbud", "Kemendagri", "SMS", "ATM", "KTP", "SIM",
            "STNK", "BPKB", "NPWP", "QRIS", "TV", "AC", "HP", "PC", "USB",
            "AI", "DNA", "RNA", "GPS", "SOS", "VIP", "JKT", "BDG", "SBY"}

ABBREV = {
    "dll.": "dan lain-lain", "dll": "dan lain-lain",
    "dsb.": "dan sebagainya", "dsb": "dan sebagainya",
    "dst.": "dan seterusnya", "dst": "dan seterusnya",
    "dkk.": "dan kawan-kawan", "dkk": "dan kawan-kawan",
    "dr.": "doktor", "dr": "doktor",
    "bpk.": "bapak", "bpk": "bapak",
    "sdr.": "saudara", "sdr": "saudara",
    "a.n.": "atas nama", "an.": "atas nama",
    "d.a.": "dengan alamat",
    "vs.": "versus", "vs": "versus",
    "s.d.": "sampai dengan", "sd.": "sampai dengan",
    "th.": "tahun", "th": "tahun",
    "no.": "nomor", "no": "nomor",
    "jl.": "jalan", "jl": "jalan",
    "jln.": "jalan",
    "ds.": "desa", "kec.": "kecamatan", "kab.": "kabupaten",
    "prov.": "provinsi", "kota.": "kota",
}

_NUM_RE = r"\d{1,3}(?:[.,]\d{3})*(?:,\d+)?|\d+(?:[.,]\d+)?"


def _classify_number(num_str, prev_word, next_word):
    """Tentukan jenis angka dari konteks sekitar.

    Mengembalikan ('quantity'|'year'|'code'|'decimal', parsed).
    Urutan aturan penting: satuan > kode > tahun > kuantitas.
    """
    parsed = _parse_id_number(num_str)
    prev = (prev_word or "").lower().strip(".,;:!?()\"'“”")
    nxt = (next_word or "").lower().strip(".,;:!?()\"'“”")
    if parsed[0] == "dec":
        return "decimal", parsed
    n = parsed[1]
    # 1. Diikuti satuan kuantitas -> kuantitas (mis. '400 ton', '300 km/jam').
    if nxt in UNITS or nxt.rstrip("s") in UNITS:
        return "quantity", parsed
    # 2. Didahului kata kode/nomor/merk -> digit demi digit.
    if prev in CODE_PREV_DIGITS:
        return "code", parsed
    # 3. Tahun: 4 digit 1900-2099 tanpa satuan, bukan kuantitas.
    if 1900 <= n <= 2099:
        return "year", parsed
    # 4. Angka 3 digit sesudah kata benda bermerek lain (mis. 'Boeing 747'
    #    sudah ditangkap aturan 2; 'penerbangan 747' juga).
    return "quantity", parsed


def _number_words(num_str, prev_word, next_word):
    kind, parsed = _classify_number(num_str, prev_word, next_word)
    if kind == "decimal":
        _, ip, fp = parsed
        return number_to_words(ip) + " koma " + " ".join(
            _DIGITS[int(ch)] for ch in fp if ch.isdigit()), kind
    n = parsed[1]
    if kind == "code":
        return digits_to_words(str(n)), kind
    return number_to_words(n), kind


def _spell_alphanumeric(token):
    """'GA402' -> 'G A empat nol dua'; 'A380' -> 'A tiga delapan nol'."""
    out = []
    for ch in token:
        if ch.isdigit():
            out.append(_DIGITS[int(ch)])
        elif ch.isalpha():
            out.append(ch.upper())
    return " ".join(out)


# ---------------------------------------------------------------------------
# Normalisasi utama
# ---------------------------------------------------------------------------
def normalize(text):
    """Teks asli -> {'original', 'tts', 'replacements': [...]}.

    Teks asli TIDAK diubah; semua penggantian dicatat di 'replacements'
    dengan jenis + konteksnya, supaya bisa diaudit per kasus.
    """
    original = text
    replacements = []

    def note(kind, src, dst, ctx=""):
        replacements.append({"kind": kind, "original": src, "tts": dst,
                             "context": ctx})

    s = text

    # --- 1. Tanggal: '26 November 2026' / '26 Nov 2026' / '26/11/2026' ---
    def _date_long(m):
        d, mon, y = int(m.group(1)), m.group(2), m.group(3)
        mon_full = MONTHS_SHORT.get(mon, mon)
        dst = f"{number_to_words(d)} {mon_full} {number_to_words(int(y))}"
        note("tanggal", m.group(0), dst)
        return dst

    s = re.sub(r"\b(\d{1,2})\s+(" + "|".join(MONTHS + list(MONTHS_SHORT)) +
               r")\s+(\d{4})\b", _date_long, s)

    def _date_num(m):
        d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        dst = (f"{number_to_words(d)} {MONTHS[mo - 1]} "
               f"{number_to_words(y)}") if 1 <= mo <= 12 else m.group(0)
        if dst != m.group(0):
            note("tanggal", m.group(0), dst)
        return dst

    s = re.sub(r"\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b", _date_num, s)

    # --- 2. Jam: 'pukul 02.00' / '14:30' ---
    def _clock(m):
        h, mi = int(m.group(1)), int(m.group(2))
        if mi == 0:
            dst = f"pukul {number_to_words(h)}"
        else:
            dst = f"pukul {number_to_words(h)} lewat {number_to_words(mi)} menit"
        note("jam", m.group(0), dst)
        return dst

    s = re.sub(r"\bpukul\s+(\d{1,2})[.:](\d{2})\b", _clock, s)
    # Jam tanpa kata 'pukul' (mis. '14:30' telanjang) DIBIARKAN apa adanya:
    # ambigu dengan rasio/skor ('2:1') — biarkan TTS membacanya.

    # --- 3. Mata uang: 'Rp2.500.000' / 'Rp 500 ribu' / '$5' ---
    def _rupiah(m):
        num = m.group(1)
        parsed = _parse_id_number(num)
        words = number_to_words(parsed[1]) if parsed[0] == "int" else \
            number_to_words(parsed[1]) + " koma " + " ".join(
                _DIGITS[int(c)] for c in parsed[2] if c.isdigit())
        dst = words + " rupiah"
        note("mata_uang", m.group(0), dst)
        return dst

    s = re.sub(r"\bRp\s?(" + _NUM_RE + r")\b", _rupiah, s)
    s = re.sub(r"\bUS\$\s?(" + _NUM_RE + r")\b",
               lambda m: (note("mata_uang", m.group(0),
                               number_to_words(_parse_id_number(m.group(1))[1]) +
                               " dolar Amerika"),
                          number_to_words(_parse_id_number(m.group(1))[1]) +
                          " dolar Amerika")[1], s)
    s = re.sub(r"\$\s?(" + _NUM_RE + r")\b",
               lambda m: (note("mata_uang", m.group(0),
                               number_to_words(_parse_id_number(m.group(1))[1]) +
                               " dolar"),
                          number_to_words(_parse_id_number(m.group(1))[1]) +
                          " dolar")[1], s)

    # --- 4. Suhu & derajat: '36,5°C' / '90°' ---
    def _temp(m):
        num, kind, _ = m.group(1), "suhu", None
        parsed = _parse_id_number(num)
        if parsed[0] == "dec":
            words = number_to_words(parsed[1]) + " koma " + " ".join(
                _DIGITS[int(c)] for c in parsed[2] if c.isdigit())
        else:
            words = number_to_words(parsed[1])
        dst = words + " derajat Celsius"
        note("suhu", m.group(0), dst)
        return dst

    s = re.sub(r"(" + _NUM_RE + r")\s?°C\b", _temp, s)
    s = re.sub(r"(" + _NUM_RE + r")\s?°",
               lambda m: (note("derajat", m.group(0),
                               number_to_words(_parse_id_number(m.group(1))[1]) +
                               " derajat"),
                          number_to_words(_parse_id_number(m.group(1))[1]) +
                          " derajat")[1], s)

    # --- 5. Persentase: '25%' / '5 %' ---
    def _pct(m):
        num = m.group(1)
        parsed = _parse_id_number(num)
        if parsed[0] == "dec":
            words = number_to_words(parsed[1]) + " koma " + " ".join(
                _DIGITS[int(c)] for c in parsed[2] if c.isdigit())
        else:
            words = number_to_words(parsed[1])
        dst = words + " persen"
        note("persentase", m.group(0), dst)
        return dst

    s = re.sub(r"(" + _NUM_RE + r")\s?%", _pct, s)
    # '%' yang berdiri sendiri (tanpa angka) -> 'persen'
    s = re.sub(r"(?<![\w%])%(?![\w%])",
               lambda m: (note("persentase", "%", "persen"), "persen")[1], s)

    # --- 6. Pengali: '2x' / '4×' -> 'dua kali' ---
    def _mult(m):
        n = int(m.group(1))
        dst = number_to_words(n) + " kali"
        note("pengali", m.group(0), dst)
        return dst

    s = re.sub(r"\b(\d+)\s?(?:x\b|×)", _mult, s)

    # --- 7. Satuan majemuk & satuan setelah angka: '300 km/jam' ---
    # Tangani dulu satuan majemuk (mengandung '/'), lalu satuan tunggal.
    def _unit_compound(m):
        num, unit = m.group(1), m.group(2).lower()
        words, kind = _number_words(num, None, unit)
        dst = words + " " + UNITS[unit]
        note("satuan", m.group(0), dst, kind)
        return dst

    s = re.sub(r"\b(" + _NUM_RE + r")\s?(km/jam|km/j|m/s)\b",
               _unit_compound, s, flags=re.IGNORECASE)

    # --- 8. Angka alfanumerik (kode penerbangan dkk.): 'GA402' ---
    def _alnum(m):
        dst = _spell_alphanumeric(m.group(0))
        note("kode", m.group(0), dst)
        return dst

    s = re.sub(r"\b[A-Z]{1,3}\d{2,4}\b", _alnum, s)

    # --- 9. Angka biasa (dengan konteks kata sebelum/sesudah) ---
    # Tokenisasi berbasis kata agar konteks (prev/next) tersedia.
    tokens = re.split(r"(\s+)", s)
    out_tokens = []
    for i, tok in enumerate(tokens):
        if not tok or tok.isspace():
            out_tokens.append(tok)
            continue
        m = re.fullmatch(r"(" + _NUM_RE + r")([.,;:!?\"”')\]]*)", tok)
        if m:
            num, punct = m.group(1), m.group(2)
            prev_word = None
            for t in reversed(out_tokens):
                if t.strip():
                    prev_word = t.strip().strip(".,;:!?()\"'“”")
                    break
            next_word = None
            for t in tokens[i + 1:]:
                if t.strip():
                    next_word = t.strip().strip(".,;:!?()\"'“”")
                    break
            words, kind = _number_words(num, prev_word, next_word)
            ctx = f"prev={prev_word!r} next={next_word!r}"
            note(kind, num, words, ctx)
            out_tokens.append(words + punct)
            continue
        out_tokens.append(tok)
    s = "".join(out_tokens)

    # --- 10. Satuan yang berdiri sendiri / sesudah kata: 'km/jam', 'km' ---
    def _unit_word(m):
        unit = m.group(0)
        # Jangan sentuh 'm' di tengah kata; hanya token utuh.
        dst = UNITS[unit.lower()]
        note("satuan", unit, dst)
        return dst

    s = re.sub(r"\b(km/jam|km/j|m/s|km|cm|mm|kg|mg|ml)\b", _unit_word, s,
               flags=re.IGNORECASE)
    # 'm' sebagai meter hanya bila didahului kata bilangan ('tiga ratus m'
    # tidak terjadi — angka sudah dinormalisasi; lewati agar tak merusak
    # huruf 'm' di tempat lain). Satuan 'ton'/'gram'/'liter' sudah kata
    # Indonesia — biarkan.

    # --- 11. Simbol & pangkat ---
    sym = {"²": " kuadrat", "³": " kubik", "½": " setengah",
           "¼": " seperempat", "¾": " tiga perempat",
           "×": " kali ", "÷": " bagi ", "&": " dan "}
    for k, v in sym.items():
        if k in s:
            note("simbol", k, v.strip())
            s = s.replace(k, v)
    # '=' di antara angka/kata -> 'sama dengan'
    s = re.sub(r"\s*=\s*", " sama dengan ", s)

    # --- 12. Singkatan & akronim ---
    def _abbrev(m):
        w = m.group(0)
        key = w.lower()
        if key in ABBREV:
            dst = ABBREV[key]
            note("singkatan", w, dst)
            return dst
        return w

    s = re.sub(r"\b(?:dll|dsb|dst|dkk|dr|bpk|sdr|a\.n|an|d\.a|vs|s\.d|sd|th|no|jl|jln|ds|kec|kab|prov)\.",
               _abbrev, s, flags=re.IGNORECASE)
    s = re.sub(r"\b(?:dll|dsb|dst|dkk|dr|bpk|sdr|vs|th|no|jl)\b",
               _abbrev, s, flags=re.IGNORECASE)

    def _acronym(m):
        w = m.group(0)
        if w in ACRONYMS:
            dst = " ".join(w)
            note("akronim", w, dst)
            return dst
        return w

    s = re.sub(r"\b[A-Z]{2,6}\b", _acronym, s)
    # Akronim bertitik: 'U.S.A.' -> 'U S A'
    s = re.sub(r"\b(?:[A-Z]\.){2,}",
               lambda m: (note("akronim", m.group(0),
                               " ".join(c for c in m.group(0) if c.isalpha())),
                          " ".join(c for c in m.group(0) if c.isalpha()))[1], s)

    # --- 13. Rapikan spasi ganda ---
    s = re.sub(r"[ \t]{2,}", " ", s)
    s = re.sub(r"\s+([,.;:!?])", r"\1", s)

    return {"original": original, "tts": s.strip(), "replacements": replacements}


def normalize_naskah(naskah):
    """naskah.json (dict dengan shots[].text) -> dict baru + tts_text/shot.

    File asli TIDAK diubah; kembalikan struktur baru yang identik +
    field `tts_text` per shot dan log `tts_normalization`.
    """
    import copy
    out = copy.deepcopy(naskah)
    log = []
    for shot in out.get("shots", []):
        res = normalize(shot.get("text", ""))
        shot["tts_text"] = res["tts"]
        log.extend({"shot": shot.get("shot"), "role": shot.get("role"), **r}
                   for r in res["replacements"])
    out["tts_normalization"] = {
        "note": "tts_text adalah teks KHUSUS TTS; 'text' asli tidak diubah.",
        "replacements": log,
    }
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="Normalisasi teks Indonesia untuk TTS (Fase 4 §8).")
    ap.add_argument("input", help="teks polos, file .txt, atau naskah.json")
    ap.add_argument("--text", action="store_true",
                    help="perlakukan argumen input sebagai teks langsung")
    ap.add_argument("--out", help="file output (default: stdout)")
    args = ap.parse_args(argv)

    if args.text:
        result = normalize(args.input)
        payload = json.dumps(result, ensure_ascii=False, indent=1)
    else:
        import os
        if not os.path.isfile(args.input):
            print(f"tts_normalize.py: file tidak ditemukan: {args.input!r}",
                  file=sys.stderr)
            return 2
        raw = open(args.input, encoding="utf-8").read()
        try:
            data = json.loads(raw)
            if isinstance(data, dict) and "shots" in data:
                payload = json.dumps(normalize_naskah(data),
                                     ensure_ascii=False, indent=1)
            else:
                payload = json.dumps(normalize(raw), ensure_ascii=False,
                                     indent=1)
        except json.JSONDecodeError:
            payload = json.dumps(normalize(raw), ensure_ascii=False, indent=1)

    if args.out:
        open(args.out, "w", encoding="utf-8").write(payload + "\n")
        print(f"wrote {args.out}")
    else:
        print(payload)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
