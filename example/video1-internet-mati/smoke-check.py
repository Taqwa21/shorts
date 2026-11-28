#!/usr/bin/env python3
"""Smoke check video 1 — 1 frame per shot per varian (frugal + ink).

Pemakaian (dari folder video1-internet-mati):
  python3 smoke-check.py runs/smoke/frugal runs/smoke/ink
Setiap outdir berisi fNNNN.jpg (1 frame per shot) + report.json +
gesture-report.json (ditulis render-video1.mjs).

Cek per frame:
  (a) ada + ukuran > 0; (b) bukan frame hitam (mean brightness >= 5);
  (c) pita subtitle y 1440-1610 bersih: mean >= 60, piksel sangat gelap
      (luminance < 50) <= 10%;
  (d) keberadaan Benih: fraksi piksel di region per shot (SMOKE_REGIONS)
      yang warnanya dekat palet ketat Benih (perut krem / pipi terracotta
      / outline charcoal / mata putih) >= 1%;
  (e) gesture-report.json: semua frame ok:true + debugVisibleAfter=false.
Keluar exit 0 bila semua LOLOS, 1 bila ada yang GAGAL.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

SUBTITLE_BAND_Y0, SUBTITLE_BAND_Y1 = 1440, 1610
BLACK_MEAN = 5.0
BAND_MEAN_MIN = 60.0
BAND_DARK_MAX_PCT = 10.0
BENIH_REGION = (340, 740, 500, 1400)
# Region Benih PER SHOT (dari frame smoke — Benih cameo S2/S3/S4 jauh dari
# tengah; region tengah qc-motion.py tidak berlaku di sini).
SMOKE_REGIONS = {
    1: (280, 700, 800, 1360),
    2: (100, 1050, 450, 1400),
    3: (150, 1000, 550, 1420),
    4: (0, 1050, 380, 1400),
    5: (80, 950, 600, 1420),
    6: (300, 850, 800, 1400),
}
# Palet KETAT (tanpa sage/daun hijau — warnanya dekat tanah #8FAE87 dan
# akan false-positive): perut krem + pipi terracotta + outline charcoal
# + mata putih. Ambang 1% dari region shot.
BENIH_PALETTE = np.array([
    [0xF5, 0xF1, 0xE8], [0xC5, 0x8F, 0x70],
    [0x30, 0x38, 0x3B], [0xFF, 0xFF, 0xFF],
], dtype=np.float32)
BENIH_DIST_MAX = 45.0
BENIH_FRAC_MIN = 0.01
# 1 frame per shot (tengah shot): S1 f93, S2 f275, S3 f451, S4 f668, S5 f925, S6 f1152
SMOKE_FRAMES = {1: 93, 2: 275, 3: 451, 4: 668, 5: 925, 6: 1152}


def luminance(a):
    return 0.2126 * a[:, :, 0] + 0.7152 * a[:, :, 1] + 0.0722 * a[:, :, 2]


def benih_fraction(a, shot):
    x0, x1, y0, y1 = SMOKE_REGIONS[shot]
    region = a[y0:y1, x0:x1, :]
    best = np.full(region.shape[:2], 1e9, dtype=np.float32)
    for col in BENIH_PALETTE:
        d = np.sqrt(((region - col) ** 2).sum(axis=2))
        best = np.minimum(best, d)
    return float((best < BENIH_DIST_MAX).mean())


def check_dir(d):
    rows = []
    ok_all = True
    for shot, f in SMOKE_FRAMES.items():
        p = os.path.join(d, f"f{f:04d}.jpg")
        row = {"dir": d, "shot": shot, "frame": f, "file": os.path.basename(p)}
        if not os.path.exists(p) or os.path.getsize(p) == 0:
            row["verdict"] = "GAGAL (file hilang/kosong)"
            rows.append(row); ok_all = False; continue
        a = np.asarray(Image.open(p).convert("RGB")).astype(np.float32)
        lum = luminance(a)
        row["mean_brightness"] = round(float(a.mean()), 1)
        band = lum[SUBTITLE_BAND_Y0:SUBTITLE_BAND_Y1, :]
        row["band_mean"] = round(float(band.mean()), 1)
        row["band_dark_pct"] = round(float((band < 50).mean() * 100), 2)
        row["benih_frac"] = round(benih_fraction(a, shot), 4)
        checks = [
            row["mean_brightness"] >= BLACK_MEAN,
            row["band_mean"] >= BAND_MEAN_MIN,
            row["band_dark_pct"] <= BAND_DARK_MAX_PCT,
            row["benih_frac"] >= BENIH_FRAC_MIN,
        ]
        row["verdict"] = "LOLOS" if all(checks) else "GAGAL"
        if not all(checks):
            ok_all = False
        rows.append(row)
    # gestur: semua frame ok:true + debug mati
    grow = {"dir": d, "check": "gesture-report"}
    gp = os.path.join(d, "gesture-report.json")
    try:
        gr = json.load(open(gp))
        frames = sorted(gr.values(), key=lambda r: r["frame"])
        bad = [r["frame"] for r in frames if not r.get("ok")]
        dbg = [r["frame"] for r in frames if r.get("debugVisibleAfter")]
        grow["frames"] = len(frames)
        grow["ok_false"] = bad
        grow["debug_on"] = dbg
        grow["max_error_deg"] = max(
            (r.get("errorDeg") or 0) for r in frames if r.get("errorDeg") is not None
        ) if frames else None
        grow["verdict"] = "LOLOS" if not bad and not dbg else "GAGAL"
        if bad or dbg:
            ok_all = False
    except Exception as e:
        grow["verdict"] = f"GAGAL ({e})"
        ok_all = False
    rows.append(grow)
    return rows, ok_all


def main():
    dirs = sys.argv[1:]
    if not dirs:
        print("usage: python3 smoke-check.py <outdir> [<outdir> ...]")
        return 2
    all_ok = True
    out = []
    for d in dirs:
        rows, ok = check_dir(d)
        out.extend(rows)
        all_ok = all_ok and ok
    print(json.dumps(out, indent=2))
    print("SMOKE:", "LOLOS" if all_ok else "GAGAL")
    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
