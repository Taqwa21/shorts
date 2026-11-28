#!/usr/bin/env python3
"""Director v2 (generik, deterministik) — kanal "GIMANA SIH?".

Menggantikan Director v1 (CANDIDATES hardcode per peran pesawat +
ROLE_DESIGN hardcode judul/kunci pesawat). Perubahan utama:

  1. GENERALISASI — kandidat adalah SATU daftar datar (flat list)
     16 komposisi Fase 1 (compositions.js / visualizers.js). TIDAK ADA
     kandidat per peran, per topik, atau per judul. Seleksi memakai
     penalaran generik: intent naskah + bagian cerita (§4.1) + kelas
     sinyal wacana Bahasa Indonesia (angka, perbandingan, aliran,
     kontras, waktu, tempat, ...) yang dipindai dari teks shot.
  2. TIDAK ADA preset kartu lama di library seleksi. Alasan yang
     diverifikasi dari engine/layout.js: SEMUA preset kartu lama
     menggambar konten hardcode topiknya masing-masing di panel /
     langkah / kutipan (mis. preset pilot menggambar angka bobot +
     nama model pesawat; preset ekonomi menggambar nama-nama toko;
     preset sejarah menggambar jalur rempah; preset sains-b menggambar
     telur air garam). Memilih preset kartu untuk topik lain akan
     menggambar konten yang salah. Jalur kartu tetap didukung
     build_story() sebagai RENDERER plan lama (regresi pilot) — bukan
     sebagai target seleksi.
  3. STRUKTUR CERITA DINAMIS (tools/story_structure.py): 5-6 bagian
     (HOOK/SETUP/EXPLANATION/DEEPER_INSIGHT/CONCLUSION/CLOSING)
     dengan anggaran kata; tiap shot menjawab 6 pertanyaan §4.2 di
     `shot.purpose`; pelajaran referensi (progres/eskalasi, satu gejala
     = satu fakta, satu momen emosional, pemisah fiksi-fakta, CTA
     partisipatif) dicatat di `plan.story_structure.beats`.
  4. plan.json = SINGLE SOURCE OF TRUTH. build_story(plan) murni
     merender plan -> story.js (komposisi Fase 1 lewat composeScene;
     shot kartu lama didelegasikan composeShot oleh composeScene).
     Tidak ada lagi story.js literal hardcode per episode.
  5. Field visual komposisi (object/panels/environment/words/data/
     floatItems/...) SELALU diisi Director dari teks shot — TIDAK
     PERNAH mengandalkan default visualizer/komposisi, karena
     default-default itu bias-topik (mis. ScaleComparison default
     membandingkan kendaraan vs hewan; ProcessVisualizer default
     langkah kendaraan; TimelineVisualizer default riwayat kendaraan;
     genericDiagram default diagram kendaraan). Komposisi yang
     objek/lingkungannya menggambar kendaraan secara hardcode
     (fullscreen, wide, cutaway, environmental sky/sea/runway)
     HANYA boleh dipilih bila sinyal kendaraan ada di teks shot
     (requires_all = ["vehicle"]).

Keluaran: plan.json, story.js, phrases-estimate.json, history.json.
Pemakaian sama seperti v1:
  python3 tools/director.py --naskah <naskah.json> --fakta <fakta.json> \\
      --brief <brief.json> --history <history.json> --out-dir <dir>
Stdlib saja. Tidak ada akses jaringan, tidak ada API key.
"""

import argparse
import json
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from story_structure import (  # noqa: E402
    SECTIONS, SECTION_ORDER, TARGET_WORDS, TARGET_DURATION_S,
    section_for, main_object, build_title, build_key, build_purpose,
    analyze_beats, count_words, split_clauses,
)

VERSION = "director-v2.0-generic"
WPS = 2.6               # kata/detik (templates/naskah-gimana-sih.md)
PHRASE_GAP_S = 0.15     # jeda antar-frasa dalam satu shot (estimasi)
FPS = 30
MAX_APPROACHES_PER_SHOT = 2
MAX_CAMEO_PER_VIDEO = 3
MIN_SCORE = 8           # skor terbaik di bawah ini -> butuh tinjauan manusia

# --- D1: taksonomi intent (sama seperti v1) ----------------------------------
INTENT_MAP = {
    "question": "feeling",      # hook pertanyaan -> rasa penasaran (karakter)
    "mechanism": "mechanism",
    "quantity": "quantity",
    "concept": "concept",
    "comparison": "comparison",
    "sequence": "sequence",
    "place": "place",
    "story": "story",
    "feeling": "feeling",
}

# --- Kelas sinyal wacana ------------------------------------------------------
# Pola Bahasa Indonesia GENERIK (kata wacana umum, kata benda umum,
# penanda wacana) — bukan kata topik. Satu pola boleh dipakai banyak
# topik; tidak ada pola yang hanya benar untuk satu judul.
# Pola satu kata dicocokkan per kata (mengizinkan sufiks -nya/-ku/-mu/
# -lah/-kah/-pun, mis. "tekanannya" tetap cocok "tekan"); pola
# multi-kata dicocokkan sebagai substring.
SIGNAL_PATTERNS = {
    "question": ["?", "kenapa", "kok bisa", "gimana", "bagaimana",
                 "mengapa", "apakah"],
    "wonder": ["bayangkan", "wow", "luar biasa", "mengejutkan", "ajaib",
               "keajaiban"],
    "scale-compare": ["setara", "sebesar", "sama besar", "sama berat",
                      "sama dengan", "sebanding"],
    "comparison": ["daripada", "dibanding", "kali", "paling", "vs",
                   "versus", "dibandingkan"],
    "growth": ["makin", "semakin", "naik", "bertambah", "meningkat",
               "kuadrat", "kali lipat", "berlipat"],
    "speed": ["cepat", "kecepatan", "km/jam", "kilometer per jam",
              "laju", "melaju"],
    "flow": ["aliran", "mengalir", "bergerak", "lewat", "membelah",
             "arus"],
    "pressure": ["tekanan", "tekan", "dorong", "gaya", "angkat", "tarik"],
    "deflection": ["belok", "membelok", "dibelok", "defleksi",
                   "ke bawah"],
    "action-reaction": ["aksi", "reaksi"],
    "change": ["berubah", "menjadi", "belok", "terangkat", "tumbuh",
               "menyusut", "tersisa", "berpindah"],
    "time": ["hari", "tahun", "menit", "detik", "dulu", "kemudian",
             "setelah", "saat", "ketika", "pagi", "siang", "sore",
             "terbenam", "terbit", "tahap", "zaman", "era"],
    "sequence": ["pertama", "kedua", "ketiga", "lalu", "kemudian",
                 "langkah", "tahap", "urutan", "berurutan", "selanjutnya"],
    "process": ["proses", "cara", "langkah", "tahap", "berurutan", "alur"],
    "mechanism": ["cara kerja", "mekanisme",
                  "rahasia", "cara", "karena", "jawab"],
    "place": ["laut", "darat", "tanah", "air", "hutan", "gunung", "kota",
              "ruangan", "dapur", "jalan", "pantai", "bumi", "lapangan",
              "sawah"],
    "sky": ["langit", "angkasa", "cakrawala", "matahari", "cahaya",
            "awan", "atmosfer", "udara"],
    "vehicle": ["pesawat", "kapal", "mobil", "motor", "kereta", "roket",
                "balon udara", "perahu", "bus", "truk"],
    "animal": ["gajah", "kuda", "kucing", "anjing", "burung", "ikan",
               "sapi", "ayam"],
    "detail": ["detail", "penampang", "bagian", "potongan", "di dalam",
               "membelah", "terbelah"],
    "inside": ["di dalam", "bagian dalam", "potongan", "penampang"],
    "experiment": ["coba", "eksperimen", "uji", "percobaan", "campur",
                   "campuran"],
    "data": ["data", "angka", "persen", "grafik", "statistik",
             "pengukuran"],
    "dialogue": ["tanya", "bertanya", "jawab", "kata", "bilang", "ucap"],
    "metaphor": ["seperti", "ibarat", "bagaikan", "umpama", "layaknya"],
    "abstract": ["konsep", "prinsip", "teori", "makna", "arti", "hakikat"],
    "recap": ["jadi", "intinya", "ringkas", "kesimpulan", "rangkuman"],
    "lightness": ["melayang", "ringan", "mengambang", "terbang", "ajaib",
                  "keajaiban"],
    "familiar": ["kopi", "telur", "rumah", "dapur", "uang", "sehari-hari",
                 "pagi", "sarapan"],
    "action": ["menunjuk", "memegang", "mencoba", "melakukan",
               "mengangkat", "mendorong", "didorong", "lihat",
               "perhatikan", "amati", "pegang"],
}
# Sinyal yang dihitung dari struktur teks, bukan daftar pola.
_FUNCTION_SIGNALS = ("big-number", "quantity", "split", "contrast",
                     "payoff", "emphasis")
_NUMBER_WORDS = {
    "satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5, "enam": 6,
    "tujuh": 7, "delapan": 8, "sembilan": 9, "sepuluh": 10,
    "sebelas": 11, "dua belas": 12,
}
_UNITS = ("kilometer per jam", "kilometer", "sentimeter", "milimeter",
          "ton", "kg", "gram", "meter", "km", "detik", "menit", "tahun",
          "kali", "persen", "%", "buah", "ekor", "orang", "derajat",
          "liter", "watt", "volt", "jam", "hari", "minggu", "bulan")


def _word_match(text_low, pattern):
    """Cocok satu kata Bahasa Indonesia, sadar morfologi: prefiks umum
    (me-/mem-/men-/meng-/di-/ter-/ber-/ke-/pe-/per-/se-) dan sufiks
    (-nya/-ku/-mu/-lah/-kah/-pun/-kan/-an, maks 2) diizinkan, mis.
    'membelokkan' cocok pola 'belok', 'tekanannya' cocok 'tekan' —
    tetapi 'bicara'/'acara' TIDAK cocok pola 'cara' (bukan prefiks)."""
    rx = re.compile(
        r"(?<!\w)(?:me|mem|men|meng|di|ter|ber|ke|pe|per|se)?"
        + re.escape(pattern)
        + r"(?:nya|ku|mu|lah|kah|pun|kan|an){0,2}(?!\w)")
    return rx.search(text_low) is not None


def _has(text_low, pattern):
    if " " in pattern or "/" in pattern:
        return pattern in text_low
    return _word_match(text_low, pattern)


# Peta label -> kind objek prosedural yang dikenal drawScaleObject
# (visualizers.js: plane/elephant/benih/gauge; selain itu panel generik
# berlabel). Generik — kata benda umum Indonesia/Inggris, bukan per topik.
_SCALE_KIND_BY_WORD = (
    ("pesawat", "plane"), ("plane", "plane"), ("jet", "plane"),
    ("kapal terbang", "plane"),
    ("gajah", "elephant"), ("elephant", "elephant"),
    ("benih", "benih"),
    ("speedometer", "gauge"), ("gauge", "gauge"),
)


def _scale_kind(label):
    """Label item skala -> kind visualizer, atau None bila tak dikenal."""
    low = (label or "").lower()
    for word, kind in _SCALE_KIND_BY_WORD:
        if word in low:
            return kind
    return None


def _number_tokens(text):
    """Token angka: digit (dengan satuan bila ada) + kata bilangan.
    Kata bilangan yang diikuti 'kali'/'lipat' mendapat label itu
    ('dua kali'), supaya batang grafik memakai rasio, bukan hitungan."""
    out = []
    for m in re.finditer(r"\d[\d.,]*", text):
        unit = ""
        tail = text[m.end():m.end() + 24].strip().lower()
        for u in _UNITS:
            if tail.startswith(u):
                unit = u
                break
        try:
            val = float(m.group(0).replace(",", "."))
        except ValueError:
            continue
        out.append({"raw": m.group(0), "value": val,
                    "label": (m.group(0) + (" " + unit if unit else ""))
                    .strip()})
    low = text.lower()
    for word, val in _NUMBER_WORDS.items():
        if _word_match(low, word):
            label = word
            tail = low[low.index(word) + len(word):][:12].strip()
            if tail.startswith("kali") or tail.startswith("lipat"):
                label = word + " kali"
            out.append({"raw": word, "value": float(val), "label": label})
    return out


def detect_signals(text, emphasis):
    """Kelas sinyal yang ada di teks shot (generik, tanpa topik)."""
    low = (text or "").lower()
    found = set()
    for sig, patterns in SIGNAL_PATTERNS.items():
        if any(_has(low, p) for p in patterns):
            found.add(sig)
    nums = _number_tokens(text or "")
    if nums and any(n["value"] >= 10 or n["label"].split()[-1] in _UNITS
                   for n in nums):
        found.add("big-number")
    if nums:
        found.add("quantity")
    words = set(re.findall(r"[a-z]+", low))
    if (("atas" in words and "bawah" in words)
            or any(p in low for p in
                   ("jadi dua", "dua aliran", "terbelah", "membelah"))):
        found.add("split")
    if (any(_has(low, p) for p in
            ("tapi", "namun", "sementara", "sedangkan", "bukan",
             "melainkan")) or "split" in found):
        found.add("contrast")
    stripped = low.strip()
    if (stripped.startswith("jadi")
            or any(_has(low, p) for p in
                   ("bukan karena", "ternyata", "kesimpulan", "intinya",
                    "akhirnya"))):
        found.add("payoff")
    if emphasis:
        found.add("emphasis")
    if "place" in found or "sky" in found:
        found.add("environment")
    return sorted(found)


# --- Library kandidat generik -------------------------------------------------
# SATU daftar datar 16 komposisi Fase 1. Tiap kandidat: deskripsi generik
# (apa yang dilihat penonton), afinitas intent/bagian/sinyal (0-10),
# gerbang kelayakan, kamera/transisi, dan apakah Benih hadir (cameo).
# requires_any: minimal SATU sinyal ini harus ada.
# requires_all: SEMUA sinyal ini harus ada (dipakai untuk komposisi yang
# menggambar objek hardcode, mis. pesawat di fullscreen/wide/cutaway dan
# environmental sky/sea/runway — lihat docstring modul).
# TIDAK ADA kandidat per peran/topik/judul di sini.
CANDIDATE_LIBRARY = [
    {"id": "fullscreen", "kind": "composition", "tier": "A",
     "approaches": ["objek", "metafora"],
     "intents": {"question": 8, "feeling": 8, "story": 8},
     "sections": {"HOOK": 9, "CLOSING": 6},
     "signals": {"vehicle": 9, "sky": 7, "wonder": 8, "big-number": 7},
     "requires_any": ["vehicle"], "requires_all": ["vehicle"],
     "visual": "ilustrasi full-bleed: langit + satu objek besar + aliran bergerak",
     "camera": "dollyWide", "transition": "cut", "cameo": True},
    {"id": "closeup", "kind": "composition", "tier": "A",
     "approaches": ["diagram", "objek"],
     "intents": {"mechanism": 9, "concept": 7},
     "sections": {"SETUP": 10, "EXPLANATION": 8},
     "signals": {"detail": 9, "flow": 7, "mechanism": 7, "sky": 6},
     "requires_any": [], "requires_all": [],
     "visual": "satu objek diperbesar memenuhi layar + 1 label penjelas",
     "camera": "push", "transition": "morph", "cameo": True},
    {"id": "split", "kind": "composition", "tier": "A",
     "approaches": ["diagram", "grafik"],
     "intents": {"comparison": 9, "mechanism": 8},
     "sections": {"EXPLANATION": 9, "DEEPER_INSIGHT": 7},
     "signals": {"contrast": 9, "comparison": 9, "split": 9},
     "requires_any": ["contrast", "comparison", "split"],
     "requires_all": [],
     "visual": "dua panel berdampingan dengan pembanding visual + label",
     "camera": "pan", "transition": "overlap", "cameo": False},
    {"id": "wide", "kind": "composition", "tier": "A",
     "approaches": ["metafora"],
     "intents": {"concept": 8, "feeling": 7},
     "sections": {"CLOSING": 9, "CONCLUSION": 8},
     "signals": {"payoff": 8, "vehicle": 7, "lightness": 7},
     "requires_any": ["vehicle"], "requires_all": ["vehicle"],
     "visual": "kata raksasa sebagai elemen desain + lanskap kecil di bawah",
     "camera": "reframe", "transition": "overlap", "cameo": False},
    {"id": "papercut", "kind": "composition", "tier": "A",
     "approaches": ["objek"],
     "intents": {"story": 8, "feeling": 6, "concept": 6},
     "sections": {"SETUP": 7, "CLOSING": 6, "HOOK": 5},
     "signals": {"place": 8, "sky": 7, "environment": 8},
     "requires_any": ["place", "sky", "environment"],
     "requires_all": [],
     "visual": "pemandangan lapis kertas bertumpuk + Benih cutout",
     "camera": "pan", "transition": "wipe", "cameo": False},
    {"id": "floating", "kind": "composition", "tier": "A",
     "approaches": ["metafora", "objek"],
     "intents": {"feeling": 8, "concept": 7},
     "sections": {"HOOK": 6, "CLOSING": 7, "DEEPER_INSIGHT": 6},
     "signals": {"lightness": 8, "wonder": 8, "sky": 7},
     "requires_any": ["lightness", "wonder", "sky"],
     "requires_all": [],
     "visual": "objek melayang naik-turun dengan bayangan lembut",
     "camera": "dolly", "transition": "expand", "cameo": False},
    {"id": "kinetic", "kind": "composition", "tier": "A",
     "approaches": ["grafik", "karakter"],
     "intents": {"quantity": 9, "concept": 7},
     "sections": {"HOOK": 8, "DEEPER_INSIGHT": 8, "CLOSING": 7},
     "signals": {"big-number": 9, "emphasis": 8, "payoff": 7},
     "requires_any": ["big-number", "emphasis"],
     "requires_all": [],
     "visual": "angka/kata besar muncul berurutan mengikuti narasi",
     "camera": "settle", "transition": "cut", "cameo": False},
    {"id": "environmental", "kind": "composition", "tier": "A",
     "approaches": ["objek"],
     "intents": {"mechanism": 7, "story": 8, "place": 9},
     "sections": {"SETUP": 8, "EXPLANATION": 7, "DEEPER_INSIGHT": 6},
     "signals": {"place": 9, "environment": 9, "vehicle": 7, "speed": 7},
     "requires_any": ["place", "environment"],
     "requires_all": [],
     "visual": "lingkungan sebagai latar bercerita + objek kecil di dalamnya",
     "camera": "tracking", "transition": "expand", "cameo": True},
    {"id": "scale", "kind": "composition", "tier": "A",
     "approaches": ["grafik", "metafora"],
     "intents": {"quantity": 9, "comparison": 9},
     "sections": {"HOOK": 7, "SETUP": 7, "DEEPER_INSIGHT": 8},
     "signals": {"scale-compare": 9, "big-number": 8, "quantity": 7},
     "requires_any": ["scale-compare"], "requires_all": [],
     "visual": "pembanding ukuran visual yang sesungguhnya, proporsional",
     "camera": "settle", "transition": "wipe", "cameo": False},
    {"id": "timeline", "kind": "composition", "tier": "A",
     "approaches": ["timeline"],
     "intents": {"sequence": 9, "story": 7},
     "sections": {"EXPLANATION": 7, "DEEPER_INSIGHT": 8, "SETUP": 6},
     "signals": {"time": 9, "sequence": 9},
     "requires_any": ["time", "sequence"], "requires_all": [],
     "visual": "garis waktu: peristiwa terungkap berurutan",
     "camera": "pan", "transition": "wipe", "cameo": False},
    {"id": "before-after", "kind": "composition", "tier": "A",
     "approaches": ["diagram", "comparison"],
     "intents": {"comparison": 8, "concept": 7, "mechanism": 6},
     "sections": {"EXPLANATION": 8, "DEEPER_INSIGHT": 7},
     "signals": {"change": 9, "contrast": 8},
     "requires_any": ["change", "contrast"], "requires_all": [],
     "visual": "transformasi sebelum/sesudah dalam satu adegan",
     "camera": "settle", "transition": "morph", "cameo": False},
    {"id": "process", "kind": "composition", "tier": "A",
     "approaches": ["diagram", "timeline"],
     "intents": {"sequence": 9, "mechanism": 8},
     "sections": {"EXPLANATION": 9},
     "signals": {"process": 9, "sequence": 9, "steps": 9},
     "requires_any": ["process", "sequence", "steps"],
     "requires_all": [],
     "visual": "langkah berurutan sebagai adegan, dihubungkan panah alur",
     "camera": "pan", "transition": "wipe", "cameo": False},
    {"id": "interaction", "kind": "composition", "tier": "A",
     "approaches": ["karakter", "objek"],
     "intents": {"mechanism": 7, "feeling": 8, "story": 7},
     "sections": {"SETUP": 7, "EXPLANATION": 7},
     "signals": {"action": 8, "mechanism": 6, "sky": 5},
     "requires_any": ["action"], "requires_all": [],
     "visual": "Benih berinteraksi dengan objek (menunjuk/mengamati)",
     "camera": "push", "transition": "character", "cameo": False},
    {"id": "metaphor", "kind": "composition", "tier": "A",
     "approaches": ["metafora"],
     "intents": {"concept": 9, "feeling": 7},
     "sections": {"CONCLUSION": 8, "DEEPER_INSIGHT": 7, "HOOK": 6},
     "signals": {"metaphor": 9, "abstract": 8, "contrast": 6},
     "requires_any": ["metaphor", "abstract"], "requires_all": [],
     "visual": "metafora visual sebagai adegan (timbangan/pegas/balon)",
     "camera": "settle", "transition": "cut", "cameo": False},
    {"id": "diagram", "kind": "composition", "tier": "A",
     "approaches": ["diagram"],
     "intents": {"mechanism": 9, "concept": 7},
     "sections": {"EXPLANATION": 9, "SETUP": 7},
     "signals": {"mechanism": 9, "flow": 7},
     "requires_any": ["mechanism", "flow"], "requires_all": [],
     "visual": "diagram berlabel generik yang tergambar bertahap",
     "camera": "settle", "transition": "wipe", "cameo": False},
    {"id": "cutaway", "kind": "composition", "tier": "A",
     "approaches": ["diagram"],
     "intents": {"mechanism": 8, "concept": 7},
     "sections": {"EXPLANATION": 8, "DEEPER_INSIGHT": 7},
     "signals": {"inside": 9, "vehicle": 7},
     "requires_any": ["inside"], "requires_all": ["vehicle"],
     "visual": "objek utuh + jendela zoom ke bagian dalam",
     "camera": "push", "transition": "morph", "cameo": False},
]

# Objek prosedural engine (compositions.js drawObject) per kelas sinyal.
# Urutan = prioritas: 'flow' didahulukan atas 'time' — close-up tentang
# aliran memakai diagram aliran, bukan garis waktu.
# SENGAJA TIDAK ADA 'experiment': objek itu di engine adalah eksperimen
# telur air garam yang hardcode — bukan wadah generik.
_OBJECT_FOR_SIGNAL = [
    ("speed", "speedometer"), ("quantity", "barchart"),
    ("flow", "flow"), ("time", "timeline"),
    ("sky", "sun"),
    ("vehicle", "plane"), ("place", "map"),
    ("metaphor", "knot"), ("animal", "elephant"),
]
# Objek panel split-screen: hanya objek yang menggambar tanpa butuh data
# tambahan (flow/timeline/barchart butuh S.steps/S.events/S.chart yang
# bersifat per-shot, tidak per-panel — jadi tidak dipakai di panel).
# 'airfoil' didahulukan untuk sisi beraliran: panel perbandingan
# atas/bawah sayap memang menggambar penampang yang sama dari dua sisi.
_PANEL_OBJECT_FOR_SIGNAL = [
    ("flow", "airfoil"), ("sky", "sun"), ("vehicle", "plane"),
    ("animal", "elephant"), ("place", "map"), ("metaphor", "knot"),
    ("speed", "speedometer"),
]
# Ekspresi Benih per bagian (cast.js EXPRESSIONS) — generik, bukan topik.
_CAMEO_EXPRESSION = {
    "HOOK": "terkejut", "SETUP": "penasaran", "EXPLANATION": "berpikir",
    "DEEPER_INSIGHT": "bingung", "CONCLUSION": "menjelaskan",
    "CLOSING": "senang",
}
# Ikon langkah ProcessVisualizer (visualizers.js drawStepIcon) per sinyal.
_STEP_ICON = [("speed", "speed"), ("pressure", "pressure"),
              ("flow", "flow"), ("deflection", "lift")]


def split_phrases(text):
    """Pecah di [,.;:!?] seperti tools/timing.py (frasa dipotong di tanda baca)."""
    parts = [p.strip() for p in re.split(r"(?<=[,.;:!?])\s+", text.strip())]
    return [p for p in parts if p]


def tag_shot(shot):
    """D1: intent + kelas sinyal + emphasis dari naskah.json."""
    intent_raw = shot.get("intent", "")
    intent = INTENT_MAP.get(intent_raw, intent_raw or "concept")
    text = shot["text"]
    signals = detect_signals(text, shot.get("emphasis", []))
    return {"intent": intent, "intent_raw": intent_raw,
            "entities": signals, "signals": signals,
            "emphasis": list(shot.get("emphasis", []))}


def object_for_signals(signals, text=""):
    """Nama objek engine untuk satu/tanda sinyal (prioritas _OBJECT_FOR_SIGNAL)."""
    sig = set(signals)
    for name, obj in _OBJECT_FOR_SIGNAL:
        if name in sig:
            return obj
    return "benih"


def panel_object_for_signals(signals):
    """Objek panel split (hanya objek tanpa butuh data tambahan)."""
    sig = set(signals)
    for name, obj in _PANEL_OBJECT_FOR_SIGNAL:
        if name in sig:
            return obj
    return "cloud" if "sky" in sig else "benih"


def _bars_from_numbers(text):
    """Batang grafik generik dari token angka teks (maks 3). Hanya bila
    ada angka yang bermakna sebagai ukuran/rasio (digit, satuan, atau
    'kali') — hitungan biasa ('satu ... dua ...') bukan data grafik.
    Angka yang satuannya beda tidak dicampur: dipilih kelompok
    terbanyak dengan satuan/rasio yang sama (mis. 'dua kali' +
    'empat kali', bukan 300 km/jam + 2x)."""
    nums = _number_tokens(text)
    if len(nums) < 2:
        return None
    meaningful = [n for n in nums
                  if re.search(r"\d", n["raw"]) or "kali" in n["label"]
                  or n["label"].split()[-1] in _UNITS]
    if len(meaningful) < 2:
        return None
    def _kind(n):
        if "kali" in n["label"]:
            return "kali"
        return n["label"].split()[-1]
    groups = {}
    for n in meaningful:
        groups.setdefault(_kind(n), []).append(n)
    # Kelompok terbanyak menang; seri -> yang satuannya paling spesifik.
    best = max(groups.values(),
               key=lambda g: (len(g), len(g[0]["label"])))
    if len(best) < 2:
        return None
    top = max(n["value"] for n in best) or 1
    bars = []
    for n in best[:3]:
        bars.append({"label": n["label"].upper(),
                     "v": round(n["value"] / top, 3),
                     "color": "#A8B5A0" if len(bars) % 2 == 0 else "#C58F70"})
    return {"bars": bars, "unverified": False, "arrow": False}


def _clauses_as_items(text, max_items=4):
    """Klausa teks -> butir generik {title, sub/desc} untuk steps/events/nodes."""
    items = []
    for clause in split_clauses(text):
        clean = clause.strip(" .—")
        if not clean:
            continue
        words = clean.split()
        title = " ".join(words[:3])
        sub = " ".join(words[3:])[:48] if len(words) > 3 else ""
        items.append({"title": title, "sub": sub, "desc": sub})
        if len(items) >= max_items:
            break
    return items


def _contrast_sides(text):
    """Dua sisi kontras dari teks: belah di penanda kontras generik
    (tapi/namun/sementara/sedangkan/bukan/daripada/atas-bawah). Untuk
    pasangan atas/bawah, sisi dipisah per klausa (klausa 'atas' vs
    klausa 'bawah'; klausa tanpa penanda ikut sisi pertama)."""
    low = text.lower()
    for marker in (" tapi ", " namun ", " sementara ", " sedangkan ",
                   " melainkan "):
        if marker in low:
            i = low.index(marker)
            return text[:i].strip(), text[i + len(marker):].strip()
    if "bukan" in low:
        i = low.index("bukan")
        return text[:i].strip(), text[i:].strip()
    if "daripada" in low:
        i = low.index("daripada")
        return text[:i].strip(), text[i + len("daripada"):].strip()
    words = set(re.findall(r"[a-z]+", low))
    if "atas" in words and "bawah" in words:
        clauses = split_clauses(text)
        side_a, side_b = [], []
        for c in clauses:
            cw = set(re.findall(r"[a-z]+", c.lower()))
            if "bawah" in cw and "atas" not in cw:
                side_b.append(c)
            else:
                side_a.append(c)
        if side_a and side_b:
            return " ".join(side_a).strip(), " ".join(side_b).strip()
    return None


def _side_label(side_text, fallback, shot_text="", emphasis=None):
    """Label panel: pasangan atas/bawah -> ATAS/BAWAH; lalu frasa
    emphasis yang muncul di sisi itu (dibersihkan dari penanda
    derajat/negasi); terakhir kata isi pertama sisi itu."""
    low = side_text.lower()
    words = set(re.findall(r"[a-z]+", low))
    if "atas" in words and "bawah" not in words:
        return "ATAS"
    if "bawah" in words and "atas" not in words:
        return "BAWAH"
    for em in (emphasis or []):
        em_low = em.strip().lower()
        if not em_low:
            continue
        em_words = [w for w in re.findall(r"[a-z]+", em_low)]
        if em_words and all(w in words for w in em_words):
            clean = [w for w in em_words
                     if w not in ("lebih", "paling", "bukan", "sangat")]
            if clean:
                return " ".join(clean[:2]).upper()
    words2 = [w.strip(".,;:!?—\"'") for w in side_text.split()]
    words2 = [w for w in words2
              if w.lower() not in ("yang", "itu", "ini", "ada", "dan",
                                   "atau", "lebih", "paling", "satu",
                                   "lalu", "tapi", "jadi", "saat",
                                   "begitu", "juga", "kenapa")]
    label = " ".join(words2[:2]).upper() or fallback
    return label[:16]


def fill_visual(candidate, shot, tag, section, obj):
    """Isi field visual komposisi dari teks shot.

    Selalu mengisi dari teks (tidak pernah mengandalkan default engine
    yang bias-topik). Mengembalikan dict field S untuk plan + story.js.
    Bila komposisi tidak bisa diisi dengan benar dari teks, kembalikan
    None -> kandidat dianggap tidak layak (eligible=False).
    """
    comp = candidate["id"]
    text = shot["text"]
    signals = set(tag["signals"])
    low = text.lower()
    visual = {}
    if comp == "closeup":
        # Objek yang butuh data (flow/timeline/barchart) wajib diisi dari
        # teks; bila tidak bisa diisi, turun ke objek berikutnya supaya
        # tidak pernah memakai default engine yang bias-topik.
        obj_kind = None
        for name, cand_obj in _OBJECT_FOR_SIGNAL:
            if name not in signals:
                continue
            if cand_obj == "barchart" and _bars_from_numbers(text) is None:
                continue
            if cand_obj == "timeline" and \
                    len(_clauses_as_items(text, 4)) < 3:
                continue
            if cand_obj == "flow" and len(_clauses_as_items(text, 4)) < 2:
                continue
            obj_kind = cand_obj
            break
        visual["object"] = obj_kind or "benih"
        # Escape hatch editorial (untuk Fase 5/scriptgen): naskah boleh
        # membawa "object_hint" — nama objek engine yang sudah
        # diverifikasi riset (mis. penampang untuk shot sayap). Director
        # TIDAK PERNAH mengisi ini sendiri dari topik; tanpa hint,
        # objek selalu dari sinyal generik di atas.
        hint = shot.get("object_hint")
        if hint in ("airfoil", "coffee", "house", "experiment", "knot",
                    "barchart", "timeline", "flow", "map", "money",
                    "plane", "elephant", "speedometer", "benih", "cloud",
                    "sun"):
            visual["object"] = hint
            visual["object_hint_used"] = True
        visual["closeupLabel"] = build_key(text, shot.get("emphasis", []))
        if visual["object"] == "flow":
            visual["steps"] = [{"title": c["title"], "sub": c["sub"]}
                               for c in _clauses_as_items(text, 4)]
        elif visual["object"] == "timeline":
            visual["events"] = [{"title": c["title"], "desc": c["desc"]}
                                for c in _clauses_as_items(text, 4)]
        elif visual["object"] == "barchart":
            visual["chart"] = _bars_from_numbers(text)
        if "flow" in signals:
            visual["airflow"] = True
    elif comp == "split":
        sides = _contrast_sides(text)
        if sides:
            a, b = sides
        else:
            clauses = split_clauses(text)
            half = max(1, len(clauses) // 2)
            a = " ".join(clauses[:half])
            b = " ".join(clauses[half:]) or a
        obj_a = panel_object_for_signals(detect_signals(a, []))
        obj_b = panel_object_for_signals(detect_signals(b, []))
        # Sisi yang tidak punya sinyal objek sendiri memakai objek utuh
        # shot itu (mis. pesawat untuk panel bawah sayap), bukan Benih.
        if obj_a == "benih" and "flow" in signals:
            obj_a = "plane"
        if obj_b == "benih" and "flow" in signals:
            obj_b = "plane"
        if obj_a == obj_b:
            # 'plane' hanya sebagai alternatif bila shot ini memang
            # tentang aliran/kendaraan; bila tidak, awan/matahari/Benih.
            alts = (["plane", "cloud", "sun", "benih"]
                    if ("flow" in signals or "vehicle" in signals)
                    else ["cloud", "sun", "benih"])
            for alt in alts:
                if alt != obj_a:
                    obj_b = alt
                    break
        visual["panels"] = [
            {"label": _side_label(a, "SEBELUM", text,
                                  shot.get("emphasis", [])),
             "note": a[:80], "object": obj_a},
            {"label": _side_label(b, "SESUDAH", text,
                                  shot.get("emphasis", [])),
             "note": b[:80], "object": obj_b},
        ]
    elif comp == "kinetic":
        # Kata/angka besar: objek utama (per kata) + label angka dari
        # teks (satu butir per token, mis. "300 SATUAN") + satu kata
        # emphasis bila masih ada tempat. Maks 4 butir.
        words = []
        for w in obj.split()[:2]:
            if w.upper() not in words:
                words.append(w.upper())
        for n in _number_tokens(text)[:2]:
            if len(words) >= 4:
                break
            if n["label"].upper() not in words:
                words.append(n["label"].upper())
        for em in shot.get("emphasis", []):
            if len(words) >= 4:
                break
            first = em.split()[0].upper() if em.split() else ""
            if first and first not in words:
                words.append(first)
        visual["words"] = words[:4] or [obj.upper()]
    elif comp == "wide":
        # Kata raksasa: di penutup, kata payoff (frasa emphasis terakhir);
        # bila tidak ada, kata pertama objek utama.
        if section in ("CLOSING", "CONCLUSION") and shot.get("emphasis"):
            last = shot["emphasis"][-1].split()
            visual["wideWord"] = (last[0].upper() if last else
                                  obj.upper().split()[0])
        else:
            visual["wideWord"] = obj.upper().split()[0]
    elif comp == "papercut":
        visual["caption"] = obj.upper()[:24]
    elif comp == "floating":
        if "sky" in signals:
            items = [("sun", 0.30, 0.28, 120, 120, 0, 0.05),
                     ("cloud", 0.72, 0.24, 120, 60, 2, -0.04),
                     ("benih", 0.50, 0.68, 110, 150, 4, 0.03)]
        elif "vehicle" in signals:
            items = [("plane", 0.30, 0.30, 170, 90, 0, 0.05),
                     ("cloud", 0.72, 0.24, 120, 60, 2, -0.04),
                     ("benih", 0.50, 0.68, 110, 150, 4, 0.03)]
        else:
            items = [("cloud", 0.30, 0.28, 130, 60, 0, 0.05),
                     ("sun", 0.72, 0.22, 110, 110, 2, -0.04),
                     ("benih", 0.50, 0.68, 110, 150, 4, 0.03)]
        visual["floatItems"] = [
            {"object": o, "cx": cx, "cy": cy, "w": w, "h": h,
             "phase": ph, "rot": rot}
            for o, cx, cy, w, h, ph, rot in items]
    elif comp == "environmental":
        if "vehicle" in signals and "speed" in signals:
            env = "runway"
        elif "vehicle" in signals and "sky" in signals:
            env = "sky"
        elif "vehicle" in signals and any(
                _has(low, p) for p in ("laut", "pantai")):
            env = "sea"
        elif any(_has(low, p) for p in
                 ("ruangan", "dapur", "rumah", "kopi")):
            env = "room"
        else:
            env = "field"
        visual["environment"] = env
        visual["caption"] = obj.upper()[:24]
    elif comp == "scale":
        items = shot.get("scale_items")
        if not items or len(items) < 2:
            return None
        # TEST 1 (28 Nov 2026): ScaleComparison (visualizers.js) memakai
        # kontrak {kind, label, size: '19 m', value: 19} — sementara
        # scriptgen/research hanya memberi {label, size: <angka>}.
        # Tanpa normalisasi, kind/value = undefined -> panel "UNDEFINED"
        # + rasio 1x di frame smoke shot 1. Normalisasi generik di sini
        # (bukan per topik): kind dari kata benda umum, value dari size
        # numerik, size tampil sebagai string; scaleMode/measure
        # diteruskan dari shot bila ada (mis. weight + BERAT).
        norm = []
        for it in items[:3]:
            if not isinstance(it, dict):
                continue
            val = it.get("value")
            if val is None:
                val = it.get("size")
            try:
                val = float(val)
            except (TypeError, ValueError):
                val = 1
            size = it.get("size")
            size_txt = (size if isinstance(size, str)
                        else (str(int(val)) if val.is_integer()
                              else str(val)))
            kind = it.get("kind") or _scale_kind(it.get("label", ""))
            norm.append({"kind": kind or (it.get("label") or "objek"),
                         "label": it.get("label", ""),
                         "size": size_txt, "value": val})
        if len(norm) < 2:
            return None
        visual["data"] = {"items": norm,
                          "measure": shot.get("scale_measure", "UKURAN")}
        if shot.get("scale_mode") in ("linear", "weight"):
            visual["data"]["scaleMode"] = shot["scale_mode"]
    elif comp == "timeline":
        events = _clauses_as_items(text, 4)
        if len(events) < 3:
            return None
        visual["data"] = {"events": [
            {"title": e["title"], "desc": e["desc"]} for e in events]}
    elif comp == "process":
        steps = _clauses_as_items(text, 4)
        if len(steps) < 2:
            return None
        out = []
        for i, st in enumerate(steps):
            icon = "flow"
            for sig, ic in _STEP_ICON:
                if sig in signals:
                    icon = ic
                    break
            out.append({"icon": icon, "title": st["title"],
                        "sub": st["sub"]})
        visual["data"] = {"steps": out}
    elif comp == "before-after":
        # Label transformasi dari klausa yang mengandung perubahan
        # (mis. "Sayap membelokkan udara" -> SAYAP MEMBELOKKAN UDARA).
        change_clause = None
        for clause in split_clauses(text):
            if any(_has(clause.lower(), p) for p in
                   ("berubah", "menjadi", "belok", "terangkat", "tumbuh",
                    "menyusut", "tersisa", "berpindah")):
                change_clause = clause
                break
        transform = None
        if change_clause:
            cw = [w.strip(".,;:!?—\"'")
                  for w in change_clause.split()]
            cw = [w for w in cw if w.lower() not in
                  ("yang", "itu", "ini", "ada", "dan", "atau", "juga")]
            transform = " ".join(cw[:3]).upper()
        visual["data"] = {
            "before": {"kind": "bar-low", "label": "SEBELUM"},
            "after": {"kind": "bar-high", "label": "SESUDAH"},
            "transformLabel": transform or "BERUBAH",
        }
    elif comp == "interaction":
        # drawScaleObject hanya mengenal plane/elephant/benih/gauge;
        # jenis lain digambar sebagai panel berlabel — 'sun' cocok
        # untuk objek langit, 'benih' fallback yang selalu valid.
        if "vehicle" in signals:
            obj_kind = "plane"
        elif "animal" in signals:
            obj_kind = "elephant"
        elif "speed" in signals:
            obj_kind = "gauge"
        elif "sky" in signals:
            obj_kind = "sun"
        else:
            obj_kind = "benih"
        visual["data"] = {"object": obj_kind, "objectLabel": obj,
                          "expression": _CAMEO_EXPRESSION.get(section,
                                                             "penasaran")}
    elif comp == "metaphor":
        sides = _contrast_sides(text)
        nums = _number_tokens(text)
        if not sides or not nums:
            return None
        a, b = sides
        visual["data"] = {
            "left": {"label": _side_label(a, "KIRI"),
                     "value": nums[0]["value"] if nums else 1},
            "right": {"label": _side_label(b, "KANAN"),
                      "value": nums[-1]["value"] if len(nums) > 1
                      else nums[0]["value"]},
            "metaphor": "timbangan",
        }
    elif comp == "diagram":
        clauses = _clauses_as_items(text, 4)
        nums = _number_tokens(text)
        chart = None
        if "quantity" in signals and "comparison" in signals:
            chart = _bars_from_numbers(text)
        if chart is not None:
            visual["data"] = {"kind": "barchart", "chart": chart}
        elif section in ("CLOSING", "CONCLUSION"):
            visual["data"] = {
                "kind": "quote",
                "text": build_key(text, shot.get("emphasis", []))}
        elif len(clauses) >= 2:
            visual["data"] = {
                "kind": "flow",
                "nodes": [{"title": c["title"], "sub": c["sub"]}
                          for c in clauses[:4]]}
        else:
            return None
    elif comp == "cutaway":
        visual["data"] = {"zoomKind": "airfoil",
                          "zoomLabel": obj.upper()[:20]}
    # fullscreen: tanpa field khusus (objeknya digambar komposisi).
    return visual


def real_phrases(shot, real_list, pause_override=None):
    """Frasa dari timing Whisper nyata (sama seperti v1)."""
    expected = split_phrases(shot["text"])
    got = [p["text"] for p in real_list]
    if got != expected:
        raise SystemExit(
            "shot %d: frasa Whisper tidak cocok dengan naskah\n  naskah: %s\n  whisper: %s"
            % (shot["shot"], expected, got))
    offset = float(real_list[0]["s"])
    phrases = []
    for p in real_list:
        emph = bool(p.get("emphasis")) or any(
            em.lower() in p["text"].lower() for em in shot.get("emphasis", []))
        phrases.append({"text": p["text"],
                        "s": round(float(p["s"]) - offset, 3),
                        "e": round(float(p["e"]) - offset, 3),
                        "words": count_words(p["text"]),
                        "emphasis": emph})
    speech_end = phrases[-1]["e"] if phrases else 0.0
    pause = (float(pause_override) if pause_override is not None
             else float(shot.get("pause_after_s", 0.0)))
    total_s = speech_end + pause
    total_frames = int(round(total_s * FPS))
    return phrases, speech_end, total_s, total_frames, pause


def estimate_phrases(shot):
    """Frase + start/end estimasi (2,6 kata/detik + jeda antar-frasa)."""
    phrases = []
    t = 0.0
    for i, text in enumerate(split_phrases(shot["text"])):
        words = count_words(text)
        dur = words / WPS
        s, e = t, t + dur
        emph = any(em.lower() in text.lower()
                   for em in shot.get("emphasis", []))
        phrases.append({"text": text, "s": round(s, 3), "e": round(e, 3),
                        "words": words, "emphasis": emph})
        t = e + PHRASE_GAP_S
    speech_end = phrases[-1]["e"] if phrases else 0.0
    pause = float(shot.get("pause_after_s", 0.0))
    total_s = speech_end + pause
    total_frames = int(round(total_s * FPS))
    return phrases, speech_end, total_s, total_frames


def check_facts(naskah, fakta):
    """Anti-halusinasi (generik): klaim harus terverifikasi; istilah dari
    klaim NEGATIF (status mengandung 'negatif' — mitos/jangan dipakai)
    dilarang muncul di naskah. Istilah larangan diturunkan dari teks
    klaim itu sendiri (token ber-hubung / ber-tanda kutip), bukan dari
    daftar hardcode."""
    claims = {c["id"]: c for c in fakta.get("claims", [])}
    checks = []
    for cid, c in claims.items():
        ok = c.get("status", "").startswith("terverifikasi")
        checks.append({"id": cid, "status": c.get("status"),
                       "ok": ok, "claim": c.get("claim", "")[:80]})
    full_text = " ".join(s["text"] for s in naskah["shots"]).lower()
    forbidden = set()
    for c in claims.values():
        if "negatif" in c.get("status", ""):
            claim = c.get("claim", "")
            for tok in re.findall(r"[A-Za-z][A-Za-z]+-[A-Za-z][A-Za-z]+",
                                  claim):
                forbidden.add(tok.lower())
            for tok in re.findall(r'"([^"]+)"', claim):
                forbidden.add(tok.lower())
            for tok in re.findall(r"'([^']+)'", claim):
                forbidden.add(tok.lower())
            m = re.search(r"[Mm]itos\s+([A-Za-z-]+)", claim)
            if m:
                forbidden.add(m.group(1).lower())
    found = sorted(t for t in forbidden if t and t in full_text)
    checks.append({"id": "larangan-mitos",
                   "ok": not found,
                   "note": ("naskah memakai istilah terlarang: " + str(found)
                            if found else
                            "naskah tidak memakai istilah klaim negatif"),
                   "forbidden_terms": sorted(forbidden)})
    nums = _number_tokens(" ".join(s["text"] for s in naskah["shots"]))
    checks.append({"id": "angka-disebut",
                   "ok": True,
                   "note": ("angka di naskah (untuk gate manusia): "
                            + ", ".join(sorted({n["label"] for n in nums}))
                            if nums else "tidak ada angka di naskah")})
    return checks


def _truncate_words(phrase, n=3):
    words = (phrase or "").split()
    return " ".join(words[:n])


def score_candidates(tag, section, history, prev_composition,
                     approach_counts, composition_counts, shot,
                     gate_opening=True, gates=True):
    """Skor = relevansi (intent + bagian + sinyal) - penalti.

    Relevansi generik; penalti: komposisi sama dengan shot sebelumnya
    (-4), pendekatan sudah dipakai >=2x (-2), komposisi dipakai di video
    sebelumnya (-2, diversity antar-video). GERBANG DIVERSITY (bila
    gates=True): (a) shot bagian HOOK tidak boleh memakai komposisi
    pembuka video sebelumnya (anti-template); (b) satu komposisi
    maksimal 2x per video. Bila gerbang membuat tidak ada kandidat
    layak / skor di bawah ambang, pemanggil boleh memanggil ulang
    dengan gates=False (penalti tetap berlaku) dan mencatatnya.
    """
    prev = history.get("videos", [])[-1] if history.get("videos") else None
    prev_comp_set = set()
    if prev:
        prev_comp_set = {s.get("composition") for s in prev.get("shots", [])}
    scored = []
    for cand in CANDIDATE_LIBRARY:
        signals = set(tag["signals"])
        eligible = True
        why_not = []
        if (gates and gate_opening and prev and section == "HOOK"
                and prev.get("opening_composition") == cand["id"]):
            eligible = False
            why_not.append("komposisi pembuka video sebelumnya "
                           "(gerbang anti-template)")
        if (gates and composition_counts.get(cand["id"], 0) >= 2):
            eligible = False
            why_not.append("komposisi sudah dipakai 2x di video ini "
                           "(batas diversity)")
        if cand.get("requires_any") and not (
                signals & set(cand["requires_any"])):
            eligible = False
            why_not.append("butuh salah satu sinyal %s"
                           % cand["requires_any"])
        if cand.get("requires_all") and not (
                set(cand["requires_all"]) <= signals):
            eligible = False
            why_not.append("butuh semua sinyal %s"
                           % cand["requires_all"])
        obj = main_object(shot["text"], shot.get("emphasis", []))
        visual = None
        if eligible:
            visual = fill_visual(cand, shot, tag, section, obj)
            if visual is None:
                eligible = False
                why_not.append("field visual tidak bisa diisi dari teks")
        rel = (cand["intents"].get(tag["intent"], 0)
               + cand["sections"].get(section, 0)
               + sum(cand["signals"].get(s, 0) for s in signals))
        penalty = 0
        notes = []
        if prev_composition == cand["id"]:
            penalty += 4
            notes.append("komposisi sama dengan shot sebelumnya (-4)")
        if cand["id"] in prev_comp_set:
            penalty += 2
            notes.append("komposisi dipakai di video sebelumnya (-2)")
        for ap in cand["approaches"]:
            if approach_counts.get(ap, 0) >= 2:
                penalty += 2
                notes.append("pendekatan '%s' sudah dipakai >=2x (-2)" % ap)
                break
        if composition_counts.get(cand["id"], 0) >= 2:
            penalty += 2
            notes.append("komposisi sudah dipakai >=2x di video ini (-2)")
        scored.append({"candidate": cand["id"], "kind": cand["kind"],
                       "tier": cand["tier"],
                       "approaches": list(cand["approaches"]),
                       "relevance": rel, "penalty": penalty,
                       "score": rel - penalty if eligible else -99,
                       "eligible": eligible,
                       "reason": cand["visual"],
                       "penalty_notes": notes,
                       "why_not": why_not,
                       "visual": visual})
    def _sort_key(c):
        # Skor tertinggi dulu; seri -> komposisi Fase 1 dulu (semuanya
        # komposisi di v2), lalu pendekatan lebih sedikit, lalu nama.
        return (-c["score"], len(c["approaches"]), c["candidate"])
    scored.sort(key=_sort_key)
    return scored


def _motion_for(candidate, section, is_first_explanation, cameo):
    """Kamera + transisi + emphasis generik per komposisi/bagian."""
    camera = candidate["camera"]
    transition = candidate["transition"]
    # Aturan v1 yang dipertahankan: push memotong header + cameo di ujung
    # shot — shot bercameo tidak memakai push.
    if cameo and camera == "push":
        camera = "settle"
    emphasis = None
    if section in ("HOOK", "CLOSING") or is_first_explanation:
        emphasis = "underline"
    motion = {"camera": camera, "transition": transition}
    if emphasis:
        motion["emphasis"] = emphasis
    return motion


def build_plan(naskah, fakta, brief, history, real=None,
               audio_duration_s=None):
    fact_checks = check_facts(naskah, fakta)
    if not all(c["ok"] for c in fact_checks):
        bad = [c for c in fact_checks if not c["ok"]]
        raise SystemExit("FAKTA GAGAL: %s" % json.dumps(bad, ensure_ascii=False))
    shots_out, phrases_out = [], []
    approach_counts, composition_counts = {}, {}
    cameo_total = 0
    prev_composition, frame = None, 0
    total_words = 0
    all_shots = naskah["shots"]
    total = len(all_shots)
    # Bagian cerita + anggaran kata per shot (story_structure).
    sections, section_words = [], {}
    for i, shot in enumerate(all_shots):
        tag0 = tag_shot(shot)
        sec = section_for(shot.get("role", ""), i, total, tag0["intent"])
        sections.append(sec)
        section_words[sec] = (section_words.get(sec, 0)
                              + count_words(shot["text"]))
    seen_explanation = False
    beats_info = []
    for si, shot in enumerate(all_shots):
        role = shot.get("role", "")
        tag = tag_shot(shot)
        section = sections[si]
        is_first_explanation = (section == "EXPLANATION"
                                and not seen_explanation)
        if section == "EXPLANATION":
            seen_explanation = True
        if real and shot["shot"] in real:
            my_end = float(real[shot["shot"]][-1]["e"])
            if si + 1 < len(all_shots) and all_shots[si + 1]["shot"] in real:
                gap = float(real[all_shots[si + 1]["shot"]][0]["s"]) - my_end
            elif audio_duration_s:
                gap = float(audio_duration_s) - my_end
            else:
                gap = float(shot.get("pause_after_s", 0.0))
            gap = max(0.0, gap)
            phrases, speech_end, total_s, total_frames, pause_used = real_phrases(
                shot, real[shot["shot"]], pause_override=gap)
        else:
            phrases, speech_end, total_s, total_frames = estimate_phrases(shot)
            pause_used = float(shot.get("pause_after_s", 0.0))
        words = sum(p["words"] for p in phrases)
        total_words += words
        scored = score_candidates(tag, section, history, prev_composition,
                                  approach_counts, composition_counts, shot)
        eligible = [s for s in scored if s["eligible"]]
        gate_relaxed = False
        if (not eligible
                or (eligible and eligible[0]["score"] < MIN_SCORE)):
            # Gerbang diversity mungkin yang menghalangi (tidak ada
            # kandidat layak, atau yang tersisa di bawah ambang kualitas):
            # longgarkan dengan catatan — lebih baik video jalan dengan
            # komposisi berulang daripada gagal total. Hanya dipakai bila
            # hasilnya memang lebih baik.
            rescored = score_candidates(
                tag, section, history, prev_composition, approach_counts,
                composition_counts, shot, gates=False)
            rel_eligible = [s for s in rescored if s["eligible"]]
            if rel_eligible and (not eligible
                                 or rel_eligible[0]["score"]
                                 > eligible[0]["score"]):
                scored, eligible = rescored, rel_eligible
                gate_relaxed = True
        if not eligible:
            raise SystemExit(
                "shot %d: tidak ada kandidat layak (sinyal=%s, bagian=%s) — "
                "butuh tinjauan manusia" % (shot["shot"], tag["signals"],
                                            section))
        best = eligible[0]
        if best["score"] < MIN_SCORE:
            raise SystemExit("shot %d: skor tertinggi %d < %d, butuh "
                             "tinjauan manusia"
                             % (shot["shot"], best["score"], MIN_SCORE))
        if len(best["approaches"]) > MAX_APPROACHES_PER_SHOT:
            raise SystemExit("shot %d: >2 pendekatan" % shot["shot"])
        for ap in best["approaches"]:
            approach_counts[ap] = approach_counts.get(ap, 0) + 1
        composition_counts[best["candidate"]] = (
            composition_counts.get(best["candidate"], 0) + 1)
        cand = next(c for c in CANDIDATE_LIBRARY
                    if c["id"] == best["candidate"])
        cameo = bool(cand["cameo"]) and cameo_total < MAX_CAMEO_PER_VIDEO
        if cand["cameo"] and not cameo:
            best_note = "cameo Benih dilewati: sudah %d/%d di video ini" % (
                cameo_total, MAX_CAMEO_PER_VIDEO)
        else:
            best_note = None
        if cameo:
            cameo_total += 1
        motion = _motion_for(cand, section, is_first_explanation, cameo)
        obj = main_object(shot["text"], shot.get("emphasis", []))
        title = build_title(shot["text"], section, obj,
                            shot.get("emphasis", []))
        key = build_key(shot["text"], shot.get("emphasis", []))
        next_obj = None
        if si + 1 < len(all_shots):
            next_obj = main_object(all_shots[si + 1]["text"],
                                   all_shots[si + 1].get("emphasis", []))
        purpose = build_purpose(shot, section, best["candidate"],
                                cand["visual"], obj, motion, next_obj)
        a, b = frame, frame + total_frames - 1
        frame = b + 1
        prev_composition = best["candidate"]
        budget = SECTIONS[section][1]
        why_bits = [
            "intent=%s entities=%s" % (tag["intent"], tag["entities"]),
            "bagian=%s (anggaran %d kata, shot ini %d kata)"
            % (section, budget, words),
            "pendekatan=%s" % "+".join(best["approaches"]),
            cand["visual"],
            "komposisi %s (tingkat %s) skor %d = relevansi %d - penalti %d"
            % (best["candidate"], best["tier"], best["score"],
               best["relevance"], best["penalty"]),
        ]
        if best["penalty_notes"]:
            why_bits.append("penalti: " + "; ".join(best["penalty_notes"]))
        if gate_relaxed:
            why_bits.append("gerbang diversity dilonggarkan: tidak ada "
                            "kandidat lain yang layak")
        if best_note:
            why_bits.append(best_note)
        if cameo:
            why_bits.append("cameo Benih #%d dari maks %d"
                            % (cameo_total, MAX_CAMEO_PER_VIDEO))
        beats_info.append({"shot": shot["shot"], "section": section,
                           "signals": tag["signals"], "text": shot["text"]})
        shot_out = {
            "shot": shot["shot"], "role": role, "section": section,
            "intent": tag["intent"], "intent_raw": tag["intent_raw"],
            "entities": tag["entities"], "emphasis": tag["emphasis"],
            "text": shot["text"],
            "approach": best["approaches"],
            "composition": best["candidate"], "preset": None,
            "tier": best["tier"], "custom": None,
            "theme": "alt1", "motion": motion,
            "cameo": cameo,
            "cameo_expression": (_CAMEO_EXPRESSION.get(section)
                                 if cameo else None),
            "cameo_pose": ("menunjuk" if cameo and best["candidate"]
                           == "closeup" else "berdiri") if cameo else None,
            "character": None,
            "title": title, "key": key,
            "visual": best["visual"] or {},
            "purpose": purpose,
            "word_count": words, "section_budget_words": budget,
            "over_budget": words > budget,
            "frames": {"a": a, "b": b, "total": total_frames},
            "timing": {"speech_end_s": round(speech_end, 3),
                       "pause_after_s": round(pause_used, 3),
                       "total_s": round(total_s, 3)},
            "scores": scored,
            "why": "; ".join(why_bits),
        }
        shots_out.append(shot_out)
        phrases_out.append({"shot": shot["shot"], "role": role,
                            "phrases": phrases})
    if cameo_total > MAX_CAMEO_PER_VIDEO:
        raise SystemExit("cameo Benih %d > maks %d" % (cameo_total, MAX_CAMEO_PER_VIDEO))
    distinct = sorted(approach_counts)
    distinct_comp = sorted(composition_counts)
    max_share = (max(approach_counts.values()) / len(shots_out)
                 if shots_out else 0)
    max_comp_run = 1
    run = 1
    for i in range(1, len(shots_out)):
        if shots_out[i]["composition"] == shots_out[i - 1]["composition"]:
            run += 1
            max_comp_run = max(max_comp_run, run)
        else:
            run = 1
    diversity = {
        "ok": (len(distinct) >= 3 and len(distinct_comp) >= 4
               and max_share <= 0.5 and max_comp_run <= 2),
        "distinct_approaches": distinct,
        "approach_counts": approach_counts,
        "distinct_compositions": distinct_comp,
        "composition_counts": composition_counts,
        "max_approach_share": round(max_share, 3),
        "max_composition_run": max_comp_run,
        "tier_c_shots": 0,
        "notes": ("komposisi Fase 1 dipakai %d/%d shot; kartu lama 0x — "
                  "diversity dinilai dari komposisi, bukan preset kartu"
                  % (len(distinct_comp), len(shots_out))),
    }
    warnings = []
    if total_words < TARGET_WORDS[0] or total_words > TARGET_WORDS[1]:
        warnings.append("total %d kata di luar target %d-%d kata "
                        "(durasi %.1f dtk vs target %d-%d dtk)"
                        % (total_words, TARGET_WORDS[0], TARGET_WORDS[1],
                           frame / FPS, TARGET_DURATION_S[0],
                           TARGET_DURATION_S[1]))
    for sec, w in sorted(section_words.items()):
        if w > SECTIONS[sec][1]:
            warnings.append("bagian %s: %d kata > anggaran %d kata"
                            % (sec, w, SECTIONS[sec][1]))
    missing = [s for s in SECTION_ORDER if s not in section_words]
    present_sections = [s for s in SECTION_ORDER if s in section_words]
    story_structure = {
        "sections_present": present_sections,
        "sections_missing": missing,
        "section_words": section_words,
        "section_budgets": {s: SECTIONS[s][1] for s in SECTION_ORDER},
        "target_words": list(TARGET_WORDS),
        "target_duration_s": list(TARGET_DURATION_S),
        "warnings": warnings,
        "beats": analyze_beats(beats_info),
    }
    plan = {
        "slug": brief.get("slug", "tanpa-slug"),
        "title": naskah.get("title", ""),
        "episode": brief.get("episode", 1),
        "category": (brief.get("category") or naskah.get("category")
                     or "SAINS"),
        "director": VERSION,
        "timing_source": (
            "Whisper nyata (faster-whisper base int8, lang id): timestamp kata "
            "Whisper + teks naskah (difflib align) — "
            "jeda akhir shot dari gap alami VO"
            if real else
            ("estimasi naskah: %.1f kata/detik + jeda antar-frasa "
             "%.2f dtk + jeda akhir shot dari naskah.json — "
             "BUKAN frasa Whisper; ganti setelah VO nyata"
             % (WPS, PHRASE_GAP_S))),
        "facts_checked": fact_checks,
        "total_words_counted": total_words,
        "total_words_naskah_json": naskah.get("total_words"),
        "estimated_duration_s": round(frame / FPS, 3),
        "total_frames": frame,
        "fps": FPS,
        "cameo_total": cameo_total,
        "cameo_max": MAX_CAMEO_PER_VIDEO,
        "history_prior_videos": len(history.get("videos", [])),
        "history_note": ("history kosong sebelum video ini (video pertama) — "
                         "skoring penalti berjalan dengan penalti 0; "
                         "entri video ini ditulis ke history.json"
                         if not history.get("videos") else
                         "penalti diversity antar-video aktif (%d video "
                         "sebelumnya di history)"
                         % len(history.get("videos", []))),
        "diversity": diversity,
        "story_structure": story_structure,
        "shots": shots_out,
    }
    return plan, phrases_out


STORY_HEAD = """// Story — "__TITLE__"
// DIGENERATE oleh tools/director.py (__VERSION__) dari plan.json.
// JANGAN edit manual: ubah naskah.json / director.py lalu generate ulang.
// plan.json adalah single source of truth; story.js ini turunannya.
// Komposisi Fase 1 dirender lewat composeScene (engine/compositions.js);
// shot kartu lama (plan lama) didelegasikan composeShot oleh composeScene.
// WORLD editorial, tema Alt 1 semua shot.
import { M, ramp, q } from './motion.js';
import { PALETTE, EDITORIAL_LIGHTS, EDITORIAL_GRADE } from './palette.js';
import { themeLights } from './themes.js';
import { composeScene } from './compositions.js';
import { registerProductionFonts } from './fonts.js';
import { scheduleFromPhrases, audioProgress, planToShot } from './audio-timing.js';
import { cameraFor, transitionOffset, underlineProgress, describeMotion, dofFor, expandFooterAlpha, maskFooter } from './shot-motion.js';
import { overlapWipe, morph, expand } from './transitions.js';

export const smooth = M.smooth;

await registerProductionFonts();

export const WORLD = 'editorial';
export const LIGHTS = { editorial: EDITORIAL_LIGHTS };
export const lightFor = (S) => themeLights(S.theme || 'alt1');
export const GRADE = EDITORIAL_GRADE;

export const TOTAL = __TOTAL__;
export const FPS = 30;
"""

STORY_TAIL = """
function shotAt(f) {
  for (const s of SHOTS) if (f >= s.a && f <= s.b) return s;
  return SHOTS[SHOTS.length - 1];
}
export { shotAt };
// FASE 5: dofAt di-wire ke dofFor — kamera 'focus' butuh ini untuk rack
// focus (cinf 0 -> 10 -> 0, latar melunak sementara kartu tetap tajam).
// window.__dofOverride (bila disetel) dipakai profiling untuk mengukur
// biaya DoF; pola yang sama seperti smoke story Fase 3.
export const dofAt = (f) => (typeof window !== 'undefined' && window.__dofOverride ? window.__dofOverride : dofFor(shotAt(f), f));
export const worldAt = () => ({});
export const fxAt = () => [];
export function camAt(f) {
  const S = shotAt(f);
  const C = cameraFor(S, f);
  const tr = transitionOffset(S, f);
  if (tr.flash) C.flash = tr.flash;
  return C;
}

const CARDS = SHOTS.map((s) => ({ t: 'card', id: 'card-' + s.id, a: s.a, b: s.b, shot: s }));
export const actors = [{ id: 'bg', type: 'flat', a: 0, b: TOTAL - 1 }, ...CARDS];

const drawShot = (pen, S2) => composeScene(pen, S2);

export function actorsAt(f) {
  const S = shotAt(f);
  const progress = S.audio ? audioProgress(S.audio, f) : M.smooth(ramp(f, S.a + 2, S.b - 2));
  const theme = (typeof window !== 'undefined' && window.__themeOverride) || S.theme;
  const tr = transitionOffset(S, f);
  const S2 = {
    ...S, theme, progress, steamPhase: (f - S.a) / 30, frame: f, cameoBox: null,
    underlineProgress: S.motion?.emphasis === 'underline' ? underlineProgress(S, f) : undefined,
    wipeProgress: tr.wipeProgress,
  };
  const themeKey = S2.theme || 'alt1';
  // Bucket animasi tiap 5 frame untuk shot berkarakter/cameo (Benih bernapas,
  // berkedip, melompat) supaya Card digambar ulang dan animasi tidak beku.
  const anim = (S.cameo || S.character)
    ? `-a${Math.floor((f - S.a) / 5)}` : '';
  const wipeB = ((S.motion?.transition === 'wipe' || S.motion?.transition === 'overlap') && f <= S.a + 6)
    ? `-w${Math.floor((tr.wipeProgress ?? 0) * 6)}` : '';
  // FASE 5: bucket footer-alpha untuk expand — kanvas kartu di-cache per
  // key, jadi perubahan visibilitas footer (mask) butuh key ikut berubah,
  // kalau tidak fade-in footer tertahan di cache lama (pola demo Fase 1).
  const ffB = S.motion?.transition === 'expand' ? `-ff${Math.floor(expandFooterAlpha(S, f) * 3)}` : '';
  const key = `${S.id}-${themeKey}-${q(progress, 1)}${anim}${wipeB}${ffB}`;
  // Skala aktor dari transisi baru (pola demo Fase 1): morph (objek
  // "mendarat" dari skala awal shared -> 1) dan expand (adegan membesar
  // 0.6 -> 1) selama 12 frame pertama shot.
  let s = 2.88, y = 0.2;
  if (S.motion?.transition === 'morph') s = 2.88 * morph(S, f, S.motion.shared).s;
  else if (S.motion?.transition === 'expand') {
    s = 2.88 * expand(S, f).scale;
    // Kompensasi pivot (pola demo Fase 1): skala aktor berpusat di origin
    // mesh (bawah kartu), bukan di tengah kartu — tanpa kompensasi, kartu
    // "tumbuh" ke bawah dan konten bawahnya masuk zona subtitle layar
    // selama entrance (temuan Fase 1, diperbaiki Fase 3 di main.js).
    y = 3.278 - 1.06875 * s;
  }
  const actors = [{
    key,
    draw: (pen) => {
      const res = drawShot(pen, S2);
      // FASE 5 — footer expand (pola demo Fase 1 / smoke Fase 3):
      // selama entrance expand, footer (desain 978-996) menyapu zona
      // subtitle (terukur 0,54-0,80% piksel asing); tidak ada pivot yang
      // menghindarinya (lihat expandFooterAlpha di shot-motion.js).
      // Footer disembunyikan dengan overpaint warna latar selama
      // entrance + fade-in 6 frame setelahnya. Warna latar = paper
      // ('card') / cream (full-bleed).
      if (S.motion?.transition === 'expand') {
        maskFooter(pen, res, expandFooterAlpha(S, f),
          S.composition === 'card' ? PALETTE.paper : PALETTE.cream);
      }
    },
    x: 0, y, z: 0, s, blob: false, tint: '#ffffff', order: 2,
  }];
  // Transisi overlap: gambar juga shot sebelumnya — di belakang
  // (z -0.05, order 1), memudar (alpha) + ter-clip keluar dari kiri,
  // sementara shot baru ter-reveal masuk dari kiri. Selama jendela
  // transisi layar selalu terisi penuh (tidak ada frame latar kosong).
  if (S.motion?.transition === 'overlap' && tr.prevAlpha != null && tr.prevAlpha > 0) {
    const prev = SHOTS[SHOTS.indexOf(S) - 1];
    if (prev) {
      const w = overlapWipe(S, f);
      const prevS2 = {
        ...prev, theme, progress: 1, steamPhase: (prev.b - prev.a) / 30,
        frame: f, cameoBox: null, wipeProgress: undefined,
        underlineProgress: undefined,
      };
      actors.unshift({
        key: `${prev.id}-prev-${Math.floor(w.prevClip * 6)}`,
        draw: (pen) => {
          const g = pen.g || pen;
          g.save();
          g.beginPath();
          g.rect(600 * (1 - w.prevClip), 0, 600 * w.prevClip, 1000);
          g.clip();
          drawShot(pen, prevS2);
          g.restore();
        },
        x: 0, y: 0.2, z: -0.05, s: 2.88, blob: false, tint: '#ffffff',
        alpha: w.prevAlpha, order: 1,
      });
    }
  }
  return actors;
}

export function transitionInfo(f) {
  const S = shotAt(f);
  return { type: S.motion?.transition || 'cut', signature: describeMotion(S) };
}
"""


def js_str(s):
    return json.dumps(s, ensure_ascii=False)


def build_story(plan):
    """plan.json -> story.js. Murni renderer: semua keputusan sudah ada
    di plan (komposisi, preset kartu lama, motion, cameo, judul, kunci).
    Shot kartu lama (preset diset, composition 'card'/kosong) dirender
    composeShot lewat delegasi composeScene; shot komposisi Fase 1
    dirender composeScene langsung."""
    head = (STORY_HEAD.replace("__TITLE__", plan.get("title", ""))
            .replace("__VERSION__", plan.get("director", VERSION))
            .replace("__TOTAL__", str(plan["total_frames"])))
    parts = [head]
    shot_vars = []
    frame = 0
    for sh in plan["shots"]:
        n = sh["shot"]
        phrases = next(p["phrases"] for p in plan["_phrases"] if p["shot"] == n)
        js_phrases = []
        for p in phrases:
            d = {"text": p["text"], "s": p["s"], "e": p["e"]}
            if p["emphasis"]:
                d["emphasis"] = True
            js_phrases.append(d)
        pause = sh["timing"]["pause_after_s"]
        pause_frames = int(round(pause * FPS))
        composition = sh.get("composition") or "card"
        preset = sh.get("preset") or ("demo-" + composition
                                      if composition != "card" else None)
        spec = {"id": "shot-%d" % n, "theme": sh["theme"],
                "category": plan.get("category", "SAINS"),
                "ep": plan.get("episode", 1),
                "title": sh["title"], "key": sh["key"],
                "motion": sh["motion"], "cameo": sh["cameo"],
                "composition": composition}
        if preset:
            spec["preset"] = preset
        if sh.get("custom"):
            spec["custom"] = sh["custom"]
        if sh.get("character"):
            spec["character"] = True
        if sh.get("cameo_expression"):
            spec["cameoExpression"] = sh["cameo_expression"]
        if sh.get("cameo_pose"):
            spec["cameoPose"] = sh["cameo_pose"]
        # Field visual komposisi (object/panels/environment/words/data/
        # floatItems/...) diteruskan apa adanya ke composeScene.
        for k, v in (sh.get("visual") or {}).items():
            spec[k] = v
        if composition in ("closeup", "split", "cutaway", "diagram",
                           "before-after", "interaction"):
            spec["mode"] = {"before-after": "before-after",
                            "interaction": "interaction"}.get(composition)
            if composition == "diagram":
                spec["mode"] = "diagram"
            if not spec["mode"]:
                del spec["mode"]
        # Transisi morph butuh shared object (pola demo Fase 1).
        if sh["motion"].get("transition") == "morph":
            spec["motion"] = dict(sh["motion"])
            spec["motion"]["shared"] = {
                "from": {"x": 300, "y": 560, "s": 0.94},
                "to": {"x": 300, "y": 560, "s": 1}}
        spec_js = json.dumps(spec, ensure_ascii=False, indent=2)
        parts.append(
            "\n// Shot %d — %s | %s | komposisi %s | %d frame (f%d-%d)\n"
            "// Narasi: %s\n"
            "const PHRASES_%d = %s;\n"
            "const AUDIO_PLAN_%d = scheduleFromPhrases(PHRASES_%d, { fps: FPS });\n"
            % (n, sh["role"], sh.get("section", ""),
               composition, sh["frames"]["total"],
               sh["frames"]["a"], sh["frames"]["b"], sh["text"],
               n, js_str(js_phrases), n, n))
        if pause_frames:
            parts.append(
                "// Jeda akhir shot %.1f dtk (naskah.json): gambar ditahan.\n"
                "AUDIO_PLAN_%d.totalFrames += %d;\n"
                "AUDIO_PLAN_%d.totalSeconds += %s;\n"
                % (pause, n, pause_frames, n, pause))
        parts.append("const SHOT_%d = planToShot(AUDIO_PLAN_%d, %d, %s);\n"
                     % (n, n, frame, spec_js))
        shot_vars.append("SHOT_%d" % n)
        frame = sh["frames"]["b"] + 1
    parts.append("\nexport const SHOTS = [%s];\n" % ", ".join(shot_vars))
    parts.append(STORY_TAIL)
    return "".join(parts)


def main():
    ap = argparse.ArgumentParser(description="Director v2 — naskah.json -> plan.json + story.js")
    ap.add_argument("--naskah", required=True)
    ap.add_argument("--fakta", required=True)
    ap.add_argument("--brief", required=True)
    ap.add_argument("--history", required=True)
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--phrases", default=None,
                    help="phrases-final.json (timing Whisper nyata); "
                         "tanpa ini dipakai estimasi naskah")
    args = ap.parse_args()

    with open(args.naskah, encoding="utf-8") as f:
        naskah = json.load(f)
    with open(args.fakta, encoding="utf-8") as f:
        fakta = json.load(f)
    with open(args.brief, encoding="utf-8") as f:
        brief = json.load(f)
    real = None
    audio_duration_s = None
    if args.phrases:
        with open(args.phrases, encoding="utf-8") as f:
            real_doc = json.load(f)
        real = {s["shot"]: s["phrases"] for s in real_doc["shots"]}
        audio_duration_s = real_doc.get("audio_duration_s") or real_doc.get("duration_s")
        print("timing nyata: %s (%d shot, %.1f dtk, %d frame)"
              % (real_doc.get("source", "?"), len(real),
                 real_doc.get("duration_s", 0), real_doc.get("frames30", 0)))
    if os.path.exists(args.history):
        with open(args.history, encoding="utf-8") as f:
            history = json.load(f)
    else:
        history = {"version": 1, "videos": []}
    # Regenerasi video yang sama BUKAN video baru: entri slug ini dikeluarkan
    # dari skoring (kalau tidak, penalti anti-template menghukum pilihan
    # video itu sendiri).
    slug = brief.get("slug", "tanpa-slug")
    history = {"version": history.get("version", 1),
               "videos": [v for v in history.get("videos", [])
                          if v.get("slug") != slug]}

    plan, phrases_out = build_plan(naskah, fakta, brief, history, real=real,
                                   audio_duration_s=audio_duration_s)
    plan["_phrases"] = phrases_out
    story = build_story(plan)
    del plan["_phrases"]

    os.makedirs(args.out_dir, exist_ok=True)
    with open(os.path.join(args.out_dir, "plan.json"), "w", encoding="utf-8") as f:
        json.dump(plan, f, ensure_ascii=False, indent=2)
        f.write("\n")
    with open(os.path.join(args.out_dir, "story.js"), "w", encoding="utf-8") as f:
        f.write(story)
    phrases_doc = {
        "slug": plan["slug"],
        "source": (("Whisper nyata — timestamp kata Whisper + teks naskah; "
                    "lihat work/phrases-final.json")
                   if real else
                   ("ESTIMASI dari naskah.json (2,6 kata/detik + jeda antar-frasa "
                    "0,15 dtk) — BUKAN hasil Whisper. Ganti dengan phrases.json "
                    "dari tools/timing.py begitu VO nyata.")),
        "words_per_second": WPS,
        "total_words_counted": plan["total_words_counted"],
        "estimated_duration_s": plan["estimated_duration_s"],
        "total_frames": plan["total_frames"],
        "fps": FPS,
        "shots": phrases_out,
    }
    with open(os.path.join(args.out_dir, "phrases-estimate.json"), "w",
              encoding="utf-8") as f:
        json.dump(phrases_doc, f, ensure_ascii=False, indent=2)
        f.write("\n")

    # history.json: catat video ini (skema v2: + composition/section).
    history.setdefault("version", 1)
    history.setdefault("videos", [])
    history["videos"] = [v for v in history["videos"]
                         if v.get("slug") != plan["slug"]]
    history["videos"].append({
        "slug": plan["slug"], "title": plan["title"],
        "director": VERSION,
        "opening_preset": plan["shots"][0]["preset"],
        "opening_composition": plan["shots"][0]["composition"],
        "themes": [s["theme"] for s in plan["shots"]],
        "cameo_total": plan["cameo_total"],
        "shots": [{"shot": s["shot"], "preset": s["preset"],
                   "composition": s["composition"], "section": s["section"],
                   "tier": s["tier"], "theme": s["theme"],
                   "motion": s["motion"], "approach": s["approach"],
                   "character": s["character"] is not None}
                  for s in plan["shots"]],
    })
    with open(args.history, "w", encoding="utf-8") as f:
        json.dump(history, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print("director %s: %d shot, %d frame (~%.1f dtk), cameo %d, "
          "komposisi %s"
          % (VERSION, len(plan["shots"]), plan["total_frames"],
             plan["estimated_duration_s"], plan["cameo_total"],
             plan["diversity"]["distinct_compositions"]))
    for s in plan["shots"]:
        print("  shot %d %-16s %-16s %-14s %s f%d-%d  %s"
              % (s["shot"], s["role"], s["section"], s["composition"],
                 s["tier"], s["frames"]["a"], s["frames"]["b"],
                 "cameo" if s["cameo"] else ""))
    print("  diversity ok=%s approaches=%s"
          % (plan["diversity"]["ok"], plan["diversity"]["distinct_approaches"]))
    for w in plan["story_structure"]["warnings"]:
        print("  PERINGATAN: " + w)


if __name__ == "__main__":
    main()
