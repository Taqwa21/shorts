#!/usr/bin/env python3
"""Struktur cerita dinamis — "GIMANA SIH?" (Fase 2, master prompt §4).

Modul ini TIDAK tahu topik apa pun: semua aturan di sini generik
(bagian cerita, anggaran kata, pemetaan peran -> bagian, 6 pertanyaan
per adegan, pelajaran arsitektur cerita dari audit Lampiran A).

Dipakai tools/director.py. Stdlib saja.

Bagian cerita (§4.1): 5-6 bagian dinamis dengan jendela waktu +
anggaran kata. Anggaran dihitung dari tempo VO ~2,6 kata/detik dan
target total 45-55 detik ~= 100-125 kata (audit §6.2):
  HOOK 10 + SETUP 15 + EXPLANATION 45 + DEEPER INSIGHT 25
  + CONCLUSION 18 + CLOSING 12 = 125 kata (batas atas).
Pelanggaran anggaran = peringatan di plan, BUKAN kegagalan fatal:
naskah pilot (154 kata / ~70 dtk) memang di atas target dan tetap
harus bisa diproses — yang dicatat adalah "kelebihan durasi", bukan
penolakan.

Pelajaran referensi (audit Lampiran A) yang diadaptasi ke Shorts —
TANPA menyalin karakter/adegan/frasa referensi:
  - progres/eskalasi: bagian tersusun menanjak (penasaran -> fenomena
    -> mekanisme -> bukti -> jawaban -> ajakan);
  - satu gejala = satu fakta: tiap shot penjelasan mengikat SATU fakta
    (dicatat lewat `facts_per_shot`, bukan kuliah teori dulu);
  - satu momen emosional: satu shot ditandai sebagai emotional beat;
  - pemisah fiksi-fakta: satu kalimat penegas di Conclusion/Closing
    yang memisahkan yang benar dari yang diduga/mitos;
  - CTA partisipatif: satu pertanyaan/ajakan untuk penonton di Closing.
"""

import re

# --- Bagian cerita -----------------------------------------------------------
# name -> (jendela detik (awal, akhir), anggaran kata, deskripsi generik)
SECTIONS = {
    "HOOK": ((0, 5), 10,
             "Memancing rasa penasaran: pertanyaan, fakta mengejutkan, "
             "atau situasi visual yang menarik. Tanpa intro panjang."),
    "SETUP": ((5, 12), 15,
              "Memperkenalkan fenomena atau permasalahan dengan ilustrasi "
              "yang mudah dipahami."),
    "EXPLANATION": ((12, 30), 45,
                    "Menjelaskan mekanisme utama lewat visualisasi proses, "
                    "perbandingan, atau metafora."),
    "DEEPER_INSIGHT": ((30, 42), 25,
                       "Informasi tambahan, bukti, atau fakta menarik. "
                       "Bukan keharusan berupa grafik."),
    "CONCLUSION": ((42, 50), 18,
                   "Menjawab pertanyaan utama dan mengikat seluruh "
                   "penjelasan."),
    "CLOSING": ((50, 55), 12,
                "Penutup singkat: reaksi Benih atau kalimat yang "
                "mengundang rasa penasaran / ajakan partisipatif."),
}
SECTION_ORDER = ["HOOK", "SETUP", "EXPLANATION",
                 "DEEPER_INSIGHT", "CONCLUSION", "CLOSING"]
TARGET_WORDS = (100, 125)          # total kata untuk 45-55 dtk
TARGET_DURATION_S = (45, 55)

# Kata kunci peran naskah -> bagian. Peran naskah bebas (ditulis
# scriptgen/manusia); pemetaan ini hanya membaca kata generik seperti
# "hook"/"setup"/"explain"/"closing" — bukan judul/topik.
ROLE_SECTION_KEYWORDS = {
    "hook": "HOOK",
    "intro": "SETUP", "setup": "SETUP", "pengantar": "SETUP",
    "perkenalan": "SETUP",
    "explain": "EXPLANATION", "mekanisme": "EXPLANATION",
    "penjelasan": "EXPLANATION", "cara": "EXPLANATION",
    "insight": "DEEPER_INSIGHT", "deeper": "DEEPER_INSIGHT",
    "fakta": "DEEPER_INSIGHT", "bukti": "DEEPER_INSIGHT",
    "dampak": "DEEPER_INSIGHT", "contoh": "DEEPER_INSIGHT",
    "conclusion": "CONCLUSION", "kesimpulan": "CONCLUSION",
    "closing": "CLOSING", "penutup": "CLOSING",
}

# Intent yang menandai "insight tambahan" bila shot penjelasan jatuh di
# paruh akhir video (bukan penjelasan mekanisme inti lagi).
_DEEPER_INTENTS = {"quantity", "comparison", "sequence", "concept"}


def count_words(text):
    """Kata = token yang mengandung huruf/angka."""
    return sum(1 for tok in text.split() if re.search(r"[A-Za-z0-9]", tok))


def split_clauses(text):
    """Pecah teks jadi klausa di tanda baca — dipakai judul/kunci/purpose
    dan pengisi visual (steps/events/nodes)."""
    parts = [p.strip() for p in re.split(r"(?<=[,.;:!?])\s+|—", text.strip())]
    return [p for p in parts if p]


def section_for(role, index, total, intent=""):
    """Bagian cerita untuk satu shot, dari peran + posisi + intent.

    Aturan (generik, tanpa topik):
    1. kata kunci peran menang bila ada (hook/setup/explain/...);
    2. peran penutup di shot terakhir -> CLOSING, bila bukan terakhir
       -> CONCLUSION;
    3. peran penjelasan di paruh akhir (index/total > 0.5) dengan intent
       kuantitas/perbandingan/urutan/konsep -> DEEPER_INSIGHT;
    4. fallback posisi: pertama HOOK, kedua SETUP, terakhir CLOSING,
       kedua-terakhir CONCLUSION, sisanya EXPLANATION / DEEPER_INSIGHT
       menurut paruh video.
    """
    role_low = (role or "").lower()
    section = None
    for kw, sec in ROLE_SECTION_KEYWORDS.items():
        if kw in role_low:
            section = sec
            break
    if section == "CLOSING":
        return "CLOSING" if index == total - 1 else "CONCLUSION"
    if section == "EXPLANATION":
        if total > 1 and index / total > 0.5 and intent in _DEEPER_INTENTS:
            return "DEEPER_INSIGHT"
        return "EXPLANATION"
    if section:
        return section
    if index == 0:
        return "HOOK"
    if index == 1:
        return "SETUP"
    if index == total - 1:
        return "CLOSING"
    if index == total - 2:
        return "CONCLUSION"
    return "DEEPER_INSIGHT" if index / total > 0.5 else "EXPLANATION"


# --- Kata kerja bantu generik -----------------------------------------------
_STOPWORDS = {
    "bayangkan", "lihat", "jadi", "saat", "begitu", "lalu", "tapi",
    "dan", "ini", "itu", "ada", "adalah", "yang", "jika", "kalau",
    "maka", "atau", "juga", "sudah", "belum", "akan", "bisa", "dapat",
    "dengan", "dari", "ke", "di", "untuk", "pada", "dalam", "sebagai",
    "oleh", "sampai", "sebelum", "sesudah", "ketika", "sementara",
    "ternyata", "akhirnya", "makanya", "padahal", "justru",
}
_SKIP_EMPHASIS_START = (
    "lebih", "bukan", "ke ", "makin", "semakin", "tapi", "dan",
    "saat", "begitu", "lalu", "paling",
)
# Prefiks kata kerja Indonesia — frasa emphasis satu kata yang diawali
# ini biasanya kata kerja (bukan objek): 'dihamburkan', 'membelah'.
_VERB_PREFIXES = ("di", "me", "mem", "men", "meng", "ter", "ber")
_FREQ_STOP = _STOPWORDS | {"lebih", "paling", "sangat", "amat", "sekali",
                           "para", "kita", "kami", "mereka", "dia", "ia"}


def _first_content_words(text, n=3):
    words = [w.strip(".,;:!?—\"'") for w in text.split()]
    words = [w for w in words if w.lower() not in _STOPWORDS and w]
    return words[:n]


def _truncate_words(phrase, n=3):
    words = (phrase or "").split()
    return " ".join(words[:n])


def _is_verb_like(word):
    w = word.lower()
    return len(w) > 4 and w.startswith(_VERB_PREFIXES)


def _frequent_object(text):
    """Kata isi paling sering di teks (+ bigram bila pendek dan rapi).
    Dipakai bila emphasis tidak menghasilkan objek yang layak."""
    words = [w.strip(".,;:!?—\"'").lower()
             for w in (text or "").split()]
    words = [w for w in words if w and w not in _FREQ_STOP
             and not _is_verb_like(w) and re.search(r"[a-z]", w)]
    if not words:
        return None
    freq = {}
    for w in words:
        freq[w] = freq.get(w, 0) + 1
    top = max(freq, key=lambda w: (freq[w], -words.index(w)))
    if freq[top] < 2:
        return None
    low = (text or "").lower()
    for m in re.finditer(r"\b" + re.escape(top) + r"\b\s+([a-z]+)", low):
        nxt = m.group(1)
        if nxt not in _FREQ_STOP and not _is_verb_like(nxt):
            pair = top + " " + nxt
            if len(pair) <= 12:
                return pair
    return top


def main_object(text, emphasis):
    """Objek utama shot — dipakai purpose + judul + pengisi visual.

    Prioritas generik: (1) frasa emphasis pertama yang berbentuk
    kata benda/angka (bukan awalan penanda derajat/negasi, bukan kata
    kerja satu kata), (2) kata isi paling sering di teks, (3) token
    angka+satuan dalam teks, (4) kata isi pertama teks.
    """
    for em in emphasis or []:
        low = em.strip().lower()
        if low.startswith(_SKIP_EMPHASIS_START):
            continue
        if count_words(em) == 1 and _is_verb_like(em.strip()):
            continue
        if count_words(em) <= 3:
            return em.strip()
        return _truncate_words(em.strip(), 2)
    freq_obj = _frequent_object(text or "")
    if freq_obj:
        return freq_obj
    m = re.search(r"\d[\d.,]*\s*[a-zA-Z]+", text or "")
    if m:
        return m.group(0).strip()
    words = _first_content_words(text or "", 2)
    return " ".join(words) if words else "Benih"


def _title_cands(emphasis):
    """Frasa emphasis yang layak jadi judul: bukan awalan derajat/
    negasi, bukan kata kerja satu kata."""
    out = []
    for e in (emphasis or []):
        low = e.strip().lower()
        if low.startswith(_SKIP_EMPHASIS_START):
            continue
        if count_words(e) == 1 and _is_verb_like(e.strip()):
            continue
        out.append(e.strip())
    return out


def _fit_phrase(phrase, max_chars=24):
    """Potong frasa hanya di batas kata (maks max_chars karakter).
    Jangan pernah memotong tengah kata atau meninggalkan kata gantung
    (negasi/auxiliary/preposisi/konjungsi) di ujung. Kembalikan None
    bila tidak ada potongan kata yang layak — pemanggil harus memakai
    frasa lain atau menghilangkan baris, bukan memotong paksa."""
    text = (phrase or "").strip()
    if not text:
        return None
    if len(text) <= max_chars:
        return text
    head = text[:max_chars]
    if " " not in head:
        return None
    cut = head.rsplit(" ", 1)[0].strip()
    while cut:
        words = cut.split()
        if len(words) >= 2 and len(cut) >= max_chars // 2:
            if words[-1].lower().strip(".,;:!?") not in _DANGLING_END:
                return cut
        cut = " ".join(words[:-1]).strip()
    return None


_DANGLING_END = {
    "tak", "tidak", "bukan", "yang", "di", "ke", "dari", "dan",
    "saat", "ketika", "makin", "semakin", "lebih", "paling",
    "sangat", "amat", "atau", "jika", "kalau", "maka", "dengan",
    "untuk", "pada", "dalam", "sebagai", "oleh", "sampai",
    "sebelum", "sesudah", "sementara", "justru", "padahal",
}


def build_title(text, section, obj, emphasis):
    """Judul shot, maks 3 baris (type.js): 'Gimana sih' + objek utama
    (aksen) + satu baris pertanyaan/payoff dari teks. Baris ke-3 yang
    menduplikasi baris ke-2 dibuang (judul 2 baris lebih baik daripada
    pengulangan). Baris ke-3 TIDAK PERNAH dipotong tengah frasa:
    dipotong hanya di batas kata lewat _fit_phrase, atau dihilangkan
    bila tidak ada potongan yang layak."""
    lines = [{"t": "Gimana sih"}]
    core = _truncate_words(obj, 3)
    lines.append({"t": core, "accent": core})
    third = None
    if "?" in (text or ""):
        for clause in split_clauses(text):
            if "?" in clause:
                third = _fit_phrase(clause.rstrip("?").strip(), 24)
                if third is None:
                    words = _first_content_words(clause, 3)
                    third = " ".join(words) if words else None
                break
        if third and not third.endswith("?"):
            third += "?"
    elif section in ("CLOSING", "CONCLUSION"):
        cands = _title_cands(emphasis)
        # Utamakan kandidat yang muat utuh; bila tidak ada, potong
        # di batas kata; bila tidak layak, hilangkan baris ke-3.
        for pick in reversed(cands):
            if len(pick.strip()) <= 24:
                third = pick.strip()
                break
        if third is None and cands:
            third = _fit_phrase(cands[-1], 24)
        if third is None:
            pick = (emphasis or [obj])[-1]
            third = _fit_phrase(pick, 24)
        if third and not third.endswith("."):
            third += "."
    else:
        key = build_key(text, emphasis)
        words = _first_content_words(key, 3)
        third = (" ".join(words) + "?") if words else None
        if third:
            third = _fit_phrase(third, 24) or third
    if third:
        norm = third.lower().strip("?. ")
        if norm != core.lower():
            lines.append({"t": third, **({"accent": third} if "?" in third
                                          or third.endswith(".") else {})})
    return lines[:3]


def build_key(text, emphasis):
    """Kalimat kunci: kalimat yang paling banyak memuat kata emphasis;
    bila terlalu panjang dipotong di batas kata (maks ~90 karakter)."""
    sentences = [s.strip() for s in
                 re.split(r"(?<=[.!?])\s+", (text or "").strip()) if s.strip()]
    if not sentences:
        return text or ""
    em_words = set()
    for em in emphasis or []:
        em_words.update(w.lower().strip(".,;:!?—\"'")
                        for w in em.split())
    def _score(s):
        low = s.lower()
        return sum(1 for w in em_words if w and w in low)
    best = max(sentences, key=_score)
    if len(best) > 90:
        cut = best[:90].rsplit(" ", 1)[0]
        return cut + "…"
    return best


# --- 6 pertanyaan per adegan (§4.2) -----------------------------------------
# Setiap adegan WAJIB menjawab: apa yang dijelaskan? apa yang dilihat
# penonton? objek utama? perubahan visual? hubungan dengan narasi?
# transisi berikutnya?
_CHANGE_TEMPLATES = {
    "fullscreen": "ilustrasi memenuhi layar; objek besar + aliran/partikel bergerak terus mengikuti frame",
    "split": "dua panel dibandingkan berdampingan; sisi kedua terungkap mengikuti narasi",
    "closeup": "kamera mendekat ke objek; label penjelas muncul mengikuti narasi",
    "wide": "kata raksasa sebagai elemen desain; lanskap bawah tetap hidup",
    "papercut": "lapis kertas bertumpuk memberi kedalaman; Benih cutout di lapisan depan",
    "floating": "objek melayang naik-turun mengikuti frame; bayangan lembut bergerak",
    "kinetic": "kata/angka membesar berurutan mengikuti narasi",
    "environmental": "lingkungan sebagai latar bercerita; objek kecil bergerak di dalamnya",
    "scale": "objek pembanding muncul berurutan dari besar ke kecil, proporsional",
    "timeline": "peristiwa terungkap berurutan sepanjang garis waktu",
    "before-after": "keadaan sebelum berubah menjadi sesudah, dihubungkan panah transformasi",
    "process": "langkah muncul berurutan, dihubungkan panah alur",
    "interaction": "Benih menunjuk/mengamati objek; garis pandang putus-putus tumbuh",
    "metaphor": "metafora visual menyeimbangkan dua sisi",
    "diagram": "elemen diagram tergambar bertahap mengikuti beat audio",
    "cutaway": "jendela zoom memperlihatkan bagian dalam objek",
    "card": "elemen kartu muncul bertahap mengikuti beat audio",
}
_NARRATION_LINK = {
    "HOOK": "membuka rasa penasaran yang dijawab di bagian berikut",
    "SETUP": "memperkenalkan fenomena yang dijelaskan di bagian Explanation",
    "EXPLANATION": "menjelaskan mekanisme inti yang menjawab pertanyaan judul",
    "DEEPER_INSIGHT": "memberi bukti/fakta tambahan yang memperkuat penjelasan",
    "CONCLUSION": "mengikat penjelasan dan menjawab pertanyaan judul",
    "CLOSING": "menutup dengan payoff + ajakan partisipatif untuk penonton",
}
_TRANSITION_MEANING = {
    "cut": "potongan tegas — ide baru dimulai",
    "wipe": "reveal masuk dari kiri",
    "overlap": "kartu lama memudar sementara yang baru ter-reveal — tanpa layar kosong",
    "morph": "objek yang sama berubah bentuk melintasi cut",
    "expand": "adegan membuka dari tengah",
    "character": "Benih berpindah posisi melintasi cut",
    "flash": "kilatan singkat menandai pergantian",
}


def build_purpose(shot, section, composition, visual_desc, obj,
                  motion, next_obj):
    """Enam jawaban §4.2 untuk satu shot. `next_obj` = objek utama shot
    berikut (None bila ini shot terakhir)."""
    text = shot.get("text", "")
    key = build_key(text, shot.get("emphasis", []))
    change = _CHANGE_TEMPLATES.get(
        composition, "elemen visual berubah mengikuti narasi")
    cam = (motion or {}).get("camera", "dolly")
    tr = (motion or {}).get("transition", "cut")
    if next_obj:
        nxt = ("%s ke shot berikut (%s) — %s"
               % (tr, next_obj,
                  _TRANSITION_MEANING.get(tr, "pergantian adegan")))
    else:
        nxt = "video berakhir setelah shot ini"
    return {
        "explains": key,
        "shows": "%s: %s" % (composition, visual_desc),
        "main_object": obj,
        "visual_change": "%s (kamera %s, transisi %s)"
                         % (change, cam, tr),
        "narration_link": _NARRATION_LINK.get(
            section, "mendukung narasi pada bagian ini"),
        "next_transition": nxt,
    }


# --- Pelajaran referensi (Lampiran A), sebagai anotasi -----------------------
def analyze_beats(shots_info):
    """shots_info: list dict {section, signals, text, shot}.
    Mengembalikan anotasi beats — bukan gate: yang tidak bisa
    dihitung dari teks dicatat sebagai catatan untuk scriptgen/Fase 5.
    """
    progression = []
    for info in shots_info:
        progression.append({
            "shot": info["shot"],
            "section": info["section"],
            "escalation": _NARRATION_LINK.get(info["section"], ""),
        })
    emotional = None
    for info in shots_info:
        sig = set(info.get("signals", []))
        if sig & {"wonder", "lightness", "payoff"}:
            emotional = {"shot": info["shot"],
                         "section": info["section"],
                         "signals": sorted(sig & {"wonder", "lightness",
                                                  "payoff"})}
            break
    if emotional is None and shots_info:
        emotional = {"shot": shots_info[-1]["shot"],
                     "section": shots_info[-1]["section"],
                     "signals": [],
                     "note": "tidak ada sinyal emosi eksplisit; "
                             "momen emosional memakai shot penutup"}
    separator = None
    for info in shots_info:
        if info["section"] in ("CONCLUSION", "CLOSING"):
            for sent in re.split(r"(?<=[.!?])\s+", info["text"]):
                low = sent.lower()
                if ("bukan karena" in low or "bukanlah" in low
                        or low.strip().startswith("bukan")):
                    separator = {"shot": info["shot"], "sentence": sent.strip()}
                    break
        if separator:
            break
    if separator is None:
        separator = {"shot": None,
                     "note": "tidak ada kalimat pemisah fiksi-fakta "
                             "eksplisit — tambahkan satu kalimat penegas "
                             "di Conclusion/Closing (scriptgen/Fase 5)"}
    cta = None
    for info in reversed(shots_info):
        if info["section"] == "CLOSING":
            low = info["text"].lower()
            if ("coba" in low or "menurutmu" in low or "kamu" in low
                    or "?" in info["text"] or "lihat" in low):
                cta = {"shot": info["shot"],
                       "text": info["text"].strip()}
            else:
                cta = {"shot": info["shot"],
                       "note": "Closing belum berisi ajakan partisipatif "
                               "— tambahkan 1 pertanyaan pilihan untuk "
                               "penonton (scriptgen/Fase 5)"}
            break
    return {
        "progression": progression,
        "emotional_beat": emotional,
        "fiction_fact_separator": separator,
        "participatory_cta": cta,
    }
