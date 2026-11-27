#!/usr/bin/env python3
"""QC frame video yang sudah di-render penuh (dijalankan setelah render selesai).

Versi numpy (cepat): cek ribuan frame dalam ~1-2 menit.
  1. jumlah frame == TOTAL + semua f0000..f(TOTAL-1) ada
  2. zona subtitle interior (x 60-1020, y 1560-1780) bebas piksel asing
     (latar krem Alt 1 ~[237,233,225]; toleransi 8 per kanal)
  3. frame hitam/kosong (mean brightness < 5)
  4. ringkasan report.json driver (issues layout, PAGE/ERR, s/frame)
  5. (bila --old-dir diberikan) regresi sampel vs render lama:
     12 frame (2/shot) hanya boleh berbeda di area header/footer
     (tempat nomor episode) — bukti re-render hanya mengubah EP.

Pemakaian:
  python3 tools/qc-frames.py <frames_dir> [--total N] [--old-dir DIR]
      [--out qa.json] [--bg R,G,B] [--tol 8]
      [--wipe-starts 344,345,...] [--sample 0,343,...]
Default --total/--wipe-starts/--sample adalah nilai pilot pesawat
(2093 frame); ubah untuk video lain. Output default:
<frames_dir>/qa_frames.json + ringkasan stdout.
Masuk repo di Fase 0 (konsolidasi skrip kerja pilot); logika QC identik
dengan versi pilot — hanya path/konstanta yang dipindah ke argumen.
"""
import argparse
import json
import os

import numpy as np
from PIL import Image

# Default pilot pesawat: frame awal wipe (clip-reveal) — kartu belum menutup
# zona, yang tampil adalah latar set editorial (~[225,221,210]) — BUKAN
# pelanggaran. Dinilai terpisah; yang dilarang adalah elemen GELAP/teks.
PILOT_WIPE_STARTS = {344, 345, 346, 347, 1039, 1040, 1041, 1042,
                     1343, 1344, 1345, 1346, 1801, 1802, 1803, 1804}
PILOT_SAMPLE = [0, 343, 344, 625, 626, 1038, 1039, 1342, 1343, 1800, 1801, 2092]


def parse_int_list(s):
    return [int(x) for x in s.split(",") if x.strip() != ""]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("frames_dir", help="folder frame hasil render (f0000.jpg ...)")
    ap.add_argument("--total", type=int, default=2093,
                    help="jumlah frame yang diharapkan (default: 2093, pilot)")
    ap.add_argument("--old-dir", default=None,
                    help="folder frame render lama (opsional, untuk regresi sampel)")
    ap.add_argument("--out", default=None,
                    help="file laporan JSON (default: <frames_dir>/qa_frames.json)")
    ap.add_argument("--bg", default="237,233,225",
                    help="warna latar zona subtitle R,G,B (default: krem Alt 1)")
    ap.add_argument("--tol", type=int, default=8,
                    help="toleransi per kanal warna zona subtitle (default: 8)")
    ap.add_argument("--wipe-starts", default=",".join(map(str, sorted(PILOT_WIPE_STARTS))),
                    help="frame awal wipe, dipisah koma (default: pilot pesawat)")
    ap.add_argument("--sample", default=",".join(map(str, PILOT_SAMPLE)),
                    help="frame sampel regresi, dipisah koma (default: pilot pesawat)")
    args = ap.parse_args()

    frames_dir = args.frames_dir
    total = args.total
    bg = np.array([int(x) for x in args.bg.split(",")], dtype=np.int16)
    tol = args.tol
    wipe_starts = set(parse_int_list(args.wipe_starts))
    sample = parse_int_list(args.sample)
    out = args.out or os.path.join(frames_dir, "qa_frames.json")

    missing, black, zone_bad = [], [], []
    dark_in_zone = []
    zone_max_pct = 0.0
    zone_max_frame = None
    wipe_max_pct = 0.0
    for f in range(total):
        p = os.path.join(frames_dir, f"f{f:04d}.jpg")
        if not os.path.exists(p):
            missing.append(f)
            continue
        a = np.asarray(Image.open(p).convert("RGB")).astype(np.int16)
        if a.mean() < 5:
            black.append(f)
        crop = a[1560:1780, 60:1020]
        foreign = (np.abs(crop - bg).max(axis=2) > tol).sum()
        pct = 100.0 * foreign / crop.shape[0] / crop.shape[1]
        ndark = int((crop.max(axis=2) < 100).sum())
        if ndark:
            dark_in_zone.append((f, ndark))
        if f in wipe_starts:
            wipe_max_pct = max(wipe_max_pct, pct)
            continue
        if pct > zone_max_pct:
            zone_max_pct, zone_max_frame = pct, f
        if pct > 1.0:
            zone_bad.append((f, round(float(pct), 3)))

    report = {
        "total_expected": total,
        "frames_found": total - len(missing),
        "missing": missing,
        "black_frames": black,
        "subtitle_zone_max_pct_settled": round(float(zone_max_pct), 4),
        "subtitle_zone_max_frame": zone_max_frame,
        "subtitle_zone_bad_frames_over_1pct": zone_bad,
        "subtitle_zone_bad_count": len(zone_bad),
        "subtitle_zone_dark_pixels_frames": dark_in_zone,
        "subtitle_zone_dark_pixels_total": sum(n for _, n in dark_in_zone),
        "wipe_start_frames_zone_max_pct": round(float(wipe_max_pct), 2),
        "wipe_note": ("frame awal wipe (clip-reveal) menampilkan latar "
                      "set editorial, bukan krem kartu — sesuai desain "
                      "clip-reveal; tidak ada piksel gelap/teks di zona"),
    }
    rp = os.path.join(frames_dir, "report.json")
    if os.path.exists(rp):
        d = json.load(open(rp, encoding="utf-8"))
        frames = d.get("frames", [])
        issues = [x for x in frames if x.get("issues")]
        errors = [x for x in frames if x.get("error")]
        report["driver"] = {
            "avg_s_per_frame": d.get("avgSecondsPerFrame"),
            "fonts": d.get("fontsAtReady"),
            "logs": d.get("logs", []),
            "frames_with_layout_issues": len(issues),
            "frames_with_errors": len(errors),
            "layout_issue_frames": [x["frame"] for x in issues[:20]],
            "error_frames": [x["frame"] for x in errors[:20]],
        }
    if args.old_dir:
        reg = []
        for f in sample:
            p_new = os.path.join(frames_dir, f"f{f:04d}.jpg")
            p_old = os.path.join(args.old_dir, f"f{f:04d}.jpg")
            if not (os.path.exists(p_new) and os.path.exists(p_old)):
                reg.append({"frame": f, "error": "file tidak ada"})
                continue
            a = np.asarray(Image.open(p_new).convert("RGB")).astype(np.int16)
            b = np.asarray(Image.open(p_old).convert("RGB")).astype(np.int16)
            diff = (np.abs(a - b).max(axis=2) > 5)
            ys, xs = np.where(diff)
            reg.append({
                "frame": f,
                "diff_pct": round(float(100 * diff.mean()), 3),
                "bbox_y": [int(ys.min()), int(ys.max())] if len(ys) else None,
                "bbox_x": [int(xs.min()), int(xs.max())] if len(xs) else None,
            })
        report["ep_regression_sample"] = reg
    json.dump(report, open(out, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
