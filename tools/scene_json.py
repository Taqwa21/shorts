#!/usr/bin/env python3
"""Scene JSON — single source of truth episode (Fase 5, §11).

Scene JSON adalah dokumen episode terstruktur yang terpisah dari kode
renderer: ia merangkum naskah + plan Director + audio + subtitle +
timing dalam SATU file yang bisa dibaca manusia dan mesin. `story.js`
tetap digenerate Director dari plan.json (bukan dari scene JSON) —
scene JSON adalah arsip/jejak audit episode, bukan input render kedua.
Bila scene JSON dan plan.json bertentangan, plan.json yang menang
untuk render; ketidakcocokan dilaporkan sebagai error validasi.

Skema (versi scene-json-1.0, mengikuti §11 master prompt):
  episode_metadata: {slug, title, episode, category, director,
                     pipeline, generated_at, duration_target_s}
  title, duration: {seconds, frames, fps}
  narration: {total_words, words_per_second,
              shots: [{shot, role, section, text, tts_text}]}
  tts_text: teks VO lengkap (gabungan tts_text per shot)
  scenes: [{shot, role, section, frames: {a, b, total}, timing,
            composition, preset, motion: {camera, transition, emphasis},
            cameo, character, purpose, visual, title, key}]
  visual_composition: {distinct, counts, diversity_ok, max_run}
  objects: [nama objek/visual yang dipakai Director per shot]
  character_actions: {cameo_total, cameo_max, shots: [...]}
  animations: {cameras: [...], transitions: [...]}
  camera: {shot: kamera}            (ringkasan, lihat scenes.motion)
  transitions: {shot: transisi}     (ringkasan, lihat scenes.motion)
  subtitles: {srt, ass, phrases, words_aligned, words_total}
  audio: {voice: {name, voice_id, model, file, duration_s,
                  characters, credits},
          bgm: {file, duration_s}, sfx: {file}, mix: {file},
          loudness_target_lufs}
  timing: {source, phrases_file, audio_duration_s}

Pemakaian:
  python3 tools/scene_json.py --plan plan.json --naskah naskah.json \\
      --brief brief.json --fakta fakta.json --out scene.json
      [--naskah-tts naskah-tts.json] [--voice-meta voice.meta.json]
      [--subtitles subtitles.srt] [--ass subtitles.ass]
      [--phrases-final phrases-final.json] [--mix mix.wav]
      [--bgm music.wav] [--sfx sfx.wav]
  python3 tools/scene_json.py --validate scene.json --plan plan.json
      --fakta fakta.json

Stdlib saja.
"""

import argparse
import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from story_structure import section_for  # noqa: E402

VERSION = "scene-json-1.0"
FPS = 30
# 16 komposisi Fase 1 (compositions.js) + 'card' (backward-compat plan lama).
KNOWN_COMPOSITIONS = {
    "fullscreen", "closeup", "split", "before-after", "kinetic",
    "wide", "papercut", "diagram", "process", "timeline", "scale",
    "floating", "environmental", "typography", "cutaway",
    "interaction", "card",
}


def _load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def build_scene(plan, naskah, brief, fakta, naskah_tts=None,
                voice_meta=None, subtitles=None, phrases_final=None,
                mix=None, bgm=None, sfx=None):
    """plan + naskah (+ artefak audio/subtitle bila ada) -> scene JSON."""
    shots_naskah = {s["shot"]: s for s in naskah.get("shots", [])}
    tts_map = {}
    if naskah_tts:
        tts_map = {s["shot"]: s.get("tts_text", "")
                   for s in naskah_tts.get("shots", [])}
    scenes = []
    objects = []
    for sh in plan.get("shots", []):
        n = sh["shot"]
        ns = shots_naskah.get(n, {})
        sec = sh.get("section") or section_for(
            sh.get("role", ""), n - 1, len(plan.get("shots", [])),
            sh.get("intent", ""))
        visual = sh.get("visual") or {}
        for key in ("object", "objects", "environment", "object_hint"):
            v = visual.get(key)
            if isinstance(v, str) and v not in objects:
                objects.append(v)
            elif isinstance(v, list):
                for item in v:
                    if isinstance(item, str) and item not in objects:
                        objects.append(item)
        if ns.get("object_hint") and ns["object_hint"] not in objects:
            objects.append(ns["object_hint"])
        scenes.append({
            "shot": n,
            "role": sh.get("role", ""),
            "section": sec,
            "frames": sh.get("frames", {}),
            "timing": sh.get("timing", {}),
            "composition": sh.get("composition"),
            "preset": sh.get("preset"),
            "motion": sh.get("motion", {}),
            "cameo": bool(sh.get("cameo")),
            "cameo_expression": sh.get("cameo_expression"),
            "cameo_pose": sh.get("cameo_pose"),
            "character": sh.get("character"),
            "purpose": sh.get("purpose", {}),
            "visual": visual,
            "title": sh.get("title", ""),
            "key": sh.get("key", ""),
            "text": ns.get("text", ""),
            "tts_text": tts_map.get(n, ns.get("text", "")),
            "facts": ns.get("facts", []),
        })
    total_frames = plan.get("total_frames", 0)
    duration_s = round(total_frames / FPS, 3) if total_frames else 0
    comps = [s["composition"] for s in scenes]
    counts = {}
    for c in comps:
        counts[c] = counts.get(c, 0) + 1
    max_run = 1
    run = 1
    for a, b in zip(comps, comps[1:]):
        run = run + 1 if a == b else 1
        max_run = max(max_run, run)
    tts_full = " ".join(s["tts_text"] for s in scenes).strip()
    voice = None
    if voice_meta:
        voice = {
            "name": voice_meta.get("voice_name", "Eric"),
            "voice_id": voice_meta.get("voice_id"),
            "model": voice_meta.get("model"),
            "file": voice_meta.get("out"),
            "duration_s": voice_meta.get("duration_s"),
            "characters": voice_meta.get("characters"),
            "credits": (voice_meta.get("credits")
                        or voice_meta.get("credits_estimate")),
        }
    subs = None
    if subtitles or phrases_final:
        words_total = sum(len(s.get("text", "").split())
                          for s in naskah.get("shots", []))
        words_aligned = None
        phrases = None
        if phrases_final:
            phrases = sum(len(s.get("phrases", []))
                          for s in phrases_final.get("shots", []))
            words_aligned = phrases_final.get("total_words_script")
        subs = {
            "srt": subtitles,
            "ass": None,
            "phrases": phrases,
            "words_aligned": words_aligned,
            "words_total": words_total,
        }
    scene = {
        "schema_version": VERSION,
        "episode_metadata": {
            "slug": plan.get("slug", brief.get("slug", "")),
            "title": plan.get("title", naskah.get("title", "")),
            "episode": plan.get("episode", brief.get("episode", 1)),
            "category": plan.get("category", brief.get("category", "SAINS")),
            "director": plan.get("director", ""),
            "pipeline": "generate.py (Fase 5)",
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "duration_target_s": brief.get("target_duration_s", 50),
        },
        "title": plan.get("title", naskah.get("title", "")),
        "duration": {"seconds": duration_s, "frames": total_frames,
                     "fps": FPS},
        "narration": {
            "total_words": plan.get("total_words_counted"),
            "words_per_second": naskah.get("words_per_second", 2.6),
            "shots": [{"shot": s["shot"], "role": s["role"],
                       "section": s["section"], "text": s["text"],
                       "tts_text": s["tts_text"]} for s in scenes],
        },
        "tts_text": tts_full,
        "scenes": scenes,
        "visual_composition": {
            "distinct": sorted(set(comps)),
            "counts": counts,
            "diversity_ok": bool((plan.get("diversity") or {}).get("ok")),
            "max_composition_run": max_run,
        },
        "objects": objects,
        "character_actions": {
            "cameo_total": plan.get("cameo_total", 0),
            "cameo_max": plan.get("cameo_max", 3),
            "shots": [{"shot": s["shot"], "cameo": s["cameo"],
                       "expression": s["cameo_expression"],
                       "pose": s["cameo_pose"],
                       "character": s["character"]} for s in scenes],
        },
        "animations": {
            "cameras": sorted({(s["motion"] or {}).get("camera", "dolly")
                               for s in scenes}),
            "transitions": sorted({(s["motion"] or {}).get("transition", "cut")
                                   for s in scenes}),
        },
        "camera": {str(s["shot"]): (s["motion"] or {}).get("camera", "dolly")
                   for s in scenes},
        "transitions": {str(s["shot"]): (s["motion"] or {}).get(
            "transition", "cut") for s in scenes},
        "subtitles": subs,
        "audio": {
            "voice": voice,
            "bgm": ({"file": bgm} if bgm else None),
            "sfx": ({"file": sfx} if sfx else None),
            "mix": ({"file": mix} if mix else None),
            "loudness_target_lufs": -14,
        },
        "timing": {
            "source": plan.get("timing_source", ""),
            "phrases_file": None,
            "audio_duration_s": None,
        },
        "facts_checked": plan.get("facts_checked", []),
        "story_structure": plan.get("story_structure", {}),
    }
    return scene


def validate_scene(scene, plan=None, fakta=None):
    """Validasi scene JSON. Kembalikan (errors, warnings)."""
    errors, warnings = [], []
    for key in ("episode_metadata", "title", "duration", "narration",
                "tts_text", "scenes", "visual_composition", "objects",
                "character_actions", "animations", "camera", "transitions",
                "subtitles", "audio", "timing"):
        if key not in scene:
            errors.append("scene JSON tanpa kunci '%s'" % key)
    if errors:
        return errors, warnings
    scenes = scene.get("scenes", [])
    if not scenes:
        errors.append("scene JSON tanpa scenes")
        return errors, warnings
    # Frame berurutan, mulai 0, tanpa lubang.
    expect_a = 0
    for s in scenes:
        fr = s.get("frames", {})
        if fr.get("a") != expect_a:
            errors.append("shot %s: frame awal %s, seharusnya %s"
                          % (s.get("shot"), fr.get("a"), expect_a))
        if fr.get("b") is not None and fr.get("a") is not None:
            expect_a = fr["b"] + 1
        if not (s.get("text") or "").strip():
            errors.append("shot %s tanpa narasi (text)" % s.get("shot"))
        if not (s.get("tts_text") or "").strip():
            warnings.append("shot %s tanpa tts_text" % s.get("shot"))
        if s.get("composition") not in KNOWN_COMPOSITIONS:
            errors.append("shot %s: komposisi '%s' tidak dikenal"
                          % (s.get("shot"), s.get("composition")))
    total_frames = scene.get("duration", {}).get("frames")
    if total_frames != expect_a:
        errors.append("duration.frames %s != frame terakhir+1 (%s)"
                      % (total_frames, expect_a))
    dur = scene.get("duration", {}).get("seconds")
    if dur is not None and total_frames:
        if abs(dur - total_frames / FPS) > 0.05:
            errors.append("duration.seconds %.2f tidak cocok dengan "
                          "frames/30 (%.2f)" % (dur, total_frames / FPS))
    # CONCLUSION harus ada dan berisi jawaban (bukan kosong).
    sections = [s.get("section") for s in scenes]
    if "CONCLUSION" not in sections:
        errors.append("tidak ada scene CONCLUSION — pertanyaan judul "
                      "tidak dijawab eksplisit")
    # Konsistensi vs plan.json bila diberikan.
    if plan is not None:
        if plan.get("total_frames") != total_frames:
            errors.append("total_frames scene (%s) != plan (%s)"
                          % (total_frames, plan.get("total_frames")))
        plan_comps = [s.get("composition") for s in plan.get("shots", [])]
        scene_comps = [s.get("composition") for s in scenes]
        if plan_comps != scene_comps:
            errors.append("komposisi scene != plan (scene bukan cermin plan)")
    # Istilah larangan mitos tidak boleh ada di narasi (kecuali frasa
    # kutipan utuh tidak pernah dipakai — dicek sama seperti Director).
    if fakta is not None:
        import re as _re
        full = " ".join(s.get("text", "") for s in scenes).lower()
        forbidden = set()
        for c in fakta.get("claims", []):
            if "negatif" in c.get("status", ""):
                claim = c.get("claim", "")
                for tok in _re.findall(
                        r"[A-Za-z][A-Za-z]+-[A-Za-z][A-Za-z]+", claim):
                    forbidden.add(tok.lower())
                for tok in _re.findall(r'"([^"]+)"', claim):
                    forbidden.add(tok.lower())
                for tok in _re.findall(r"'([^']+)'", claim):
                    forbidden.add(tok.lower())
                m = _re.search(r"[Mm]itos\s+([A-Za-z-]+)", claim)
                if m:
                    forbidden.add(m.group(1).lower())
        found = sorted(t for t in forbidden if t and t in full)
        if found:
            errors.append("narasi memakai istilah terlarang: %s" % found)
    # Peringatan lunak.
    if scene.get("visual_composition", {}).get("max_composition_run", 0) > 2:
        warnings.append("satu komposisi dipakai > 2 adegan berurutan")
    if scene.get("subtitles") is None:
        warnings.append("belum ada subtitle (pipeline belum sampai tahap "
                        "subtitle / VO)")
    if (scene.get("audio") or {}).get("voice") is None:
        warnings.append("belum ada voice-over (pipeline belum sampai tahap VO)")
    return errors, warnings


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--plan", help="plan.json Director")
    ap.add_argument("--naskah", help="naskah.json")
    ap.add_argument("--brief", help="brief.json")
    ap.add_argument("--fakta", help="fakta.json")
    ap.add_argument("--naskah-tts", default=None)
    ap.add_argument("--voice-meta", default=None)
    ap.add_argument("--subtitles", default=None, help="subtitles.srt")
    ap.add_argument("--ass", default=None, help="subtitles.ass")
    ap.add_argument("--phrases-final", default=None)
    ap.add_argument("--mix", default=None)
    ap.add_argument("--bgm", default=None)
    ap.add_argument("--sfx", default=None)
    ap.add_argument("--out", default=None, help="scene.json keluaran")
    ap.add_argument("--validate", default=None,
                    help="validasi scene.json yang sudah ada")
    args = ap.parse_args(argv)

    if args.validate:
        scene = _load(args.validate)
        plan = _load(args.plan) if args.plan else None
        fakta = _load(args.fakta) if args.fakta else None
        errors, warnings = validate_scene(scene, plan, fakta)
        for w in warnings:
            print("  PERINGATAN: " + w)
        if errors:
            print("SCENE JSON TIDAK LOLOS:")
            for e in errors:
                print("  ERROR: " + e)
            return 1
        print("scene JSON lolos: %d scenes, %.1f dtk, komposisi %s"
              % (len(scene["scenes"]), scene["duration"]["seconds"],
                 scene["visual_composition"]["distinct"]))
        return 0

    for req, path in (("--plan", args.plan), ("--naskah", args.naskah),
                      ("--brief", args.brief), ("--fakta", args.fakta)):
        if not path or not os.path.isfile(path):
            print("ERROR: %s butuh file yang ada: %r" % (req, path),
                  file=sys.stderr)
            return 2
    plan = _load(args.plan)
    naskah = _load(args.naskah)
    brief = _load(args.brief)
    fakta = _load(args.fakta)
    naskah_tts = _load(args.naskah_tts) if args.naskah_tts else None
    voice_meta = _load(args.voice_meta) if args.voice_meta else None
    phrases_final = (_load(args.phrases_final)
                     if args.phrases_final else None)
    scene = build_scene(plan, naskah, brief, fakta, naskah_tts,
                        voice_meta, args.subtitles, phrases_final,
                        args.mix, args.bgm, args.sfx)
    if args.ass and scene.get("subtitles") is not None:
        scene["subtitles"]["ass"] = args.ass
    errors, warnings = validate_scene(scene, plan, fakta)
    for w in warnings:
        print("  PERINGATAN: " + w)
    if errors:
        print("SCENE JSON TIDAK LOLOS:")
        for e in errors:
            print("  ERROR: " + e)
        return 1
    out = args.out or "scene.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump(scene, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("scene JSON: %d scenes, %.1f dtk, komposisi %s -> %s"
          % (len(scene["scenes"]), scene["duration"]["seconds"],
             scene["visual_composition"]["distinct"], out))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
