#!/usr/bin/env python3
"""Word timings for a voiceover -> words.json + phrases.json.

Usage:
  python3 tools/timing.py voice.mp3 [script.txt] [--out work/]
  python3 tools/timing.py voice.mp3 script-id.txt --lang id --model base --out work/
  python3 tools/timing.py voice.mp3 script-en.txt --lang en --out work/

Bahasa default: Indonesia (--lang id).
  - --lang id: model multilingual "base" (BUKAN "base.en"), diteruskan
    sebagai language="id" ke faster-whisper / openai-whisper.
  - --lang en:  perilaku lama, model "base.en".
  - --model NAME: ganti model whisper (mis. "small", "base.en").
    Model harus sudah ter-download; skrip ini TIDAK men-download model.

1. If faster-whisper or openai-whisper is importable, transcribe with word timestamps (best).
2. Otherwise needs the script text: detects speech segments by silence (ffmpeg silencedetect),
   splits the script into phrases at punctuation, and aligns phrases to segments with a DP that
   matches phrase length (syllables) to segment duration. Words inside a phrase are spread by syllables.
Always eyeball phrases.json against the audio waveform; hand-fix if a phrase landed in the wrong gap.

Contoh Indonesia:
  python3 tools/timing.py voice.mp3 naskah.txt --lang id --out work/
  # naskah.txt berisi mis. "Gimana sih pesawat bisa terbang? Sayapnya menghasilkan gaya angkat."
"""
import json, re, subprocess, sys, os

def syll(w):
    """Hitung suku kata Bahasa Indonesia (aproksimasi gugus vokal).

    Aturan:
    - Hitung gugus vokal a/i/u/e/o yang berurutan sebagai satu suku kata.
      Diftong ai/au/oi otomatis satu gugus, dan 'e' pepet tetap dihitung.
    - Kata yang mengandung angka (mis. "30", "2026") tetap dihitung 2,
      seperti perilaku lama ("30" diucapkan "thirty" / "tiga puluh" singkat).
    - Akronim huruf besar pendek (<= 4 huruf, mis. "AI") dihitung per
      huruf vokal, karena diucapkan huruf demi huruf.
    - Huruf non-alfabet diabaikan; kata kosong dihitung 1.
    - TIDAK memakai aturan silent-e Inggris (dulu: kata berakhiran "e"
      dikurangi satu suku kata) — aturan itu salah untuk Bahasa Indonesia.

    Contoh:
      syll("pesawat")   == 3   # pe-sa-wat
      syll("mengapa")   == 3   # me-nga-pa
      syll("terbang")   == 2   # ter-bang
      syll("Indonesia") == 4   # in-do-ne-sia
      syll("AI")        == 2   # A-I (akronim)

    Keterbatasan: gugus vokal non-diftong seperti "ua"/"ia" dihitung satu
    gugus, jadi kata seperti "buah" (bu-ah) atau "dunia" (du-ni-a) bisa
    meleset satu suku kata. Untuk alignment timing ini cukup akurat,
    karena DP hanya memakai jumlah suku kata sebagai bobot durasi.
    """
    if w is None:
        return 1
    orig = str(w).strip()
    if not orig:
        return 1
    # Kata dengan angka: tetap 2 (perilaku lama, mis. "30" -> 2 suku kata).
    if re.search(r"\d", orig):
        return 2
    # Akronim huruf besar pendek: ucapkan huruf demi huruf.
    if orig.isalpha() and orig.isupper() and len(orig) <= 4:
        return max(1, len(re.findall(r"[AIUEO]", orig)))
    w = re.sub(r"[^a-z]", "", orig.lower())
    if not w:
        return 1
    # Gugus vokal berurutan = satu suku kata.
    groups = re.findall(r"[aiueo]+", w)
    return max(1, len(groups))

def num_words(text):  # "30" spoken as "thirty" -> 2 syllables handled by isdigit
    return text

def duration(path):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True).stdout)

def speech_segments(path, db=-35, mind=0.12):
    err = subprocess.run(["ffmpeg", "-i", path, "-af", f"silencedetect=n={db}dB:d={mind}", "-f", "null", "-"], capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    D = duration(path); segs = []; cur = 0.0
    for s, e in zip(starts, ends + [D] * (len(starts) - len(ends))):
        if s - cur > 0.08: segs.append([cur, s])
        cur = e
    if D - cur > 0.08: segs.append([cur, D])
    # trim leading silence of first segment if file starts with silence
    return segs, D

def whisper_words(path, lang="id", model="base"):
    """Transkripsi dengan word timestamps.

    lang="id" -> model multilingual (default "base"), language="id".
    lang="en" -> model "base.en" (perilaku lama), language="en".
    Mengembalikan None kalau tidak ada library whisper yang bisa diimpor.
    Model TIDAK di-download di sini; pastikan sudah tersedia.
    """
    if lang == "en":
        model_name = "base.en" if model in ("base", "base.en") else model
    else:
        # Jangan pakai "base.en" untuk bahasa Indonesia: model .en
        # hanya dilatih untuk bahasa Inggris.
        model_name = "base" if model in ("base", "base.en") else model
    try:
        # Compat PyAV >= 19: faster-whisper 1.2.1 memanggil
        # av.open(..., metadata_errors="ignore"), tapi kwarg itu sudah
        # tidak ada di PyAV 19 -> TypeError (dulu ditelan diam-diam lalu
        # jatuh ke silence-align). Buang kwarg yang tidak dikenal.
        import av
        if not getattr(av.open, "_gimana_patched", False):
            _orig_open = av.open

            def _open_compat(*a, **k):
                k.pop("metadata_errors", None)
                return _orig_open(*a, **k)

            _open_compat._gimana_patched = True
            av.open = _open_compat
        from faster_whisper import WhisperModel
        m = WhisperModel(model_name, compute_type="int8")
        segs, _ = m.transcribe(path, language=lang, word_timestamps=True)
        return [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words]
    except Exception:
        pass
    try:
        import whisper
        r = whisper.load_model(model_name).transcribe(path, language=lang, word_timestamps=True)
        return [{"w": w["word"].strip(), "s": round(w["start"], 3), "e": round(w["end"], 3)} for s in r["segments"] for w in s["words"]]
    except Exception:
        return None

def align(script, segs):
    # phrases: split after , . ; : ! ? and closing quotes
    raw = re.findall(r"[^,.;:!?]+[,.;:!?\"”']*", script.replace("\n", " "))
    phrases = [p.strip() for p in raw if p.strip()]
    P, S = len(phrases), len(segs)
    syl = [sum(syll(w) for w in p.split()) for p in phrases]
    tot_syl = sum(syl); tot_dur = sum(e - s for s, e in segs); rate = tot_syl / tot_dur
    import functools
    INF = 1e9
    # dp over (phrase i, segment j): segment j holds phrases [i..k); a phrase may also span several segments (merge)
    @functools.lru_cache(None)
    def best(i, j):
        if i == P and j == S: return (0.0, ())
        if i == P or j == S: return (INF, ())
        out = (INF, ())
        for k in range(i + 1, min(P, i + 4) + 1):          # 1-3 phrases into one segment
            for l in range(j + 1, min(S, j + 3) + 1):      # or one group across 1-2 segments
                if k - i > 1 and l - j > 1: continue
                d = segs[l - 1][1] - segs[j][0]; s_ = sum(syl[i:k]) / rate
                cost = (d - s_) ** 2 / max(d, 0.3)
                # a sentence end inside a segment is unlikely (speakers pause there); a long gap inside one phrase too
                cost += sum(0.35 for m in range(i, k - 1) if re.search(r"[.!?][\"”']?$", phrases[m]))
                cost += sum(1.5 * (segs[m + 1][0] - segs[m][1]) for m in range(j, l - 1))
                sub = best(k, l)
                if sub[0] + cost < out[0]: out = (sub[0] + cost, ((i, k, j, l),) + sub[1])
        return out
    cost, plan = best(0, 0)
    words, phr = [], []
    for i, k, j, l in plan:
        a, b = segs[j][0], segs[l - 1][1]
        text = " ".join(phrases[i:k]); ws = text.split(); sy = [syll(w) for w in ws]; T = sum(sy); t = a
        phr.append({"text": text, "s": round(a, 3), "e": round(b, 3)})
        for w, s_ in zip(ws, sy):
            d = (b - a) * s_ / T; words.append({"w": w, "s": round(t, 3), "e": round(t + d, 3)}); t += d
    return words, phr, cost

def _parse_argv(argv):
    """Parse CLI: posisi (audio, script) + flag --out/--lang/--model.

    Mendukung --flag value dan --flag=value. Nilai flag TIDAK dihitung
    sebagai argumen posisi (perilaku lama akan salah menelan "id" dari
    --lang id sebagai nama script).
    """
    positional, opts = [], {"out": ".", "lang": "id", "model": "base"}
    i = 0
    while i < len(argv):
        a = argv[i]
        if a.startswith("--") and "=" in a:
            k, v = a[2:].split("=", 1)
            if k in opts:
                opts[k] = v
            i += 1
        elif a in ("--out", "--lang", "--model") and i + 1 < len(argv):
            opts[a[2:]] = argv[i + 1]
            i += 2
        elif a.startswith("--"):
            i += 1  # flag tak dikenal: abaikan, jangan telan nilainya
        else:
            positional.append(a)
            i += 1
    return positional, opts

if __name__ == "__main__":
    args, opts = _parse_argv(sys.argv[1:])
    out, lang, model = opts["out"], opts["lang"], opts["model"]
    os.makedirs(out, exist_ok=True)
    audio = args[0]; script = open(args[1]).read() if len(args) > 1 and os.path.exists(args[1]) else (args[1] if len(args) > 1 else None)
    words = whisper_words(audio, lang=lang, model=model)
    segs, D = speech_segments(audio)
    if words:
        phr = []; cur = []
        for w in words:
            cur.append(w)
            if re.search(r"[,.;:!?]$", w["w"]): phr.append({"text": " ".join(x["w"] for x in cur), "s": cur[0]["s"], "e": cur[-1]["e"]}); cur = []
        if cur: phr.append({"text": " ".join(x["w"] for x in cur), "s": cur[0]["s"], "e": cur[-1]["e"]})
        src = f"whisper-{lang}"
    elif script:
        words, phr, cost = align(script, segs); src = f"silence-align (cost {cost:.2f})"
    else:
        print("NO_ASR: no whisper available and no script given. Ask the user for the script text (or install faster-whisper)."); sys.exit(2)
    json.dump(words, open(os.path.join(out, "words.json"), "w"), indent=1, ensure_ascii=False)
    json.dump({"duration": D, "frames30": int(round(D * 30)), "source": src, "segments": segs, "phrases": phr}, open(os.path.join(out, "phrases.json"), "w"), indent=1, ensure_ascii=False)
    print(f"source={src} duration={D:.2f}s frames={int(round(D*30))}")
    for p in phr: print(f"{p['s']:6.2f}-{p['e']:6.2f}  f{int(p['s']*30):4d}-{int(p['e']*30):4d}  {p['text']}")
