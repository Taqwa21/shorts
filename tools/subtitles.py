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
"""
import argparse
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


def build_subtitles(phrases, max_chars=42, max_lines=2, min_dur=0.8):
    """Phrases [{"text","s","e"}] -> subtitle SRT [{"text","s","e"}].

    Menjamin: s < e, timestamp naik, tidak tumpang tindih (entri
    berikutnya dimulai paling cepat di akhir entri sebelumnya).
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


def main(argv=None):
    ap = argparse.ArgumentParser(description="Buat SRT dari words.json + phrases.json (Gimana Sih?).")
    ap.add_argument("words_json", help="work/words.json (dipakai bila phrases kosong)")
    ap.add_argument("phrases_json", help="work/phrases.json")
    ap.add_argument("--out", default="subtitles.srt")
    ap.add_argument("--max-chars", type=int, default=42)
    ap.add_argument("--max-lines", type=int, default=2)
    ap.add_argument("--min-dur", type=float, default=0.8)
    args = ap.parse_args(argv)

    phrases = load_phrases(args.words_json, args.phrases_json)
    if not phrases:
        print("ERROR: tidak ada frasa di phrases.json maupun words.json", file=sys.stderr)
        return 1
    subs = build_subtitles(phrases, args.max_chars, args.max_lines, args.min_dur)
    with open(args.out, "w", encoding="utf-8") as f:
        f.write(format_srt(subs))
    print(f"wrote {args.out}: {len(subs)} subtitle dari {len(phrases)} frasa")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
