#!/usr/bin/env python3
"""Uji Fase 5 — title-driven pipeline (research/scriptgen/scene_json/
generate + integrasi tail Director).

Stdlib unittest saja. Topik sintetis "Kenapa Magnet Menempel di
Kulkas?" (dipakai juga di uji Fase 2) — tidak ada literal topik
produksi yang di-hardcode ke pipeline.
"""

import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
TOOLS = os.path.join(REPO, "tools")
sys.path.insert(0, TOOLS)

import research  # noqa: E402
import scriptgen  # noqa: E402
import scene_json  # noqa: E402
import director as D  # noqa: E402

TITLE = "Kenapa Magnet Menempel di Kulkas?"
FINDINGS = {
    "title": TITLE,
    "episode": 3,
    "category": "SAINS",
    "angle": "Gaya tak terlihat yang menahan benda di pintu kulkas.",
    "target_duration_s": 50,
    "sources": [
        {"id": "sumber-a", "url": "https://example.org/magnet",
         "title": "Magnet dan Gaya Magnet", "accessed": "2026-11-28"},
        {"id": "sumber-b", "url": "https://example.org/kulkas",
         "title": "Kenapa Pintu Kulkas dari Logam", "accessed": "2026-11-28"},
    ],
    "claims": [
        {"id": "F1",
         "claim": "Magnet adalah benda yang menarik logam tertentu, "
                  "terutama besi, tanpa harus menyentuhnya.",
         "source": "sumber-a", "status": "terverifikasi",
         "keywords": ["menarik logam"]},
        {"id": "F2",
         "claim": "Di dalam magnet, jutaan magnet kecil yang disebut domain "
                  "tersusun searah, sehingga gaya magnetnya menguat dan "
                  "mampu menahan benda menempel di permukaan logam.",
         "source": "sumber-a", "status": "terverifikasi",
         "keywords": ["domain", "gaya magnet"]},
        {"id": "F3",
         "claim": "Pintu kulkas dibuat dari baja yang mengandung besi, "
                  "jadi magnet menempel kuat di sana, tetapi tidak di "
                  "kayu atau plastik.",
         "source": "sumber-b", "status": "terverifikasi",
         "keywords": ["baja", "besi"]},
        {"id": "F4",
         "claim": "Mitos 'magnet menempel karena ada lem di baliknya' "
                  "adalah SALAH — jangan dipakai. Yang menahan magnet "
                  "adalah gaya magnet, bukan lem.",
         "source": "sumber-b", "status": "terverifikasi (negatif)"},
    ],
}


def brief_for(title=TITLE):
    return research.build_brief(FINDINGS, title, episode=3)


def fakta_for():
    return research.build_fakta(FINDINGS)


class TestTitleAnalysis(unittest.TestCase):
    def test_clear_title_ok(self):
        a = research.analyze_title(TITLE)
        self.assertFalse(a["ambiguous"])
        self.assertEqual(a["slug"], "kenapa-magnet-menempel-di-kulkas")
        self.assertIn("magnet", a["content_words"])

    def test_ambiguous_pronoun_stops(self):
        for t in ("Kenapa Itu Begitu?", "Kenapa Hal Itu Terjadi?",
                  "Kenapa Begitu?", "Itu Kenapa?"):
            a = research.analyze_title(t)
            self.assertTrue(a["ambiguous"], t)
            self.assertTrue(a["reasons"])
            self.assertTrue(a["clarifying_questions"])

    def test_empty_and_too_short(self):
        self.assertTrue(research.analyze_title("")["ambiguous"])
        self.assertTrue(research.analyze_title("Kenapa?")["ambiguous"])

    def test_not_a_question(self):
        a = research.analyze_title("Magnet dan Kulkas")
        self.assertTrue(a["ambiguous"])


class TestResearch(unittest.TestCase):
    def test_valid_findings_pass(self):
        errors, warnings, info = research.validate_findings(FINDINGS, TITLE)
        self.assertEqual(errors, [])
        self.assertEqual(info["verified"], 3)
        self.assertEqual(info["negative"], 1)

    def test_forbidden_terms_from_negative(self):
        terms = research.forbidden_terms_from_negative(
            FINDINGS["claims"])
        # Frasa kutipan utuh dari klaim negatif — bukan daftar hardcode.
        self.assertIn("magnet menempel karena ada lem di baliknya", terms)

    def test_too_few_verified_fails(self):
        bad = json.loads(json.dumps(FINDINGS))
        bad["claims"] = bad["claims"][:1]
        errors, _, _ = research.validate_findings(bad, TITLE)
        self.assertTrue(any("minimal 2" in e for e in errors))

    def test_claim_without_source_fails(self):
        bad = json.loads(json.dumps(FINDINGS))
        bad["sources"] = []
        errors, _, _ = research.validate_findings(bad, TITLE)
        self.assertTrue(errors)

    def test_brief_passes_scale_and_hint(self):
        f = json.loads(json.dumps(FINDINGS))
        f["scale_items"] = [{"label": "magnet", "size": 1},
                            {"label": "kulkas", "size": 20}]
        f["object_hint"] = "magnet"
        b = research.build_brief(f, TITLE, episode=3)
        self.assertEqual(b["scale_items"][1]["label"], "kulkas")
        self.assertEqual(b["object_hint"], "magnet")


class TestScriptgen(unittest.TestCase):
    def test_draft_six_shots_conclusion_present(self):
        naskah, errors, _ = scriptgen.draft_script(
            TITLE, fakta_for(), brief_for())
        self.assertEqual(errors, [])
        self.assertEqual(len(naskah["shots"]), 6)
        roles = [s["role"] for s in naskah["shots"]]
        self.assertEqual(roles, ["hook", "setup", "explain", "insight",
                                 "conclusion", "closing"])
        concl = naskah["shots"][4]
        self.assertTrue(concl["text"].strip())
        self.assertTrue(concl["text"].startswith("Jadi,"))
        self.assertGreaterEqual(naskah["total_words"], 60)
        self.assertLessEqual(naskah["total_words"], 140)

    def test_draft_hook_first_sentence_short(self):
        naskah, _, _ = scriptgen.draft_script(TITLE, fakta_for(), brief_for())
        first = scriptgen.sentences(naskah["shots"][0]["text"])[0]
        self.assertLessEqual(scriptgen.count_words(first), 8)

    def test_draft_facts_bound_one_per_explanation(self):
        naskah, _, _ = scriptgen.draft_script(TITLE, fakta_for(), brief_for())
        explain = naskah["shots"][2]
        self.assertEqual(explain["facts"], ["F2"])
        insight = naskah["shots"][3]
        self.assertEqual(insight["facts"], ["F3"])

    def test_draft_no_forbidden_term(self):
        naskah, errors, _ = scriptgen.draft_script(
            TITLE, fakta_for(), brief_for())
        self.assertEqual(errors, [])
        full = " ".join(s["text"] for s in naskah["shots"]).lower()
        self.assertNotIn("magnet menempel karena ada lem di baliknya", full)

    def test_from_text_roundtrip(self):
        text = ("## hook | question\n"
                "Kenapa magnet menempel di kulkas? Ternyata ada gaya "
                "tak terlihat.\n"
                "emphasis: gaya tak terlihat\n"
                "facts: F2\n"
                "## setup | mechanism\n"
                "Magnet menarik logam tertentu, terutama besi, tanpa "
                "menyentuhnya.\n"
                "facts: F1\n"
                "## explain | mechanism\n"
                "Di dalam magnet, jutaan domain tersusun searah, sehingga "
                "gaya magnetnya menguat dan menahan benda.\n"
                "facts: F2\n"
                "## insight | concept\n"
                "Pintu kulkas dibuat dari baja yang mengandung besi, jadi "
                "magnet menempel kuat di sana.\n"
                "facts: F3\n"
                "## conclusion | concept\n"
                "Jadi, magnet menempel di kulkas karena gaya magnet "
                "menahan besi di pintu baja.\n"
                "facts: F2\n"
                "## closing | concept\n"
                "Bukan karena lem. Coba perhatikan magnet di kulkasmu.\n"
                "facts: F4\n")
        shots = scriptgen.parse_script_text(text)
        self.assertEqual(len(shots), 6)
        self.assertEqual(shots[0]["emphasis"], ["gaya tak terlihat"])
        naskah = scriptgen.build_naskah(TITLE, shots)
        errors, _ = scriptgen.validate_script(naskah, fakta_for())
        self.assertEqual(errors, [])

    def test_conclusion_empty_fails(self):
        naskah, _, _ = scriptgen.draft_script(TITLE, fakta_for(), brief_for())
        naskah["shots"] = [s for s in naskah["shots"]
                           if s["role"] != "conclusion"]
        errors, _ = scriptgen.validate_script(naskah, fakta_for())
        self.assertTrue(any("CONCLUSION" in e for e in errors))

    def test_too_many_words_fails(self):
        naskah, _, _ = scriptgen.draft_script(TITLE, fakta_for(), brief_for())
        naskah["shots"][2]["text"] += " " + "kata tambahan " * 60
        errors, _ = scriptgen.validate_script(naskah, fakta_for())
        self.assertTrue(any("di luar rentang" in e for e in errors))


def tiny_plan():
    """Plan minimal (2 shot) untuk uji scene_json + build_story."""
    return {
        "slug": "kenapa-magnet-menempel-di-kulkas",
        "title": TITLE, "episode": 3, "category": "SAINS",
        "director": D.VERSION,
        "timing_source": "estimasi naskah",
        "facts_checked": [], "total_words_counted": 30,
        "estimated_duration_s": 12.0, "total_frames": 360, "fps": 30,
        "cameo_total": 1, "cameo_max": 3,
        "diversity": {"ok": True, "distinct_compositions": ["kinetic"],
                      "max_composition_run": 1},
        "story_structure": {"sections_present": ["HOOK", "CONCLUSION"],
                            "warnings": []},
        "shots": [
            {"shot": 1, "role": "hook", "section": "HOOK",
             "frames": {"a": 0, "b": 179, "total": 180},
             "timing": {"speech_end_s": 5.0, "pause_after_s": 0.4,
                        "total_s": 6.0},
             "composition": "kinetic", "preset": "demo-kinetic",
             "theme": "alt1", "tier": "A",
             "motion": {"camera": "dollyWide", "transition": "cut",
                        "emphasis": "underline"},
             "cameo": True, "cameo_expression": "curious",
             "cameo_pose": "point", "character": None,
             "purpose": {"menjelaskan": "x", "dilihat": "x", "objek": "x",
                         "perubahan": "x", "hubungan": "x", "transisi": "x"},
             "visual": {"words": ["MAGNET"]},
             "title": "Gimana sih", "key": "magnet",
             "text": "Kenapa magnet menempel di kulkas?"},
            {"shot": 2, "role": "closing", "section": "CONCLUSION",
             "frames": {"a": 180, "b": 359, "total": 180},
             "timing": {"speech_end_s": 5.0, "pause_after_s": 0.5,
                        "total_s": 6.0},
             "composition": "kinetic", "preset": "demo-kinetic",
             "theme": "alt1", "tier": "A",
             "motion": {"camera": "settle", "transition": "cut",
                        "emphasis": "-"},
             "cameo": False, "character": None,
             "purpose": {"menjelaskan": "x", "dilihat": "x", "objek": "x",
                         "perubahan": "x", "hubungan": "x", "transisi": "x"},
             "visual": {"words": ["GAYA MAGNET"]},
             "title": "Gimana sih", "key": "gaya magnet",
             "text": "Jadi, magnet menempel karena gaya magnet."},
        ],
        "_phrases": [
            {"shot": 1, "phrases": [
                {"text": "Kenapa magnet menempel di kulkas?",
                 "s": 0.0, "e": 3.0, "emphasis": True}]},
            {"shot": 2, "phrases": [
                {"text": "Jadi, magnet menempel karena gaya magnet.",
                 "s": 6.0, "e": 9.0, "emphasis": False}]},
        ],
    }


def tiny_naskah():
    return {
        "title": TITLE, "language": "id", "total_words": 30,
        "words_per_second": 2.6, "estimated_duration_s": 12.0,
        "shots": [
            {"shot": 1, "role": "hook", "intent": "question",
             "text": "Kenapa magnet menempel di kulkas?",
             "emphasis": ["magnet"], "pause_after_s": 0.4,
             "facts": ["F2"]},
            {"shot": 2, "role": "closing", "intent": "concept",
             "text": "Jadi, magnet menempel karena gaya magnet.",
             "emphasis": ["gaya magnet"], "pause_after_s": 0.5,
             "facts": ["F2"]},
        ],
    }


class TestSceneJson(unittest.TestCase):
    def test_build_and_validate(self):
        scene = scene_json.build_scene(tiny_plan(), tiny_naskah(),
                                       brief_for(), fakta_for())
        self.assertEqual(scene["schema_version"], "scene-json-1.0")
        self.assertEqual(len(scene["scenes"]), 2)
        self.assertEqual(scene["duration"]["frames"], 360)
        self.assertAlmostEqual(scene["duration"]["seconds"], 12.0)
        self.assertEqual(scene["tts_text"],
                         "Kenapa magnet menempel di kulkas? "
                         "Jadi, magnet menempel karena gaya magnet.")
        errors, _ = scene_json.validate_scene(scene, tiny_plan(), fakta_for())
        self.assertEqual(errors, [])

    def test_frame_gap_fails(self):
        plan = tiny_plan()
        plan["shots"][1]["frames"] = {"a": 200, "b": 379, "total": 180}
        scene = scene_json.build_scene(plan, tiny_naskah(), brief_for(),
                                       fakta_for())
        errors, _ = scene_json.validate_scene(scene, plan, fakta_for())
        self.assertTrue(any("frame awal" in e for e in errors))

    def test_unknown_composition_fails(self):
        plan = tiny_plan()
        plan["shots"][0]["composition"] = "hologram-3d"
        scene = scene_json.build_scene(plan, tiny_naskah(), brief_for(),
                                       fakta_for())
        errors, _ = scene_json.validate_scene(scene, plan, fakta_for())
        self.assertTrue(any("tidak dikenal" in e for e in errors))


class TestDirectorTailFase5(unittest.TestCase):
    def test_story_has_dof_and_footer_wiring(self):
        plan = tiny_plan()
        story = D.build_story(plan)
        # Kamera focus: dofAt di-wire ke dofFor (pola smoke Fase 3).
        self.assertIn("dofFor(shotAt(f), f)", story)
        self.assertIn("window.__dofOverride", story)
        self.assertIn("dofFor", story.split("from './shot-motion.js'")[0])
        # Footer expand: maskFooter + expandFooterAlpha (pola demo Fase 1).
        self.assertIn("maskFooter(pen, res, expandFooterAlpha(S, f)", story)
        self.assertIn("expandFooterAlpha(S, f) * 3", story)
        self.assertIn("PALETTE.paper : PALETTE.cream", story)
        # TOTAL + frame shot tetap benar (tail tidak merusak regresi).
        self.assertIn("export const TOTAL = 360;", story)


class TestQcReport(unittest.TestCase):
    def test_dangling_title_flagged(self):
        import generate as G
        plan = tiny_plan()
        plan["shots"][0]["title"] = [
            {"t": "Gimana sih"},
            {"t": "pendinginan otak", "accent": "pendinginan otak"},
            {"t": "Kenapa kita menguap saat"},
        ]
        with tempfile.TemporaryDirectory() as tmp:
            with open(os.path.join(tmp, "naskah.json"), "w",
                      encoding="utf-8") as f:
                json.dump(tiny_naskah(), f, ensure_ascii=False)
            report = G.qc_report(tmp, plan, None)
            self.assertTrue(any("terpotong di tengah frasa" in fl
                                for fl in
                                report["flags_butuh_tinjauan_manusia"]),
                            report["flags_butuh_tinjauan_manusia"])
            self.assertTrue(os.path.isfile(
                os.path.join(tmp, "qc-report.json")))
            self.assertTrue(os.path.isfile(
                os.path.join(tmp, "qc-report.md")))

    def test_clean_title_no_flag(self):
        import generate as G
        plan = tiny_plan()
        plan["shots"][0]["title"] = [
            {"t": "Gimana sih"},
            {"t": "magnet"},
            {"t": "Kok bisa?"},
        ]
        with tempfile.TemporaryDirectory() as tmp:
            with open(os.path.join(tmp, "naskah.json"), "w",
                      encoding="utf-8") as f:
                json.dump(tiny_naskah(), f, ensure_ascii=False)
            report = G.qc_report(tmp, plan, None)
            self.assertFalse(any("terpotong" in fl for fl in
                                 report["flags_butuh_tinjauan_manusia"]))


class TestGenerateCLI(unittest.TestCase):
    def _run_generate(self, args, cwd=None):
        cmd = [sys.executable, os.path.join(TOOLS, "generate.py")] + args
        return subprocess.run(cmd, cwd=cwd or REPO, capture_output=True,
                              text=True, timeout=300)

    def test_ambiguous_title_exits_2(self):
        r = self._run_generate(["--title", "Kenapa Itu Begitu?"])
        self.assertEqual(r.returncode, 2)
        self.assertIn("AMBIGU", r.stdout + r.stderr)
        self.assertIn("KLARIFIKASI", r.stdout + r.stderr)

    def test_no_findings_exits_3(self):
        with tempfile.TemporaryDirectory() as tmp:
            r = self._run_generate(["--title", TITLE, "--out-dir", tmp])
            self.assertEqual(r.returncode, 3)
            self.assertIn("RISET BELUM ADA", r.stdout + r.stderr)

    def test_dry_run_end_to_end(self):
        with tempfile.TemporaryDirectory() as tmp:
            findings_p = os.path.join(tmp, "findings.json")
            with open(findings_p, "w", encoding="utf-8") as f:
                json.dump(FINDINGS, f, ensure_ascii=False)
            out_dir = os.path.join(tmp, "ep")
            r = self._run_generate(["--title", TITLE, "--episode", "3",
                                    "--findings", findings_p,
                                    "--out-dir", out_dir, "--dry-run"])
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            for name in ("fakta.json", "brief.json", "research-report.md",
                         "naskah.json", "naskah-tts.json", "scene.json",
                         "qc-plan.json", "generate-log.json"):
                self.assertTrue(os.path.isfile(os.path.join(out_dir, name)),
                                name)
            plan_dir = os.path.join(out_dir, "plan-est")
            self.assertTrue(os.path.isfile(
                os.path.join(plan_dir, "plan.json")))
            story = open(os.path.join(plan_dir, "story.js"),
                         encoding="utf-8").read()
            self.assertIn("dofFor(shotAt(f), f)", story)
            self.assertIn("maskFooter", story)
            qc = json.load(open(os.path.join(out_dir, "qc-plan.json"),
                                encoding="utf-8"))
            self.assertEqual(qc["errors"], [])
            hard = {k: v for k, v in qc["checks"].items()
                    if k != "plan_diversity_ok"}
            self.assertTrue(all(hard.values()), qc["checks"])
            # Diversity dicatat (bukan gagal fatal) — fixture sintetis
            # yang pendek memang bisa melanggar gerbang diversity.
            self.assertIn("plan_diversity_ok", qc["checks"])
            scene = json.load(open(os.path.join(out_dir, "scene.json"),
                                   encoding="utf-8"))
            self.assertEqual(len(scene["scenes"]), 6)
            self.assertIn("CONCLUSION",
                          [s["section"] for s in scene["scenes"]])
            # Naskah asli terpisah dari teks TTS.
            naskah = json.load(open(os.path.join(out_dir, "naskah.json"),
                                    encoding="utf-8"))
            tts = json.load(open(os.path.join(out_dir, "naskah-tts.json"),
                                 encoding="utf-8"))
            self.assertEqual(
                [s["text"] for s in naskah["shots"]],
                [s["text"] for s in tts["shots"]])
            self.assertTrue(all("tts_text" in s for s in tts["shots"]))


if __name__ == "__main__":
    unittest.main(verbosity=2)
