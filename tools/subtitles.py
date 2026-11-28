#!/usr/bin/env python3
"""Buat subtitle SRT Bahasa Indonesia dari words.json + phrases.json.

Usage:
  python3 tools/subtitles.py work/words.json work/phrases.json --out subtitles.srt
  python3 tools/subtitles.py work/words.json work/phrases.json --out subtitles.srt --max-chars 42 --max-lines 2 --min-dur 0.8

Aturan:
- Unit subtitle = satu frasa dari phrases.json. Kalau phrases kosong,
  kata-kata dari words.json digabung jadi frasa (pecah di tanda baca).
- Frasa panjang dipecah jadi maks `max-lines` baris x `max-chars` karakter
  per baris; pecah di spasi, jangan potong kata.
- Subtitle yang terlalu pendek (< min-dur detik) digabung dengan subtitle
  berikutnya bila masih muat dalam batas baris/karakter.
- Output SRT: nomor urut, timestamp HH:MM:SS,mmm, teks; timestamp naik
  dan tidak tumpang tindih.

Fungsi build_subtitles() / format_srt() bisa dipakai ulang dari kode lain:
  from subtitles import build_subtitles, format_srt
  subs = build_subtitles(phrases)   # phrases: list {"text","s","e"}
  open("subtitles.srt", "w").write(format_srt(subs))

Word-level (Fase 4, §9.3) — highlight kata per kata mengikuti narasi:
  words = align_words_to_script(whisper_words, naskah_text)
  wsubs = build_word_subtitles(words, phrases, shot_boundaries, emphasis)
  open("subtitles.ass", "w").write(format_ass(wsubs))
Teks diambil dari NASKAH (sumber benar), waktu dari kata Whisper —
Whisper base sering salah membaca angka Indonesia ('747' -> '7 .4 .7'),
jadi teks Whisper TIDAK PERNAH dipakai untuk subtitle (pola yang sama
dengan tools/align-phrases.py). Pemenggalan frasa menghormati batas
shot: tidak ada subtitle yang melewati batas shot (bug pilot #4).
"""
import argparse
import difflib
import json
import re
import sys


def format_timestamp(seconds):
    """Detik (float) -> 'HH:MM:SS,mmm' untuk SRT."""
    if seconds < 0:
        seconds = 0.0
    total_ms = int(round(seconds * 1000))
    h, rem = divmod(total_ms, 3_600_000)
    m, rem = divmod(rem, 60_000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def _wrap_lines(text, max_chars):
    """Pecah teks jadi baris-baris <= max_chars, pecah di spasi.

    Kata yang sendirian lebih panjang dari max_chars dibiarkan utuh
    (tidak dipotong) supaya tidak merusak kata Bahasa Indonesia.
    """
    lines, cur = [], ""
    for word in text.split():
        cand = f"{cur} {word}".strip() if cur else word
        if len(cand) <= max_chars:
            cur = cand
        else:
            if cur:
                lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines or [""]


def _split_phrase(text, s, e, max_chars=42, max_lines=2):
    """Pecah satu frasa jadi 1+ entri subtitle.

    Tiap entri maks `max_lines` baris. Waktu dibagi proporsional
    terhadap jumlah karakter tiap potongan.
    """
    lines = _wrap_lines(text, max_chars)
    chunks = [lines[i:i + max_lines] for i in range(0, len(lines), max_lines)]
    if len(chunks) == 1:
        return [{"text": "\n".join(chunks[0]), "s": s, "e": e}]
    total_chars = sum(len(" ".join(c)) for c in chunks) or 1
    dur = max(e - s, 0.01)
    out, t = [], s
    for chunk in chunks:
        chunk_text = "\n".join(chunk)
        d = dur * len(" ".join(chunk)) / total_chars
        out.append({"text": chunk_text, "s": round(t, 3), "e": round(t + d, 3)})
        t += d
    # Pastikan entri terakhir berakhir tepat di e (hindari drift pembulatan).
    out[-1]["e"] = e
    return out


def _merge_short(subs, max_chars=42, max_lines=2, min_dur=0.8):
    """Gabung subtitle < min_dur dengan berikutnya bila masih muat."""
    merged = []
    i = 0
    while i < len(subs):
        cur = dict(subs[i])
        while (cur["e"] - cur["s"] < min_dur) and i + 1 < len(subs):
            nxt = subs[i + 1]
            combined = (cur["text"] + " " + nxt["text"]).replace("\n", " ")
            lines = _wrap_lines(combined, max_chars)
            if len(lines) > max_lines:
                break
            cur = {"text": "\n".join(lines), "s": cur["s"], "e": nxt["e"]}
            i += 1
        merged.append(cur)
        i += 1
    return merged


def build_subtitles(phrases, max_chars=42, max_lines=2, min_dur=0.8,
                    shot_boundaries=None):
    """Phrases [{"text","s","e"}] -> subtitle SRT [{"text","s","e"}].

    Menjamin: s < e, timestamp naik, tidak tumpang tindih (entri
    berikutnya dimulai paling cepat di akhir entri sebelumnya).
    Bila shot_boundaries diberikan (list detik batas shot dari plan.json),
    tidak ada entri yang melewati batas shot (bug pilot #4).
    """
    subs = []
    for p in phrases:
        text = (p.get("text") or "").strip()
        if not text:
            continue
        s, e = float(p["s"]), float(p["e"])
        if e <= s:
            e = s + 0.1
        subs.extend(_split_phrase(text, s, e, max_chars, max_lines))
    subs = _merge_short(subs, max_chars, max_lines, min_dur)
    if shot_boundaries:
        subs = split_at_shot_boundaries(subs, shot_boundaries)
    # Rapikan: tidak ada tumpang tindih, s < e selalu.
    prev_e = None
    for sub in subs:
        if prev_e is not None and sub["s"] < prev_e:
            sub["s"] = prev_e
        if sub["e"] <= sub["s"]:
            sub["e"] = round(sub["s"] + 0.1, 3)
        prev_e = sub["e"]
    return subs


def phrases_from_words(words, max_words=12):
    """Fallback: gabung words [{"w","s","e"}] jadi frasa.

    Pecah di kata yang berakhir tanda baca [,.;:!?], atau setelah
    `max_words` kata, atau jeda antar kata > 0.6 detik.
    """
    phrases, cur = [], []
    for w in words:
        if cur and w["s"] - cur[-1]["e"] > 0.6:
            phrases.append({"text": " ".join(x["w"] for x in cur),
                            "s": cur[0]["s"], "e": cur[-1]["e"]})
            cur = []
        cur.append(w)
        if re.search(r"[,.;:!?]$", w["w"]) or len(cur) >= max_words:
            phrases.append({"text": " ".join(x["w"] for x in cur),
                            "s": cur[0]["s"], "e": cur[-1]["e"]})
            cur = []
    if cur:
        phrases.append({"text": " ".join(x["w"] for x in cur),
                        "s": cur[0]["s"], "e": cur[-1]["e"]})
    return phrases


def load_phrases(words_path, phrases_path):
    """Baca phrases.json; kalau phrases kosong, bangun dari words.json."""
    phrases = []
    if phrases_path:
        with open(phrases_path, encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            phrases = data.get("phrases") or []
        elif isinstance(data, list):
            phrases = data
    if not phrases and words_path:
        with open(words_path, encoding="utf-8") as f:
            words = json.load(f)
        phrases = phrases_from_words(words)
    return phrases


def format_srt(subs):
    """List subtitle -> string SRT (nomor urut mulai 1)."""
    blocks = []
    for i, sub in enumerate(subs, 1):
        blocks.append(
            f"{i}\n"
            f"{format_timestamp(sub['s'])} --> {format_timestamp(sub['e'])}\n"
            f"{sub['text']}\n"
        )
    return "\n".join(blocks)


# ---------------------------------------------------------------------------
# Word-level subtitle (Fase 4, §9.3)
# ---------------------------------------------------------------------------
def _norm_word(w):
    """Normalisasi kata untuk alignment: huruf kecil, buang tanda baca."""
    return re.sub(r"[^a-z0-9]", "", w.lower())


def align_words_to_script(whisper_words, script_text):
    """Selaraskan kata naskah (teks benar) dengan timestamp kata Whisper.

    Metode difflib (sama dengan tools/align-phrases.py): blok 'equal'
    dipetakan 1:1; 'replace' (N kata naskah <-> M kata Whisper) dipetakan
    ke rentang waktu blok Whisper (dibagi rata per kata); 'delete'
    (kata naskah tak terdengar) diinterpolasi dari tetangga; 'insert'
    (kata ekstra Whisper) diabaikan. Mengembalikan list kata naskah
    [{"w","s","e"}] dengan waktu naik.
    """
    script_words = script_text.replace("\n", " ").split()
    w_words = [w["w"] for w in whisper_words]
    sm = difflib.SequenceMatcher(None, [_norm_word(w) for w in script_words],
                                 [_norm_word(w) for w in w_words],
                                 autojunk=False)
    out = []
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                ww = whisper_words[j1 + k]
                out.append({"w": script_words[i1 + k], "s": ww["s"], "e": ww["e"]})
        elif tag in ("replace", "delete"):
            # Rentang waktu dari kata Whisper tetangga (atau interpolasi).
            if j1 < j2:
                a, b = whisper_words[j1]["s"], whisper_words[j2 - 1]["e"]
            elif out and j1 < len(whisper_words):
                a, b = out[-1]["e"], whisper_words[j1]["s"]
            elif out:
                a, b = out[-1]["e"], out[-1]["e"] + 0.3 * (i2 - i1)
            elif j1 < len(whisper_words):
                a, b = whisper_words[j1]["s"], whisper_words[j1]["s"] + 0.3 * (i2 - i1)
            else:
                a, b = 0.0, 0.3 * (i2 - i1)
            n = i2 - i1
            step = max(b - a, 0.01) / n
            for k in range(n):
                out.append({"w": script_words[i1 + k],
                            "s": round(a + k * step, 3),
                            "e": round(a + (k + 1) * step, 3)})
        # 'insert': kata ekstra Whisper diabaikan.
    # Rapikan: waktu naik, s < e.
    prev_e = None
    for w in out:
        if prev_e is not None and w["s"] < prev_e:
            w["s"] = prev_e
        if w["e"] <= w["s"]:
            w["e"] = round(w["s"] + 0.1, 3)
        prev_e = w["e"]
    return out


def split_at_shot_boundaries(subs, boundaries):
    """Potong entri subtitle yang melewati batas shot.

    boundaries: list waktu batas (detik), mis. [11.46, 20.86, ...] dari
    plan.json (frames/fps). Entri yang melewati batas dipotong jadi dua
    di batas itu; teks dibagi proporsional terhadap durasi tiap bagian
    (per kata bila memungkinkan, kalau tidak per karakter). Tidak ada
    entri hasil yang melewati batas shot.
    """
    if not boundaries:
        return subs
    bounds = sorted(b for b in boundaries if b > 0)
    out = []
    for sub in subs:
        pieces = [(sub["s"], sub["e"], sub["text"])]
        for b in bounds:
            nxt = []
            for s, e, text in pieces:
                if s < b < e:
                    frac = (b - s) / max(e - s, 1e-6)
                    words = text.replace("\n", " ").split()
                    # Potong di batas kata terdekat dengan fraksi waktu.
                    cut = max(1, min(len(words) - 1,
                                     round(len(words) * frac)))
                    nxt.append((s, b, " ".join(words[:cut])))
                    nxt.append((b, e, " ".join(words[cut:])))
                else:
                    nxt.append((s, e, text))
            pieces = nxt
        for s, e, text in pieces:
            if text.strip() and e > s:
                out.append({"text": text, "s": round(s, 3), "e": round(e, 3)})
    out.sort(key=lambda x: x["s"])
    return out


def build_word_subtitles(words, phrases, shot_boundaries=None,
                         emphasis_words=None, max_chars=42, max_lines=2):
    """Kata + frasa -> entri subtitle word-level.

    words: [{"w","s","e"}] dari align_words_to_script (teks naskah).
    phrases: [{"text","s","e"}] frasa (dipakai sebagai unit tampilan).
    shot_boundaries: list detik batas shot — frasa yang melewati batas
    dipotong di batas itu (waktu kata dipakai, jadi potongannya tepat).
    emphasis_words: set kata (normalisasi) yang di-highlight.
    Mengembalikan list entri {"text","s","e","words":[{"w","s","e",
    "emphasis"}]} — maks `max_lines` baris x `max_chars` karakter.
    """
    emphasis_words = emphasis_words or set()
    # Petakan tiap kata ke frasa yang mengandung waktunya.
    entries = []
    for ph in phrases:
        text = (ph.get("text") or "").strip()
        if not text:
            continue
        s, e = float(ph["s"]), float(ph["e"])
        if e <= s:
            e = s + 0.1
        pw = [w for w in words if w["s"] >= s - 0.05 and w["s"] < e + 0.05]
        if not pw:
            # Frasa tanpa kata ter-align (mis. jeda): bagi rata per kata teks.
            ws = text.split()
            step = (e - s) / max(len(ws), 1)
            pw = [{"w": w, "s": round(s + i * step, 3),
                   "e": round(s + (i + 1) * step, 3)} for i, w in enumerate(ws)]
        for w in pw:
            w["emphasis"] = _norm_word(w["w"]) in emphasis_words
        entries.append({"text": text, "s": s, "e": e, "words": pw})
    # Potong di batas shot (berdasarkan waktu kata — tepat).
    if shot_boundaries:
        cut_entries = []
        for en in entries:
            bounds = sorted(b for b in shot_boundaries
                            if en["s"] < b < en["e"])
            if not bounds:
                cut_entries.append(en)
                continue
            cur_words, cur_s, bi = [], en["s"], 0
            for w in en["words"]:
                while bi < len(bounds) and w["s"] >= bounds[bi]:
                    if cur_words:
                        cut_entries.append({
                            "text": " ".join(x["w"] for x in cur_words),
                            "s": cur_s, "e": cur_words[-1]["e"],
                            "words": cur_words})
                        cur_words = []
                    cur_s = bounds[bi]
                    bi += 1
                if bi < len(bounds) and w["s"] < bounds[bi] < w["e"]:
                    # Kata mengangkangi batas: tampilkan sampai batas saja.
                    clipped = dict(w, e=bounds[bi])
                    cur_words.append(clipped)
                    cut_entries.append({
                        "text": " ".join(x["w"] for x in cur_words),
                        "s": cur_s, "e": bounds[bi], "words": cur_words})
                    cur_words, cur_s = [], bounds[bi]
                    bi += 1
                    continue
                cur_words.append(w)
            if cur_words:
                cut_entries.append({"text": " ".join(x["w"] for x in cur_words),
                                    "s": cur_s, "e": cur_words[-1]["e"],
                                    "words": cur_words})
        entries = cut_entries
    # Pecah frasa panjang jadi maks max_lines baris (per kata).
    final = []
    for en in entries:
        lines = _wrap_lines(en["text"], max_chars)
        if len(lines) <= max_lines:
            final.append(en)
            continue
        chunks = [lines[i:i + max_lines] for i in range(0, len(lines), max_lines)]
        # Bagi kata ke chunk berdasarkan urutan kata.
        ws = en["words"]
        idx, t = 0, en["s"]
        total = max(en["e"] - en["s"], 0.01)
        for ci, chunk in enumerate(chunks):
            n_words = sum(len(c.split()) for c in chunk)
            chunk_words = ws[idx:idx + n_words]
            idx += n_words
            if not chunk_words:
                continue
            cs = chunk_words[0]["s"] if ci else en["s"]
            ce = chunk_words[-1]["e"] if ci < len(chunks) - 1 else en["e"]
            final.append({"text": "\n".join(chunk), "s": round(cs, 3),
                          "e": round(ce, 3), "words": chunk_words})
    final.sort(key=lambda x: x["s"])
    return final


def _ass_timestamp(seconds):
    """Detik -> 'H:MM:SS.cc' untuk ASS."""
    if seconds < 0:
        seconds = 0.0
    total_cs = int(round(seconds * 100))
    h, rem = divmod(total_cs, 360000)
    m, rem = divmod(rem, 6000)
    s, cs = divmod(rem, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


# Warna ASS &HBBGGRR: terracotta #D96B43 -> &H00436BD9&, kuning #F2C14E.
ACCENT_ASS = "&H00436BD9&"   # terracotta (palet Kertas Editorial)
ACCENT2_ASS = "&H004EC1F2&"  # kuning hangat untuk kata kunci kedua


def format_ass(word_subs, font="Source Sans 3", fontsize=42, margin_v=150,
               highlight_color=ACCENT_ASS):
    """Entri word-level -> string ASS (karaoke per kata).

    Satu Dialogue per kata aktif: frasa penuh ditampilkan, kata yang
    sedang diucapkan di-highlight (warna aksen + tebal + pop lembut
    \\t skala 108% selama 150 ms). Pendekatan ini deterministik di
    libass/ffmpeg (tidak bergantung pada efek karaoke \\k yang
    perilakunya berbeda antar renderer) dan frasa tetap terlihat utuh
    selama jeda antar kata (tiap Dialogue mencakup sampai kata berikut).
    Gaya Default sama dengan finish.sh (Source Sans 3 42, putih,
    outline 3, MarginV 150) — jangan ubah tanpa uji keterbacaan.
    """
    lines = [
        "[Script Info]",
        "; Gimana Sih? — subtitle word-level (Fase 4)",
        "ScriptType: v4.00+",
        "PlayResX: 1080",
        "PlayResY: 1920",
        "ScaledBorderAndShadow: yes",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, "
        "OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, "
        "ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, "
        "Alignment, MarginL, MarginR, MarginV, Encoding",
        f"Style: Default,{font},{fontsize},&H00FFFFFF,&H000000FF,&H00000000,"
        f"&H80000000,-1,0,0,0,100,100,0,0,1,3,1,2,70,70,{margin_v},1",
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, "
        "Effect, Text",
    ]
    n_dialogue = 0
    for en in word_subs:
        ws = en.get("words") or []
        if not ws:
            continue
        # Bangun teks frasa dengan \N sebagai pemisah baris ASS.
        plain = en["text"].replace("\n", " ").split()
        for i, w in enumerate(ws):
            start = w["s"]
            end = ws[i + 1]["s"] if i + 1 < len(ws) else en["e"]
            if end <= start:
                end = start + 0.1
            # Teks: frasa penuh, kata aktif di-highlight.
            parts = []
            wi = 0
            for line_no, line in enumerate(en["text"].split("\n")):
                line_words = line.split()
                rendered = []
                for lw in line_words:
                    if wi < len(ws) and _norm_word(lw) == _norm_word(ws[wi]["w"]):
                        cur = ws[wi]
                        wi += 1
                    else:
                        cur = None
                    if cur is not None and wi - 1 == i:
                        if cur.get("emphasis"):
                            rendered.append(
                                "{\\b1\\1c" + highlight_color +
                                "\\t(0,150,\\fscx108\\fscy108)}" + lw + "{\\r}")
                        else:
                            rendered.append(
                                "{\\b1\\1c" + highlight_color + "}" + lw + "{\\r}")
                    else:
                        rendered.append(lw)
                parts.append(" ".join(rendered))
            text = "\\N".join(parts)
            lines.append(
                f"Dialogue: 0,{_ass_timestamp(start)},{_ass_timestamp(end)},"
                f"Default,,0,0,0,,{text}")
            n_dialogue += 1
    return "\n".join(lines) + "\n", n_dialogue


def load_shot_boundaries(plan_path):
    """plan.json -> list detik batas antar shot (frames/fps)."""
    with open(plan_path, encoding="utf-8") as f:
        plan = json.load(f)
    fps = float(plan.get("fps", 30))
    bounds = []
    for shot in plan.get("shots", []):
        a = shot.get("frames", {}).get("a")
        if a is not None and a > 0:
            bounds.append(round(a / fps, 3))
    return bounds


def load_emphasis(naskah_path):
    """naskah.json -> (teks naskah penuh, set kata emphasis normalisasi)."""
    with open(naskah_path, encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, dict) and "shots" in data:
        texts, emph = [], set()
        for shot in data["shots"]:
            texts.append(shot.get("text", ""))
            for e in shot.get("emphasis", []):
                for w in e.split():
                    emph.add(_norm_word(w))
        return " ".join(texts), emph
    if isinstance(data, dict):
        return data.get("text", ""), set()
    return str(data), set()


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="Buat SRT dari words.json + phrases.json (Gimana Sih?).")
    ap.add_argument("words_json", help="work/words.json (dipakai bila phrases kosong)")
    ap.add_argument("phrases_json", help="work/phrases.json")
    ap.add_argument("--out", default="subtitles.srt")
    ap.add_argument("--max-chars", type=int, default=42)
    ap.add_argument("--max-lines", type=int, default=2)
    ap.add_argument("--min-dur", type=float, default=0.8)
    ap.add_argument("--shots", help="plan.json: batas shot, supaya tidak ada "
                    "subtitle yang melewati batas shot (bug pilot #4)")
    ap.add_argument("--ass", help="tulis juga subtitle word-level ASS ke file ini "
                    "(butuh --words + --naskah)")
    ap.add_argument("--naskah", help="naskah.json: teks benar + kata emphasis "
                    "untuk ASS word-level")
    ap.add_argument("--phrases-final", help="phrases-final.json (hasil "
                    "tools/align-phrases.py): frasa per shot dengan teks "
                    "naskah yang benar — dipakai sebagai unit tampilan ASS "
                    "bila ada, karena phrases.json Whisper sering salah "
                    "membaca angka ('747' -> '7 .4 .7')")
    args = ap.parse_args(argv)

    phrases = load_phrases(args.words_json, args.phrases_json)
    if not phrases:
        print("ERROR: tidak ada frasa di phrases.json maupun words.json", file=sys.stderr)
        return 1
    boundaries = load_shot_boundaries(args.shots) if args.shots else None
    subs = build_subtitles(phrases, args.max_chars, args.max_lines,
                           args.min_dur, shot_boundaries=boundaries)
    with open(args.out, "w", encoding="utf-8") as f:
        f.write(format_srt(subs))
    print(f"wrote {args.out}: {len(subs)} subtitle dari {len(phrases)} frasa"
          + (f" (batas shot: {boundaries})" if boundaries else ""))

    if args.ass:
        if not args.naskah:
            print("ERROR: --ass butuh --naskah (teks benar + emphasis)",
                  file=sys.stderr)
            return 1
        with open(args.words_json, encoding="utf-8") as f:
            whisper_words = json.load(f)
        script_text, emphasis = load_emphasis(args.naskah)
        words = align_words_to_script(whisper_words, script_text)
        ass_phrases = phrases
        if args.phrases_final:
            with open(args.phrases_final, encoding="utf-8") as f:
                pf = json.load(f)
            ass_phrases = [ph for shot in pf.get("shots", [])
                           for ph in shot.get("phrases", [])]
            print(f"ASS: memakai {len(ass_phrases)} frasa dari "
                  f"phrases-final (teks naskah benar)")
        wsubs = build_word_subtitles(words, ass_phrases, boundaries, emphasis,
                                     args.max_chars, args.max_lines)
        ass_text, n_dialogue = format_ass(wsubs)
        with open(args.ass, "w", encoding="utf-8") as f:
            f.write(ass_text)
        print(f"wrote {args.ass}: {len(wsubs)} frasa word-level, "
              f"{n_dialogue} Dialogue (1 per kata aktif), "
              f"{len(words)} kata ter-align")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
