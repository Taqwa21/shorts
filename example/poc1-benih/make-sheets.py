#!/usr/bin/env python3
"""Lembar perbandingan POC 1 — overhaul 3D Low-Poly "Gimana Sih?".

Pemakaian:
  python3 make-sheets.py <frames-dir> <out-dir>

frames-dir berisi <id>.jpg hasil render-poc1.mjs (20 shot).
out-dir menerima 3 lembar JPG:

  (1) proportion-comparison.jpg — baseline Step 0 yang tinggi
      (example/test3d-step0/runs/frugal/rep1/f0015.jpg) vs bodyH 1.6 vs
      bodyH 1.4, berdampingan, view/ekspresi/pose sama (depan/senang/
      berdiri). CATATAN: baseline Step 0 memakai scene + kamera Step 0
      (z 8,2, bidik y 1,25) — bukan framing POC 1 — jadi perbandingan ini
      menilai PROPORSI Benih, bukan posisi absolut di frame.
  (2) views-expressions.jpg — grid varian 1.4: 3 view (depan, 3/4,
      samping) x 5 ekspresi (senang, penasaran, berpikir, terkejut,
      menjelaskan), pose berdiri.
  (3) poses.jpg — berdiri vs menunjuk vs melayang (1.4, depan, senang).

Frame yang hilang digambar sebagai kotak merah berlabel (lembar tetap
dibangun) dan dicantumkan di ringkasan; exit code 1 bila ada yang hilang.
"""
import argparse
import os
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
BASELINE_STEP0 = os.path.join(
    HERE, "..", "test3d-step0", "runs", "frugal", "rep1", "f0015.jpg")

PROP_SHOTS = [
    ("__baseline_step0__", "Step 0 — bodyH 2.0\n(baseline, scene Step 0)"),
    ("prop-h16-depan-senang-berdiri", "POC 1 — bodyH 1.6"),
    ("prop-h14-depan-senang-berdiri", "POC 1 — bodyH 1.4\n(rekomendasi chibi)"),
]
VIEWS = [("depan", "depan"), ("34", "3/4"), ("samping", "samping")]
EXPRESSIONS = ["senang", "penasaran", "berpikir", "terkejut", "menjelaskan"]
POSE_SHOTS = [
    ("m14-depan-senang-berdiri", "berdiri"),
    ("pose14-depan-senang-menunjuk", "menunjuk"),
    ("pose14-depan-senang-melayang", "melayang"),
]

BG = (20, 20, 20)
LABEL_BG = (245, 241, 232)
LABEL_FG = (48, 56, 59)
MISSING_BG = (90, 10, 10)


def load_thumb(frames_dir, shot_id, size):
    """Kembalikan (Image thumb, hilang?) — baseline Step 0 dibaca dari
    path absolutnya, bukan dari frames-dir."""
    if shot_id == "__baseline_step0__":
        p = BASELINE_STEP0
    else:
        p = os.path.join(frames_dir, f"{shot_id}.jpg")
    if not os.path.exists(p) or os.path.getsize(p) == 0:
        return None, p
    im = Image.open(p).convert("RGB").resize(size, Image.LANCZOS)
    return im, p


def tile(frames_dir, shot_id, label, tw, th, label_h=56):
    """Satu sel: strip label di atas + thumbnail di bawah."""
    cell = Image.new("RGB", (tw, th + label_h), BG)
    d = ImageDraw.Draw(cell)
    d.rectangle([0, 0, tw - 1, label_h - 1], fill=LABEL_BG)
    lines = label.split("\n")
    y = 6
    for ln in lines:
        d.text((8, y), ln, fill=LABEL_FG)
        y += 16
    thumb, _ = load_thumb(frames_dir, shot_id, (tw, th))
    if thumb is None:
        d.rectangle([0, label_h, tw - 1, label_h + th - 1], fill=MISSING_BG)
        d.text((8, label_h + 10), f"HILANG:\n{shot_id}", fill=(255, 180, 180))
        return cell, True
    cell.paste(thumb, (0, label_h))
    return cell, False


def sheet_prop(frames_dir, out_dir):
    tw, th = 360, 640
    cells, missing = [], []
    for shot_id, label in PROP_SHOTS:
        c, m = tile(frames_dir, shot_id, label, tw, th)
        cells.append(c)
        if m:
            missing.append(shot_id)
    sheet = Image.new("RGB", (tw * 3, th + 56), BG)
    for i, c in enumerate(cells):
        sheet.paste(c, (i * tw, 0))
    p = os.path.join(out_dir, "proportion-comparison.jpg")
    sheet.save(p, "JPEG", quality=88)
    return p, missing


def sheet_views_expressions(frames_dir, out_dir):
    tw, th = 270, 480
    header_h = 30
    rows = len(EXPRESSIONS)
    sheet = Image.new("RGB", (tw * 3, header_h + rows * (th + 56)), BG)
    d = ImageDraw.Draw(sheet)
    missing = []
    for j, (_key, vlabel) in enumerate(VIEWS):
        d.rectangle([j * tw, 0, (j + 1) * tw - 1, header_h - 1], fill=LABEL_BG)
        d.text((j * tw + 8, 8), vlabel, fill=LABEL_FG)
    for i, expr in enumerate(EXPRESSIONS):
        for j, (vkey, _vlabel) in enumerate(VIEWS):
            shot_id = f"m14-{vkey}-{expr}-berdiri"
            c, m = tile(frames_dir, shot_id, expr, tw, th, label_h=28)
            sheet.paste(c, (j * tw, header_h + i * (th + 28)))
            if m:
                missing.append(shot_id)
    p = os.path.join(out_dir, "views-expressions.jpg")
    sheet.save(p, "JPEG", quality=88)
    return p, missing


def sheet_poses(frames_dir, out_dir):
    tw, th = 360, 640
    cells, missing = [], []
    for shot_id, label in POSE_SHOTS:
        c, m = tile(frames_dir, shot_id, f"1.4 — depan — senang\n{label}", tw, th)
        cells.append(c)
        if m:
            missing.append(shot_id)
    sheet = Image.new("RGB", (tw * 3, th + 56), BG)
    for i, c in enumerate(cells):
        sheet.paste(c, (i * tw, 0))
    p = os.path.join(out_dir, "poses.jpg")
    sheet.save(p, "JPEG", quality=88)
    return p, missing


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("frames_dir", help="folder frame hasil render-poc1.mjs (<id>.jpg)")
    ap.add_argument("out_dir", help="folder tujuan 3 lembar JPG")
    args = ap.parse_args()
    os.makedirs(args.out_dir, exist_ok=True)
    all_missing = []
    for fn in (sheet_prop, sheet_views_expressions, sheet_poses):
        p, missing = fn(args.frames_dir, args.out_dir)
        print(f"lembar: {p} ({'HILANG: ' + ', '.join(missing) if missing else 'lengkap'})")
        all_missing.extend(missing)
    if all_missing:
        print(f"RINGKASAN: {len(all_missing)} frame hilang: {', '.join(all_missing)}")
        sys.exit(1)
    print("RINGKASAN: 3 lembar lengkap, 0 frame hilang")
    sys.exit(0)


if __name__ == "__main__":
    main()
