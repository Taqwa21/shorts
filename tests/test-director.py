#!/usr/bin/env python3
"""Uji unit Director v2 (Fase 2 — generalisasi).

Jalankan dari root repo:
    python3 tests/test-director.py
atau lewat: npm test

Stdlib saja. Uji memakai data pilot yang sudah ada di
example/pilot-pesawat/ + frasa Whisper nyata dari
pilot-pesawat/work/phrases-final.json (bila berkas itu ada — bila
tidak ada, uji regresi timing nyata dilewati), dan satu topik
sintetis baru (magnet kulkas) yang TIDAK ADA di leksikon Director
untuk membuktikan generalisasi tanpa hardcode topik.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

TOOLS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools")
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.abspath(TOOLS))
import director as D  # noqa: E402
import story_structure as SS  # noqa: E402

PILOT_DIR = os.path.join(ROOT, "example", "pilot-pesawat")
REAL_PHRASES = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "..", "..", "..",
    "pilot-pesawat", "work", "phrases-final.json")
REAL_PHRASES = os.path.normpath(REAL_PHRASES)

COMPOSITIONS_16 = {
    "fullscreen", "closeup", "split", "scale", "kinetic", "wide",
    "floating", "environmental", "papercut", "diagram", "process",
    "timeline", "before-after", "interaction", "metaphor", "cutaway",
}
# Preset kartu lama — TIDAK BOLEH muncul sebagai kandidat seleksi.
OLD_CARD_PRESETS = {
    "pesawat-hook", "sains-a", "sains-downwash", "sains-speed",
    "sains-closing", "ekonomi-a", "sejarah-a", "sains-b", "sehari-a",
    "teknologi-a",
}
PURPOSE_KEYS = {"explains", "shows", "main_object", "visual_change",
                "narration_link", "next_transition"}


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def extract_braced(js, start):
    """Ambil objek JSON {..} mulai dari indeks start (brace matching)."""
    depth = 0
    in_str = False
    esc = False
    for i in range(start, len(js)):
        c = js[i]
        if in_str:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                in_str = False
        elif c == '"':
            in_str = True
        elif c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                return js[start:i + 1]
    raise ValueError("kurung tidak seimbang dari %d" % start)


def shot_spec(js, n):
    m = re.search(r"const SHOT_%d = planToShot\(AUDIO_PLAN_%d, (\d+), "
                  % (n, n), js)
    assert m, "SHOT_%d tidak ditemukan" % n
    start = js.index("{", m.end())
    return json.loads(extract_braced(js, start)), int(m.group(1))


def shot_phrases(js, n):
    m = re.search(r"const PHRASES_%d = " % n, js)
    assert m, "PHRASES_%d tidak ditemukan" % n
    start = js.index("[", m.end())
    depth = 0
    in_str = False
    esc = False
    for i in range(start, len(js)):
        c = js[i]
        if in_str:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                in_str = False
        elif c == '"':
            in_str = True
        elif c == "[":
            depth += 1
        elif c == "]":
            depth -= 1
            if depth == 0:
                return json.loads(js[start:i + 1])
    raise ValueError("PHRASES_%d tidak seimbang" % n)


# ---------------------------------------------------------------- topik baru
# Naskah sintetis "Kenapa Magnet Menempel di Kulkas?" — topik yang TIDAK
# ADA di leksikon Director (tidak ada kata magnet/kulkas/domain di
# SIGNAL_PATTERNS). Dipakai untuk membuktikan generalisasi: Director
# harus menghasilkan plan+story yang jalan tanpa kandidat khusus topik.
MAGNET_NASKAH = {
    "slug": "magnet-kulkas",
    "title": "Kenapa Magnet Menempel di Kulkas?",
    "shots": [
        {"shot": 1, "role": "hook", "pause_after_s": 0.4,
         "emphasis": ["menempel", "begitu kuat"],
         "text": "Coba tempel magnet di kulkas — plok, langsung nempel. "
                 "Padahal tidak ada lem, tidak ada kait. "
                 "Kok bisa menempel begitu kuat?"},
        {"shot": 2, "role": "setup", "pause_after_s": 0.3,
         "emphasis": ["magnet kecil"],
         "text": "Rahasianya ada di dalam magnet itu sendiri. Di dalamnya, "
                 "ada jutaan magnet kecil yang semuanya mengarah ke satu arah."},
        {"shot": 3, "role": "explain-domain", "pause_after_s": 0.3,
         "emphasis": ["medan magnet"],
         "text": "Magnet kecil-kecil itu namanya domain. Saat arahnya searah, "
                 "kekuatannya bergabung jadi satu medan magnet yang besar dan kuat."},
        {"shot": 4, "role": "explain-field", "pause_after_s": 0.3,
         "emphasis": ["menembus udara"],
         "text": "Medan itu tidak terlihat, tapi bekerja menembus udara. "
                 "Begitu mendekati pintu kulkas yang berbahan baja, "
                 "ia langsung menariknya."},
        {"shot": 5, "role": "explain-poles", "pause_after_s": 0.3,
         "emphasis": ["saling menolak"],
         "text": "Kutub yang sama saling menolak, kutub yang berlawanan "
                 "saling menarik. Karena itulah dua magnet bisa menolak "
                 "padahal bentuknya sama."},
        {"shot": 6, "role": "closing", "pause_after_s": 0.5,
         "emphasis": ["medan magnet", "tidak akan menempel"],
         "text": "Jadi magnet kulkas menempel bukan karena lem, tapi karena "
                 "medan magnet yang tak terlihat. Coba tempel di kayu — "
                 "tidak akan menempel sama sekali."},
    ],
}
MAGNET_FAKTA = {"claims": [
    {"id": "M1", "claim": "Magnet menarik benda berbahan besi, nikel, kobalt.",
     "status": "terverifikasi", "source": "test-fixture"},
    {"id": "M2", "claim": "Medan magnet bekerja menembus udara dan sebagian bahan.",
     "status": "terverifikasi", "source": "test-fixture"},
    {"id": "M3", "claim": "Kutub senama saling tolak, kutub berlawanan saling tarik.",
     "status": "terverifikasi", "source": "test-fixture"},
    {"id": "M4", "claim": "Pintu kulkas berbahan baja yang mengandung besi.",
     "status": "terverifikasi", "source": "test-fixture"},
]}
MAGNET_BRIEF = {"slug": "magnet-kulkas",
                "title": "Kenapa Magnet Menempel di Kulkas?",
                "episode": 2}


class TestNoTopicHardcode(unittest.TestCase):
    def test_no_forbidden_topic_literals(self):
        # Literal khusus topik TIDAK BOLEH ada di Director/story_structure.
        forbidden = ["boeing", "747", "langit biru", "rayleigh",
                     "equal-transit", "400 ton", "300 kilometer",
                     "puluhan gajah"]
        for fname in ("director.py", "story_structure.py"):
            with open(os.path.join(TOOLS, fname),
                      encoding="utf-8") as f:
                src = f.read().lower()
            for lit in forbidden:
                self.assertNotIn(lit, src,
                                 "%s mengandung literal topik %r" % (fname, lit))

    def test_no_v1_candidates_name(self):
        with open(os.path.join(TOOLS, "director.py"),
                  encoding="utf-8") as f:
            src = f.read()
        # Tidak ada lagi variabel CANDIDATES (v1) — nama itu hanya boleh
        # muncul di docstring sejarah, bukan sebagai kode.
        self.assertIsNone(re.search(r"(?m)^CANDIDATES\s*=", src))
        self.assertIsNotNone(re.search(r"(?m)^CANDIDATE_LIBRARY\s*=", src))

    def test_library_is_flat_and_generic(self):
        lib = D.CANDIDATE_LIBRARY
        self.assertIsInstance(lib, list)
        self.assertEqual({c["id"] for c in lib}, COMPOSITIONS_16)
        for c in lib:
            self.assertEqual(c["kind"], "composition")
            self.assertEqual(c["tier"], "A")
            self.assertNotIn("role", c)
            self.assertNotIn(c["id"], OLD_CARD_PRESETS)
            for k in ("intents", "sections", "signals", "approaches",
                      "visual"):
                self.assertIn(k, c)


class TestStoryStructure(unittest.TestCase):
    def test_budgets_sum_to_target(self):
        total = sum(SS.SECTIONS[s][1] for s in SS.SECTION_ORDER)
        self.assertEqual(total, SS.TARGET_WORDS[1])
        self.assertEqual(SS.TARGET_WORDS, (100, 125))
        self.assertEqual(SS.TARGET_DURATION_S, (45, 55))

    def test_section_for(self):
        self.assertEqual(SS.section_for("hook", 0, 6, "question"), "HOOK")
        self.assertEqual(SS.section_for("setup", 1, 6, "concept"), "SETUP")
        self.assertEqual(SS.section_for("explain-newton", 3, 6, "mechanism"),
                         "EXPLANATION")
        self.assertEqual(SS.section_for("explain-speed", 4, 6, "quantity"),
                         "DEEPER_INSIGHT")
        self.assertEqual(SS.section_for("closing", 3, 6, "concept"),
                         "CONCLUSION")
        self.assertEqual(SS.section_for("closing", 5, 6, "concept"), "CLOSING")

    def test_purpose_answers_six_questions(self):
        shot = {"shot": 1, "role": "hook", "text": MAGNET_NASKAH["shots"][0]["text"],
                "emphasis": ["menempel", "begitu kuat"]}
        purpose = SS.build_purpose(shot, "HOOK", "papercut", "caption",
                                   "magnet kulkas",
                                   {"camera": "push", "transition": "cut"},
                                   "magnet kecil")
        self.assertEqual(set(purpose.keys()), PURPOSE_KEYS)
        for k, v in purpose.items():
            self.assertTrue(v and isinstance(v, str), "purpose.%s kosong" % k)

    def test_main_object_generic(self):
        obj = SS.main_object(MAGNET_NASKAH["shots"][2]["text"],
                             ["medan magnet"])
        self.assertTrue(obj)
        self.assertNotIn("pesawat", obj.lower())


class TestPilotRegression(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.naskah = load_json(os.path.join(PILOT_DIR, "naskah.json"))
        cls.fakta = load_json(os.path.join(PILOT_DIR, "fakta.json"))
        cls.brief = load_json(os.path.join(PILOT_DIR, "brief.json"))
        cls.old_plan = load_json(os.path.join(PILOT_DIR, "plan.json"))
        with open(os.path.join(PILOT_DIR, "story.js"),
                  encoding="utf-8") as f:
            cls.old_story = f.read()
        cls.real = None
        if os.path.exists(REAL_PHRASES):
            doc = load_json(REAL_PHRASES)
            cls.real = {s["shot"]: s["phrases"] for s in doc["shots"]}
            cls.audio_duration_s = (doc.get("audio_duration_s")
                                    or doc.get("duration_s"))

    def test_frames_identical_with_real_phrases(self):
        if self.real is None:
            self.skipTest("phrases-final.json tidak ada di mesin ini")
        plan, phrases_out = D.build_plan(
            self.naskah, self.fakta, self.brief, {"version": 1, "videos": []},
            real=self.real, audio_duration_s=self.audio_duration_s)
        self.assertEqual(plan["total_frames"], 2093)
        for new, old in zip(plan["shots"], self.old_plan["shots"]):
            self.assertEqual(new["frames"], old["frames"],
                             "frame shot %d berubah" % new["shot"])
            self.assertEqual(new["timing"], old["timing"],
                             "timing shot %d berubah" % new["shot"])
        # Frasa (teks + timestamp) identik dengan story.js pilot lama.
        for n in range(1, 7):
            new_ph = [p for p in phrases_out if p["shot"] == n][0]["phrases"]
            old_ph = shot_phrases(self.old_story, n)
            self.assertEqual(
                [(p["text"], p["s"], p["e"], bool(p.get("emphasis")))
                 for p in new_ph],
                [(p["text"], p["s"], p["e"], bool(p.get("emphasis")))
                 for p in old_ph],
                "frasa shot %d berubah" % n)

    def test_build_story_from_old_plan(self):
        if self.real is None:
            self.skipTest("phrases-final.json tidak ada di mesin ini")
        _, phrases_out = D.build_plan(
            self.naskah, self.fakta, self.brief, {"version": 1, "videos": []},
            real=self.real, audio_duration_s=self.audio_duration_s)
        plan = json.loads(json.dumps(self.old_plan))
        plan["total_frames"] = sum(s["frames"]["total"]
                                   for s in plan["shots"])
        plan["_phrases"] = phrases_out
        story = D.build_story(plan)
        total = int(re.search(r"export const TOTAL = (\d+);", story).group(1))
        self.assertEqual(total, 2093)
        for n in range(1, 7):
            spec, offset = shot_spec(story, n)
            old_spec, old_offset = shot_spec(self.old_story, n)
            self.assertEqual(offset, old_offset, "offset shot %d" % n)
            # Perbedaan disengaja (terdokumentasi di fase2-report):
            # - "category": plan lama tidak punya category -> default
            #   "SAINS" (story lama memakai "SAINS • FISIKA").
            # - "composition": kunci baru v2 ("card" untuk shot kartu lama).
            self.assertEqual(spec.pop("category"), "SAINS")
            self.assertEqual(old_spec.pop("category"), "SAINS • FISIKA")
            self.assertEqual(spec.pop("composition"), "card")
            self.assertEqual(spec, old_spec,
                             "spec SHOT_%d berubah" % n)
            self.assertEqual(shot_phrases(story, n),
                             shot_phrases(self.old_story, n),
                             "PHRASES_%d berubah" % n)

    def test_new_plan_uses_fase1_compositions_not_cards(self):
        plan, _ = D.build_plan(self.naskah, self.fakta, self.brief,
                               {"version": 1, "videos": []})
        comps = [s["composition"] for s in plan["shots"]]
        self.assertEqual(len(plan["shots"]), 6)
        self.assertEqual(set(comps), {"fullscreen", "closeup", "split",
                                      "before-after", "kinetic", "wide"})
        self.assertTrue(plan["diversity"]["ok"])
        self.assertLessEqual(plan["cameo_total"], 3)
        for s in plan["shots"]:
            self.assertTrue(s["preset"] is None
                            or s["preset"].startswith("demo-"))
            self.assertNotIn(s.get("preset"), OLD_CARD_PRESETS)
            self.assertEqual(set(s["purpose"].keys()), PURPOSE_KEYS)
            for v in s["purpose"].values():
                self.assertTrue(v)
        # Pilot 154 kata -> peringatan anggaran (bukan gagal).
        self.assertTrue(plan["story_structure"]["warnings"])
        self.assertIn("CONCLUSION",
                      plan["story_structure"]["sections_missing"])


class TestFillVisual(unittest.TestCase):
    def test_closeup_object_never_engine_default(self):
        # closeup pilot shot 2: objek dari teks (aliran), bukan default
        # engine; dan barchart TIDAK dipakai bila angkanya hanya hitungan.
        plan, _ = D.build_plan(
            load_json(os.path.join(PILOT_DIR, "naskah.json")),
            load_json(os.path.join(PILOT_DIR, "fakta.json")),
            load_json(os.path.join(PILOT_DIR, "brief.json")),
            {"version": 1, "videos": []})
        s2 = plan["shots"][1]
        self.assertEqual(s2["composition"], "closeup")
        self.assertEqual(s2["visual"]["object"], "flow")
        self.assertIn("steps", s2["visual"])

    def test_split_panels_differ(self):
        plan, _ = D.build_plan(
            load_json(os.path.join(PILOT_DIR, "naskah.json")),
            load_json(os.path.join(PILOT_DIR, "fakta.json")),
            load_json(os.path.join(PILOT_DIR, "brief.json")),
            {"version": 1, "videos": []})
        s3 = plan["shots"][2]
        self.assertEqual(s3["composition"], "split")
        panels = s3["visual"]["panels"]
        self.assertEqual([p["label"] for p in panels], ["ATAS", "BAWAH"])
        self.assertNotEqual(panels[0]["note"], panels[1]["note"])
        self.assertNotEqual(panels[0]["object"], panels[1]["object"])

    def test_kinetic_number_label_whole(self):
        plan, _ = D.build_plan(
            load_json(os.path.join(PILOT_DIR, "naskah.json")),
            load_json(os.path.join(PILOT_DIR, "fakta.json")),
            load_json(os.path.join(PILOT_DIR, "brief.json")),
            {"version": 1, "videos": []})
        s5 = plan["shots"][4]
        self.assertEqual(s5["composition"], "kinetic")
        self.assertIn("300 KILOMETER PER JAM", s5["visual"]["words"])
        self.assertNotIn("300", s5["visual"]["words"])

    def test_before_after_transform_label_whole(self):
        plan, _ = D.build_plan(
            load_json(os.path.join(PILOT_DIR, "naskah.json")),
            load_json(os.path.join(PILOT_DIR, "fakta.json")),
            load_json(os.path.join(PILOT_DIR, "brief.json")),
            {"version": 1, "videos": []})
        s4 = plan["shots"][3]
        self.assertEqual(s4["composition"], "before-after")
        label = s4["visual"]["data"]["transformLabel"]
        self.assertEqual(label, "SAYAP MEMBELOKKAN UDARA")
        self.assertFalse(label.endswith((" KE", " DI", " YANG", " DAN")))

    def test_scale_needs_explicit_items(self):
        shot = {"shot": 1, "role": "hook",
                "text": "Bayangkan ini. Gajah sepuluh kali lebih besar "
                        "dari Benih. Kok bisa sebesar itu?",
                "emphasis": ["sepuluh kali"]}
        tag = D.tag_shot(shot)
        self.assertIn("scale-compare", tag["signals"])
        scored = D.score_candidates(tag, "HOOK", {"version": 1, "videos": []},
                                    None, {}, {}, shot)
        scale = next(c for c in scored if c["candidate"] == "scale")
        self.assertFalse(scale["eligible"],
                         "scale layak tanpa scale_items — Director mengarang ukuran")
        shot2 = dict(shot, scale_items=[
            {"label": "Benih", "size": 1},
            {"label": "Gajah", "size": 10}])
        scored2 = D.score_candidates(tag, "HOOK", {"version": 1, "videos": []},
                                     None, {}, {}, shot2)
        scale2 = next(c for c in scored2 if c["candidate"] == "scale")
        self.assertTrue(scale2["eligible"])


class TestHistoryPenalty(unittest.TestCase):
    def test_opening_composition_gated(self):
        # Gerbang pembuka: shot HOOK tidak boleh memakai komposisi
        # pembuka video sebelumnya, seberapa tinggi pun relevansinya.
        naskah = load_json(os.path.join(PILOT_DIR, "naskah.json"))
        shot1 = naskah["shots"][0]
        tag = D.tag_shot(shot1)
        history = {"version": 2, "videos": [{
            "slug": "pesawat-terbang",
            "opening_composition": "fullscreen",
            "shots": [{"shot": 1, "composition": "fullscreen"},
                      {"shot": 2, "composition": "closeup"}]}]}
        scored = D.score_candidates(tag, "HOOK", history, None, {}, {}, shot1)
        fs = next(c for c in scored if c["candidate"] == "fullscreen")
        self.assertFalse(fs["eligible"])
        self.assertTrue(any("pembuka video sebelumnya" in w
                            for w in fs["why_not"]))
        # Di bagian lain (bukan HOOK), komposisi pembuka video lama hanya
        # kena penalti lunak -2 karena dipakai di video sebelumnya.
        scored2 = D.score_candidates(tag, "EXPLANATION", history, None,
                                     {}, {}, shot1)
        fs2 = next(c for c in scored2 if c["candidate"] == "fullscreen")
        self.assertTrue(fs2["eligible"])
        self.assertEqual(fs2["penalty"], 2)

    def test_composition_cap_two_per_video(self):
        # Satu komposisi maksimal 2x per video (gerbang diversity);
        # pemakaian ke-3 digagalkan kecuali gerbang dilonggarkan.
        naskah = load_json(os.path.join(PILOT_DIR, "naskah.json"))
        shot5 = naskah["shots"][4]
        tag = D.tag_shot(shot5)
        scored = D.score_candidates(tag, "DEEPER_INSIGHT",
                                    {"version": 1, "videos": []}, None,
                                    {}, {"kinetic": 2}, shot5)
        kin = next(c for c in scored if c["candidate"] == "kinetic")
        self.assertFalse(kin["eligible"])
        self.assertTrue(any("batas diversity" in w for w in kin["why_not"]))
        relaxed = D.score_candidates(tag, "DEEPER_INSIGHT",
                                     {"version": 1, "videos": []}, None,
                                     {}, {"kinetic": 2}, shot5, gates=False)
        kin2 = next(c for c in relaxed if c["candidate"] == "kinetic")
        self.assertTrue(kin2["eligible"])
        self.assertEqual(kin2["penalty"], 2)

    def test_second_video_does_not_open_same(self):
        # Mekanisme anti-template antar-video: video ke-2 tidak boleh
        # membuka dengan komposisi yang sama BILA ada alternatif yang
        # memenuhi ambang kualitas; bila tidak ada, gerbang dilonggarkan
        # dan pelonggaran itu DICATAT di plan (bukan diam-diam).
        plan1, _ = D.build_plan(MAGNET_NASKAH, MAGNET_FAKTA, MAGNET_BRIEF,
                                {"version": 1, "videos": []})
        history = {"version": 2, "videos": [{
            "slug": MAGNET_BRIEF["slug"],
            "opening_composition": plan1["shots"][0]["composition"],
            "shots": [{"shot": s["shot"], "composition": s["composition"],
                       "section": s["section"]}
                      for s in plan1["shots"]]}]}
        plan2, _ = D.build_plan(MAGNET_NASKAH, MAGNET_FAKTA, MAGNET_BRIEF,
                                history)
        opening1 = plan1["shots"][0]["composition"]
        opening2 = plan2["shots"][0]["composition"]
        if opening2 == opening1:
            self.assertIn("gerbang diversity dilonggarkan",
                          plan2["shots"][0]["why"])
        else:
            self.assertNotEqual(opening2, opening1)


class TestCheckFacts(unittest.TestCase):
    def test_negative_claim_blocks_forbidden_term(self):
        fakta = load_json(os.path.join(PILOT_DIR, "fakta.json"))
        bad = json.loads(json.dumps(MAGNET_NASKAH))
        bad["shots"][2]["text"] = ("Sayap bekerja karena equal-transit — "
                                   "udara atas menempuh jarak lebih jauh.")
        with self.assertRaises(SystemExit):
            D.build_plan(bad, fakta, MAGNET_BRIEF,
                         {"version": 1, "videos": []})

    def test_verified_facts_pass(self):
        plan, _ = D.build_plan(MAGNET_NASKAH, MAGNET_FAKTA, MAGNET_BRIEF,
                               {"version": 1, "videos": []})
        self.assertTrue(all(c["ok"] for c in plan["facts_checked"]))


class TestGeneralization(unittest.TestCase):
    def test_new_topic_builds_and_differs(self):
        plan, phrases_out = D.build_plan(MAGNET_NASKAH, MAGNET_FAKTA,
                                         MAGNET_BRIEF,
                                         {"version": 1, "videos": []})
        self.assertEqual(len(plan["shots"]), 6)
        comps = [s["composition"] for s in plan["shots"]]
        self.assertTrue(set(comps) <= COMPOSITIONS_16)
        self.assertGreaterEqual(len(set(comps)), 4)
        # Tidak ada komposisi 3x berurutan; diversity lolos.
        run = max_run = 1
        for a, b in zip(comps, comps[1:]):
            run = run + 1 if a == b else 1
            max_run = max(max_run, run)
        self.assertLessEqual(max_run, 2)
        self.assertTrue(plan["diversity"]["ok"])
        for s in plan["shots"]:
            self.assertEqual(set(s["purpose"].keys()), PURPOSE_KEYS)
        # Cerita BERBEDA dari pilot secara substansial: urutan komposisi
        # berbeda, pembuka berbeda, dan ada komposisi yang tidak dipakai
        # pilot (timeline). Pustaka yang sama (16 komposisi) wajar
        # berbagi sebagian komposisi — yang diuji adalah tidak ada
        # template yang sama dan tidak ada hardcode topik.
        pilot_comps = ["fullscreen", "closeup", "split", "before-after",
                       "kinetic", "wide"]
        self.assertNotEqual(comps, pilot_comps)
        self.assertNotEqual(comps[0], pilot_comps[0])
        self.assertLessEqual(len(set(comps) & set(pilot_comps)), 4)
        self.assertIn("timeline", comps)
        # story.js hasil generate lolos pemeriksaan sintaks node.
        plan["_phrases"] = phrases_out
        story = D.build_story(plan)
        del plan["_phrases"]
        if shutil.which("node"):
            with tempfile.NamedTemporaryFile("w", suffix=".mjs",
                                           delete=False) as f:
                f.write(story)
                tmp = f.name
            try:
                r = subprocess.run(["node", "--check", tmp],
                                   capture_output=True, text=True)
                self.assertEqual(r.returncode, 0, r.stderr)
            finally:
                os.unlink(tmp)


class TestScaleNormalization(unittest.TestCase):
    """Kontrak scale: scriptgen memberi {label, size: <angka>} — visualizer
    butuh {kind, label, size: str, value: angka}. Tanpa normalisasi,
    kind/value = undefined -> panel "UNDEFINED" + rasio 1x (temuan
    TEST 1, smoke shot 1, 28 Nov 2026)."""

    def _shot(self, **kw):
        shot = {"shot": 1, "role": "hook", "section": "HOOK",
                "intent": "question",
                "text": "Benda ini setara puluhan benda lain yang besar.",
                "emphasis": []}
        shot.update(kw)
        return shot

    def _visual(self, shot):
        tag = D.tag_shot(shot)
        return D.fill_visual({"id": "scale"}, shot, tag, "HOOK", None)

    def test_raw_label_size_normalized(self):
        v = self._visual(self._shot(scale_items=[
            {"label": "Pesawat besar", "size": 400},
            {"label": "Gajah dewasa", "size": 5}]))
        self.assertIsNotNone(v)
        items = v["data"]["items"]
        self.assertEqual(items[0]["kind"], "plane")
        self.assertEqual(items[0]["value"], 400)
        self.assertEqual(items[0]["size"], "400")
        self.assertEqual(items[1]["kind"], "elephant")
        self.assertEqual(items[1]["value"], 5)
        self.assertNotIn("UNDEFINED", json.dumps(v))

    def test_explicit_kind_and_mode_pass_through(self):
        v = self._visual(self._shot(
            scale_items=[{"label": "Benda A", "size": 80, "kind": "plane"},
                         {"label": "Benda B", "size": 2, "kind": "benih"}],
            scale_measure="BERAT", scale_mode="weight"))
        items = v["data"]["items"]
        self.assertEqual(items[0]["kind"], "plane")
        self.assertEqual(items[1]["kind"], "benih")
        self.assertEqual(v["data"]["measure"], "BERAT")
        self.assertEqual(v["data"]["scaleMode"], "weight")

    def test_unknown_label_falls_back_to_label_not_undefined(self):
        v = self._visual(self._shot(scale_items=[
            {"label": "Benda asing", "size": 10},
            {"label": "Benda lain", "size": 3}]))
        self.assertEqual(v["data"]["items"][0]["kind"], "Benda asing")
        self.assertNotIn("UNDEFINED", json.dumps(v))


class TestBuildTitle(unittest.TestCase):
    """Judul on-screen tidak boleh terpotong tengah frasa (temuan Fase 5).

    Kasus nyata: "Kenapa kita menguap saat" ("mengantuk?" hilang) dan
    "Menguap refleks tak?" (tidak gramatikal) — keduanya dari pemotongan
    karakter/kata membabi buta. Judul harus dipotong hanya di batas kata
    atau dihilangkan bila tidak ada potongan yang layak.
    """

    def _third(self, lines):
        return lines[2]["t"] if len(lines) > 2 else None

    def test_question_not_cut_mid_phrase(self):
        lines = SS.build_title("Kenapa kita menguap saat mengantuk?",
                               "HOOK", "menguap", [])
        third = self._third(lines)
        self.assertIsNotNone(third)
        self.assertTrue(third.endswith("?"), third)
        # "saat" menggantung (butuh komplemen) — tidak boleh di ujung.
        self.assertFalse(third.rstrip("?").endswith("saat"), third)
        self.assertNotEqual(third, "Kenapa kita menguap saat?", third)
        self.assertLessEqual(len(third), 25)

    def test_closing_no_dangling_word(self):
        lines = SS.build_title("Menguap itu refleks tak terkendali.",
                               "CLOSING", "menguap",
                               ["Menguap refleks tak terkendali"])
        third = self._third(lines)
        if third is not None:
            bare = third.rstrip(".")
            self.assertFalse(bare.endswith("tak"), third)
            self.assertFalse(bare.endswith("refleks tak"), third)
            self.assertTrue(third.endswith("."), third)

    def test_short_question_kept_whole(self):
        lines = SS.build_title("Kok bisa?", "HOOK", "pesawat", [])
        self.assertEqual(self._third(lines), "Kok bisa?")

    def test_no_line_is_mid_word_cut(self):
        # Untuk berbagai klausa panjang: tiap baris judul harus berupa
        # frasa utuh atau potongan di batas kata dari sumbernya.
        cases = [
            ("Kenapa pesawat bisa terbang padahal berat banget?",
             "HOOK", "pesawat"),
            ("Kenapa langit berwarna biru saat siang hari?",
             "HOOK", "langit"),
            ("Gaya angkat naik mengikuti kuadrat kecepatan.",
             "EXPLANATION", "gaya angkat"),
        ]
        for text, section, obj in cases:
            lines = SS.build_title(text, section, obj, [])
            for ln in lines:
                t = ln["t"]
                self.assertLessEqual(len(t), 25, t)
                # Tidak ada kata terpotong: tiap kata di judul harus
                # muncul utuh di teks sumber (atau "Gimana sih").
                for w in t.split():
                    clean = w.strip("?. ")
                    if clean.lower() in ("gimana", "sih"):
                        continue
                    self.assertIn(clean.lower(), text.lower(), (t, text))


if __name__ == "__main__":
    unittest.main(verbosity=2)
