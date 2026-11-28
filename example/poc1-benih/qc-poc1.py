#!/usr/bin/env python3
"""QC shot statis POC 1 — overhaul 3D Low-Poly "Gimana Sih?".

Adaptasi qc-step0.py untuk 20 shot statis (1 frame per shot).

Pemakaian:
  python3 qc-poc1.py <frames-dir> <out-qc.json>
  frames-dir berisi <id>.jpg hasil render-poc1.mjs (20 shot).
  Daftar shot dibaca dari web/story.js (regex id: '...').

Cek per shot:
  (a) kelengkapan — semua 20 shot ada & non-kosong.
  (b) frame hitam — mean brightness < 5.
  (c) zona subtitle — pita y 1440-1610 (assessment §6.3): mean
      brightness + % piksel sangat gelap (luminance < 50). Pita harus
      relatif bersih/terang, bukan objek gelap.
  (d) keberadaan Benih — fraksi piksel di region tengah (x 340-740,
      y 500-1400) yang warnanya dekat dengan palet identitas Benih
      (sage/krem/terracotta/charcoal/putih/daun, jarak Euclidean < 45).
      Benih harus benar-benar hadir di tengah frame, bukan frame kosong.

TIDAK ADA freeze gate: POC statis — 1 frame per shot, jadi kebekuan
antar-frame tidak dapat dinilai dan TIDAK dinilai (dicatat eksplisit
di JSON sebagai pass=null, bukan sebagai lolos/gagal). Begitu juga
variasi brightness antar-frame (hanya 1 frame per shot).

Output JSON: metrik per shot + verdict per cek + verdict keseluruhan.
"""
import argparse
import json
import os
import re
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
STORY_JS = os.path.join(HERE, "web", "story.js")

# Konstanta layout 3D (assessment §6.3)
SUBTITLE_BAND_Y0, SUBTITLE_BAND_Y1 = 1440, 1610
BLACK_MEAN = 5.0            # (b) mean brightness < 5 -> hitam
DARK_PIXEL_LUM = 50         # (c) piksel "sangat gelap": luminance < 50
BAND_MEAN_MIN = 60.0        # (c) mean brightness pita minimum
BAND_DARK_MAX_PCT = 10.0    # (c) % piksel sangat gelap maksimum di pita
# (d) region tengah + palet identitas Benih
BENIH_REGION = (340, 740, 500, 1400)  # x0, x1, y0, y1
BENIH_PALETTE = np.array([
    [0xA8, 0xB5, 0xA0],  # badan sage
    [0xF5, 0xF1, 0xE8],  # perut krem
    [0xC5, 0x8F, 0x70],  # kuncup + pipi terracotta
    [0x30, 0x38, 0x3B],  # outline/kaki charcoal
    [0xFF, 0xFF, 0xFF],  # mata putih
    [0x7A, 0x8B, 0x74],  # daun/batang
], dtype=np.float32)
BENIH_DIST_MAX = 45.0
BENIH_FRAC_MIN = 0.02       # (d) minimal 2% piksel region tengah = warna Benih


def shot_ids(frames_dir):
    """Daftar shot yang diharapkan (20). Sumber utama: id literal di
    web/story.js — sumber kebenaran kontrak shot; fallback: report.json
    di frames-dir (ditulis render-poc1.mjs)."""
    try:
        with open(STORY_JS, encoding="utf-8") as fh:
            text = fh.read()
        ids = re.findall(r"id:\s*'([^']+)'", text)
        # Hanya id shot asli (huruf/angka/strip) — komentar di file tidak
        # boleh ikut terhitung sebagai shot.
        ids = [i for i in ids if re.fullmatch(r"[a-z0-9-]+", i)]
        if ids:
            return ids
    except OSError:
        pass
    report_path = os.path.join(frames_dir, "report.json")
    try:
        with open(report_path, encoding="utf-8") as fh:
            rep = json.load(fh)
        ids = [s["id"] for s in rep.get("shots", []) if s.get("id")]
        if ids:
            return ids
    except (OSError, ValueError, KeyError):
        pass
    raise SystemExit(f"tidak ada shot id terbaca dari {STORY_JS}")


def load_frame(p):
    return np.asarray(Image.open(p).convert("RGB")).astype(np.float32)


def luminance(a):
    return 0.2126 * a[:, :, 0] + 0.7152 * a[:, :, 1] + 0.0722 * a[:, :, 2]


def benih_fraction(a):
    x0, x1, y0, y1 = BENIH_REGION
    region = a[y0:y1, x0:x1, :]
    # jarak Euclidean ke warna palet terdekat (dihitung per warna, hemat memori)
    best = np.full(region.shape[:2], 1e9, dtype=np.float32)
    for col in BENIH_PALETTE:
        d = np.sqrt(((region - col) ** 2).sum(axis=2))
        best = np.minimum(best, d)
    return float((best < BENIH_DIST_MAX).mean())


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("frames_dir", help="folder frame hasil render (<id>.jpg)")
    ap.add_argument("out_qc", help="file laporan JSON")
    args = ap.parse_args()

    ids = shot_ids(args.frames_dir)
    per_shot = {}
    missing, empty, black = [], [], []
    for shot_id in ids:
        p = os.path.join(args.frames_dir, f"{shot_id}.jpg")
        entry = {"file": os.path.abspath(p)}
        if not os.path.exists(p):
            missing.append(shot_id)
            entry["status"] = "hilang"
            per_shot[shot_id] = entry
            continue
        if os.path.getsize(p) == 0:
            empty.append(shot_id)
            entry["status"] = "kosong"
            per_shot[shot_id] = entry
            continue
        a = load_frame(p)
        lum = luminance(a)
        mean_bright = float(lum.mean())
        band = lum[SUBTITLE_BAND_Y0:SUBTITLE_BAND_Y1, :]
        band_mean = float(band.mean())
        band_dark = float(100.0 * (band < DARK_PIXEL_LUM).mean())
        frac = benih_fraction(a)
        is_black = mean_bright < BLACK_MEAN
        if is_black:
            black.append(shot_id)
        entry.update({
            "status": "ok",
            "mean_brightness": round(mean_bright, 2),
            "black": is_black,
            "subtitle_band": {
                "mean_brightness": round(band_mean, 2),
                "dark_pixel_pct": round(band_dark, 3),
                "pass": bool(band_mean >= BAND_MEAN_MIN and band_dark <= BAND_DARK_MAX_PCT),
            },
            "benih_presence": {
                "region": list(BENIH_REGION),
                "palette_fraction": round(frac, 4),
                "pass": bool(frac >= BENIH_FRAC_MIN),
            },
        })
        per_shot[shot_id] = entry

    v_complete = len(missing) == 0 and len(empty) == 0
    v_black = len(black) == 0
    v_band = all(
        per_shot[s]["subtitle_band"]["pass"]
        for s in ids if per_shot[s].get("status") == "ok"
    ) and v_complete
    v_benih = all(
        per_shot[s]["benih_presence"]["pass"]
        for s in ids if per_shot[s].get("status") == "ok"
    ) and v_complete
    verdict = all([v_complete, v_black, v_band, v_benih])

    report = {
        "frames_dir": os.path.abspath(args.frames_dir),
        "total_expected": len(ids),
        "frames_found": len(ids) - len(missing) - len(empty),
        "missing": missing,
        "empty_size0": empty,
        "black_frames": black,
        "per_shot": per_shot,
        "freeze_gate": {
            "pass": None,
            "detail": "POC statis — 1 frame per shot, gate kebekuan TIDAK "
                      "dinilai (tidak ada pasangan frame untuk dibandingkan).",
        },
        "brightness_variation": {
            "pass": None,
            "detail": "POC statis — hanya 1 frame per shot, variasi "
                      "brightness antar-frame TIDAK dinilai.",
        },
        "thresholds": {
            "black_mean": BLACK_MEAN,
            "dark_pixel_lum": DARK_PIXEL_LUM,
            "band_mean_min": BAND_MEAN_MIN,
            "band_dark_max_pct": BAND_DARK_MAX_PCT,
            "benih_region": list(BENIH_REGION),
            "benih_dist_max": BENIH_DIST_MAX,
            "benih_frac_min": BENIH_FRAC_MIN,
        },
        "checks": {
            "completeness": {"pass": v_complete,
                             "detail": f"{len(ids) - len(missing) - len(empty)}/{len(ids)} shot ada & non-kosong"},
            "black_frames": {"pass": v_black,
                             "detail": f"{len(black)} frame hitam"},
            "subtitle_band": {"pass": v_band,
                              "detail": "pita y 1440-1610: mean >= 60 & piksel gelap <= 10% di semua shot"},
            "benih_presence": {"pass": v_benih,
                               "detail": "fraksi piksel warna Benih di region tengah >= 2% di semua shot"},
            "freeze_gate": {"pass": None,
                            "detail": "tidak dinilai — POC statis (lihat freeze_gate)"},
        },
        "verdict": "LOLOS" if verdict else "GAGAL",
    }

    with open(args.out_qc, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)
    print(json.dumps(report, indent=2, ensure_ascii=False))
    sys.exit(0 if verdict else 1)


if __name__ == "__main__":
    main()
