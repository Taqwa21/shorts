#!/usr/bin/env python3
"""Uji audio + subtitle word-level + simulator UI (Fase 4, §9-§10).

Pemakaian: python3 tests/test-audio.py   (dari root repo)
           npm test  (juga menjalankan file ini)
Keluar 1 bila ada yang gagal. Semua fixture dibuat sintetis di memori /
direktori sementara — TIDAK bergantung pada data pilot di luar repo.
Verifikasi dengan VO pilot asli dilakukan terpisah (lihat laporan Fase 4).
"""
import io
import json
import math
import os
import subprocess
import sys
import tempfile

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "tools"))
import bgm  # noqa: E402
import mix as mixmod  # noqa: E402
import sfx as sfxmod  # noqa: E402
import shorts_ui_sim  # noqa: E402
import subtitles as submod  # noqa: E402

PASS = 0
FAIL = 0
TMP = tempfile.mkdtemp(prefix="fase4-test-")


def check(name, cond, extra=""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  ok   {name}")
    else:
        FAIL += 1
        print(f"  GAGAL {name} {extra}")


def _sine_voice(dur=6.0, sr=48000):
    """VO sintetis: burst bicara 0.4 dtk + jeda 0.4 dtk, berulang."""
    n = int(dur * sr)
    t = np.arange(n) / sr
    sig = np.zeros(n, dtype=np.float32)
    on = False
    for start in np.arange(0, dur, 0.8):
        i0, i1 = int(start * sr), min(n, int((start + 0.4) * sr))
        sig[i0:i1] = 0.5 * np.sin(2 * np.pi * 180 * t[i0:i1])
    return sig


print("== bgm.py: generatif, deterministik, loopable ==")
buf1, total1 = bgm.generate(10.0, seed=7)
buf2, _ = bgm.generate(10.0, seed=7)
check("durasi dibulatkan ke bar (84 BPM, bar 2.857 dtk; 10s -> 4 bar)",
      abs(total1 - 11.428571) < 0.01, f"total={total1}")
check("deterministik (seed sama -> sampel identik)",
      np.array_equal(buf1, buf2))
check("peak <= 0.5 (headroom untuk mix)", float(np.max(np.abs(buf1))) <= 0.5)
check("tidak sunyi (RMS > 0.01)", float(np.sqrt(np.mean(buf1.astype(np.float64) ** 2))) > 0.01)
check("ujung awal/akhir ~0 (fade in/out, loop tanpa klik)",
      abs(buf1[0]) < 0.01 and abs(buf1[-1]) < 0.01)
buf3, _ = bgm.generate(10.0, seed=8)
check("seed berbeda -> musik berbeda", not np.array_equal(buf1, buf3))
p = os.path.join(TMP, "music.wav")
bgm.write_wav(p, buf1)
check("file WAV tertulis + bisa di-decode mix",
      os.path.getsize(p) > 1000 and len(mixmod.decode(p)) > 0)

print("== sfx.py: whoosh/pop/impact + cue dari plan ==")
for kind in ("whoosh", "pop", "impact"):
    sig = sfxmod.render_sample(kind)
    check(f"sample {kind}: durasi > 0.1 dtk",
          len(sig) / 48000 > 0.1, f"{len(sig) / 48000:.2f}s")
    check(f"sample {kind}: peak <= 0.9 (tidak clipping)",
          float(np.max(np.abs(sig))) <= 0.9 + 1e-6)
plan = {"fps": 30, "shots": [
    {"shot": 1, "frames": {"a": 0}, "motion": {"transition": "cut"}},
    {"shot": 2, "frames": {"a": 344}, "motion": {"transition": "wipe"}},
    {"shot": 3, "frames": {"a": 626}, "motion": {"transition": "wipe"}},
    {"shot": 4, "frames": {"a": 1039}, "motion": {"transition": "cut"}},
]}
phrases = {"shots": [
    {"shot": 1, "phrases": [{"text": "Bayangkan ini.", "s": 0.0, "e": 0.7,
                             "emphasis": False},
                            {"text": "Pesawat Boeing 747.", "s": 1.4, "e": 3.0,
                             "emphasis": True}]},
    {"shot": 2, "phrases": [{"text": "Rahasianya ada di sayap.", "s": 11.5,
                             "e": 12.9, "emphasis": False}]},
]}
cues = sfxmod.cues_from_plan(plan, phrases)
check("cue: whoosh HANYA di transisi wipe (bukan cut)",
      [c["kind"] for c in cues].count("whoosh") == 2, f"{cues}")
check("cue: pop maks 1 per shot (emphasis pertama saja)",
      [c["kind"] for c in cues].count("pop") == 1, f"{cues}")
check("cue: impact TIDAK otomatis", "impact" not in [c["kind"] for c in cues])
stem = sfxmod.build_stem(20.0, cues)
active = float(np.count_nonzero(np.abs(stem) > 1e-4) / 48000)
check("stem SFX hemat: aktif < 10% durasi (jangan ramai)",
      active < 2.0, f"aktif {active:.2f}s dari 20s")
check("stem SFX: peak <= 1.0", float(np.max(np.abs(stem))) <= 1.0)

print("== mix.py: auto-ducking mengikuti envelope VO ==")
voice = _sine_voice(6.0)
music = (0.4 * np.sin(2 * np.pi * 110 * np.arange(len(voice)) / 48000)
         ).astype(np.float32)
sfx_stem = np.zeros_like(voice)
sfx_stem[int(1.0 * 48000):int(1.6 * 48000)] = 0.5
v_path = os.path.join(TMP, "voice.wav")
m_path = os.path.join(TMP, "music.wav")
s_path = os.path.join(TMP, "sfx.wav")
for path, x in ((v_path, voice), (m_path, music), (s_path, sfx_stem)):
    mixmod.write_wav(path, x)
out = os.path.join(TMP, "mix.wav")
rc = mixmod.main([v_path, m_path, s_path, "--out", out])
check("mix selesai (rc 0)", rc == 0)
mixed = mixmod.decode(out)
check("mix: durasi = durasi voice", len(mixed) == len(voice))
check("mix: tidak clipping (peak <= 0.99)",
      float(np.max(np.abs(mixed))) <= 0.99)
# Bandingkan energi musik saat VO aktif vs diam, lewat ducking_gain.
curve, g_active, g_silent = mixmod.ducking_gain(voice)
check("ducking: gain musik saat VO aktif < 0.4 (depth ~12 dB)",
      g_active < 0.4, f"g_active={g_active:.3f}")
check("ducking: gain musik saat VO diam > 0.5 (musik mengisi jeda)",
      g_silent > 0.5, f"g_silent={g_silent:.3f}")
check("ducking: musik lebih pelan saat bicara daripada saat diam",
      g_active < g_silent)
curve_off, g_a_off, g_s_off = mixmod.ducking_gain(voice, depth_db=0.0)
check("ducking depth 0 -> gain ~1 di mana-mana",
      abs(g_a_off - 1.0) < 0.05 and abs(g_s_off - 1.0) < 0.05)
# --no-duck tetap jalan (perilaku lama).
out2 = os.path.join(TMP, "mix-noduck.wav")
rc2 = mixmod.main([v_path, m_path, s_path, "--out", out2, "--no-duck"])
check("mix --no-duck selesai (rc 0)", rc2 == 0)

print("== subtitles.py: word-level + batas shot ==")
whisper = [{"w": "Bayangkan", "s": 0.0, "e": 0.44},
           {"w": "ini,", "s": 0.44, "e": 0.7},
           {"w": "pesawat", "s": 1.44, "e": 1.78},
           {"w": "Boeing", "s": 1.78, "e": 2.04},
           {"w": "7", "s": 2.04, "e": 2.26},
           {"w": ".4", "s": 2.26, "e": 2.7},
           {"w": ".7", "s": 2.7, "e": 3.18},
           {"w": "beratnya", "s": 3.18, "e": 3.66},
           {"w": "400", "s": 3.66, "e": 4.2},
           {"w": "ton,", "s": 4.2, "e": 5.0},
           {"w": "Kok", "s": 10.0, "e": 10.3},
           {"w": "bisa?", "s": 10.3, "e": 10.54},
           {"w": "Rahasianya", "s": 11.46, "e": 12.0},
           {"w": "ada", "s": 12.0, "e": 12.4},
           {"w": "di", "s": 12.4, "e": 12.6},
           {"w": "sayap.", "s": 12.6, "e": 12.86}]
script = ("Bayangkan ini, pesawat Boeing 747 beratnya 400 ton, "
          "Kok bisa? Rahasianya ada di sayap.")
words = submod.align_words_to_script(whisper, script)
check("align: teks dari naskah (bukan Whisper)",
      "747" in [w["w"] for w in words] and "400" in [w["w"] for w in words])
check("align: tidak ada teks Whisper yang salah ('7', '.4')",
      "7" not in [w["w"] for w in words] and ".4" not in [w["w"] for w in words])
check("align: waktu naik", all(words[i]["s"] >= words[i - 1]["s"]
                               for i in range(1, len(words))))
phrases = [{"text": "Bayangkan ini, pesawat Boeing 747 beratnya 400 ton,",
            "s": 0.0, "e": 5.0},
           {"text": "Kok bisa?", "s": 10.0, "e": 10.54},
           {"text": "Rahasianya ada di sayap.", "s": 11.46, "e": 12.86}]
bounds = [11.467]  # batas shot 1->2 (frame 344 @30fps)
wsubs = submod.build_word_subtitles(words, phrases, bounds, {"747", "400"})
check("word-level: frasa 'Kok bisa?' tidak melewati batas shot",
      all(not (e["s"] < 11.467 < e["e"]) for e in wsubs))
check("word-level: maks 2 baris per entri",
      all(len(e["text"].split("\n")) <= 2 for e in wsubs))
check("word-level: kata emphasis ditandai",
      any(w.get("emphasis") for e in wsubs for w in e["words"]))
ass_text, n_dialogue = submod.format_ass(wsubs)
check("ASS: PlayRes 1080x1920", "PlayResX: 1080" in ass_text
      and "PlayResY: 1920" in ass_text)
check("ASS: 1 Dialogue per kata aktif", n_dialogue == len(words),
      f"{n_dialogue} vs {len(words)} kata")
check("ASS: kata emphasis di-highlight terracotta",
      "1c&H00436BD9&" in ass_text)
check("ASS: ada pop lembut (fscx108)", "fscx108" in ass_text)
check("ASS: font tetap Source Sans 3", "Source Sans 3" in ass_text)
# SRT lama tetap benar + hormat batas shot.
subs = submod.build_subtitles(
    [{"text": "Kok bisa? Rahasianya ada di sayap.", "s": 10.0, "e": 12.86}],
    shot_boundaries=bounds)
check("SRT: frasa melewati batas shot terpotong jadi 2",
      len(subs) == 2 and abs(subs[0]["e"] - 11.467) < 0.01,
      f"{subs}")
check("SRT: tidak ada entri melewati batas",
      all(not (s["s"] < 11.467 < s["e"]) for s in subs))

print("== shorts_ui_sim.py: zona subtitle vs UI platform ==")
from PIL import Image  # noqa: E402
frame = os.path.join(TMP, "frame.jpg")
Image.new("RGB", (1080, 1920), (244, 240, 232)).save(frame)
rep = shorts_ui_sim.check_overlap(
    shorts_ui_sim.DEFAULT_SUB_ZONE,
    shorts_ui_sim.UI_ZONES["youtube"])
check("sim: posisi pilot (MarginV 150) TIDAK LOLOS di YouTube",
      rep["verdict"] == "TIDAK LOLOS", f"{rep['total_overlap_pct']}%")
check("sim: penabrak utama = info bawah (>=90% zona)",
      any(h["overlap_pct_subtitle"] > 90 for h in rep["hits"]))
rec = shorts_ui_sim.recommend_position(rep, shorts_ui_sim.DEFAULT_SUB_ZONE)
check("sim: rekomendasi MarginV 300-400 (bukan tengah layar)",
      300 <= rec["margin_v_baru"] <= 400, f"{rec['margin_v_baru']}")
fixed_zone = (90, 1460, 940, 1570)  # MarginV 350
for plat in ("youtube", "tiktok", "reels"):
    r2 = shorts_ui_sim.check_overlap(fixed_zone, shorts_ui_sim.UI_ZONES[plat])
    check(f"sim: posisi rekomendasi LOLOS di {plat}",
          r2["verdict"] == "LOLOS", f"{r2['total_overlap_pct']}%")
prev = os.path.join(TMP, "preview.png")
rep3 = shorts_ui_sim.simulate(frame, "youtube", fixed_zone, prev)
check("sim: preview PNG tertulis", os.path.getsize(prev) > 1000)

print(f"\n{PASS} lolos, {FAIL} gagal")
sys.exit(1 if FAIL else 0)
