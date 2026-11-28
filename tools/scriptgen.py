#!/usr/bin/env python3
"""Script Generation — "GIMANA SIH?" (Fase 5, §11.3 + §7).

Naskah dari judul + fakta (fakta.json + brief.json) — struktur 5-6
bagian dinamis (§4.1) dengan anggaran kata per bagian (§6.2 audit):
HOOK 10-12, SETUP 15, EXPLANATION 45, DEEPER INSIGHT 25,
CONCLUSION 18, CLOSING 12-15 kata; total target 100-125 kata
(45-55 detik @2,6 kata/detik). Aturan yang ditegakkan:

  - hook di 3 detik pertama: kalimat pertama hook (pertanyaan judul)
    <= 8 kata, supaya pertanyaannya mendarat sebelum detik ke-3;
  - maks 2-3 fakta per video; satu gejala = satu fakta (satu shot
    penjelasan mengikat SATU klaim terverifikasi);
  - CONCLUSION TIDAK BOLEH kosong — shot kesimpulan selalu ada dan
    menjawab pertanyaan judul (temuan Fase 2: conclusion sering kosong
    karena closing merangkap; di sini keduanya shot terpisah);
  - klaim NEGATIF (mitos) hanya dipakai sebagai pemisah fiksi-fakta di
    penutup, dan HANYA bila frasa larangan persisnya (turunan
    director.check_facts) tidak muncul di naskah — dicek lewat
    director.check_facts, bukan tebakan;
  - scale_items eksplisit dari riset (bila ada) ditempel ke shot yang
    butuh perbandingan skala; object_hint (bila ada) ditempel ke shot
    closeup — Director tidak pernah mengarang keduanya (temuan Fase 2);
  - Bahasa Indonesia natural, tidak kaku; teks asli dan teks TTS
    disimpan terpisah (tts_text via tools/tts_normalize.py).

Dua mode:
  --mode draft      draf otomatis dari klaim (deterministik; klaim di
                    findings HARUS diurutkan peneliti: F1 definisi,
                    F2 mekanisme utama, F3 pendukung, lalu klaim negatif
                    untuk penutup). Draf WAJIB ditinjau sebelum render.
  --mode from-text  naskah ditulis agen/manusia dalam format blok:
                      ## hook | question
                      Teks shot...
                      emphasis: kata, kunci
                      facts: F1
                      pause: 0.4
                    (baris emphasis/facts/pause/scale_items/object_hint
                    opsional per blok; blok dipisah baris kosong).
                    Mode ini yang dipakai bila draf terasa kaku.

Keluaran: naskah.json (+ naskah-tts.json bila --tts-out).
Skema naskah.json sama seperti pilot/langit-biru (shots[] berisi
shot/role/intent/text/emphasis/pause_after_s) + `facts` per shot
(jejak klaim yang dipakai) + `scale_items`/`object_hint` bila ada.

Pemakaian:
  python3 tools/scriptgen.py --fakta fakta.json --brief brief.json \\
      --mode draft --out naskah.json [--tts-out naskah-tts.json]
  python3 tools/scriptgen.py --fakta fakta.json --brief brief.json \\
      --mode from-text --text script.txt --out naskah.json
  python3 tools/scriptgen.py --fakta fakta.json --check naskah.json
      # hanya validasi naskah yang sudah ada

Stdlib saja (plus import tools/director.py untuk check_facts).
"""

import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from story_structure import (  # noqa: E402
    SECTIONS, SECTION_ORDER, TARGET_WORDS, count_words, section_for,
    split_clauses,
)
import director as _director  # noqa: E402  (check_facts generik)

# Anggaran draf (kata) — selaras §4.1; HOOK dilonggarkan 10 -> 12 karena
# hook 2 kalimat praktis selalu > 10 kata (temuan Fase 2 §6.3, belum
# diputuskan Ageel — Director tetap memberi peringatan di atas 10).
BUDGET = {"HOOK": 12, "SETUP": 15, "EXPLANATION": 45,
          "DEEPER_INSIGHT": 25, "CONCLUSION": 18, "CLOSING": 15}
ROLE_BUDGET = {"hook": "HOOK", "setup": "SETUP", "explain": "EXPLANATION",
               "insight": "DEEPER_INSIGHT", "conclusion": "CONCLUSION",
               "closing": "CLOSING"}

_INTENT_BY_ROLE = {
    "hook": "question", "setup": "mechanism", "explain": "mechanism",
    "insight": "concept", "conclusion": "concept", "closing": "concept",
}
_PAUSE_BY_ROLE = {"hook": 0.4, "setup": 0.3, "explain": 0.3,
                  "insight": 0.3, "conclusion": 0.4, "closing": 0.5}

_STOPWORDS = {
    "yang", "dan", "di", "ke", "dari", "untuk", "pada", "dalam",
    "adalah", "ini", "itu", "ada", "saat", "ketika", "lalu", "tapi",
    "jika", "kalau", "maka", "atau", "juga", "sudah", "belum", "akan",
    "bisa", "dapat", "dengan", "oleh", "sampai", "sebelum", "sesudah",
    "ternyata", "akhirnya", "makanya", "padahal", "justru", "karena",
    "sebuah", "para", "kita", "kami", "kamu", "sangat", "lebih",
}


def sentences(text):
    """Pecah teks jadi kalimat (penanda akhir kalimat dipertahankan)."""
    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", text.strip())]
    return [p for p in parts if p]


def trim_to_words(text, max_words):
    """Pangkas teks ke anggaran kata, di batas kalimat dulu, lalu klausa.

    Tidak pernah memotong di tengah kalimat bila ada kalimat yang muat;
    bila satu kalimat saja sudah melebihi anggaran, pangkas di batas
    klausa; bila klausa pertama pun melebihi, pangkas kata apa adanya
    (draf ditinjau manusia sebelum render).
    """
    if count_words(text) <= max_words:
        return text.strip()
    kept = []
    total = 0
    for s in sentences(text):
        w = count_words(s)
        if total + w <= max_words:
            kept.append(s)
            total += w
        else:
            break
    if kept:
        return " ".join(kept)
    # Satu kalimat pertama saja sudah melebihi anggaran: pangkas klausa.
    first = sentences(text)[0] if sentences(text) else text
    for cl in split_clauses(first):
        w = count_words(cl)
        if total + w <= max_words:
            kept.append(cl)
            total += w
        else:
            break
    if kept:
        out = " ".join(kept).rstrip(",;:")
        return out + "." if not out.endswith((".", "!", "?")) else out
    words = text.split()
    return " ".join(words[:max_words])


def first_clause(text):
    """Klausa pertama sebuah klaim (untuk hook/teaser)."""
    cls = split_clauses(text)
    return cls[0].strip() if cls else text.strip()


def pick_emphasis(text, keywords=None):
    """1-2 frasa penekanan yang BENAR-BENAR ada di teks shot.

    Prioritas: keywords riset (bila cocok sebagai substring) -> kata
    konten terpanjang di teks. Kembalikan [] bila tidak ada yang cocok.
    """
    found = []
    for kw in (keywords or []):
        kw = (kw or "").strip()
        if kw and kw.lower() in text.lower() and kw not in found:
            found.append(kw)
        if len(found) >= 2:
            return found
    words = [w.strip(".,;:!?\"'()") for w in text.split()]
    cands = sorted({w for w in words
                    if w.lower() not in _STOPWORDS and len(w) >= 4},
                   key=len, reverse=True)
    for w in cands:
        if w not in found:
            found.append(w)
        if len(found) >= 2:
            break
    return found[:2]


def _verified_claims(fakta):
    return [c for c in fakta.get("claims", [])
            if c.get("status") == "terverifikasi"]


def _negative_claims(fakta):
    return [c for c in fakta.get("claims", [])
            if c.get("status") in ("terverifikasi (negatif)", "mitos")]


def draft_script(title, fakta, brief, duration_target=50):
    """Draf naskah 6 shot dari klaim terverifikasi (urutan findings).

    Urutan klaim yang diharapkan dari riset: F1 definisi/fenomena,
    F2 mekanisme utama, F3 pendukung/bukti. Bila hanya ada 2 klaim
    terverifikasi, F2 dipecah dua shot (mekanisme + bukti/efek).
    """
    verified = _verified_claims(fakta)
    negative = _negative_claims(fakta)
    if len(verified) < 2:
        raise ValueError("butuh minimal 2 klaim terverifikasi untuk draf "
                         "(dapat %d)" % len(verified))
    f_def, f_mech = verified[0], verified[1]
    f_support = verified[2] if len(verified) > 2 else None

    # --- HOOK: pertanyaan judul + teaser satu kalimat (<=12 kata).
    # Teaser memakai keyword riset klaim mekanisme ("Jawabannya ada di
    # <keyword>.") — janji jawaban, bukan potongan kalimat yang
    # menggantung; fallback generik bila riset tanpa keyword.
    mech_kw = (f_mech.get("keywords") or [])
    if mech_kw:
        teaser = "Jawabannya ada di %s." % mech_kw[0].strip()
    else:
        teaser = "Jawabannya mengejutkan."
    hook_text = "%s %s" % (title.strip(), teaser)
    hook_text = trim_to_words(hook_text, BUDGET["HOOK"])

    # --- SETUP: definisi/fenomena (F1), <=15 kata.
    setup_text = trim_to_words(f_def["claim"], BUDGET["SETUP"])

    # --- EXPLANATION: mekanisme utama (F2), <=22 kata per shot.
    # Bila klaim mekanisme punya klausa hasil ("sehingga ..."), klausa
    # itu disimpan untuk CONCLUSION supaya kesimpulan tidak mengulang
    # penjelasan kata per kata.
    mech_clauses = split_clauses(f_mech["claim"])
    result_idx = next(
        (i for i, cl in enumerate(mech_clauses)
         if re.search(r"\b(sehingga|maka|akibatnya|hasilnya|ujungnya)\b",
                      cl.lower())),
        None)
    if result_idx is not None:
        mech_core = " ".join(cl for i, cl in enumerate(mech_clauses)
                             if i != result_idx)
        result_clause = re.sub(
            r"^(sehingga|maka|akibatnya|hasilnya|ujungnya)\b\s*",
            "", mech_clauses[result_idx].strip(), flags=re.I)
    else:
        mech_core = f_mech["claim"]
        result_clause = None
    mech_sent = sentences(mech_core)
    explain_text = trim_to_words(mech_core, 22)
    if f_support is not None:
        insight_text = trim_to_words(f_support["claim"], BUDGET["DEEPER_INSIGHT"])
        insight_facts = [f_support["id"]]
    elif len(mech_sent) > 1:
        # F2 dipecah: kalimat pertama -> explain, sisanya -> insight.
        insight_text = trim_to_words(" ".join(mech_sent[1:]),
                                     BUDGET["DEEPER_INSIGHT"])
        insight_facts = [f_mech["id"]]
    else:
        insight_text = trim_to_words(
            "Akibatnya, " + first_clause(f_mech["claim"]).lower(),
            BUDGET["DEEPER_INSIGHT"])
        insight_facts = [f_mech["id"]]

    # --- CONCLUSION: jawaban atas judul (<=18 kata). Diutamakan klausa
    # hasil mekanisme ("sehingga ...") bila ada — itu jawaban yang
    # mengikat; bila tidak ada, kalimat pertama klaim mekanisme.
    if result_clause:
        concl_core = trim_to_words(result_clause, BUDGET["CONCLUSION"] - 1)
    else:
        concl_core = trim_to_words(mech_sent[0], BUDGET["CONCLUSION"] - 1)
    concl_core = concl_core[0].lower() + concl_core[1:] if concl_core else concl_core
    conclusion_text = "Jadi, " + concl_core
    if not conclusion_text.endswith((".", "!", "?")):
        conclusion_text += "."

    # --- CLOSING: pemisah fiksi-fakta (bila ada klaim negatif) + CTA.
    closing_text = None
    if negative:
        neg = negative[0]
        myth = None
        m = re.search(r"'([^']{3,})'|\"([^\"]{3,})\"", neg["claim"])
        if m:
            myth = (m.group(1) or m.group(2)).strip()
        if myth:
            # Sebut mitos secara singkat: ambil bagian sesudah "karena"
            # ("Bukan karena X.") — frasa kutipan utuh (istilah larangan)
            # tidak dipakai, supaya lolos director.check_facts.
            short = myth
            parts = re.split(r"\s+karena\s+", short, maxsplit=1,
                             flags=re.I)
            if len(parts) == 2:
                short = parts[1]
            cand = "Bukan karena %s. Coba perhatikan di sekitarmu." % short
            closing_text = trim_to_words(cand, BUDGET["CLOSING"])
    if closing_text is None:
        closing_text = "Coba perhatikan di sekitarmu — kamu pasti menemukannya."

    shots = [
        {"role": "hook", "intent": "question", "text": hook_text,
         "facts": [f_mech["id"]]},
        {"role": "setup", "intent": "mechanism", "text": setup_text,
         "facts": [f_def["id"]]},
        {"role": "explain", "intent": "mechanism", "text": explain_text,
         "facts": [f_mech["id"]]},
        {"role": "insight", "intent": "concept", "text": insight_text,
         "facts": insight_facts},
        {"role": "conclusion", "intent": "concept", "text": conclusion_text,
         "facts": [f_mech["id"]]},
        {"role": "closing", "intent": "concept", "text": closing_text,
         "facts": ([negative[0]["id"]] if negative else [])},
    ]
    # Tempel scale_items / object_hint dari riset (bila ada di brief).
    scale_items = brief.get("scale_items") if isinstance(brief, dict) else None
    if scale_items:
        shots[2]["scale_items"] = scale_items
        # Ukuran/skala perbandingan ikut bila riset menyediakannya.
        if brief.get("scale_measure"):
            shots[2]["scale_measure"] = brief["scale_measure"]
        if brief.get("scale_mode"):
            shots[2]["scale_mode"] = brief["scale_mode"]
    object_hint = brief.get("object_hint") if isinstance(brief, dict) else None
    if object_hint:
        shots[2]["object_hint"] = object_hint

    out_shots = []
    for i, s in enumerate(shots, 1):
        claim = next((c for c in verified if c["id"] in s["facts"]),
                     None)
        kw = (claim or {}).get("keywords") or []
        if s["role"] == "closing" and negative:
            kw = (negative[0].get("keywords") or [])
        out_shots.append({
            "shot": i,
            "role": s["role"],
            "intent": s["intent"],
            "text": s["text"],
            "emphasis": pick_emphasis(s["text"], kw),
            "pause_after_s": _PAUSE_BY_ROLE[s["role"]],
            "facts": s["facts"],
            **({"scale_items": s["scale_items"]} if "scale_items" in s else {}),
            **({"scale_measure": s["scale_measure"]} if "scale_measure" in s else {}),
            **({"scale_mode": s["scale_mode"]} if "scale_mode" in s else {}),
            **({"object_hint": s["object_hint"]} if "object_hint" in s else {}),
        })
    total_words = sum(count_words(s["text"]) for s in out_shots)
    naskah = {
        "title": title,
        "language": "id",
        "total_words": total_words,
        "words_per_second": 2.6,
        "estimated_duration_s": round(total_words / 2.6, 1),
        "shots": out_shots,
    }
    # Validasi draf sendiri: bila penutup menyebut istilah larangan,
    # ganti penutup dengan CTA generik (tanpa menyebut mitos).
    errors, warnings = validate_script(naskah, fakta, brief)
    if any("larangan-mitos" in e for e in errors):
        out_shots[-1]["text"] = ("Coba perhatikan di sekitarmu — kamu "
                                 "pasti menemukannya.")
        out_shots[-1]["emphasis"] = pick_emphasis(out_shots[-1]["text"])
        out_shots[-1]["facts"] = []
        naskah["total_words"] = sum(count_words(s["text"])
                                    for s in out_shots)
        naskah["estimated_duration_s"] = round(naskah["total_words"] / 2.6, 1)
        errors, warnings = validate_script(naskah, fakta, brief)
    naskah["_draft_warnings"] = warnings
    return naskah, errors, warnings


def parse_script_text(text):
    """Format blok --from-text -> daftar shot (dict mentah).

    Blok diawali `## <role> | <intent>` lalu baris teks; baris
    `emphasis: ...`, `facts: ...`, `pause: ...`, `scale_items: ...`,
    `object_hint: ...` opsional di dalam blok.
    """
    shots = []
    cur = None
    for raw in text.splitlines():
        line = raw.strip()
        if line.startswith("##"):
            if cur:
                shots.append(cur)
            head = line[2:].strip()
            role, _, intent = head.partition("|")
            cur = {"role": role.strip().lower(),
                   "intent": (intent.strip().lower()
                              or _INTENT_BY_ROLE.get(role.strip().lower(),
                                                     "concept")),
                   "text_lines": []}
            continue
        if cur is None:
            if line:
                raise ValueError("baris di luar blok ##: %r" % line)
            continue
        if not line:
            continue
        low = line.lower()
        if low.startswith("emphasis:"):
            cur["emphasis"] = [e.strip() for e in
                               line.split(":", 1)[1].split(",") if e.strip()]
        elif low.startswith("facts:"):
            cur["facts"] = [f.strip() for f in
                            line.split(":", 1)[1].split(",") if f.strip()]
        elif low.startswith("pause:"):
            cur["pause_after_s"] = float(line.split(":", 1)[1].strip())
        elif low.startswith("scale_items:"):
            # Format: Label=nilai[:kind], ... — kind opsional, dari
            # daftar kind visualizer (plane/elephant/benih/gauge) atau
            # label apa pun (panel generik). Bila kind kosong, Director
            # menebak dari kata benda umum di label.
            items = []
            for part in line.split(":", 1)[1].split(","):
                label, _, size = part.strip().partition("=")
                if label.strip():
                    val, _, kind = (size or "1").strip().partition(":")
                    item = {"label": label.strip(),
                            "size": float(val or 1)}
                    if kind.strip():
                        item["kind"] = kind.strip()
                    items.append(item)
            cur["scale_items"] = items
        elif low.startswith("scale_measure:"):
            cur["scale_measure"] = line.split(":", 1)[1].strip()
        elif low.startswith("scale_mode:"):
            cur["scale_mode"] = line.split(":", 1)[1].strip().lower()
        elif low.startswith("object_hint:"):
            cur["object_hint"] = line.split(":", 1)[1].strip()
        else:
            cur["text_lines"].append(line)
    if cur:
        shots.append(cur)
    out = []
    for i, s in enumerate(shots, 1):
        if not s.get("text_lines"):
            raise ValueError("blok ## %s tanpa teks" % s["role"])
        text = " ".join(s["text_lines"])
        out.append({
            "shot": i,
            "role": s["role"],
            "intent": s["intent"],
            "text": text,
            "emphasis": s.get("emphasis") or pick_emphasis(text),
            "pause_after_s": s.get("pause_after_s",
                                   _PAUSE_BY_ROLE.get(s["role"], 0.3)),
            "facts": s.get("facts", []),
            **({"scale_items": s["scale_items"]} if "scale_items" in s else {}),
            **({"scale_measure": s["scale_measure"]} if "scale_measure" in s else {}),
            **({"scale_mode": s["scale_mode"]} if "scale_mode" in s else {}),
            **({"object_hint": s["object_hint"]} if "object_hint" in s else {}),
        })
    return out


def validate_script(naskah, fakta, brief=None):
    """Validasi naskah. Kembalikan (errors, warnings).

    Error (fatal): conclusion kosong/tidak ada; istilah larangan mitos
    di naskah (via director.check_facts); total kata jauh di luar
    target (< 60 atau > 140); shot tanpa teks.
    Warning: total di luar target 100-125 kata; anggaran per bagian;
    hook tidak memuat pertanyaan di 3 detik pertama; shot penjelasan
    tanpa fakta terikat.
    """
    errors, warnings = [], []
    shots = naskah.get("shots", [])
    if not shots:
        return ["naskah tanpa shot"], warnings
    for s in shots:
        if not (s.get("text") or "").strip():
            errors.append("shot %s (%s) tanpa teks"
                          % (s.get("shot"), s.get("role")))
    total = sum(count_words(s.get("text", "")) for s in shots)
    if total < 60 or total > 140:
        errors.append("total %d kata di luar rentang 60-140 kata "
                      "(target 100-125 kata, 45-55 dtk)" % total)
    elif total < TARGET_WORDS[0] or total > TARGET_WORDS[1]:
        warnings.append("total %d kata di luar target %d-%d kata "
                        "(video ~%.0f dtk, bukan 45-55 dtk)"
                        % (total, TARGET_WORDS[0], TARGET_WORDS[1],
                           total / 2.6))
    # Bagian cerita + anggaran (peringatan, bukan fatal — seperti Director).
    section_words = {}
    for i, s in enumerate(shots):
        sec = section_for(s.get("role", ""), i, len(shots),
                          s.get("intent", ""))
        section_words[sec] = section_words.get(sec, 0) + count_words(
            s.get("text", ""))
    for sec, w in sorted(section_words.items()):
        if w > SECTIONS[sec][1]:
            warnings.append("bagian %s: %d kata > anggaran %d kata"
                            % (sec, w, SECTIONS[sec][1]))
    # CONCLUSION wajib ada dan tidak kosong (temuan Fase 2).
    concl = [s for i, s in enumerate(shots)
             if section_for(s.get("role", ""), i, len(shots),
                            s.get("intent", "")) == "CONCLUSION"]
    if not concl:
        errors.append("CONCLUSION kosong — naskah tidak menjawab pertanyaan "
                      "judul (tambahkan shot kesimpulan terpisah dari "
                      "closing)")
    elif not any((s.get("text") or "").strip() for s in concl):
        errors.append("shot CONCLUSION ada tapi teksnya kosong")
    # Hook di 3 detik pertama: kalimat pertama <= 8 kata.
    hook = shots[0]
    first_sent = sentences(hook.get("text", ""))[0] if sentences(
        hook.get("text", "")) else ""
    if count_words(first_sent) > 8:
        warnings.append("kalimat pertama hook %d kata (> 8) — pertanyaan "
                        "mungkin mendarat setelah detik ke-3"
                        % count_words(first_sent))
    if "?" not in hook.get("text", ""):
        warnings.append("hook tanpa tanda tanya — pertimbangkan pertanyaan "
                        "langsung di 3 detik pertama")
    # Fakta per shot penjelasan.
    verified_ids = {c["id"] for c in _verified_claims(fakta)}
    for i, s in enumerate(shots):
        sec = section_for(s.get("role", ""), i, len(shots),
                          s.get("intent", ""))
        if sec in ("EXPLANATION", "DEEPER_INSIGHT"):
            if not (set(s.get("facts", [])) & verified_ids):
                warnings.append("shot %d (%s) tidak mengikat fakta "
                                "terverifikasi — risiko mengarang"
                                % (s.get("shot"), s.get("role")))
    # Anti-halusinasi Director (istilah larangan mitos + angka).
    if fakta:
        for chk in _director.check_facts(naskah, fakta):
            if chk["id"] == "larangan-mitos" and not chk["ok"]:
                errors.append("larangan-mitos: " + chk["note"])
    return errors, warnings


def build_naskah(title, shots, words_per_second=2.6):
    total = sum(count_words(s["text"]) for s in shots)
    return {
        "title": title,
        "language": "id",
        "total_words": total,
        "words_per_second": words_per_second,
        "estimated_duration_s": round(total / words_per_second, 1),
        "shots": shots,
    }


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--fakta", required=True, help="fakta.json")
    ap.add_argument("--brief", required=True, help="brief.json")
    ap.add_argument("--mode", choices=["draft", "from-text"],
                    default="draft")
    ap.add_argument("--text", default=None,
                    help="file naskah blok (mode from-text)")
    ap.add_argument("--out", default=None, help="naskah.json keluaran")
    ap.add_argument("--tts-out", default=None,
                    help="tulis juga naskah-tts.json (teks TTS ternormalisasi)")
    ap.add_argument("--check", default=None,
                    help="validasi naskah.json yang sudah ada, tanpa generate")
    ap.add_argument("--duration-target", type=int, default=50)
    args = ap.parse_args(argv)

    with open(args.fakta, encoding="utf-8") as f:
        fakta = json.load(f)
    with open(args.brief, encoding="utf-8") as f:
        brief = json.load(f)
    title = brief.get("title", "")

    if args.check:
        with open(args.check, encoding="utf-8") as f:
            naskah = json.load(f)
        errors, warnings = validate_script(naskah, fakta, brief)
        for w in warnings:
            print("  PERINGATAN: " + w)
        if errors:
            print("NASKAH TIDAK LOLOS:")
            for e in errors:
                print("  ERROR: " + e)
            return 1
        print("naskah lolos: %d kata, %d shot"
              % (naskah.get("total_words", 0), len(naskah.get("shots", []))))
        return 0

    if args.mode == "draft":
        try:
            naskah, errors, warnings = draft_script(
                title, fakta, brief, args.duration_target)
        except ValueError as e:
            print("ERROR: " + str(e), file=sys.stderr)
            return 1
    else:
        if not args.text or not os.path.isfile(args.text):
            print("ERROR: mode from-text butuh --text file naskah blok",
                  file=sys.stderr)
            return 1
        with open(args.text, encoding="utf-8") as f:
            raw = f.read()
        try:
            shots = parse_script_text(raw)
        except ValueError as e:
            print("ERROR: " + str(e), file=sys.stderr)
            return 1
        naskah = build_naskah(title, shots)
        errors, warnings = validate_script(naskah, fakta, brief)
    for w in warnings:
        print("  PERINGATAN: " + w)
    if errors:
        print("NASKAH TIDAK LOLOS:")
        for e in errors:
            print("  ERROR: " + e)
        return 1
    out = args.out or "naskah.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump(naskah, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("naskah: %d kata (~%.1f dtk), %d shot -> %s"
          % (naskah["total_words"], naskah["estimated_duration_s"],
             len(naskah["shots"]), out))
    for s in naskah["shots"]:
        print("  shot %d %-11s %2d kata  %s"
              % (s["shot"], s["role"], count_words(s["text"]),
                 s["text"][:80]))
    if args.tts_out:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        from tts_normalize import normalize_naskah  # noqa: E402
        tts_doc = normalize_naskah(naskah)
        with open(args.tts_out, "w", encoding="utf-8") as f:
            json.dump(tts_doc, f, ensure_ascii=False, indent=2)
            f.write("\n")
        n_rep = len(tts_doc.get("tts_normalization", {})
                    .get("replacements", []))
        print("  tts: %d penggantian normalisasi -> %s" % (n_rep, args.tts_out))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
