#!/usr/bin/env python3
"""Analisis smoke POC 3: QC 1 frame/shot/varian + motion 10 frame/shot (frugal)."""
import json, subprocess, sys, os
BASE = "/tmp/poc3-smoke"
ROOT = "/home/hatch/workspace/gimana-sih-audit/tahap3/shorts/example/poc3-langit-biru"
SHOTS = {1: 100, 2: 320, 3: 580, 4: 860, 5: 1130, 6: 1370, 7: 1505}
BENIH_SHOTS = {1, 2, 4, 7}

def run_qc(d, start, total, benih):
    out = os.path.join(d, "qc.json")
    cmd = ["python3", os.path.join(ROOT, "qc-poc3.py"), d, out,
           "--total", str(total), "--start", str(start),
           "--benih-shots", ",".join(str(s) for s in sorted(BENIH_SHOTS)) if benih else ""]
    r = subprocess.run(cmd, capture_output=True, text=True)
    try:
        return json.load(open(out))
    except Exception:
        print("QC GAGAL", d, r.stdout[-500:], r.stderr[-500:])
        return None

summary = {}
for sid, mid in SHOTS.items():
    # 1 frame frugal + 1 frame ink
    for var in ("frugal", "ink"):
        d = os.path.join(BASE, f"s{sid}-{var}")
        qc = run_qc(d, mid, 1, sid in BENIH_SHOTS)
        if qc:
            summary[f"s{sid}-{var}"] = {
                "black": qc["black_frames"], "band_mean": qc["subtitle_band"]["mean_brightness"],
                "band_dark_max": qc["subtitle_band"]["dark_pixel_pct_max_frame"],
                "benih_min": qc["benih_presence"]["palette_fraction_min"],
                "verdict": qc["verdict"],
            }
    # motion 10 frame frugal
    d = os.path.join(BASE, f"s{sid}-motion")
    qc = run_qc(d, mid, 10, sid in BENIH_SHOTS)
    if qc:
        fz = qc["freeze"]
        summary[f"s{sid}-motion"] = {
            "pairs": fz["pairs_evaluated"], "mean_diff": fz["mean_abs_diff"],
            "min_diff": fz["min_abs_diff"], "frozen_pairs": fz["frozen_pairs"],
            "longest_frozen": fz["longest_frozen_run_frames"],
            "band_mean": qc["subtitle_band"]["mean_brightness"],
            "verdict": qc["verdict"],
        }
    print(f"shot {sid} selesai", flush=True)

print(json.dumps(summary, indent=2, ensure_ascii=False))
json.dump(summary, open("/tmp/poc3-smoke/summary.json", "w"), indent=2, ensure_ascii=False)
