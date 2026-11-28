#!/usr/bin/env python3
"""generate --title "..." — title-driven pipeline "GIMANA SIH?" (Fase 5).

Satu perintah, 15 langkah master prompt §11:

  1. Title Analysis            (tools/research.py — judul ambigu BERHENTI)
  2. Topic Research / Fact Validation (findings.json dari riset web agen)
  3. Script Generation         (tools/scriptgen.py — draf / from-text)
  4. Storyboard Planning       (tools/director.py v2 — plan + story.js)
  5. Scene JSON Generation     (tools/scene_json.py)
  6. Visual Asset Selection    (Director: komposisi Fase 1 dari teks)
  7. Character Animation       (Director: cameo/ekspresi/pose Benih)
  8. Scene Composition         (Director: composeScene via story.js)
  9. TTS Text Normalization    (tools/tts_normalize.py — teks asli utuh)
 10. Voice Generation          (ElevenLabs via konektor custom.elevenlabs;
                               Eric sementara, cache hash — hemat kredit)
 11. Subtitle Generation       (tools/subtitles.py — SRT + ASS word-level)
 12. Audio Arrangement         (tools/bgm.py + sfx.py + mix.py ducking)
 13. Timeline Rendering        (tools/render-full.mjs / render.mjs)
 14. Quality Control           (tools/qc-frames.py + QC kreatif dasar)
 15. Final MP4 Export          (tools/finish.sh — hanya --render full)

GERBANG (tidak ada render membabi buta):
  - Judul ambigu -> BERHENTI (exit 2) dengan pertanyaan klarifikasi,
    TANPA --confirm pun tetap berhenti.
  - Tanpa --findings dan tanpa fakta.json di out-dir -> BERHENTI
    (exit 3) dengan brief riset + template findings.
  - Tanpa --confirm -> BERHENTI SETELAH RENCANA (langkah 1-5): mencetak
    analisis + naskah + plan + scene JSON draf, tanpa VO (tanpa kredit)
    dan tanpa render. Jalankan lagi dengan --confirm untuk lanjut.
  - --confirm -> lanjut VO + timing Whisper + subtitle + mix + scene
    JSON final + QC pra-render. Tanpa --render, berhenti di sini.
  - --render smoke -> + render shot 1 (maks 150 frame = 5 dtk) + QC frame.
  - --render full -> + render SEMUA frame + finish.sh -> MP4 final + QC.
    (Lama: ~2,3 dtk/frame; 50 dtk ~ 60-80 menit. Hanya bila perlu.)

Riset web TIDAK dilakukan CLI ini: browser.search/browser.open adalah
kerja agen/host — hasilnya diserahkan sebagai --findings (lihat
tools/research.py --template). Begitu pula naskah final: draf otomatis
ditinjau manusia; bila kaku, tulis ulang lewat --script (format blok
scriptgen) lalu jalankan lagi.

Pemakaian:
  python3 tools/generate.py --title "Kenapa ...?" [--episode 3]
      [--duration-target 50] [--out-dir ...] [--findings findings.json]
      [--script script.txt] [--category SAINS] [--history history.json]
      [--dry-run] [--confirm] [--render smoke|full] [--no-bgm]
  python3 tools/generate.py --title "Kenapa Itu Begitu?"
      # berhenti: judul ambigu, exit 2

Keluar (exit code): 0 ok · 1 error alat/validasi · 2 judul ambigu ·
3 riset belum ada · 4 VO/timing gagal (kredit aman — cache dicek dulu).

Stdlib saja. Subprocess ke tools repo + helper konektor ElevenLabs.
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOLS = os.path.join(REPO, "tools")
sys.path.insert(0, TOOLS)

import research as _research  # noqa: E402
import scriptgen as _scriptgen  # noqa: E402
import scene_json as _scene_json  # noqa: E402

# Voice sementara (keputusan Ageel 27 Nov 2026) + final — sinkron dengan
# config/voice.yaml. Talya (final) TIDAK dipakai di sini: butuh upgrade
# Starter (402 di Free plan) — upgrade TERTUNDA, jangan dilakukan.
VOICE_TEMP_ID = "cjVigY5qzO86Huf0OWal"   # Eric — "Smooth, Trustworthy"
VOICE_TEMP_NAME = "Eric"
VOICE_FINAL_ID = "rh16DBXwtscjdPFeMBYf"  # Talya — final setelah upgrade
VOICE_MODEL = "eleven_multilingual_v2"
VOICE_SETTINGS = {"stability": 0.5, "similarity": 0.75, "style": 0.0,
                  "speed": 1.05}
ELEVENLABS_BIN = os.path.expanduser(
    "~/workspace/custom-connectors/custom.elevenlabs/bin/elevenlabs.py")
FPS = 30
SMOKE_MAX_FRAMES = 150  # 5 detik @30 fps


class Fail(Exception):
    def __init__(self, msg, code=1):
        super().__init__(msg)
        self.code = code


# --- util -------------------------------------------------------------------
def log_step(log, name, status, note=""):
    entry = {"step": name, "status": status, "note": note,
             "at": datetime.now(timezone.utc).isoformat()}
    log.append(entry)
    print("[%s] %s%s" % (status, name, (" — " + note) if note else ""))


def run(cmd, cwd=None, env=None, check=True):
    """Jalankan perintah; gagal -> Fail dengan output terakhir."""
    print("  $ " + " ".join(str(c) for c in cmd))
    r = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True)
    out = (r.stdout or "") + (r.stderr or "")
    if out.strip():
        for line in out.strip().splitlines()[-25:]:
            print("    " + line)
    if check and r.returncode != 0:
        raise Fail("perintah gagal (exit %d): %s\n%s"
                   % (r.returncode, " ".join(str(c) for c in cmd),
                      out.strip()[-1500:]), code=1)
    return r


def slugify(title):
    return _research.slugify(title)


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save_json(path, data):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")


def ffprobe_duration(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                        "format=duration", "-of",
                        "default=noprint_wrappers=1:nokey=1", path],
                       capture_output=True, text=True)
    try:
        return float(r.stdout.strip())
    except (ValueError, TypeError):
        return None


def find_python_with_whisper():
    """Python yang punya faster-whisper (venv pilot) — kalau tidak ada,
    kembalikan sys.executable dan biarkan timing.py yang memberi error."""
    cands = [
        os.path.join(REPO, "..", "..", "pilot-pesawat", "venv", "bin",
                     "python"),
        os.path.expanduser("~/workspace/gimana-sih-audit/pilot-pesawat/"
                           "venv/bin/python"),
    ]
    for c in cands:
        c = os.path.normpath(c)
        if os.path.isfile(c):
            r = subprocess.run([c, "-c", "import faster_whisper"],
                               capture_output=True)
            if r.returncode == 0:
                return c
    return sys.executable


def ensure_playwright_link():
    """Symlink <repo>/node_modules/playwright (pola tools/setup.sh):
    driver .mjs di repo butuh playwright ter-resolve dari repo."""
    link = os.path.join(REPO, "node_modules", "playwright")
    if os.path.exists(link):
        return link
    srcs = [
        os.path.join(REPO, "..", "fase3-work", "node_modules", "playwright"),
        os.path.expanduser("~/workspace/gimana-sih-audit/tahap3/"
                           "fase3-work/node_modules/playwright"),
        os.path.expanduser("~/.npm/_npx/e41f203b7505f1fb/node_modules/"
                           "playwright"),
    ]
    for s in srcs:
        s = os.path.normpath(s)
        if os.path.exists(s):
            os.makedirs(os.path.dirname(link), exist_ok=True)
            os.symlink(s, link)
            print("  playwright: symlink %s -> %s" % (link, s))
            return link
    raise Fail("playwright tidak ditemukan — pasang dulu (npm install di "
               "repo, atau jalankan tools/setup.sh). Render dibatalkan.",
               code=1)


def resolve_three_module():
    """three.module.js r160 — tanpa download bila sudah ada di mesin."""
    cands = [
        os.path.join(REPO, "node_modules", "three", "build",
                     "three.module.js"),
        os.path.expanduser("~/.cache/gimana-sih/vendor/three.module.js"),
        os.path.join(REPO, "..", "fase3-work", "web", "lib",
                     "three.module.js"),
        "/tmp/fase2-render/web-langit/lib/three.module.js",
    ]
    for c in cands:
        c = os.path.normpath(c)
        if os.path.isfile(c):
            return c
    return None


def build_toon_js(web_dir):
    """toon.js dari vendor/toon.ts (strip tipe, pola tools/setup.sh)."""
    src = os.path.join(REPO, "vendor", "toon.ts")
    out = os.path.join(web_dir, "toon.js")
    if not os.path.isfile(src):
        raise Fail("vendor/toon.ts tidak ditemukan di repo.", code=1)
    js = ("const m=require('node:module'),fs=require('fs');"
          "fs.writeFileSync(process.env.TOON_OUT,"
          "m.stripTypeScriptTypes(fs.readFileSync(process.env.TOON_TS,"
          "'utf8'),{mode:'transform'}))")
    env = dict(os.environ, TOON_TS=src, TOON_OUT=out)
    r = subprocess.run(["node", "-e", js], env=env, capture_output=True,
                       text=True)
    if r.returncode != 0:
        raise Fail("gagal strip tipe toon.ts: " + (r.stderr or "")[-500:],
                   code=1)
    return out


def assemble_web(out_dir, story_path):
    """Rakit folder web untuk render: engine/ + toon.js + three + story.js."""
    web_dir = os.path.join(out_dir, "web")
    if os.path.exists(web_dir):
        shutil.rmtree(web_dir)
    shutil.copytree(os.path.join(REPO, "engine"), web_dir)
    build_toon_js(web_dir)
    three = resolve_three_module()
    if three is None:
        # Jalan terakhir: unduh three r160 (~1 MB tarball) — butuh internet.
        print("  three.module.js tidak ditemukan — mengunduh three@0.160.0 "
              "(~1 MB, sekali saja)...")
        tmp = os.path.join(out_dir, "_three-dl")
        os.makedirs(tmp, exist_ok=True)
        run(["npm", "pack", "three@0.160.0"], cwd=tmp)
        import tarfile
        with tarfile.open(os.path.join(tmp, "three-0.160.0.tgz")) as tf:
            tf.extract("package/build/three.module.js", tmp)
        three = os.path.join(tmp, "package", "build", "three.module.js")
    lib_dir = os.path.join(web_dir, "lib")
    os.makedirs(lib_dir, exist_ok=True)
    shutil.copyfile(three, os.path.join(lib_dir, "three.module.js"))
    shutil.copyfile(story_path, os.path.join(web_dir, "story.js"))
    print("  web: %s (three dari %s)" % (web_dir, three))
    return web_dir


# --- langkah pipeline -------------------------------------------------------
def step_title(args, log):
    analysis = _research.analyze_title(args.title)
    print("analisis judul: %s" % analysis["verdict"])
    for r in analysis["reasons"]:
        print("  ALASAN: " + r)
    for q in analysis["clarifying_questions"]:
        if q != "—":
            print("  KLARIFIKASI: " + q)
    if analysis["ambiguous"]:
        log_step(log, "title-analysis", "STOP-AMBIGU",
                 "judul ambigu — minta klarifikasi, tidak mengarang")
        raise Fail("JUDUL AMBIGU — pipeline berhenti.\n"
                   + "\n".join("  - " + r for r in analysis["reasons"])
                   + "\nPerbaiki judulnya, mis. sebut subjek + fenomena "
                     "yang ditanyakan ('Kenapa <subjek> <fenomena>?'), "
                     "lalu jalankan lagi.", code=2)
    log_step(log, "title-analysis", "OK",
             "slug=%s kata-konten=%s" % (analysis["slug"],
                                         ",".join(analysis["content_words"])))
    return analysis


def step_research(args, out_dir, analysis, log):
    fakta_p = os.path.join(out_dir, "fakta.json")
    brief_p = os.path.join(out_dir, "brief.json")
    if args.findings:
        r = run([sys.executable, os.path.join(TOOLS, "research.py"),
                 "--title", args.title, "--findings", args.findings,
                 "--out-dir", out_dir]
                + (["--episode", str(args.episode)] if args.episode else [])
                + (["--category", args.category] if args.category else [])
                + ["--duration-target", str(args.duration_target)])
        log_step(log, "research", "OK", "dari --findings")
    elif os.path.isfile(fakta_p) and os.path.isfile(brief_p):
        print("  riset: memakai fakta.json + brief.json yang sudah ada di %s"
              % out_dir)
        log_step(log, "research", "OK", "fakta+brief sudah ada (reuse)")
    else:
        log_step(log, "research", "STOP-BUTUH-RISET")
        raise Fail("RISET BELUM ADA — pipeline berhenti sebelum mengarang "
                   "fakta.\n"
                   "  1) Riset judul ini dari sumber tepercaya "
                   "(browser.search/browser.open).\n"
                   "  2) Isi template findings.json:\n"
                   "       python3 tools/research.py --title %r --template\n"
                   "  3) Jalankan lagi dengan --findings findings.json\n"
                   "  (atau letakkan fakta.json + brief.json di %s)"
                   % (args.title, out_dir), code=3)
    return load_json(fakta_p), load_json(brief_p)


def step_script(args, out_dir, fakta, brief, log):
    naskah_p = os.path.join(out_dir, "naskah.json")
    tts_p = os.path.join(out_dir, "naskah-tts.json")
    cmd = [sys.executable, os.path.join(TOOLS, "scriptgen.py"),
           "--fakta", os.path.join(out_dir, "fakta.json"),
           "--brief", os.path.join(out_dir, "brief.json"),
           "--out", naskah_p, "--tts-out", tts_p,
           "--duration-target", str(args.duration_target)]
    if args.script:
        cmd += ["--mode", "from-text", "--text", args.script]
    else:
        cmd += ["--mode", "draft"]
    run(cmd, cwd=REPO)
    naskah = load_json(naskah_p)
    log_step(log, "script", "OK",
             "%d kata (~%.1f dtk), %d shot"
             % (naskah["total_words"], naskah["estimated_duration_s"],
                len(naskah["shots"])))
    return naskah


def step_director(args, out_dir, phrases=None, subdir="plan"):
    plan_dir = os.path.join(out_dir, subdir)
    os.makedirs(plan_dir, exist_ok=True)
    history_p = args.history or os.path.join(out_dir, "history.json")
    cmd = [sys.executable, os.path.join(TOOLS, "director.py"),
           "--naskah", os.path.join(out_dir, "naskah.json"),
           "--fakta", os.path.join(out_dir, "fakta.json"),
           "--brief", os.path.join(out_dir, "brief.json"),
           "--history", history_p,
           "--out-dir", plan_dir]
    if phrases:
        cmd += ["--phrases", phrases]
    run(cmd, cwd=REPO)
    return plan_dir


def step_scene(out_dir, plan_dir, extra=None):
    scene_p = os.path.join(out_dir, "scene.json")
    cmd = [sys.executable, os.path.join(TOOLS, "scene_json.py"),
           "--plan", os.path.join(plan_dir, "plan.json"),
           "--naskah", os.path.join(out_dir, "naskah.json"),
           "--brief", os.path.join(out_dir, "brief.json"),
           "--fakta", os.path.join(out_dir, "fakta.json"),
           "--naskah-tts", os.path.join(out_dir, "naskah-tts.json"),
           "--out", scene_p]
    if extra:
        for k, v in extra.items():
            if v:
                cmd += ["--" + k.replace("_", "-"), v]
    run(cmd, cwd=REPO)
    return scene_p


def voice_cache_name(tts_text, voice_id):
    h = hashlib.sha256("|".join([tts_text, voice_id, VOICE_MODEL,
                                 json.dumps(VOICE_SETTINGS,
                                            sort_keys=True)]).encode("utf-8"))
    return "voice-%s.mp3" % h.hexdigest()[:16]


def step_voice(args, out_dir, naskah_tts, log):
    """VO Eric via helper konektor (vault) — cache hash, hemat kredit."""
    tts_text = " ".join(s.get("tts_text", "") for s in
                        naskah_tts.get("shots", [])).strip()
    voice_id = args.voice or VOICE_TEMP_ID
    if voice_id == VOICE_FINAL_ID:
        print("  PERINGATAN: voice Talya butuh upgrade Starter (402 di Free "
              "plan) — bila gagal, pakai Eric sementara (default).")
    cache = os.path.join(out_dir, voice_cache_name(tts_text, voice_id))
    meta_p = os.path.splitext(cache)[0] + ".meta.json"
    chars = len(tts_text)
    est_credits = round(chars * 1.1)
    if os.path.isfile(cache) and os.path.getsize(cache) > 0:
        print("  VO: cache hit %s — generate dilewati (tanpa biaya)"
              % os.path.basename(cache))
        dur = ffprobe_duration(cache)
        meta = {"voice_id": voice_id, "voice_name": VOICE_TEMP_NAME,
                "model": VOICE_MODEL, "settings": VOICE_SETTINGS,
                "characters": chars, "credits_estimate": est_credits,
                "out": cache, "duration_s": dur, "cached": True}
        save_json(meta_p, meta)
        log_step(log, "voice", "OK-CACHE", "%s (%.1f dtk)" % (
            os.path.basename(cache), dur or 0))
        return cache, meta
    print("  VO: estimasi %d karakter ≈ %d kredit (Eric, %s)"
          % (chars, est_credits, VOICE_MODEL))
    run([sys.executable, ELEVENLABS_BIN, "tts",
         "--voice-id", voice_id, "--text", tts_text, "--out", cache,
         "--model", VOICE_MODEL,
         "--stability", str(VOICE_SETTINGS["stability"]),
         "--similarity", str(VOICE_SETTINGS["similarity"]),
         "--style", str(VOICE_SETTINGS["style"]),
         "--speed", str(VOICE_SETTINGS["speed"])])
    if not os.path.isfile(cache) or os.path.getsize(cache) == 0:
        raise Fail("VO gagal: file MP3 tidak tertulis: %s" % cache, code=4)
    dur = ffprobe_duration(cache)
    meta = {"voice_id": voice_id, "voice_name": VOICE_TEMP_NAME,
            "model": VOICE_MODEL, "settings": VOICE_SETTINGS,
            "characters": chars, "credits_estimate": est_credits,
            "out": cache, "duration_s": dur, "cached": False}
    save_json(meta_p, meta)
    log_step(log, "voice", "OK", "%s, %.1f dtk, ~%d kredit"
             % (os.path.basename(cache), dur or 0, est_credits))
    return cache, meta


def step_timing(args, out_dir, voice_path, meta, log):
    """Whisper timing -> align frasa (subtitle menyusul setelah rebuild)."""
    py = find_python_with_whisper()
    naskah = load_json(os.path.join(out_dir, "naskah.json"))
    naskah_txt = os.path.join(out_dir, "naskah.txt")
    with open(naskah_txt, "w", encoding="utf-8") as f:
        f.write(" ".join(s["text"] for s in naskah["shots"]))
    timing_dir = os.path.join(out_dir, "timing")
    run([py, os.path.join(TOOLS, "timing.py"), voice_path, naskah_txt,
         "--out", timing_dir])
    # Frasa-final: emphasis dari naskah (bukan default pilot).
    emphasis = sorted({e for s in naskah["shots"]
                       for e in s.get("emphasis", []) if e})
    pattern = "|".join(re.escape(e) for e in emphasis) or r"\b\B"
    phrases_final = os.path.join(out_dir, "phrases-final.json")
    run([sys.executable, os.path.join(TOOLS, "align-phrases.py"),
         "--naskah", os.path.join(out_dir, "naskah.json"),
         "--words", os.path.join(timing_dir, "words.json"),
         "--out", phrases_final, "--emphasis", pattern,
         "--voice", VOICE_TEMP_NAME])
    pf = load_json(phrases_final)
    meta["duration_s"] = pf.get("duration_s")
    meta["words_script"] = pf.get("total_words_script")
    meta["words_whisper"] = pf.get("total_words_whisper")
    save_json(os.path.splitext(voice_path)[0] + ".meta.json", meta)
    log_step(log, "timing", "OK",
             "Whisper %.2f dtk, %d kata naskah / %d kata Whisper"
             % (pf.get("duration_s", 0), pf.get("total_words_script", 0),
                pf.get("total_words_whisper", 0)))
    return phrases_final


def step_subtitles(args, out_dir, phrases_final, plan_dir, log):
    """Subtitle SRT + ASS word-level — batas shot dari plan FINAL."""
    srt = os.path.join(out_dir, "subtitles.srt")
    ass = os.path.join(out_dir, "subtitles.ass")
    run([sys.executable, os.path.join(TOOLS, "subtitles.py"),
         os.path.join(out_dir, "timing", "words.json"),
         os.path.join(out_dir, "timing", "phrases.json"),
         "--out", srt,
         "--shots", os.path.join(plan_dir, "plan.json"),
         "--ass", ass,
         "--naskah", os.path.join(out_dir, "naskah.json"),
         "--phrases-final", phrases_final])
    log_step(log, "subtitles", "OK", "SRT + ASS word-level (batas shot final)")
    return srt, ass


def step_audio(args, out_dir, voice_path, meta, plan_dir, phrases_final, log):
    """BGM + SFX generatif original, mix dengan ducking (Fase 4)."""
    dur = meta.get("duration_s") or ffprobe_duration(voice_path)
    music = os.path.join(out_dir, "music.wav")
    sfx = os.path.join(out_dir, "sfx.wav")
    mix = os.path.join(out_dir, "mix.wav")
    if args.no_bgm:
        for stem in (music, sfx):
            run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i",
                 "anullsrc=r=44100:cl=stereo", "-t", str(dur), stem])
        log_step(log, "audio-stems", "OK", "stem sunyi (--no-bgm)")
    else:
        run([sys.executable, os.path.join(TOOLS, "bgm.py"),
             "--duration", str(dur), "--out", music])
        run([sys.executable, os.path.join(TOOLS, "sfx.py"),
             "--duration", str(dur),
             "--plan", os.path.join(plan_dir, "plan.json"),
             "--phrases", phrases_final, "--out", sfx])
        log_step(log, "audio-stems", "OK", "BGM + SFX %.1f dtk" % dur)
    run([sys.executable, os.path.join(TOOLS, "mix.py"),
         voice_path, music, sfx, "--out", mix])
    log_step(log, "mix", "OK", "ducking aktif (default Fase 4)")
    return music, sfx, mix


def qc_report(out_dir, plan, scene, meta=None, smoke=None, mp4=None):
    """QC teknis + kreatif dasar (§12) — dirangkum ke qc-report.json/.md."""
    tech, crea = {}, {}
    naskah = load_json(os.path.join(out_dir, "naskah.json"))
    total_frames = plan.get("total_frames", 0)
    tech["frames_expected"] = total_frames
    tech["fps"] = FPS
    tech["resolution"] = "1080x1920"
    tech["duration_s"] = round(total_frames / FPS, 2)
    tech["duration_target_s"] = (45, 55)
    tech["duration_in_target"] = 45 <= total_frames / FPS <= 55
    tech["timing_source"] = plan.get("timing_source", "")
    tech["timing_is_real_whisper"] = "Whisper nyata" in tech["timing_source"]
    pf = None
    pf_p = os.path.join(out_dir, "phrases-final.json")
    if os.path.isfile(pf_p):
        pf = load_json(pf_p)
        tech["words_script"] = pf.get("total_words_script")
        tech["words_whisper"] = pf.get("total_words_whisper")
        # Cakupan kata Whisper vs kata naskah (align) — bukan vs hitungan
        # kata scriptgen (token "—" dihitung beda di kedua tempat).
        tech["words_whisper_coverage_pct"] = round(
            100.0 * (pf.get("total_words_whisper") or 0)
            / max(pf.get("total_words_script") or 1, 1), 1)
        tech["phrases"] = sum(len(s.get("phrases", []))
                              for s in pf.get("shots", []))
    srt_p = os.path.join(out_dir, "subtitles.srt")
    tech["subtitles_srt"] = os.path.isfile(srt_p)
    tech["subtitles_ass"] = os.path.isfile(
        os.path.join(out_dir, "subtitles.ass"))
    tech["mix_wav"] = os.path.isfile(os.path.join(out_dir, "mix.wav"))
    if tech["mix_wav"]:
        tech["mix_duration_s"] = ffprobe_duration(
            os.path.join(out_dir, "mix.wav"))
    tech["missing_assets"] = [
        p for p in ("fakta.json", "brief.json", "naskah.json",
                    "naskah-tts.json", "plan/plan.json", "plan/story.js",
                    "scene.json")
        if not os.path.isfile(os.path.join(out_dir, p))]
    if smoke:
        tech["smoke"] = smoke
    if mp4:
        tech["mp4"] = mp4
    # Kreatif dasar (dihitung, bukan dinilai pura-pura).
    div = plan.get("diversity", {})
    crea["hook_first_sentence_words"] = len(
        _scriptgen.sentences(naskah["shots"][0]["text"])[0].split())
    crea["hook_has_question"] = "?" in naskah["shots"][0]["text"]
    crea["distinct_compositions"] = div.get("distinct_compositions", [])
    crea["composition_count"] = len(div.get("distinct_compositions", []))
    crea["diversity_ok"] = bool(div.get("ok"))
    crea["max_composition_run"] = div.get("max_composition_run")
    crea["sections_present"] = (plan.get("story_structure", {})
                                .get("sections_present", []))
    crea["conclusion_present"] = "CONCLUSION" in crea["sections_present"]
    crea["warnings"] = (plan.get("story_structure", {}).get("warnings", []))
    crea["tempo_wps"] = round(
        naskah.get("total_words", 0) / max(total_frames / FPS, 1), 2)
    flags = []
    if not crea["hook_has_question"]:
        flags.append("hook tanpa tanda tanya")
    if crea["hook_first_sentence_words"] > 8:
        flags.append("kalimat pertama hook > 8 kata (pertanyaan mungkin "
                     "lewat 3 detik)")
    # Judul on-screen terpotong di tengah frasa (baris terakhir berakhir
    # dengan kata gantung: "saat", "di", "dan", ...) — build_title
    # Director memotong pertanyaan panjang ke 3 baris; kata terakhir yang
    # menggantung terbaca seperti kalimat belum selesai.
    _dangling_end = {"saat", "ketika", "di", "ke", "dari", "dan", "yang",
                     "karena", "atau", "dengan", "untuk", "pada", "dalam",
                     "adalah", "itu", "ini", "sambil", "lalu", "kemudian",
                     "sebuah", "para"}
    for s in plan.get("shots", []):
        title = s.get("title") or []
        lines = [ln.get("t", "") for ln in title if isinstance(ln, dict)]
        if lines:
            last_word = lines[-1].strip().split()[-1].lower().strip(".,;:!?")
            if last_word in _dangling_end:
                flags.append("judul shot %d terpotong di tengah frasa "
                             "(baris terakhir: '%s')"
                             % (s.get("shot"), lines[-1].strip()))
    if crea["composition_count"] < 4:
        flags.append("komposisi berbeda < 4 — video berisiko monoton")
    if not crea["conclusion_present"]:
        flags.append("CONCLUSION tidak ada — pertanyaan judul tidak dijawab")
    if not tech["duration_in_target"]:
        flags.append("durasi %.1f dtk di luar target 45-55 dtk"
                     % tech["duration_s"])
    report = {"generated_at": datetime.now(timezone.utc).isoformat(),
              "technical": tech, "creative": crea,
              "flags_butuh_tinjauan_manusia": flags,
              "verdict": ("LOLOS (cek visual tetap wajib sebelum publish)"
                          if not flags and not tech["missing_assets"]
                          else "PERLU TINJAUAN — lihat flags")}
    save_json(os.path.join(out_dir, "qc-report.json"), report)
    lines = ["# QC Report — %s" % plan.get("title", ""),
             "",
             "Verdict: **%s**" % report["verdict"],
             "",
             "## Teknis",
             "",
             "- Frame: %d @%d fps, 1080x1920, durasi %.2f dtk %s"
             % (tech["frames_expected"], FPS, tech["duration_s"],
                "(dalam target 45-55)" if tech["duration_in_target"]
                else "(DI LUAR TARGET 45-55)"),
             "- Timing: %s" % tech["timing_source"][:100],
             "- Subtitle: SRT %s, ASS %s%s"
             % (tech["subtitles_srt"], tech["subtitles_ass"],
                (", %d frasa, kata Whisper %s%% dari kata naskah"
                 % (tech.get("phrases", 0),
                    tech.get("words_whisper_coverage_pct")))
                if pf else ""),
             "- Mix: %s" % ("ada" if tech["mix_wav"] else "belum ada"),
             "- Aset hilang: %s" % (tech["missing_assets"] or "tidak ada"),
             ]
    if smoke:
        lines += ["- Smoke render: %d frame, layout issues %s, zona "
                  "subtitle maks %s%%, frame hitam %s"
                  % (smoke.get("frames", 0), smoke.get("layout_issues"),
                     smoke.get("subtitle_zone_max_pct"),
                     smoke.get("black_frames"))]
    if mp4:
        lines += ["- MP4 final: %s (%.1f dtk, %s, loudness %s LUFS)"
                  % (mp4.get("file"), mp4.get("duration_s", 0),
                     mp4.get("resolution", "?"), mp4.get("loudness_lufs"))]
    lines += ["",
              "## Kreatif (dasar)",
              "",
              "- Hook: %d kata kalimat pertama, tanda tanya: %s"
              % (crea["hook_first_sentence_words"],
                 "ya" if crea["hook_has_question"] else "tidak"),
              "- Komposisi berbeda: %d (%s), diversity ok: %s, run maks: %s"
              % (crea["composition_count"],
                 ", ".join(crea["distinct_compositions"]),
                 crea["diversity_ok"], crea["max_composition_run"]),
              "- Bagian: %s" % ", ".join(crea["sections_present"]),
              "- Tempo: %s kata/detik" % crea["tempo_wps"],
              "- Peringatan plan: %s" % (crea["warnings"] or "tidak ada"),
              "",
              "## Flags (butuh tinjauan manusia)",
              "",
              ] + (["- " + f for f in flags] or ["- tidak ada"])
    with open(os.path.join(out_dir, "qc-report.md"), "w",
              encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    return report


# --- render -----------------------------------------------------------------
LAYOUT_PROBE_JS = r"""
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const [,, webDir, framesArg, outPath] = process.argv;
const frames = framesArg.split(',').map(Number);
const root = path.resolve(webDir);
const srv = http.createServer((q, s) => {
  const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : 'text/html' });
  fs.createReadStream(p).pipe(s);
}).listen(0);
await new Promise((r) => srv.on('listening', r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
const logs = [];
pg.on('pageerror', (e) => logs.push('ERR ' + e.message));
pg.on('console', (m) => { if (m.type() === 'error') logs.push('PAGE-ERR ' + m.text()); });
await pg.goto(`http://localhost:${srv.address().port}/index.html`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) { console.log('page error'); process.exit(1); }
const fonts = await pg.evaluate(() => window.__fontsStatus || null);
const out = { fontsAtReady: fonts, frames: [], logs };
for (const f of frames) {
  const d = await pg.evaluate((f) => {
    window.renderFrame(f);
    return { layout: window.__layout || null };
  }, f);
  const lay = d.layout || {};
  out.frames.push({ frame: f, shot: lay.shot || null, preset: lay.preset || null,
    issues: (lay.issues || []).concat(((lay.inner || {}).issues || [])) });
}
fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
console.log(`layout-probe: ${frames.length} frame, issues=${out.frames.reduce((a, x) => a + x.issues.length, 0)}`);
await b.close(); srv.close();
"""


def step_smoke_render(args, out_dir, plan, log):
    """Render shot 1 (maks 150 frame = 5 dtk) + QC frame + probe layout."""
    ensure_playwright_link()
    plan_dir = os.path.join(out_dir, "plan")
    story = os.path.join(plan_dir, "story.js")
    web_dir = assemble_web(out_dir, story)
    total = plan.get("total_frames", 0)
    n = min(total, SMOKE_MAX_FRAMES)
    frames_dir = os.path.join(out_dir, "smoke-frames")
    os.makedirs(frames_dir, exist_ok=True)
    env = dict(os.environ, WEB=web_dir, RESUME="1")
    run(["node", os.path.join(TOOLS, "render.mjs"), frames_dir,
         "0-%d" % (n - 1), "1", "0.96"], cwd=REPO, env=env)
    # Probe layout (window.__layout) per frame smoke. ESM me-resolve
    # 'playwright' dari lokasi file probe — karena probe ditulis di
    # out-dir (bukan repo), perlu symlink node_modules di out-dir juga.
    link = os.path.join(out_dir, "node_modules", "playwright")
    if not os.path.exists(link):
        os.makedirs(os.path.dirname(link), exist_ok=True)
        os.symlink(os.path.join(REPO, "node_modules", "playwright"), link)
    probe = os.path.join(out_dir, "smoke-layout.json")
    probe_js = os.path.join(out_dir, "smoke-layout-probe.mjs")
    with open(probe_js, "w", encoding="utf-8") as f:
        f.write(LAYOUT_PROBE_JS)
    # Sampel frame untuk probe layout: awal/akhir + tiap 15 frame +
    # batas shot dalam jangkauan (layout issue biasanya statis per shot;
    # probe semua frame = 150 x ~2,4 dtk tanpa nilai tambah).
    probe_frames = sorted({0, n - 1} | set(range(0, n, 15)) |
                          {s["frames"]["a"] for s in plan.get("shots", [])
                           if 0 < s["frames"]["a"] < n} |
                          {s["frames"]["b"] for s in plan.get("shots", [])
                           if 0 < s["frames"]["b"] < n})
    frame_list = ",".join(str(f) for f in probe_frames)
    run(["node", probe_js, web_dir, frame_list, probe], cwd=REPO)
    probe_data = load_json(probe)
    layout_issues = sum(len(x.get("issues", [])) for x in
                        probe_data.get("frames", []))
    # QC frame: zona subtitle + hitam + hilang (qc-frames.py). Warna latar
    # zona TIDAK diasumsikan krem kartu (237,233,225): komposisi full-bleed
    # (kinetic/dll.) menampilkan latar set editorial (~225,221,210) di
    # zona — yang dicek adalah zona itu SERAGAM + bersih, jadi --bg diambil
    # dari median zona frame pertama smoke.
    bg = "237,233,225"
    try:
        import numpy as _np
        from PIL import Image as _Image
        _a = _np.asarray(_Image.open(
            os.path.join(frames_dir, "f0000.jpg")).convert("RGB"))
        _med = _np.median(_a[1560:1780, 60:1020].reshape(-1, 3), axis=0)
        bg = ",".join(str(int(v)) for v in _med)
        print("  qc-frames: --bg zona (median frame pertama) = %s" % bg)
    except Exception as e:  # noqa: BLE001 - fallback ke default pilot
        print("  qc-frames: median zona gagal (%s) — pakai default %s"
              % (e, bg))
    qa_out = os.path.join(frames_dir, "qa_frames.json")
    wipe = sorted({s["frames"]["a"] for s in plan.get("shots", [])
                   if 0 < s["frames"]["a"] < n})
    run([sys.executable, os.path.join(TOOLS, "qc-frames.py"), frames_dir,
         "--total", str(n), "--out", qa_out, "--bg", bg,
         "--wipe-starts", ",".join(map(str, wipe)) if wipe else "999999",
         "--sample", "0,%d" % (n - 1)])
    qa = load_json(qa_out)
    smoke = {
        "frames": n,
        "seconds": round(n / FPS, 2),
        "layout_issues": layout_issues,
        "layout_issue_frames": [x["frame"] for x in probe_data["frames"]
                                if x.get("issues")][:20],
        "subtitle_zone_max_pct": qa.get("subtitle_zone_max_pct_settled"),
        "subtitle_zone_max_frame": qa.get("subtitle_zone_max_frame"),
        "subtitle_zone_bad_count": qa.get("subtitle_zone_bad_count"),
        "black_frames": qa.get("black_frames"),
        "missing_frames": qa.get("missing"),
        "frames_dir": frames_dir,
    }
    log_step(log, "smoke-render", "OK" if layout_issues == 0 else "CEK",
             "%d frame, layout issues %d, zona subtitle maks %s%%"
             % (n, layout_issues, smoke["subtitle_zone_max_pct"]))
    return smoke


def step_full_render(args, out_dir, plan, log):
    """Render penuh + finish.sh -> MP4 + QC frame penuh."""
    ensure_playwright_link()
    plan_dir = os.path.join(out_dir, "plan")
    web_dir = assemble_web(out_dir, os.path.join(plan_dir, "story.js"))
    total = plan.get("total_frames", 0)
    frames_dir = os.path.join(out_dir, "frames")
    env = dict(os.environ, WEB=web_dir)
    est_min = total * 2.3 / 60
    print("  render penuh: %d frame, estimasi ~%.0f menit — RESUME aktif "
          "(crash = lanjutkan perintah yang sama)" % (total, est_min))
    run(["node", os.path.join(TOOLS, "render-full.mjs"), frames_dir,
         str(total)], cwd=REPO, env=env)
    # Encode: finish.sh butuh cwd dengan frames/ + mix.wav + engine/.
    enc = os.path.join(out_dir, "encode")
    os.makedirs(os.path.join(enc, "frames"), exist_ok=True)
    for f in os.listdir(frames_dir):
        if f.endswith(".jpg"):
            src = os.path.join(frames_dir, f)
            dst = os.path.join(enc, "frames", f)
            if not os.path.exists(dst):
                os.symlink(os.path.abspath(src), dst)
    for name in ("mix.wav",):
        shutil.copyfile(os.path.join(out_dir, name),
                        os.path.join(enc, name))
    eng_link = os.path.join(enc, "engine")
    if not os.path.exists(eng_link):
        os.symlink(os.path.join(REPO, "engine"), eng_link)
    title = plan.get("title", "short")
    run(["bash", os.path.join(TOOLS, "finish.sh"), title,
         os.path.join(out_dir, "subtitles.ass")], cwd=enc)
    mp4 = os.path.join(enc, "out", "%s.mp4" % title.replace(" ", "-"))
    if not os.path.isfile(mp4):
        raise Fail("finish.sh selesai tapi MP4 tidak ditemukan: %s" % mp4)
    dur = ffprobe_duration(mp4)
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                        "stream=width,height,r_frame_rate", "-of", "csv=p=0",
                        mp4], capture_output=True, text=True)
    qa_out = os.path.join(frames_dir, "qa_frames.json")
    wipe = sorted({s["frames"]["a"] for s in plan.get("shots", [])
                   if 0 < s["frames"]["a"]})
    run([sys.executable, os.path.join(TOOLS, "qc-frames.py"), frames_dir,
         "--total", str(total), "--out", qa_out,
         "--wipe-starts", ",".join(map(str, wipe))])
    qa = load_json(qa_out)
    mp4info = {"file": mp4, "duration_s": dur,
               "resolution": (r.stdout.strip().split(",")[:2]
                              if r.stdout.strip() else "?"),
               "loudness_lufs": None,
               "frames_missing": qa.get("missing"),
               "black_frames": qa.get("black_frames"),
               "subtitle_zone_max_pct": qa.get("subtitle_zone_max_pct_settled"),
               "layout_issues": (qa.get("driver") or {}).get(
                   "frames_with_layout_issues")}
    log_step(log, "full-render+encode", "OK",
             "MP4 %.1f dtk, layout issues %s, zona subtitle maks %s%%"
             % (dur or 0, mp4info["layout_issues"],
                mp4info["subtitle_zone_max_pct"]))
    return mp4info


# --- main -------------------------------------------------------------------
def print_plan_summary(out_dir, plan, naskah):
    print("\n================ RENCANA VIDEO (butuh --confirm) ================")
    print("Judul    : %s" % plan.get("title"))
    print("Episode  : %s | Kategori: %s | Slug: %s"
          % (plan.get("episode"), plan.get("category"), plan.get("slug")))
    print("Naskah   : %d kata, ~%.1f dtk (target 45-55), %d shot"
          % (plan.get("total_words_counted", 0),
             plan.get("estimated_duration_s", 0), len(plan.get("shots", []))))
    print("Komposisi: %s"
          % ", ".join(plan.get("diversity", {}).get("distinct_compositions",
                                                   [])))
    print("Diversity ok: %s | Cameo Benih: %d/%d"
          % (plan.get("diversity", {}).get("ok"), plan.get("cameo_total"),
             plan.get("cameo_max")))
    for w in plan.get("story_structure", {}).get("warnings", []):
        print("  PERINGATAN: " + w)
    print("Artefak  : %s" % out_dir)
    print("  fakta.json, brief.json, research-report.md")
    print("  naskah.json, naskah-tts.json")
    print("  plan/plan.json, plan/story.js, plan/phrases-estimate.json")
    print("  scene.json")
    print("Lanjut   : python3 tools/generate.py --title %r --confirm"
          " [--render smoke|full]" % plan.get("title"))
    print("=================================================================")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--title", required=True)
    ap.add_argument("--episode", type=int, default=None)
    ap.add_argument("--duration-target", type=int, default=50)
    ap.add_argument("--out-dir", default=None)
    ap.add_argument("--findings", default=None)
    ap.add_argument("--script", default=None,
                    help="file naskah blok (scriptgen from-text)")
    ap.add_argument("--category", default=None)
    ap.add_argument("--history", default=None)
    ap.add_argument("--dry-run", action="store_true",
                    help="rencana + verifikasi artefak, tanpa VO/render")
    ap.add_argument("--confirm", action="store_true",
                    help="lanjut melewati rencana (VO = kredit, render = "
                         "waktu render)")
    ap.add_argument("--render", choices=["smoke", "full"], default=None)
    ap.add_argument("--voice", default=None,
                    help="voice_id ElevenLabs (default: Eric sementara)")
    ap.add_argument("--no-bgm", action="store_true")
    args = ap.parse_args(argv)
    if args.render and not args.confirm:
        print("ERROR: --render butuh --confirm (VO + timing nyata dulu).",
              file=sys.stderr)
        return 1

    log = []
    t0 = time.time()
    try:
        # 1. Title Analysis (ambigu -> exit 2, selalu).
        analysis = step_title(args, log)
        slug = analysis["slug"]
        out_dir = (os.path.abspath(args.out_dir) if args.out_dir else
                   os.path.normpath(os.path.join(
                       REPO, "..", "..", "upgrade-engine",
                       "fase5-" + slug)))
        os.makedirs(out_dir, exist_ok=True)
        # 2. Research / validasi fakta.
        fakta, brief = step_research(args, out_dir, analysis, log)
        if args.episode is not None:
            brief["episode"] = args.episode
            save_json(os.path.join(out_dir, "brief.json"), brief)
        # 3. Script Generation.
        naskah = step_script(args, out_dir, fakta, brief, log)
        naskah_tts = load_json(os.path.join(out_dir, "naskah-tts.json"))
        # 4. Storyboard Planning (estimasi) + 5. Scene JSON draf.
        plan_dir = step_director(args, out_dir, subdir="plan-est")
        plan = load_json(os.path.join(plan_dir, "plan.json"))
        log_step(log, "director-estimate", "OK",
                 "%d shot, %d frame (~%.1f dtk), komposisi %s"
                 % (len(plan["shots"]), plan["total_frames"],
                    plan["estimated_duration_s"],
                    plan["diversity"]["distinct_compositions"]))
        step_scene(out_dir, plan_dir)
        log_step(log, "scene-json-draft", "OK", "scene.json (estimasi)")
        print_plan_summary(out_dir, plan, naskah)

        # Gerbang rencana: tanpa --confirm, berhenti di sini.
        if not args.confirm:
            save_json(os.path.join(out_dir, "generate-log.json"), log)
            if args.dry_run:
                # Verifikasi artefak rencana (tanpa VO/render).
                scene = load_json(os.path.join(out_dir, "scene.json"))
                errors, warnings = _scene_json.validate_scene(
                    scene, plan, fakta)
                story = open(os.path.join(plan_dir, "story.js"),
                             encoding="utf-8").read()
                checks = {
                    "scene_json_valid": not errors,
                    "story_has_dofAt_wiring": "dofFor(shotAt(f), f)" in story,
                    "story_has_footer_mask": ("maskFooter" in story
                                             and "expandFooterAlpha" in story),
                    "conclusion_present": "CONCLUSION" in (
                        plan.get("story_structure", {})
                        .get("sections_present", [])),
                }
                # Diversity BUKAN gagal fatal di dry-run: Director sendiri
                # hanya memberi peringatan (gerbang dilonggarkan bila
                # perlu) — dicatat sebagai info, bukan penolakan rencana.
                checks["plan_diversity_ok"] = bool(
                    plan["diversity"]["ok"])
                hard = {k: v for k, v in checks.items()
                        if k != "plan_diversity_ok"}
                save_json(os.path.join(out_dir, "qc-plan.json"),
                          {"checks": checks, "errors": errors,
                           "warnings": warnings})
                print("dry-run checks: %s" % checks)
                if errors or not all(hard.values()):
                    print("DRY-RUN GAGAL: %s" % errors)
                    return 1
                if not checks["plan_diversity_ok"]:
                    print("PERINGATAN dry-run: diversity komposisi tidak ok "
                          "(lihat plan.diversity) — tinjau sebelum render")
                print("dry-run LOLOS: semua artefak rencana ada + konsisten")
            else:
                print("BERHENTI SETELAH RENCANA (tanpa --confirm): tidak ada "
                      "kredit VO yang dipakai, tidak ada render.")
            return 0

        # 9-10. TTS normalize sudah di naskah-tts.json; Voice Generation.
        voice_path, meta = step_voice(args, out_dir, naskah_tts, log)
        # 11a. Timing Whisper + align; Director rebuild (nyata).
        phrases_final = step_timing(args, out_dir, voice_path, meta, log)
        plan_dir = step_director(args, out_dir, phrases=phrases_final,
                                 subdir="plan")
        plan = load_json(os.path.join(plan_dir, "plan.json"))
        log_step(log, "director-real", "OK",
                 "timing Whisper nyata: %d frame (~%.1f dtk)"
                 % (plan["total_frames"], plan["estimated_duration_s"]))
        # 11b. Subtitle (batas shot plan final) + 12. Audio Arrangement.
        srt, ass = step_subtitles(args, out_dir, phrases_final, plan_dir, log)
        # 12. Audio Arrangement.
        music, sfx, mix = step_audio(args, out_dir, voice_path, meta,
                                     plan_dir, phrases_final, log)
        # 5 (final). Scene JSON final + 14. QC pra-render.
        scene_p = step_scene(out_dir, plan_dir, extra={
            "voice_meta": os.path.splitext(voice_path)[0] + ".meta.json",
            "subtitles": srt, "ass": ass,
            "phrases_final": phrases_final, "mix": mix,
            "bgm": music, "sfx": sfx})
        scene = load_json(scene_p)
        log_step(log, "scene-json-final", "OK", "scene.json (final)")
        smoke = mp4info = None
        if args.render == "smoke":
            smoke = step_smoke_render(args, out_dir, plan, log)
        elif args.render == "full":
            mp4info = step_full_render(args, out_dir, plan, log)
        report = qc_report(out_dir, plan, scene, meta, smoke, mp4info)
        log_step(log, "qc", "OK" if not report["flags_butuh_tinjauan_manusia"]
                 else "CEK", report["verdict"])
        print("\nSELESAI: %s" % out_dir)
        print("  MP4: %s" % (mp4info["file"] if mp4info else
                             "(belum render — tambah --render full)"))
        print("  QC: %s" % report["verdict"])
        if report["flags_butuh_tinjauan_manusia"]:
            for f in report["flags_butuh_tinjauan_manusia"]:
                print("  FLAG: " + f)
        return 0
    except Fail as e:
        print("\n%s" % e, file=sys.stderr)
        return e.code
    finally:
        if log:
            try:
                save_json(os.path.join(out_dir, "generate-log.json"), log)
            except Exception:
                pass
        print("  (waktu total %.1f dtk)" % (time.time() - t0))


if __name__ == "__main__":
    raise SystemExit(main())
