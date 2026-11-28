#!/usr/bin/env python3
"""QC shot uji MOTION — overhaul 3D Low-Poly "Gimana Sih?" (FASE 1).

Adaptasi qc-poc2.py untuk 180 frame (1 shot, 6 detik @30fps) + statistik
freeze gate PER JENDELA 2 detik (awal f0-59, tengah f60-119, akhir
f120-179) — tiap jendela harus LOLOS (mean diff >= 0,5, segmen beku
terpanjang <= 3 frame), sama seperti keseluruhan.

Pemakaian:
  python3 qc-motion.py <frames-dir> <out-qc.json> [contact-sheet.jpg]
      [--total N] [--start S] [--freeze-thresh 0.5] [--freeze-max-run 3]
  frames-dir berisi fNNNN.jpg (default f0000..f0149, atau rentang
  --start..--start+total-1 bila dirender sebagian).

Cek:
  (a) kelengkapan — semua frame ada, ukuran > 0.
  (b) frame hitam — mean brightness < 5.
  (c) kebekuan — mean absolute difference antar frame berurutan
      (skala 0-255); pasangan "beku" bila diff < --freeze-thresh (0,5).
      Gate §8: segmen beku terpanjang <= --freeze-max-run (3 frame).
  (d) zona subtitle — pita y 1440-1610: mean brightness + % piksel
      sangat gelap (luminance < 50). Pita harus bersih/terang.
  (e) keberadaan Benih — fraksi piksel di region tengah (x 340-740,
      y 500-1400) yang warnanya dekat palet identitas Benih
      (jarak Euclidean < 45), minimal 2% di SEMUA frame.
  (f) variasi brightness global — DILAPORKAN tapi TIDAK digate-kan
      (pass=null): assessment Step 0 A2 — ambang stddev >= 0,5 tidak
      tercapai scene pencahayaan-statis mana pun; metrik ini salah
      kalibrasi untuk scene hidup dengan cahaya tetap, jadi bukan gate.

Contact sheet: grid 6x5 per 30 frame (halaman 1 dari total/30).
Output JSON: semua metrik + verdict per cek + verdict keseluruhan.
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

SUBTITLE_BAND_Y0, SUBTITLE_BAND_Y1 = 1440, 1610
BLACK_MEAN = 5.0
DARK_PIXEL_LUM = 50
BAND_MEAN_MIN = 60.0
BAND_DARK_MAX_PCT = 10.0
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
BENIH_FRAC_MIN = 0.02


def load_frame(p):
    return np.asarray(Image.open(p).convert("RGB")).astype(np.float32)


def luminance(a):
    return 0.2126 * a[:, :, 0] + 0.7152 * a[:, :, 1] + 0.0722 * a[:, :, 2]


def benih_fraction(a):
    x0, x1, y0, y1 = BENIH_REGION
    region = a[y0:y1, x0:x1, :]
    best = np.full(region.shape[:2], 1e9, dtype=np.float32)
    for col in BENIH_PALETTE:
        d = np.sqrt(((region - col) ** 2).sum(axis=2))
        best = np.minimum(best, d)
    return float((best < BENIH_DIST_MAX).mean())


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("frames_dir", help="folder frame hasil render (fNNNN.jpg)")
    ap.add_argument("out_qc", help="file laporan JSON")
    ap.add_argument("contact_sheet", nargs="?", default=None,
                    help="path contact sheet JPG (opsional, 30 frame pertama)")
    ap.add_argument("--total", type=int, default=180,
                    help="jumlah frame yang diharapkan (default: 180)")
    ap.add_argument("--start", type=int, default=0,
                    help="frame awal (default: 0)")
    ap.add_argument("--freeze-thresh", type=float, default=0.5,
                    help="diff rata-rata di bawah ini = beku (default: 0.5)")
    ap.add_argument("--freeze-max-run", type=int, default=3,
                    help="maks frame beku berturut-turut yang diizinkan (default: 3)")
    args = ap.parse_args()

    frames_dir = args.frames_dir
    total = args.total
    start = args.start

    missing, empty, black = [], [], []
    mean_bright = []
    band_mean, band_dark_pct = [], []
    benih_frac = []
    frames = {}
    for f in range(start, start + total):
        p = os.path.join(frames_dir, f"f{f:04d}.jpg")
        if not os.path.exists(p):
            missing.append(f)
            continue
        if os.path.getsize(p) == 0:
            empty.append(f)
            continue
        a = load_frame(p)
        if f < start + 30:
            frames[f] = a  # hanya 30 pertama (contact sheet); sisanya streaming
        lum = luminance(a)
        mean_bright.append(float(lum.mean()))
        if float(lum.mean()) < BLACK_MEAN:
            black.append(f)
        band = lum[SUBTITLE_BAND_Y0:SUBTITLE_BAND_Y1, :]
        band_mean.append(float(band.mean()))
        band_dark_pct.append(float(100.0 * (band < DARK_PIXEL_LUM).mean()))
        benih_frac.append((f, benih_fraction(a)))

    # Diff antar frame: pass 2, muat ulang satu pasangan berurutan
    # (streaming — hanya 2 frame float32 di memori). Pola chunk POC 3.
    pair_diffs = []
    frozen_pairs = []
    prev_f, prev_a = None, None
    for f in range(start, start + total):
        p = os.path.join(frames_dir, f"f{f:04d}.jpg")
        if not os.path.exists(p) or os.path.getsize(p) == 0:
            prev_f, prev_a = None, None
            continue
        a = load_frame(p)
        if prev_a is not None and f == prev_f + 1:
            d = float(np.abs(prev_a - a).mean())
            pair_diffs.append({"from": prev_f, "to": f, "mean_abs_diff": round(d, 3)})
            if d < args.freeze_thresh:
                frozen_pairs.append(prev_f)
        prev_f, prev_a = f, a
    longest_run = 0
    cur = 0
    prev = None
    for f0 in frozen_pairs:
        cur = cur + 1 if prev is not None and f0 == prev + 1 else 1
        prev = f0
        longest_run = max(longest_run, cur)
    frozen_frames = longest_run + 1 if frozen_pairs else 0
    frozen_pct = round(100.0 * len(frozen_pairs) / max(len(pair_diffs), 1), 2) if pair_diffs else 0.0

    # --- freeze gate PER JENDELA 2 detik (60 frame) ---
    windows = [(0, 59, "awal"), (60, 119, "tengah"), (120, 179, "akhir")]
    window_stats = []
    for w0, w1, label in windows:
        wd = [p for p in pair_diffs if w0 <= p["from"] < w1]
        w_frozen = [p["from"] for p in wd if p["mean_abs_diff"] < args.freeze_thresh]
        w_longest, w_cur, w_prev = 0, 0, None
        for f0 in w_frozen:
            w_cur = w_cur + 1 if w_prev is not None and f0 == w_prev + 1 else 1
            w_prev = f0
            w_longest = max(w_longest, w_cur)
        w_frames = w_longest + 1 if w_frozen else 0
        w_mean = round(float(np.mean([p["mean_abs_diff"] for p in wd])), 3) if wd else None
        w_min = round(float(np.min([p["mean_abs_diff"] for p in wd])), 3) if wd else None
        window_stats.append({
            "label": label, "frames": [w0, w1],
            "pairs_evaluated": len(wd),
            "mean_abs_diff": w_mean, "min_abs_diff": w_min,
            "frozen_pairs": w_frozen,
            "longest_frozen_run_frames": w_frames,
            "pass": bool(w_frames <= args.freeze_max_run and (w_mean is None or w_mean >= args.freeze_thresh)),
        })

    bright_std = float(np.std(mean_bright)) if len(mean_bright) > 1 else 0.0
    bright_mean = float(np.mean(mean_bright)) if mean_bright else 0.0
    band_mean_all = float(np.mean(band_mean)) if band_mean else 0.0
    band_dark_max = float(np.max(band_dark_pct)) if band_dark_pct else 0.0
    benih_min = min((x[1] for x in benih_frac), default=0.0)
    benih_low = [x[0] for x in benih_frac if x[1] < BENIH_FRAC_MIN]
    diffs = [p["mean_abs_diff"] for p in pair_diffs]
    diff_mean = round(float(np.mean(diffs)), 3) if diffs else None
    diff_min = round(float(np.min(diffs)), 3) if diffs else None

    v_complete = (len(missing) == 0 and len(empty) == 0)
    v_black = len(black) == 0
    v_freeze = (frozen_frames <= args.freeze_max_run) and all(w["pass"] for w in window_stats)
    v_band = (band_mean_all >= BAND_MEAN_MIN) and (band_dark_max <= BAND_DARK_MAX_PCT)
    v_benih = len(benih_low) == 0 and v_complete
    verdict = all([v_complete, v_black, v_freeze, v_band, v_benih])

    report = {
        "frames_dir": os.path.abspath(frames_dir),
        "total_expected": total,
        "start_frame": start,
        "frames_found": total - len(missing) - len(empty),
        "missing": missing,
        "empty_size0": empty,
        "black_frames": black,
        "freeze_windows_2s": window_stats,
        "freeze": {
            "threshold_mean_abs_diff": args.freeze_thresh,
            "max_consecutive_frozen_allowed": args.freeze_max_run,
            "pairs_evaluated": len(pair_diffs),
            "mean_abs_diff": diff_mean,
            "min_abs_diff": diff_min,
            "frozen_pairs": frozen_pairs,
            "frozen_pair_pct": frozen_pct,
            "longest_frozen_run_frames": frozen_frames,
            "pair_diffs": pair_diffs,
        },
        "subtitle_band": {
            "y_range": [SUBTITLE_BAND_Y0, SUBTITLE_BAND_Y1],
            "mean_brightness": round(band_mean_all, 2),
            "dark_pixel_pct_max_frame": round(band_dark_max, 3),
            "per_frame_mean": [round(x, 2) for x in band_mean],
            "per_frame_dark_pct": [round(x, 3) for x in band_dark_pct],
        },
        "benih_presence": {
            "region": list(BENIH_REGION),
            "palette_fraction_min": round(benih_min, 4),
            "frames_below_min": benih_low,
            "pass": bool(v_benih),
        },
        "brightness": {
            "global_mean": round(bright_mean, 2),
            "stddev_across_frames": round(bright_std, 3),
            "per_frame_mean": [round(x, 2) for x in mean_bright],
        },
        "brightness_variation": {
            "pass": None,
            "detail": "DILAPORKAN, tidak digate-kan (Step 0 A2: ambang stddev "
                      ">= 0,5 salah kalibrasi untuk scene pencahayaan-statis).",
        },
        "thresholds": {
            "black_mean": BLACK_MEAN,
            "dark_pixel_lum": DARK_PIXEL_LUM,
            "band_mean_min": BAND_MEAN_MIN,
            "band_dark_max_pct": BAND_DARK_MAX_PCT,
            "benih_dist_max": BENIH_DIST_MAX,
            "benih_frac_min": BENIH_FRAC_MIN,
        },
        "checks": {
            "completeness": {"pass": v_complete,
                             "detail": f"{total - len(missing) - len(empty)}/{total} frame ada & non-kosong"},
            "black_frames": {"pass": v_black,
                             "detail": f"{len(black)} frame hitam"},
            "freeze_gate": {"pass": v_freeze,
                            "detail": f"mean diff {diff_mean}, segmen beku terpanjang {frozen_frames} frame "
                                      f"(maks {args.freeze_max_run}), {frozen_pct}% pasangan beku; "
                                      f"jendela 2 dtk: " + "; ".join(
                                          f"{w['label']} mean {w['mean_abs_diff']} min {w['min_abs_diff']} "
                                          f"beku {w['longest_frozen_run_frames']}f "
                                          f"({'LOLOS' if w['pass'] else 'GAGAL'})"
                                          for w in window_stats)},
            "subtitle_band": {"pass": v_band,
                              "detail": f"mean brightness pita {band_mean_all:.1f} "
                                        f"(min {BAND_MEAN_MIN}), piksel gelap maks {band_dark_max:.2f}% "
                                        f"(maks {BAND_DARK_MAX_PCT}%)"},
            "benih_presence": {"pass": v_benih,
                               "detail": f"fraksi piksel warna Benih di region tengah min {benih_min:.4f} "
                                         f"(min {BENIH_FRAC_MIN})"},
            "brightness_variation": {"pass": None,
                                     "detail": "tidak digate-kan (lihat brightness_variation)"},
        },
        "verdict": "LOLOS" if verdict else "GAGAL",
    }

    if args.contact_sheet:
        cols, rows = 6, 5
        tw, th = 216, 384
        sheet = Image.new("RGB", (cols * tw, rows * th), (20, 20, 20))
        draw = ImageDraw.Draw(sheet)
        for k, f in enumerate(range(start, min(start + 30, start + total))):
            r, c = divmod(k, cols)
            x0, y0 = c * tw, r * th
            if f in frames:
                tile = Image.fromarray(frames[f].astype(np.uint8)).resize((tw, th), Image.LANCZOS)
                sheet.paste(tile, (x0, y0))
            else:
                draw.rectangle([x0, y0, x0 + tw - 1, y0 + th - 1], fill=(40, 0, 0))
                draw.text((x0 + 8, y0 + 8), f"f{f:04d} HILANG", fill=(255, 120, 120))
            draw.text((x0 + 6, y0 + th - 18), f"f{f:04d}", fill=(255, 255, 255))
        sheet.save(args.contact_sheet, "JPEG", quality=85)
        report["contact_sheet"] = os.path.abspath(args.contact_sheet)

    with open(args.out_qc, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)
    print(json.dumps(report, indent=2, ensure_ascii=False))
    sys.exit(0 if verdict else 1)


if __name__ == "__main__":
    main()
