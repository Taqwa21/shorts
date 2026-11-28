#!/usr/bin/env python3
"""QC 30 frame scene uji STEP 0 — overhaul 3D Low-Poly "Gimana Sih?".

Kerangka diadaptasi dari tools/qc-frames.py (kelengkapan, frame hitam,
zona subtitle); cek kebekuan + variasi brightness baru mengikuti
assessment §8 (gate gerak) dan §6.3 (pita subtitle y 1440-1610).

Pemakaian:
  python3 qc-step0.py <frames-dir> <out-qc.json> [contact-sheet.jpg]
      [--total N] [--freeze-thresh 0.5] [--freeze-max-run 3]
  frames-dir berisi f0000.jpg..f0029.jpg (satu rep, mis. outdir/rep1/).
  --total default 30 (untuk uji 2 frame, pakai --total 2).

Cek:
  (a) kelengkapan — 30/30 ada, ukuran > 0.
  (b) frame hitam — mean brightness < 5.
  (c) kebekuan — mean absolute difference antar frame berurutan
      (skala 0-255); pasangan "beku" bila diff < --freeze-thresh (0,5).
      Gate §8: 0% shot dengan >10% frame beku berturut-turut — untuk
      30 frame, >3 frame beku berturut-turut = GAGAL; juga tidak ada
      segmen beku > 0,5 dtk (15 frame @30fps).
  (d) zona subtitle — pita y 1440-1610 (assessment §6.3): mean
      brightness + stddev pita + % piksel sangat gelap (luminance < 50).
      Pita harus relatif bersih/terang, bukan objek gelap.
  (e) variasi brightness global — stddev mean brightness antar frame;
      scene hidup harus bervariasi, bukan statis.

Contact sheet: grid 6x5 (30 frame), thumbnail 216x384, JPG.
Output JSON: semua metrik + verdict per cek + verdict keseluruhan.
Ambang (threshold) dicatat di laporan supaya bisa dikalibrasi ulang.
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

# Konstanta layout 3D (assessment §6.3)
SUBTITLE_BAND_Y0, SUBTITLE_BAND_Y1 = 1440, 1610
BLACK_MEAN = 5.0            # (b) mean brightness < 5 -> hitam
DARK_PIXEL_LUM = 50         # (d) piksel "sangat gelap": luminance < 50
BAND_MEAN_MIN = 60.0        # (d) mean brightness pita minimum
BAND_DARK_MAX_PCT = 10.0    # (d) % piksel sangat gelap maksimum di pita
BRIGHTNESS_STD_MIN = 0.5    # (e) stddev mean brightness antar frame minimum


def load_frame(p):
    a = np.asarray(Image.open(p).convert("RGB")).astype(np.float32)
    return a


def luminance(a):
    return 0.2126 * a[:, :, 0] + 0.7152 * a[:, :, 1] + 0.0722 * a[:, :, 2]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("frames_dir", help="folder frame hasil render (f0000.jpg ...)")
    ap.add_argument("out_qc", help="file laporan JSON")
    ap.add_argument("contact_sheet", nargs="?", default=None,
                    help="path contact sheet JPG (opsional)")
    ap.add_argument("--total", type=int, default=30,
                    help="jumlah frame yang diharapkan (default: 30)")
    ap.add_argument("--freeze-thresh", type=float, default=0.5,
                    help="diff rata-rata di bawah ini = beku (default: 0.5)")
    ap.add_argument("--freeze-max-run", type=int, default=3,
                    help="maks frame beku berturut-turut yang diizinkan (default: 3 = 10%% dari 30)")
    args = ap.parse_args()

    frames_dir = args.frames_dir
    total = args.total

    missing, empty, black = [], [], []
    mean_bright = []          # per frame
    band_mean, band_std = [], []
    band_dark_pct = []        # per frame
    frames = {}               # f -> array (disimpan untuk diff + contact sheet)
    for f in range(total):
        p = os.path.join(frames_dir, f"f{f:04d}.jpg")
        if not os.path.exists(p):
            missing.append(f)
            continue
        if os.path.getsize(p) == 0:
            empty.append(f)
            continue
        a = load_frame(p)
        frames[f] = a
        lum = luminance(a)
        mean_bright.append(float(lum.mean()))
        if float(lum.mean()) < BLACK_MEAN:
            black.append(f)
        band = lum[SUBTITLE_BAND_Y0:SUBTITLE_BAND_Y1, :]
        band_mean.append(float(band.mean()))
        band_std.append(float(band.std()))
        band_dark_pct.append(float(100.0 * (band < DARK_PIXEL_LUM).mean()))

    # (c) kebekuan: diff antar frame berurutan
    pair_diffs = []           # (f, f+1) -> mean abs diff
    frozen_pairs = []         # pasangan beku (indeks frame awal)
    idx = sorted(frames)
    for i in range(len(idx) - 1):
        f0, f1 = idx[i], idx[i + 1]
        if f1 != f0 + 1:
            continue  # pasangan tidak berurutan (frame hilang di tengah) — tidak dinilai
        d = float(np.abs(frames[f0] - frames[f1]).mean())
        pair_diffs.append({"from": f0, "to": f1, "mean_abs_diff": round(d, 3)})
        if d < args.freeze_thresh:
            frozen_pairs.append(f0)
    # segmen beku terpanjang: rantai pasangan beku berurutan
    # (pasangan f..f+1 dan f+1..f+2 beku => frame f..f+2 beku = 3 frame)
    longest_run = 0
    cur = 0
    prev = None
    for f0 in frozen_pairs:
        cur = cur + 1 if prev is not None and f0 == prev + 1 else 1
        prev = f0
        longest_run = max(longest_run, cur)
    frozen_frames = longest_run + 1 if frozen_pairs else 0
    frozen_pct = round(100.0 * len(frozen_pairs) / max(len(pair_diffs), 1), 2) if pair_diffs else 0.0
    # segmen beku > 0,5 dtk = > 15 frame @30fps
    frozen_over_half_sec = frozen_frames > 15

    # (e) variasi brightness global
    bright_std = float(np.std(mean_bright)) if len(mean_bright) > 1 else 0.0
    bright_mean = float(np.mean(mean_bright)) if mean_bright else 0.0

    # (d) agregat pita subtitle
    band_mean_all = float(np.mean(band_mean)) if band_mean else 0.0
    band_std_all = float(np.mean(band_std)) if band_std else 0.0
    band_dark_all = float(np.mean(band_dark_pct)) if band_dark_pct else 0.0
    band_dark_max = float(np.max(band_dark_pct)) if band_dark_pct else 0.0

    # --- verdicts ---
    v_complete = (len(missing) == 0 and len(empty) == 0)
    v_black = len(black) == 0
    v_freeze = (frozen_frames <= args.freeze_max_run) and not frozen_over_half_sec
    v_band = (band_mean_all >= BAND_MEAN_MIN) and (band_dark_max <= BAND_DARK_MAX_PCT)
    v_variation = bright_std >= BRIGHTNESS_STD_MIN
    verdict = all([v_complete, v_black, v_freeze, v_band, v_variation])

    report = {
        "frames_dir": os.path.abspath(frames_dir),
        "total_expected": total,
        "frames_found": total - len(missing) - len(empty),
        "missing": missing,
        "empty_size0": empty,
        "black_frames": black,
        "freeze": {
            "threshold_mean_abs_diff": args.freeze_thresh,
            "max_consecutive_frozen_allowed": args.freeze_max_run,
            "pairs_evaluated": len(pair_diffs),
            "frozen_pairs": frozen_pairs,
            "frozen_pair_pct": frozen_pct,
            "longest_frozen_run_frames": frozen_frames,
            "frozen_segment_over_0.5s": frozen_over_half_sec,
            "pair_diffs": pair_diffs,
        },
        "subtitle_band": {
            "y_range": [SUBTITLE_BAND_Y0, SUBTITLE_BAND_Y1],
            "mean_brightness": round(band_mean_all, 2),
            "mean_stddev": round(band_std_all, 2),
            "dark_pixel_pct_mean": round(band_dark_all, 3),
            "dark_pixel_pct_max_frame": round(band_dark_max, 3),
            "per_frame_mean": [round(x, 2) for x in band_mean],
            "per_frame_dark_pct": [round(x, 3) for x in band_dark_pct],
        },
        "brightness": {
            "global_mean": round(bright_mean, 2),
            "stddev_across_frames": round(bright_std, 3),
            "per_frame_mean": [round(x, 2) for x in mean_bright],
        },
        "thresholds": {
            "black_mean": BLACK_MEAN,
            "dark_pixel_lum": DARK_PIXEL_LUM,
            "band_mean_min": BAND_MEAN_MIN,
            "band_dark_max_pct": BAND_DARK_MAX_PCT,
            "brightness_std_min": BRIGHTNESS_STD_MIN,
        },
        "checks": {
            "completeness": {"pass": v_complete,
                             "detail": f"{total - len(missing) - len(empty)}/{total} frame ada & non-kosong"},
            "black_frames": {"pass": v_black,
                             "detail": f"{len(black)} frame hitam"},
            "freeze_gate": {"pass": v_freeze,
                            "detail": f"segmen beku terpanjang {frozen_frames} frame "
                                      f"(maks {args.freeze_max_run}), {frozen_pct}% pasangan beku"},
            "subtitle_band": {"pass": v_band,
                              "detail": f"mean brightness pita {band_mean_all:.1f} "
                                        f"(min {BAND_MEAN_MIN}), piksel gelap maks {band_dark_max:.2f}% "
                                        f"(maks {BAND_DARK_MAX_PCT}%)"},
            "brightness_variation": {"pass": v_variation,
                                     "detail": f"stddev brightness antar frame {bright_std:.3f} "
                                               f"(min {BRIGHTNESS_STD_MIN})"},
        },
        "verdict": "LOLOS" if verdict else "GAGAL",
    }

    # --- contact sheet 6x5, thumbnail 216x384 ---
    sheet_path = args.contact_sheet
    if sheet_path:
        cols, rows = 6, 5
        tw, th = 216, 384
        sheet = Image.new("RGB", (cols * tw, rows * th), (20, 20, 20))
        draw = ImageDraw.Draw(sheet)
        for f in range(total):
            r, c = divmod(f, cols)
            x0, y0 = c * tw, r * th
            p = os.path.join(frames_dir, f"f{f:04d}.jpg")
            if f in frames:
                tile = Image.fromarray(frames[f].astype(np.uint8)).resize((tw, th), Image.LANCZOS)
                sheet.paste(tile, (x0, y0))
            else:
                draw.rectangle([x0, y0, x0 + tw - 1, y0 + th - 1], fill=(40, 0, 0))
                draw.text((x0 + 8, y0 + 8), f"f{f:04d} HILANG", fill=(255, 120, 120))
            draw.text((x0 + 6, y0 + th - 18), f"f{f:04d}", fill=(255, 255, 255))
        sheet.save(sheet_path, "JPEG", quality=85)
        report["contact_sheet"] = os.path.abspath(sheet_path)

    with open(args.out_qc, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)
    print(json.dumps(report, indent=2, ensure_ascii=False))
    sys.exit(0 if verdict else 1)


if __name__ == "__main__":
    main()
