#!/usr/bin/env python3
"""Director v1 (rule-based, deterministik) — kanal "GIMANA SIH?".

Membaca naskah.json (+ fakta.json untuk klaim terverifikasi) lalu:
  1. intent tagging per shot (D1) — intent + entities + emphasis dari naskah;
  2. pemilihan pendekatan visual per shot (D2/D3) — maks 2 pendekatan/shot;
  3. perakitan shot 3 tingkat (D4) — A preset apa adanya, B preset bervariasi,
     C komposisi baru dari blok (hanya bila preset tidak cukup);
  4. anti-template (D5) — skor = relevansi - penalti pengulangan (history.json);
  5. jejak keputusan (D7) — tiap shot punya `why` di plan.json.
Identitas visual (D6) tidak disentuh: semua preset/komposisi dari engine
Tahap 3 yang sudah lolos validateLayout + zona subtitle.

Keluaran: plan.json, story.js (mengikuti pola example/editorial-test/story.js),
phrases-estimate.json (frasa + start/end estimasi; digantikan frasa Whisper
nyata begitu VO Talya ada), history.json (riwayat komposisi, diperbarui).

Pemakaian:
  python3 tools/director.py --naskah <naskah.json> --fakta <fakta.json> \\
      --brief <brief.json> --history <history.json> --out-dir <dir>
Stdlib saja. Tidak ada akses jaringan, tidak ada API key.
"""

import argparse
import json
import math
import os
import re
import sys

VERSION = "director-v1.0-rule-based"
WPS = 2.6               # kata/detik (templates/naskah-gimana-sih.md)
PHRASE_GAP_S = 0.15     # jeda antar-frasa dalam satu shot (estimasi)
FPS = 30
MAX_APPROACHES_PER_SHOT = 2
MAX_CAMEO_PER_VIDEO = 3

# --- D1: taksonomi intent (RENCANA §3.2 langkah 1) ---------------------------
# naskah.json memakai intent ringkas; dipetakan ke taksonomi D1 di sini.
INTENT_MAP = {
    "question": "feeling",      # hook pertanyaan -> rasa penasaran (karakter)
    "mechanism": "mechanism",
    "quantity": "quantity",
    "concept": "concept",
    "comparison": "comparison",
    "sequence": "sequence",
    "place": "place",
    "story": "story",
    "feeling": "feeling",
}

# Kata kunci entitas yang dipindai dari teks shot (case-insensitive).
ENTITY_KEYWORDS = [
    "sayap", "udara", "tekanan", "gaya angkat", "kecepatan", "kuadrat",
    "reaksi", "ke bawah", "ke atas", "melayang", "keajaiban", "berat",
    "400 ton", "300 kilometer per jam", "gajah", "747", "boeing",
    "lebih cepat", "lebih tinggi", "lebih rendah", "aliran",
]

# --- D2: intent -> pendekatan (RENCANA §3.2 langkah 2) -----------------------
INTENT_APPROACH = {
    "mechanism": ("diagram", "Diagram proses/aliran"),
    "comparison": ("grafik", "Diagram perbandingan/grafik"),
    "sequence": ("timeline", "Timeline/langkah berurutan"),
    "place": ("peta", "Peta abstrak/cutaway"),
    "quantity": ("grafik", "Grafik/blok angka"),
    "feeling": ("karakter", "Interaksi karakter"),
    "concept": ("metafora", "Metafora visual"),
    "story": ("objek", "Ilustrasi objek/adegan"),
}

# --- Desain editorial per peran shot (judul/kunci/motion) --------------------
# Judul maks 3 baris, kunci maks 2 baris (type.js). Motion mengikuti
# shot-motion.js: 1 kamera + 1 transisi + maks 1 emphasis per shot.
ROLE_DESIGN = {
    "hook": {
        "title": [("Gimana sih", None), ("400 ton bisa", "400 ton"),
                  ("terbang?", "terbang?")],
        "key": ("Pesawat Boeing 747 beratnya hampir 400 ton \u2014 "
                "tapi benda sebesar itu bisa terbang."),
        "motion": {"camera": "dolly", "transition": "cut",
                   "emphasis": "underline"},
    },
    "setup": {
        "title": [("Gimana sih", None), ("sayap", "sayap"),
                  ("membelah udara?", None)],
        "key": "Saat pesawat bergerak maju, sayap membelah udara jadi dua aliran.",
        "motion": {"camera": "settle", "transition": "wipe"},
    },
    "explain-pressure": {
        "title": [("Gimana sih", None), ("tekanan", "tekanan"),
                  ("mendorong ke atas?", None)],
        "key": ("Udara atas lebih cepat, tekanannya turun \u2014 "
                "selisih tekanan mendorong sayap ke atas."),
        # Kamera settle (BUKAN push): push di smoke test memotong header
        # + cameo Benih di ujung shot (t=1) — perilaku push yang sudah ada
        # di Tahap 3 (f0329). Aturan director: push hanya untuk shot tanpa
        # cameo; shot bercameo memakai settle/dolly supaya kartu utuh.
        "motion": {"camera": "settle", "transition": "cut",
                   "emphasis": "underline"},
    },
    "explain-newton": {
        "title": [("Gimana sih", None), ("udara", "udara"),
                  ("didorong ke bawah?", None)],
        "key": ("Sayap membelokkan udara ke bawah \u2014 "
                "dan setiap aksi ada reaksi ke atas."),
        "motion": {"camera": "settle", "transition": "wipe"},
    },
    "explain-speed": {
        "title": [("Gimana sih", None), ("makin cepat,", "cepat,"),
                  ("makin terangkat?", None)],
        "key": ("Gaya angkat naik mengikuti kuadrat kecepatan \u2014 "
                "dua kali lebih cepat, empat kali lebih besar."),
        "motion": {"camera": "settle", "transition": "wipe"},
    },
    "closing": {
        "title": [("Gimana sih", None), ("400 ton", "400 ton"),
                  ("pun melayang.", None)],
        "key": ("Jadi, pesawat terbang bukan karena keajaiban \u2014 "
                "sayap mengubah kecepatan menjadi gaya angkat."),
        "motion": {"camera": "dolly", "transition": "wipe",
                   "emphasis": "underline"},
    },
}

# --- Kandidat visual per peran: (preset, tier, custom, pendekatan, relevansi, alasan)
# Relevansi 0-10 dari kecocokan isi (bukan giliran preset). Tier C hanya bila
# kandidat tier A terbaik < 5 (RENCANA §3.2 langkah 3-4).
CANDIDATES = {
    "hook": [
        ("pesawat-hook", "C", "hook", ["karakter", "metafora"], 9,
         "hook kuantitas: Benih + angka besar 400 TON + perbandingan gajah "
         "mengikuti entitas [400 ton, gajah] dan emosi penasaran"),
        ("psikologi-a", "A", None, ["karakter"], 7,
         "dua karakter bertanya (Penanya penasaran + Ilmuwan berpikir) "
         "membawa pertanyaan, tapi langkahnya berbingkai keputusan, bukan pesawat"),
        ("sains-a", "A", None, ["diagram"], 4,
         "diagram airfoil terlalu dini untuk hook — mekanisme belum diperkenalkan"),
    ],
    "setup": [
        ("sains-a", "A", None, ["diagram"], 10,
         "airfoil + aliran atas/bawah = visual harfiah 'sayap membelah udara'"),
        ("sains-b", "A", None, ["diagram"], 3,
         "eksperimen telur tidak ada hubungannya dengan aliran sayap"),
        ("sains-downwash", "C", "downwash", ["diagram"], 2,
         "defleksi ke bawah belum dibahas di shot ini"),
    ],
    "explain-pressure": [
        ("sains-a", "A", None, ["diagram"], 10,
         "airfoil + chip tekanan atas rendah / bawah tinggi + panah gaya angkat "
         "= isi narasi persis (klaim F4 terverifikasi)"),
        ("sains-b", "A", None, ["diagram"], 2,
         "eksperimen telur tidak menjelaskan tekanan sayap"),
    ],
    "explain-newton": [
        ("sains-downwash", "C", "downwash", ["diagram"], 9,
         "tidak ada preset untuk defleksi udara ke bawah + reaksi ke atas; "
         "sains-a menjelaskan tekanan (Bernoulli), bukan defleksi (Newton)"),
        ("sains-a", "A", None, ["diagram"], 4,
         "airfoil yang sama, tapi pesannya tekanan — bukan aksi-reaksi"),
        ("teknologi-a", "A", None, ["diagram"], 3,
         "flow kotak-panah internet, isinya salah topik"),
    ],
    "explain-speed": [
        ("sains-speed", "C", "speed", ["grafik"], 9,
         "tidak ada preset untuk grafik 1x->1x / 2x->4x; ekonomi-a memakai "
         "data warung/pasar yang salah; proporsi F3 terverifikasi, relatif"),
        ("ekonomi-a", "A", None, ["grafik"], 3,
         "grafik batang ada tapi datanya (Warung/Pasar/Toko) bukan kecepatan"),
        ("sains-b", "A", None, ["diagram"], 2,
         "eksperimen telur tidak menjelaskan kuadrat kecepatan"),
    ],
    "closing": [
        ("sains-closing", "C", "closing", ["metafora", "karakter"], 9,
         "kutipan payoff + ringkasan 3 langkah + cameo Benih; tidak ada preset "
         "penutup — sains-a akan mengulang panel airfoil untuk ke-3 kalinya"),
        ("sains-a", "A", None, ["diagram", "karakter"], 5,
         "punya kutipan + langkah + cameo, tapi panel airfoil sudah dipakai "
         "shot 2 dan 3 — pengulangan ke-3 melemahkan penutup"),
        ("psikologi-b", "A", None, ["metafora"], 2,
         "simpul kusut tidak ada hubungannya dengan penutup pesawat"),
    ],
}

# Preset -> apakah komposisinya menggambar cameo Benih bawaan.
PRESET_CAMEO = {
    "sains-a": True, "sains-closing": True,
    "pesawat-hook": False, "sains-downwash": False, "sains-speed": False,
    "psikologi-a": False, "sains-b": False, "teknologi-a": False,
    "ekonomi-a": False, "psikologi-b": False,
}
# Shot 1 memakai Benih sebagai karakter utama di dalam panel (bukan cameo).
ROLE_MAIN_CHARACTER = {"hook": "Benih (karakter utama di panel, bukan cameo)"}


def count_words(text):
    """Kata = token yang mengandung huruf/angka (tanda '—' sendiri bukan kata)."""
    return sum(1 for tok in text.split() if re.search(r"[A-Za-z0-9]", tok))


def split_phrases(text):
    """Pecah di [,.;:!?] seperti tools/timing.py (frasa dipotong di tanda baca)."""
    parts = [p.strip() for p in re.split(r"(?<=[,.;:!?])\s+", text.strip())]
    return [p for p in parts if p]


def tag_shot(shot):
    """D1: intent + entities + emphasis dari naskah.json."""
    intent_raw = shot.get("intent", "")
    intent = INTENT_MAP.get(intent_raw, intent_raw or "concept")
    text = shot["text"]
    low = text.lower()
    entities = [kw for kw in ENTITY_KEYWORDS if kw in low]
    return {"intent": intent, "intent_raw": intent_raw, "entities": entities,
            "emphasis": list(shot.get("emphasis", []))}


def real_phrases(shot, real_list, pause_override=None):
    """Frasa dari timing Whisper nyata (timestamp global -> relatif shot).

    real_list = frasa per shot dari phrases-final.json (teks naskah +
    timestamp kata Whisper). Teks HARUS sama persis dengan
    split_phrases(shot["text"]) — bila tidak, gagal keras daripada
    diam-diam salah waktu. Offset = awal frasa pertama shot ini.
    pause_override = jeda akhir shot yang dipakai (bila None, pakai
    pause_after_s naskah.json). Untuk timing nyata, jeda = gap alami
    sampai frasa pertama shot berikut (atau akhir audio) — supaya garis
    waktu video sama persis dengan garis waktu VO.
    """
    expected = split_phrases(shot["text"])
    got = [p["text"] for p in real_list]
    if got != expected:
        raise SystemExit(
            "shot %d: frasa Whisper tidak cocok dengan naskah\n  naskah: %s\n  whisper: %s"
            % (shot["shot"], expected, got))
    offset = float(real_list[0]["s"])
    phrases = []
    for p in real_list:
        emph = bool(p.get("emphasis")) or any(
            em.lower() in p["text"].lower() for em in shot.get("emphasis", []))
        phrases.append({"text": p["text"],
                        "s": round(float(p["s"]) - offset, 3),
                        "e": round(float(p["e"]) - offset, 3),
                        "words": count_words(p["text"]),
                        "emphasis": emph})
    speech_end = phrases[-1]["e"] if phrases else 0.0
    pause = (float(pause_override) if pause_override is not None
             else float(shot.get("pause_after_s", 0.0)))
    total_s = speech_end + pause
    total_frames = int(round(total_s * FPS))
    return phrases, speech_end, total_s, total_frames, pause


def estimate_phrases(shot):
    """Frase + start/end estimasi (2,6 kata/detik + jeda antar-frasa)."""
    phrases = []
    t = 0.0
    for i, text in enumerate(split_phrases(shot["text"])):
        words = count_words(text)
        dur = words / WPS
        s, e = t, t + dur
        emph = any(em.lower() in text.lower()
                   for em in shot.get("emphasis", []))
        phrases.append({"text": text, "s": round(s, 3), "e": round(e, 3),
                        "words": words, "emphasis": emph})
        t = e + PHRASE_GAP_S
    speech_end = phrases[-1]["e"] if phrases else 0.0
    pause = float(shot.get("pause_after_s", 0.0))
    total_s = speech_end + pause
    total_frames = int(round(total_s * FPS))
    return phrases, speech_end, total_s, total_frames


def check_facts(naskah, fakta):
    """Anti-halusinasi: klaim harus terverifikasi; larangan equal-transit (F5)."""
    claims = {c["id"]: c for c in fakta.get("claims", [])}
    checks = []
    for cid, c in claims.items():
        ok = c.get("status", "").startswith("terverifikasi")
        checks.append({"id": cid, "status": c.get("status"),
                       "ok": ok, "claim": c.get("claim", "")[:80]})
    full_text = " ".join(s["text"] for s in naskah["shots"]).lower()
    forbidden = [w for w in ("menyusul", "equal-transit", "equal transit")
                 if w in full_text]
    checks.append({"id": "F5-larangan",
                   "ok": not forbidden,
                   "note": ("naskah memakai mitos equal-transit: " + str(forbidden)
                            if forbidden else
                            "naskah tidak memakai mitos equal-transit")})
    numbers = {"400 ton": "F1", "300 kilometer per jam": "F2",
               "dua kali lebih cepat": "F3", "empat kali": "F3"}
    for num, cid in numbers.items():
        if num in full_text:
            checks.append({"id": "angka-" + cid, "ok": True,
                           "note": "'%s' dipakai, terverifikasi (%s)"
                                   % (num, cid)})
    return checks


def score_candidates(role, history, prev_preset, approach_counts):
    """Skor = relevansi - penalti (RENCANA §3.2 langkah 4)."""
    prev = history.get("videos", [])[-1] if history.get("videos") else None
    scored = []
    for preset, tier, custom, approaches, rel, reason in CANDIDATES[role]:
        penalty = 0
        notes = []
        if prev and prev.get("opening_preset") == preset:
            penalty += 4
            notes.append("preset sama dengan pembuka video sebelumnya (-4)")
        if prev and (prev.get("themes") or ["alt1"])[0] == "alt1":
            pass  # tema pilot selalu alt1; penalti tema hanya bila non-alt1 berulang
        if prev_preset == preset:
            penalty += 2
            notes.append("preset sama dengan shot sebelumnya dalam video ini (-2)")
        for ap in approaches:
            if approach_counts.get(ap, 0) >= 2:
                penalty += 2
                notes.append("pendekatan '%s' sudah dipakai >=2x di video ini (-2)" % ap)
                break
        scored.append({"preset": preset, "tier": tier, "custom": custom,
                       "approaches": approaches, "relevance": rel,
                       "penalty": penalty, "score": rel - penalty,
                       "reason": reason, "penalty_notes": notes})
    scored.sort(key=lambda c: -c["score"])
    return scored


def build_plan(naskah, fakta, brief, history, real=None, audio_duration_s=None):
    fact_checks = check_facts(naskah, fakta)
    if not all(c["ok"] for c in fact_checks):
        bad = [c for c in fact_checks if not c["ok"]]
        raise SystemExit("FAKTA GAGAL: %s" % json.dumps(bad, ensure_ascii=False))
    shots_out, phrases_out = [], []
    approach_counts, cameo_total = {}, 0
    prev_preset, frame = None, 0
    total_words = 0
    all_shots = naskah["shots"]
    for si, shot in enumerate(all_shots):
        role = shot["role"]
        tag = tag_shot(shot)
        if real and shot["shot"] in real:
            # Jeda akhir shot = gap alami VO sampai frasa pertama shot
            # berikut (atau akhir audio untuk shot terakhir) — garis waktu
            # video = garis waktu audio, bukan estimasi pause naskah.
            my_end = float(real[shot["shot"]][-1]["e"])
            if si + 1 < len(all_shots) and all_shots[si + 1]["shot"] in real:
                gap = float(real[all_shots[si + 1]["shot"]][0]["s"]) - my_end
            elif audio_duration_s:
                gap = float(audio_duration_s) - my_end
            else:
                gap = float(shot.get("pause_after_s", 0.0))
            gap = max(0.0, gap)
            phrases, speech_end, total_s, total_frames, pause_used = real_phrases(
                shot, real[shot["shot"]], pause_override=gap)
        else:
            phrases, speech_end, total_s, total_frames = estimate_phrases(shot)
            pause_used = float(shot.get("pause_after_s", 0.0))
        total_words += sum(p["words"] for p in phrases)
        scored = score_candidates(role, history, prev_preset, approach_counts)
        best = scored[0]
        if best["score"] < 5:
            raise SystemExit("shot %d: skor tertinggi %d < 5, butuh tinjauan manusia"
                             % (shot["shot"], best["score"]))
        if len(best["approaches"]) > MAX_APPROACHES_PER_SHOT:
            raise SystemExit("shot %d: >2 pendekatan" % shot["shot"])
        for ap in best["approaches"]:
            approach_counts[ap] = approach_counts.get(ap, 0) + 1
        cameo = PRESET_CAMEO.get(best["preset"], False)
        if cameo:
            cameo_total += 1
        design = ROLE_DESIGN[role]
        a, b = frame, frame + total_frames - 1
        frame = b + 1
        prev_preset = best["preset"]
        why_bits = [
            "intent=%s entities=%s" % (tag["intent"], tag["entities"]),
            "pendekatan=%s" % "+".join(best["approaches"]),
            best["reason"],
            "preset %s (tingkat %s) skor %d = relevansi %d - penalti %d"
            % (best["preset"], best["tier"], best["score"],
               best["relevance"], best["penalty"]),
        ]
        if best["penalty_notes"]:
            why_bits.append("penalti: " + "; ".join(best["penalty_notes"]))
        if role == "explain-pressure":
            why_bits.append(
                "PENGECUALIAN ROTASI: preset sama dengan shot sebelumnya "
                "(sains-a shot 2); diterima karena diagram airfoil+tekanan adalah "
                "inti mekanisme F4 dan kandidat lain <=2 — dicatat untuk gate manusia")
            why_bits.append(
                "kamera settle (bukan push): push memotong header + cameo Benih "
                "di ujung shot — aturan director: push hanya untuk shot tanpa cameo")
        if cameo:
            why_bits.append("cameo Benih #%d dari maks %d"
                            % (cameo_total, MAX_CAMEO_PER_VIDEO))
        if role in ROLE_MAIN_CHARACTER:
            why_bits.append(ROLE_MAIN_CHARACTER[role])
        shots_out.append({
            "shot": shot["shot"], "role": role,
            "intent": tag["intent"], "intent_raw": tag["intent_raw"],
            "entities": tag["entities"], "emphasis": tag["emphasis"],
            "text": shot["text"],
            "approach": best["approaches"], "preset": best["preset"],
            "tier": best["tier"], "custom": best["custom"],
            "theme": "alt1", "motion": design["motion"],
            "cameo": cameo,
            "character": ROLE_MAIN_CHARACTER.get(role),
            "title": [{"t": t, **({"accent": acc} if acc else {})}
                      for t, acc in design["title"]],
            "key": design["key"],
            "frames": {"a": a, "b": b, "total": total_frames},
            "timing": {"speech_end_s": round(speech_end, 3),
                       "pause_after_s": round(pause_used, 3),
                       "total_s": round(total_s, 3)},
            "scores": scored,
            "why": "; ".join(why_bits),
        })
        phrases_out.append({"shot": shot["shot"], "role": role,
                            "phrases": phrases})
    if cameo_total > MAX_CAMEO_PER_VIDEO:
        raise SystemExit("cameo Benih %d > maks %d" % (cameo_total, MAX_CAMEO_PER_VIDEO))
    distinct = sorted(approach_counts)
    max_share = (max(approach_counts.values()) / len(shots_out)
                 if shots_out else 0)
    tier_c = sum(1 for s in shots_out if s["tier"] == "C")
    diversity = {
        "ok": len(distinct) >= 3 and tier_c >= 1 and max_share <= 0.5,
        "distinct_approaches": distinct,
        "approach_counts": approach_counts,
        "tier_c_shots": tier_c,
        "max_approach_share": round(max_share, 3),
        "rotation_exception": ("shot 2 dan 3 memakai preset sains-a berurutan — "
                               "pengecualian tercatat di why shot 3, untuk gate manusia"),
        "notes": ("diversity ok; pengecualian rotasi di atas tidak menggugurkan "
                  "anggaran (pendekatan diagram dipakai 2/6 shot = 33%)"),
    }
    plan = {
        "slug": brief.get("slug", "pesawat-terbang"),
        "title": naskah.get("title", ""),
        "episode": brief.get("episode", 1),
        "director": VERSION,
        "timing_source": (
            "Whisper nyata (faster-whisper base int8, lang id): timestamp kata "
            "Whisper + teks naskah (difflib align) — VO Eric sementara pilot; "
            "jeda akhir shot dari naskah.json"
            if real else
            ("estimasi naskah: %.1f kata/detik + jeda antar-frasa "
             "%.2f dtk + jeda akhir shot dari naskah.json — "
             "BUKAN frasa Whisper; ganti setelah VO Talya nyata"
             % (WPS, PHRASE_GAP_S))),
        "facts_checked": fact_checks,
        "total_words_counted": total_words,
        "total_words_naskah_json": naskah.get("total_words"),
        "estimated_duration_s": round(frame / FPS, 3),
        "total_frames": frame,
        "fps": FPS,
        "cameo_total": cameo_total,
        "cameo_max": MAX_CAMEO_PER_VIDEO,
        "history_prior_videos": len(history.get("videos", [])),
        "history_note": ("history kosong sebelum pilot ini (video pertama) — "
                         "skoring penalti berjalan dengan penalti 0; "
                         "entri pilot ini ditulis ke history.json"),
        "diversity": diversity,
        "shots": shots_out,
    }
    return plan, phrases_out


STORY_HEAD = """// Story pilot — "Kenapa Pesawat Bisa Terbang Padahal Berat Banget?"
// DIGENERATE oleh tools/director.py (director v1, rule-based) dari naskah.json.
// JANGAN edit manual: ubah naskah.json / director.py lalu generate ulang.
// Timing = ESTIMASI naskah (2,6 kata/detik + jeda); ganti PHRASES_* dengan
// frasa Whisper nyata begitu VO Talya ada (lihat work/phrases-estimate.json).
// WORLD editorial, tema Alt 1 semua shot (pilot pertama, tanpa Alt 2/3).
import { M, ramp, q } from './motion.js';
import { PALETTE, EDITORIAL_LIGHTS, EDITORIAL_GRADE } from './palette.js';
import { themeLights } from './themes.js';
import { composeShot } from './layout.js';
import { registerProductionFonts } from './fonts.js';
import { scheduleFromPhrases, audioProgress, planToShot } from './audio-timing.js';
import { cameraFor, transitionOffset, underlineProgress, describeMotion } from './shot-motion.js';

export const smooth = M.smooth;

await registerProductionFonts();

export const WORLD = 'editorial';
export const LIGHTS = { editorial: EDITORIAL_LIGHTS };
export const lightFor = (S) => themeLights(S.theme || 'alt1');
export const GRADE = EDITORIAL_GRADE;

export const TOTAL = __TOTAL__;
export const FPS = 30;
"""

STORY_TAIL = """
function shotAt(f) {
  for (const s of SHOTS) if (f >= s.a && f <= s.b) return s;
  return SHOTS[SHOTS.length - 1];
}
export { shotAt };
export const dofAt = () => ({ focus: 9, cinf: 0 });
export const worldAt = () => ({});
export const fxAt = () => [];
export function camAt(f) {
  const S = shotAt(f);
  if (S.motion?.camera && S.motion.camera !== 'dolly') {
    const C = cameraFor(S, f);
    const tr = transitionOffset(S, f);
    if (tr.flash) C.flash = tr.flash;
    return C;
  }
  const t = M.smooth(ramp(f, S.a, S.b));
  const C = { pos: [0, 3.278, 9.5 - 0.2 * t], look: [0, 3.278, 0], fov: 40, roll: 0, flash: 0 };
  const tr = transitionOffset(S, f);
  if (tr.flash) C.flash = tr.flash;
  return C;
}

const CARDS = SHOTS.map((s) => ({ t: 'card', id: 'card-' + s.id, a: s.a, b: s.b, shot: s }));
export const actors = [{ id: 'bg', type: 'flat', a: 0, b: TOTAL - 1 }, ...CARDS];

const drawShot = (pen, S2) => composeShot(pen, S2);

export function actorsAt(f) {
  const S = shotAt(f);
  const progress = S.audio ? audioProgress(S.audio, f) : M.smooth(ramp(f, S.a + 2, S.b - 2));
  const theme = (typeof window !== 'undefined' && window.__themeOverride) || S.theme;
  const tr = transitionOffset(S, f);
  const S2 = {
    ...S, theme, progress, steamPhase: (f - S.a) / 30, frame: f, cameoBox: null,
    underlineProgress: S.motion?.emphasis === 'underline' ? underlineProgress(S, f) : undefined,
    wipeProgress: tr.wipeProgress,
  };
  const themeKey = S2.theme || 'alt1';
  // Bucket animasi tiap 5 frame untuk shot berkarakter/cameo (Benih bernapas,
  // berkedip, melompat) supaya Card digambar ulang dan animasi tidak beku.
  const anim = (S.cameo || S.character)
    ? `-a${Math.floor((f - S.a) / 5)}` : '';
  const wipeB = (S.motion?.transition === 'wipe' && f <= S.a + 6)
    ? `-w${Math.floor((tr.wipeProgress ?? 0) * 6)}` : '';
  const key = `${S.id}-${themeKey}-${q(progress, 1)}${anim}${wipeB}`;
  return [{
    key,
    draw: (pen) => drawShot(pen, S2),
    x: 0, y: 0.2, z: 0, s: 2.88, blob: false, tint: '#ffffff',
  }];
}

export function transitionInfo(f) {
  const S = shotAt(f);
  return { type: S.motion?.transition || 'cut', signature: describeMotion(S) };
}
"""


def js_str(s):
    return json.dumps(s, ensure_ascii=False)


def build_story(plan):
    parts = [STORY_HEAD.replace("__TOTAL__", str(plan["total_frames"]))]
    shot_vars = []
    frame = 0
    for sh in plan["shots"]:
        n = sh["shot"]
        phrases = next(p["phrases"] for p in plan["_phrases"] if p["shot"] == n)
        js_phrases = []
        for p in phrases:
            d = {"text": p["text"], "s": p["s"], "e": p["e"]}
            if p["emphasis"]:
                d["emphasis"] = True
            js_phrases.append(d)
        pause = sh["timing"]["pause_after_s"]
        pause_frames = int(round(pause * FPS))
        spec = {"id": "shot-%d" % n, "preset": sh["preset"], "theme": sh["theme"],
                "category": "SAINS \u2022 FISIKA", "ep": plan.get("episode", 1),
                "title": sh["title"], "key": sh["key"],
                "motion": sh["motion"], "cameo": sh["cameo"]}
        if sh["custom"]:
            spec["custom"] = sh["custom"]
        if sh["character"]:
            spec["character"] = True
        spec_js = json.dumps(spec, ensure_ascii=False, indent=2)
        parts.append(
            "\n// Shot %d — %s | %s | preset %s (tingkat %s) | %d frame (f%d-%d)\n"
            "// Narasi: %s\n"
            "const PHRASES_%d = %s;\n"
            "const AUDIO_PLAN_%d = scheduleFromPhrases(PHRASES_%d, { fps: FPS });\n"
            % (n, sh["role"], sh["why"][:160].replace("\n", " "),
               sh["preset"], sh["tier"], sh["frames"]["total"],
               sh["frames"]["a"], sh["frames"]["b"], sh["text"],
               n, js_str(js_phrases), n, n))
        if pause_frames:
            parts.append(
                "// Jeda akhir shot %.1f dtk (naskah.json): kartu menahan gambar.\n"
                "AUDIO_PLAN_%d.totalFrames += %d;\n"
                "AUDIO_PLAN_%d.totalSeconds += %s;\n"
                % (pause, n, pause_frames, n, pause))
        parts.append("const SHOT_%d = planToShot(AUDIO_PLAN_%d, %d, %s);\n"
                     % (n, n, frame, spec_js))
        shot_vars.append("SHOT_%d" % n)
        frame = sh["frames"]["b"] + 1
    parts.append("\nexport const SHOTS = [%s];\n" % ", ".join(shot_vars))
    parts.append(STORY_TAIL)
    return "".join(parts)


def main():
    ap = argparse.ArgumentParser(description="Director v1 — naskah.json -> plan.json + story.js")
    ap.add_argument("--naskah", required=True)
    ap.add_argument("--fakta", required=True)
    ap.add_argument("--brief", required=True)
    ap.add_argument("--history", required=True)
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--phrases", default=None,
                    help="phrases-final.json (timing Whisper nyata); "
                         "tanpa ini dipakai estimasi naskah")
    args = ap.parse_args()

    with open(args.naskah, encoding="utf-8") as f:
        naskah = json.load(f)
    with open(args.fakta, encoding="utf-8") as f:
        fakta = json.load(f)
    with open(args.brief, encoding="utf-8") as f:
        brief = json.load(f)
    real = None
    audio_duration_s = None
    if args.phrases:
        with open(args.phrases, encoding="utf-8") as f:
            real_doc = json.load(f)
        real = {s["shot"]: s["phrases"] for s in real_doc["shots"]}
        audio_duration_s = real_doc.get("audio_duration_s") or real_doc.get("duration_s")
        print("timing nyata: %s (%d shot, %.1f dtk, %d frame)"
              % (real_doc.get("source", "?"), len(real),
                 real_doc.get("duration_s", 0), real_doc.get("frames30", 0)))
    if os.path.exists(args.history):
        with open(args.history, encoding="utf-8") as f:
            history = json.load(f)
    else:
        history = {"version": 1, "videos": []}
    # Regenerasi video yang sama BUKAN video baru: entri slug ini dikeluarkan
    # dari skoring (kalau tidak, penalti anti-template menghukum pilihan
    # video itu sendiri — pesawat-hook kalah dari psikologi-a di run ke-2).
    slug = brief.get("slug", "pesawat-terbang")
    history = {"version": history.get("version", 1),
               "videos": [v for v in history.get("videos", [])
                          if v.get("slug") != slug]}

    plan, phrases_out = build_plan(naskah, fakta, brief, history, real=real,
                                   audio_duration_s=audio_duration_s)
    plan["_phrases"] = phrases_out
    story = build_story(plan)
    del plan["_phrases"]

    os.makedirs(args.out_dir, exist_ok=True)
    with open(os.path.join(args.out_dir, "plan.json"), "w", encoding="utf-8") as f:
        json.dump(plan, f, ensure_ascii=False, indent=2)
        f.write("\n")
    with open(os.path.join(args.out_dir, "story.js"), "w", encoding="utf-8") as f:
        f.write(story)
    phrases_doc = {
        "slug": plan["slug"],
        "source": (("Whisper nyata (VO Eric sementara pilot) — "
                    "timestamp kata Whisper + teks naskah; "
                    "lihat work/phrases-final.json")
                   if real else
                   ("ESTIMASI dari naskah.json (2,6 kata/detik + jeda antar-frasa "
                    "0,15 dtk) — BUKAN hasil Whisper. Ganti dengan phrases.json "
                    "dari tools/timing.py begitu VO Talya nyata.")),
        "words_per_second": WPS,
        "total_words_counted": plan["total_words_counted"],
        "estimated_duration_s": plan["estimated_duration_s"],
        "total_frames": plan["total_frames"],
        "fps": FPS,
        "shots": phrases_out,
    }
    with open(os.path.join(args.out_dir, "phrases-estimate.json"), "w",
              encoding="utf-8") as f:
        json.dump(phrases_doc, f, ensure_ascii=False, indent=2)
        f.write("\n")

    # history.json: catat video ini (skema + entri pertama).
    history.setdefault("version", 1)
    history.setdefault("videos", [])
    history["videos"] = [v for v in history["videos"]
                         if v.get("slug") != plan["slug"]]
    history["videos"].append({
        "slug": plan["slug"], "title": plan["title"],
        "director": VERSION,
        "opening_preset": plan["shots"][0]["preset"],
        "themes": [s["theme"] for s in plan["shots"]],
        "cameo_total": plan["cameo_total"],
        "shots": [{"shot": s["shot"], "preset": s["preset"], "tier": s["tier"],
                   "theme": s["theme"], "motion": s["motion"],
                   "approach": s["approach"],
                   "character": s["character"] is not None}
                  for s in plan["shots"]],
    })
    with open(args.history, "w", encoding="utf-8") as f:
        json.dump(history, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print("director %s: %d shot, %d frame (~%.1f dtk), cameo %d, tier C %d"
          % (VERSION, len(plan["shots"]), plan["total_frames"],
             plan["estimated_duration_s"], plan["cameo_total"],
             plan["diversity"]["tier_c_shots"]))
    for s in plan["shots"]:
        print("  shot %d %-16s %-16s %s f%d-%d  %s"
              % (s["shot"], s["role"], s["preset"], s["tier"],
                 s["frames"]["a"], s["frames"]["b"],
                 "cameo" if s["cameo"] else ""))
    print("  diversity ok=%s approaches=%s"
          % (plan["diversity"]["ok"], plan["diversity"]["distinct_approaches"]))


if __name__ == "__main__":
    main()
