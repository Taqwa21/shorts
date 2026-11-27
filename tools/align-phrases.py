#!/usr/bin/env python3
"""Selaraskan kata-kata naskah (teks benar) dengan timestamp kata Whisper.

Whisper base sering salah membaca angka/kata Indonesia ("747" -> "7 .4 .7",
"400" -> "4 .3 don", "kuadrat" -> "Quadrat") — teksnya tidak bisa dipakai
apa adanya untuk subtitle/story. Yang dipakai dari Whisper hanyalah WAKTU.
Teks diambil dari naskah.json (sumber benar), waktunya dari kata Whisper.

Metode: difflib antara daftar kata naskah vs kata Whisper (normalisasi
huruf kecil + buang tanda baca). Blok 'equal' dipetakan 1:1; blok 'replace'
(script N kata <-> Whisper M kata) dipetakan ke rentang waktu blok Whisper;
'delete' (kata naskah tak terdengar Whisper) diinterpolasi dari tetangga;
'insert' (kata ekstra Whisper) diabaikan.

Output: phrases-final.json — {source, duration_s, frames30,
shots: [{shot, role, phrases: [{text, s, e, emphasis}]}]} — dipakai
Director (--phrases) untuk story.js + subtitles.py untuk .srt.
Validasi (bila --silence-align diberikan): bandingkan batas frasa dengan
phrases.json silence-align — selisih rata-rata dilaporkan.

Pemakaian (contoh pilot pesawat):
  python3 tools/align-phrases.py \\
    --naskah example/pilot-pesawat/naskah.json \\
    --words work/timing-whisper/words.json \\
    --silence-align work/timing/phrases.json \\
    --out work/phrases-final.json
Masuk repo di Fase 0 (konsolidasi skrip kerja pilot); logika align identik
dengan versi pilot — hanya path yang dipindah dari hardcode ke argumen.
"""
import argparse
import difflib
import json
import re


def norm(w):
    return re.sub(r"[^a-z0-9]", "", w.lower())


def split_phrases(text):
    raw = re.findall(r"[^,.;:!?]+[,.;:!?\"”']*", text.replace("\n", " "))
    return [p.strip() for p in raw if p.strip()]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--naskah", required=True, help="naskah.json (teks benar)")
    ap.add_argument("--words", required=True,
                    help="words.json Whisper (word timestamps)")
    ap.add_argument("--silence-align", default=None,
                    help="phrases.json silence-align (opsional, untuk validasi)")
    ap.add_argument("--out", required=True, help="phrases-final.json keluaran")
    ap.add_argument("--emphasis",
                    default=r"\b(400 ton|gaya angkat|kuadrat|300 kilometer)\b",
                    help="regex kata kunci penekanan (default: pola pilot pesawat)")
    ap.add_argument("--voice", default=None,
                    help="nama voice TTS (opsional, hanya metadata di output)")
    args = ap.parse_args()
    emphasis_re = re.compile(args.emphasis)

    naskah = json.load(open(args.naskah, encoding="utf-8"))
    shots = naskah["shots"]
    wwords = json.load(open(args.words, encoding="utf-8"))
    # Kata naskah global (urut shot) + peta kata -> (shot_idx, phrase_idx).
    script_words = []
    for si, sh in enumerate(shots):
        for pi, ph in enumerate(split_phrases(sh["text"])):
            for w in ph.split():
                script_words.append((w, si, pi))
    sw = [norm(w) for w, _, _ in script_words]
    ww = [norm(x["w"]) for x in wwords]
    sm = difflib.SequenceMatcher(a=sw, b=ww, autojunk=False)
    # s/e per kata naskah (None bila belum terpetakan).
    times = [None] * len(sw)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                times[i1 + k] = (wwords[j1 + k]["s"], wwords[j1 + k]["e"])
        elif tag == "replace":
            if j2 > j1 and i2 > i1:
                s, e = wwords[j1]["s"], wwords[j2 - 1]["e"]
                n = i2 - i1
                for k in range(n):
                    a = s + (e - s) * k / n
                    b = s + (e - s) * (k + 1) / n
                    times[i1 + k] = (round(a, 3), round(b, 3))
        # delete/insert: biarkan None (interpolasi di bawah).
    # Interpolasi kata yang belum terpetakan dari tetangga terdekat.
    for i, t in enumerate(times):
        if t is not None:
            continue
        prev = next((times[j] for j in range(i - 1, -1, -1) if times[j]), None)
        nxt = next((times[j] for j in range(i + 1, len(times)) if times[j]), None)
        if prev and nxt:
            times[i] = (prev[1], nxt[0])
        elif prev:
            times[i] = (prev[1], prev[1] + 0.3)
        elif nxt:
            times[i] = (max(0.0, nxt[0] - 0.3), nxt[0])
        else:
            times[i] = (0.0, 0.3)
    # Rakit frasa per shot dari kata naskah + waktunya.
    out_shots = []
    idx = 0
    for si, sh in enumerate(shots):
        phrases = []
        for pi, ph in enumerate(split_phrases(sh["text"])):
            ws = ph.split()
            s = times[idx][0]
            e = times[idx + len(ws) - 1][1]
            phrases.append({
                "text": ph, "s": round(s, 3), "e": round(e, 3),
                "emphasis": bool(emphasis_re.search(ph)),
            })
            idx += len(ws)
        out_shots.append({"shot": si + 1, "role": sh.get("role", ""), "phrases": phrases})
    duration = wwords[-1]["e"]
    result = {
        "source": "whisper-id word timestamps + teks naskah (difflib align)",
        "duration_s": round(duration, 3),
        "frames30": int(round(duration * 30)),
        "total_words_script": len(script_words),
        "total_words_whisper": len(wwords),
        "shots": out_shots,
    }
    if args.voice:
        result["voice"] = args.voice
    # Catatan: phrases-final.json pilot juga punya "audio_duration_s"
    # (69,753 — durasi mix audio sebenarnya, bukan akhir kata Whisper).
    # Field itu metadata langkah mix, bukan keluaran align — tidak diisi
    # di sini.
    json.dump(result, open(args.out, "w", encoding="utf-8"),
              indent=1, ensure_ascii=False)
    # Validasi vs silence-align (batas frasa, urutan sama).
    if args.silence_align:
        try:
            sa = json.load(open(args.silence_align, encoding="utf-8"))
            sa_ph = sa["phrases"]
            mine = [p for sh in out_shots for p in sh["phrases"]]
            n = min(len(sa_ph), len(mine))
            ds = [abs(sa_ph[i]["s"] - mine[i]["s"]) for i in range(n)]
            de = [abs(sa_ph[i]["e"] - mine[i]["e"]) for i in range(n)]
            print(f"frasa: whisper-align {len(mine)} vs silence-align {len(sa_ph)} (banding {n})")
            print(f"selisih batas awal: rata-rata {sum(ds)/n:.2f} dtk, maks {max(ds):.2f} dtk")
            print(f"selisih batas akhir: rata-rata {sum(de)/n:.2f} dtk, maks {max(de):.2f} dtk")
        except Exception as ex:  # noqa: BLE001
            print("validasi silence-align dilewati:", ex)
    print(f"durasi: {duration:.2f} dtk, frames30: {result['frames30']}")
    for sh in out_shots:
        for p in sh["phrases"]:
            print(f"  shot {sh['shot']} {p['s']:6.2f}-{p['e']:6.2f}  {p['text']}")


if __name__ == "__main__":
    main()
