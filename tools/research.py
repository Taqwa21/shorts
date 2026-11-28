#!/usr/bin/env python3
"""Title Analysis + riset/validasi fakta — "GIMANA SIH?" (Fase 5, §11.1-2).

Dua tanggung jawab, tanpa topik hardcode:

1. TITLE ANALYSIS (`analyze_title`) — menilai apakah sebuah judul cukup
   jelas untuk diproses. Judul yang ambigu (kata ganti tanpa rujukan,
   tanpa kata konten, bukan pertanyaan dan bukan topik yang jelas)
   DITOLAK dengan pesan klarifikasi — pipeline tidak boleh mengarang
   cerita dari judul yang tidak jelas ("Kenapa Itu Begitu?").

2. RISET FAKTA — riset web-nya dilakukan AGEN/HOST (browser.search /
   browser.open) karena CLI repo tidak punya akses web; modul ini
   menerima hasil riset itu sebagai `findings.json`, memvalidasi
   strukturnya, dan menulis `fakta.json` + `brief.json` yang dipakai
   Director. Setiap klaim wajib punya sumber (id + URL + tanggal akses)
   dan status. Klaim NEGATIF (mitos / penjelasan yang SALAH) dipakai
   untuk menurunkan istilah larangan — pola yang sama seperti
   `director.check_facts`: token ber-hubung, string ber-tanda kutip,
   kata setelah "Mitos". Fakta tanpa sumber = peringatan keras, bukan
   diam-diam diterima.

Skema findings.json (diisi agen/human setelah riset web):
  {
    "title": "Kenapa ...?",
    "episode": 3,                       // opsional
    "category": "SAINS",               // opsional, default SAINS
    "angle": "Sudut cerita ...",       // opsional
    "target_duration_s": 50,           // opsional, default 50
    "scale_items": [{"label": "...", "size": 1.0}, ...],  // opsional,
          // HANYA bila riset memberi ukuran relatif yang bisa diverifikasi;
          // dipakai scriptgen untuk shot scale (temuan Fase 2).
    "scale_measure": "BERAT",   // opsional, label ukuran (default UKURAN)
    "scale_mode": "weight",     // opsional, 'linear' | 'weight'
          // ('weight' = akar pangkat tiga, untuk perbandingan berat)
    "object_hint": "airfoil",          // opsional, nama objek engine yang
          // sudah diverifikasi riset (escape hatch Fase 2); kosong = tidak ada.
    "sources": [{"id": "cleveland-yawn",
                 "url": "https://...",
                 "title": "...", "accessed": "2026-11-28"}],
    "claims": [{"id": "F1",
                "claim": "Kalimat fakta ...",
                "source": "cleveland-yawn",
                "status": "terverifikasi",       // atau "terverifikasi (negatif)"
                "keywords": ["pendinginan otak"] // opsional, untuk emphasis
               }, ...]
  }

Status klaim yang diterima: "terverifikasi", "terverifikasi (negatif)",
"diragukan", "mitos". Hanya "terverifikasi" yang boleh dipakai sebagai
penjelasan; "mitos"/"terverifikasi (negatif)" HANYA boleh muncul sebagai
pemisah fiksi-fakta di penutup; "diragukan" tidak boleh dipakai sama
sekali di naskah (dicatat di laporan riset).

Pemakaian:
  python3 tools/research.py --title "Kenapa ...?" --template
      # cetak template findings.json kosong untuk diisi setelah riset web
  python3 tools/research.py --title "Kenapa ...?" --findings findings.json \\
      --out-dir work/<slug> [--episode 3]
      # validasi + tulis fakta.json + brief.json + research-report.md
  python3 tools/research.py --title "Kenapa Itu Begitu?" --check
      # hanya analisis judul (keluar 2 bila ambigu)

Stdlib saja. Tidak ada akses jaringan, tidak ada API key.
"""

import argparse
import json
import os
import re
import sys
from datetime import date

# --- Analisis judul (generik, tanpa topik) ----------------------------------
QUESTION_WORDS = ("kenapa", "mengapa", "bagaimana", "gimana", "apa",
                  "kok bisa", "kenapa sih")
# Kata ganti / penunjuk tanpa rujukan — subjek yang tidak bisa diceritakan.
DANGLING = ("itu", "ini", "tersebut", "begitu", "dia", "mereka",
            "hal itu", "hal ini", "seperti itu", "kayak gitu")
STOPWORDS = {
    "kenapa", "mengapa", "bagaimana", "gimana", "apa", "kok", "bisa",
    "sih", "saja", "aja", "yang", "di", "ke", "dari", "dan", "atau",
    "kalau", "jika", "saat", "ketika", "itu", "ini", "tersebut",
    "begitu", "sangat", "banget", "padahal", "tapi", "tetapi", "kok",
    "adalah", "kita", "kamu", "sih",
}

VALID_STATUSES = ("terverifikasi", "terverifikasi (negatif)",
                  "diragukan", "mitos")


def slugify(title):
    """Judul -> slug aman file, generik."""
    s = title.lower()
    s = re.sub(r"[^a-z0-9\s-]", "", s)
    s = re.sub(r"\s+", "-", s.strip())
    s = re.sub(r"-+", "-", s).strip("-")
    return s or "tanpa-judul"


def content_words(title):
    """Kata konten judul (bukan kata tanya/stopword)."""
    toks = re.findall(r"[a-z]+", title.lower())
    return [t for t in toks if t not in STOPWORDS]


def analyze_title(title):
    """Nilai kejelasan judul. Kembalikan dict analisis.

    Ambigu bila salah satu benar:
      - judul kosong / hanya tanda baca;
      - tidak ada kata konten (>= 2 kata konten dibutuhkan untuk satu
        subjek + satu konteks, mis. "menguap" + "mengantuk");
      - subjeknya kata ganti/penunjuk tanpa rujukan ("itu", "begitu");
      - bukan pertanyaan (tanpa kata tanya / tanpa "?") DAN bukan
        pernyataan topik yang jelas (tanpa kata kerja / frasa topik).
    """
    t = (title or "").strip()
    reasons = []
    questions = []
    if not t:
        reasons.append("judul kosong")
        return _analysis(t, True, reasons, ["tulis judul pertanyaan, "
                                            "mis. 'Kenapa ...?'"])
    low = t.lower()
    words = content_words(t)
    has_question = ("?" in t or
                    any(w in low for w in QUESTION_WORDS))
    dangling = [d for d in DANGLING if re.search(r"\b" + re.escape(d) + r"\b", low)]
    if len(words) < 2:
        reasons.append("judul hanya punya %d kata konten (%s) — tidak ada "
                       "subjek + konteks yang jelas"
                       % (len(words), ", ".join(words) or "tidak ada"))
        questions.append("tentang APA tepatnya video ini? sebut subjeknya "
                         "(benda / fenomena / orang)")
    if dangling:
        reasons.append("subjek memakai kata penunjuk tanpa rujukan: %s"
                       % ", ".join("'%s'" % d for d in dangling))
        questions.append("apa yang dimaksud dengan '%s'? ganti dengan nama "
                         "bendanya / fenomenanya" % dangling[0])
    if not has_question:
        reasons.append("judul bukan pertanyaan (tanpa kata tanya / '?') dan "
                       "bukan pernyataan topik yang jelas")
        questions.append("ubah jadi pertanyaan 'Kenapa ...?' / 'Bagaimana "
                         "...?' atau tulis topiknya eksplisit")
    ambiguous = bool(reasons)
    if not ambiguous:
        questions.append("—")
    return _analysis(t, ambiguous, reasons, questions)


def _analysis(title, ambiguous, reasons, questions):
    return {
        "title": title,
        "slug": slugify(title),
        "ambiguous": ambiguous,
        "question_words_present": bool(
            re.search(r"\b(kenapa|mengapa|bagaimana|gimana|apa|kok bisa)\b",
                      title.lower())) or "?" in title,
        "content_words": content_words(title),
        "reasons": reasons,
        "clarifying_questions": questions,
        "verdict": ("AMBIGU — berhenti, minta klarifikasi (lihat "
                    "clarifying_questions)" if ambiguous else
                    "JELAS — bisa lanjut ke riset fakta"),
    }


# --- Istilah larangan dari klaim negatif (pola director.check_facts) --------
def forbidden_terms_from_negative(claims):
    """Turunkan istilah larangan dari klaim NEGATIF — bukan daftar hardcode.

    Pola yang sama seperti Director v2: token ber-hubung, string
    ber-tanda kutip, kata setelah "Mitos".
    """
    terms = set()
    for c in claims:
        if c.get("status") not in ("terverifikasi (negatif)", "mitos"):
            continue
        text = c.get("claim", "")
        for tok in re.findall(r"[A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)+", text):
            terms.add(tok.lower())
        for q in re.findall(r"'([^']{3,})'|\"([^\"]{3,})\"", text):
            terms.add((q[0] or q[1]).lower())
        m = re.search(r"[Mm]itos\s+['\"]?([^'\".,;]{3,})", text)
        if m:
            terms.add(m.group(1).strip().lower())
    return sorted(terms)


# --- Validasi findings -> fakta.json + brief.json ----------------------------
def validate_findings(findings, title):
    """Validasi struktur findings. Kembalikan (errors, warnings, info)."""
    errors, warnings, info = [], [], {}
    if not isinstance(findings, dict):
        return ["findings.json bukan objek JSON"], warnings, info
    sources = findings.get("sources") or []
    claims = findings.get("claims") or []
    src_ids = set()
    for s in sources:
        if not isinstance(s, dict) or not s.get("id"):
            errors.append("sumber tanpa id: %r" % (s,))
            continue
        src_ids.add(s["id"])
        if not s.get("url"):
            warnings.append("sumber '%s' tanpa URL — tidak bisa diverifikasi "
                            "ulang" % s["id"])
        if not s.get("accessed"):
            warnings.append("sumber '%s' tanpa tanggal akses" % s["id"])
    if not sources:
        errors.append("tidak ada sumber sama sekali — riset belum dilakukan")
    if not claims:
        errors.append("tidak ada klaim sama sekali — riset belum dilakukan")
    verified = 0
    for c in claims:
        if not isinstance(c, dict) or not c.get("id") or not c.get("claim"):
            errors.append("klaim tanpa id/teks: %r" % (c,))
            continue
        st = c.get("status", "")
        if st not in VALID_STATUSES:
            errors.append("klaim %s: status '%s' tidak dikenal (harus salah "
                          "satu: %s)" % (c["id"], st, ", ".join(VALID_STATUSES)))
            continue
        if st == "terverifikasi":
            verified += 1
        if st in ("diragukan", "mitos"):
            warnings.append("klaim %s (%s) TIDAK BOLEH dipakai sebagai "
                            "penjelasan di naskah" % (c["id"], st))
        if c.get("source") and c["source"] not in src_ids:
            errors.append("klaim %s merujuk sumber '%s' yang tidak ada di "
                          "daftar sources" % (c["id"], c["source"]))
        if not c.get("source"):
            warnings.append("klaim %s tanpa sumber" % c["id"])
    if claims and verified < 2:
        errors.append("hanya %d klaim terverifikasi — butuh minimal 2 untuk "
                      "satu video (satu gejala = satu fakta, §4.1)" % verified)
    if verified > 3:
        warnings.append("%d klaim terverifikasi — video hanya memakai maks "
                        "2-3 fakta (audit §6.2); pilih yang paling relevan, "
                        "sisanya jadi cadangan" % verified)
    info = {
        "sources": len(sources),
        "claims": len(claims),
        "verified": verified,
        "negative": sum(1 for c in claims
                        if c.get("status") in ("terverifikasi (negatif)",
                                               "mitos")),
        "doubtful": sum(1 for c in claims
                        if c.get("status") == "diragukan"),
        "forbidden_terms": forbidden_terms_from_negative(claims),
    }
    return errors, warnings, info


def build_fakta(findings):
    """findings -> fakta.json (skema yang dipakai Director)."""
    claims = []
    for c in findings.get("claims", []):
        item = {"id": c["id"], "claim": c["claim"],
                "source": c.get("source", ""),
                "status": c.get("status", "")}
        # Teruskan keywords riset (dipakai scriptgen untuk emphasis +
        # teaser hook); Director mengabaikan field tambahan ini.
        if c.get("keywords"):
            item["keywords"] = c["keywords"]
        claims.append(item)
    return {"claims": claims}


def build_brief(findings, title, episode=None, category=None,
                duration_target=50):
    """findings -> brief.json (skema yang dipakai Director)."""
    brief = {
        "title": title,
        "slug": slugify(title),
        "episode": (episode if episode is not None
                    else findings.get("episode", 1)),
        "category": category or findings.get("category", "SAINS"),
        "angle": findings.get("angle", ""),
        "audience": findings.get("audience",
                                 "Penonton awam, Bahasa Indonesia"),
        "mode": "Mode 2 FULL AUTONOMOUS",
        "target_duration_s": findings.get("target_duration_s",
                                          duration_target),
        "words_per_second": 2.6,
        "visual_identity": ("Kertas Editorial 2D flat, Alt 1 utama; "
                            "Benih cameo maks 3"),
        "sources": findings.get("sources", []),
    }
    # Teruskan ke scriptgen bila riset menyediakannya (temuan Fase 2:
    # scale butuh scale_items eksplisit; object_hint escape hatch).
    if findings.get("scale_items"):
        brief["scale_items"] = findings["scale_items"]
    if findings.get("scale_measure"):
        brief["scale_measure"] = findings["scale_measure"]
    if findings.get("scale_mode"):
        brief["scale_mode"] = findings["scale_mode"]
    if findings.get("object_hint"):
        brief["object_hint"] = findings["object_hint"]
    return brief


FINDINGS_TEMPLATE = {
    "title": "Kenapa ...?",
    "episode": 3,
    "category": "SAINS",
    "angle": "Sudut cerita: ...",
    "target_duration_s": 50,
    "sources": [{"id": "sumber-1",
                 "url": "https://...",
                 "title": "Judul sumber",
                 "accessed": "2026-11-28"}],
    "claims": [
        {"id": "F1", "claim": "Kalimat fakta ...",
         "source": "sumber-1", "status": "terverifikasi",
         "keywords": ["kata kunci"]},
        {"id": "F2", "claim": "Mitos '...' adalah SALAH — jangan dipakai.",
         "source": "sumber-1", "status": "terverifikasi (negatif)"},
    ],
}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--title", required=True, help="judul video")
    ap.add_argument("--findings", default=None,
                    help="findings.json hasil riset web (agen/human)")
    ap.add_argument("--out-dir", default=None,
                    help="folder keluaran fakta.json + brief.json")
    ap.add_argument("--episode", type=int, default=None)
    ap.add_argument("--category", default=None)
    ap.add_argument("--duration-target", type=int, default=50)
    ap.add_argument("--template", action="store_true",
                    help="cetak template findings.json kosong lalu keluar")
    ap.add_argument("--check", action="store_true",
                    help="hanya analisis judul, tanpa riset")
    args = ap.parse_args(argv)

    analysis = analyze_title(args.title)
    print("analisis judul: %s" % analysis["verdict"])
    print("  slug: %s | kata konten: %s"
          % (analysis["slug"], ", ".join(analysis["content_words"])))
    for r in analysis["reasons"]:
        print("  ALASAN: " + r)
    for q in analysis["clarifying_questions"]:
        if q != "—":
            print("  KLARIFIKASI: " + q)
    if analysis["ambiguous"]:
        print("\nBERHENTI: judul ambigu — pipeline tidak mengarang cerita "
              "dari judul yang tidak jelas. Perbaiki judulnya, lalu jalankan "
              "lagi.")
        return 2
    if args.template:
        print(json.dumps(FINDINGS_TEMPLATE, ensure_ascii=False, indent=2))
        return 0
    if args.check:
        return 0
    if not args.findings:
        print("\nRISET BELUM ADA: pipeline butuh findings.json hasil riset "
              "web (browser.search/browser.open oleh agen) sebelum lanjut.")
        print("  1) Riset judul ini dari sumber tepercaya, catat klaim + "
              "sumber + tanggal akses.")
        print("  2) Isi template findings.json:")
        print("       python3 tools/research.py --title %r --template"
              % args.title)
        print("  3) Jalankan lagi dengan --findings findings.json")
        return 3
    if not os.path.isfile(args.findings):
        print("ERROR: findings tidak ditemukan: %r" % args.findings,
              file=sys.stderr)
        return 1
    with open(args.findings, encoding="utf-8") as f:
        findings = json.load(f)
    errors, warnings, info = validate_findings(findings, args.title)
    for w in warnings:
        print("  PERINGATAN: " + w)
    if errors:
        print("RISET TIDAK LOLOS:")
        for e in errors:
            print("  ERROR: " + e)
        return 1
    out_dir = args.out_dir or os.path.join("work", analysis["slug"])
    os.makedirs(out_dir, exist_ok=True)
    fakta = build_fakta(findings)
    brief = build_brief(findings, args.title, args.episode, args.category,
                        args.duration_target)
    with open(os.path.join(out_dir, "fakta.json"), "w",
              encoding="utf-8") as f:
        json.dump(fakta, f, ensure_ascii=False, indent=2)
        f.write("\n")
    with open(os.path.join(out_dir, "brief.json"), "w",
              encoding="utf-8") as f:
        json.dump(brief, f, ensure_ascii=False, indent=2)
        f.write("\n")
    report = [
        "# Laporan Riset — %s" % args.title,
        "",
        "- Tanggal riset: %s" % date.today().isoformat(),
        "- Slug: `%s` | Episode: %s | Kategori: %s"
        % (brief["slug"], brief["episode"], brief["category"]),
        "- Sumber: %d | Klaim: %d (terverifikasi %d, negatif %d, "
        "diragukan %d)" % (info["sources"], info["claims"],
                           info["verified"], info["negative"],
                           info["doubtful"]),
        "- Istilah larangan (dari klaim negatif): %s"
        % (", ".join(info["forbidden_terms"]) or "—"),
        "",
        "## Sumber",
        "",
    ]
    for s in findings.get("sources", []):
        report.append("- `%s` — %s (%s, diakses %s)"
                      % (s["id"], s.get("title", ""),
                         s.get("url", ""), s.get("accessed", "?")))
    report += ["", "## Klaim", ""]
    for c in findings.get("claims", []):
        report.append("- **%s** [%s] (%s): %s"
                      % (c["id"], c.get("status", "?"),
                         c.get("source", "?"), c["claim"]))
    if warnings:
        report += ["", "## Peringatan", ""]
        report += ["- " + w for w in warnings]
    with open(os.path.join(out_dir, "research-report.md"), "w",
              encoding="utf-8") as f:
        f.write("\n".join(report) + "\n")
    print("riset lolos: %d sumber, %d klaim (%d terverifikasi, %d negatif)"
          % (info["sources"], info["claims"], info["verified"],
             info["negative"]))
    print("  fakta.json + brief.json + research-report.md -> %s" % out_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
