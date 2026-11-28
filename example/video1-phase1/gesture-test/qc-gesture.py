#!/usr/bin/env python3
"""QC ringan tes gestur: kelengkapan frame + pita subtitle bersih.

Pemakaian: python3 qc-gesture.py <rundir>
  rundir berisi f0000.jpg..f0008.jpg + gesture-report.json (dari render-gesture.mjs).
Cek:
  1. 9/9 frame ada, non-kosong, 1080x1920.
  2. Pita subtitle y 1440-1610 bersih (mean terang, piksel sangat gelap ~0%).
  3. Laporan solver: semua point/open-palm ok, errorDeg < 0,5, errorPx < 3.
  4. Debug: frame debug-on memang menampilkan debug (debugVisibleAfter true),
     frame debug-off tidak (false).
Keluar 0 bila semua lolos, 1 bila ada yang gagal.
"""
import json
import os
import sys

from PIL import Image

rundir = sys.argv[1] if len(sys.argv) > 1 else "runs/ink/rep1"
fail = []


def check(nama, cond, extra=""):
    print(("PASS " if cond else "FAIL ") + nama + (f" {extra}" if extra else ""))
    if not cond:
        fail.append(nama)


# 1. Kelengkapan
for f in range(9):
    p = os.path.join(rundir, f"f{f:04d}.jpg")
    ok = os.path.exists(p) and os.path.getsize(p) > 0
    check(f"frame f{f:04d} ada + non-kosong", ok)
    if ok:
        with Image.open(p) as im:
            check(f"frame f{f:04d} ukuran 1080x1920", im.size == (1080, 1920), str(im.size))

# 2. Pita subtitle y 1440-1610
for f in range(9):
    p = os.path.join(rundir, f"f{f:04d}.jpg")
    if not os.path.exists(p):
        continue
    with Image.open(p).convert("L") as im:
        band = im.crop((0, 1440, 1080, 1610))
        px = list(band.getdata())
        mean = sum(px) / len(px)
        dark = sum(1 for v in px if v < 40) / len(px) * 100
        check(f"f{f:04d} pita subtitle bersih (mean>120, gelap<1%)",
              mean > 120 and dark < 1, f"mean={mean:.1f} gelap={dark:.2f}%")

# 3+4. Laporan solver
rep_path = os.path.join(rundir, "gesture-report.json")
with open(rep_path) as fh:
    rep = json.load(fh)
for f in range(9):
    r = rep[str(f)]
    if r["type"] in ("point", "open-palm"):
        check(f"f{f:04d} {r['shotId']}: solver ok", r.get("ok") is True, json.dumps(r)[:200])
        check(f"f{f:04d} {r['shotId']}: errorDeg < 0,5",
              r.get("errorDeg") is not None and r["errorDeg"] < 0.5, f"errorDeg={r.get('errorDeg')}")
        check(f"f{f:04d} {r['shotId']}: errorPx < 3",
              r.get("errorPx") is not None and r["errorPx"] < 3, f"errorPx={r.get('errorPx')}")
        check(f"f{f:04d} {r['shotId']}: target di depan arah jari",
              r.get("errorPxAlong") is not None and r["errorPxAlong"] > 0,
              f"along={r.get('errorPxAlong')}")
    check(f"f{f:04d} {r['shotId']}: debug {'ON' if r['debugOn'] else 'OFF'} sesuai laporan",
          r.get("debugVisibleAfter") is r["debugOn"],
          f"debugOn={r['debugOn']} visibleAfter={r.get('debugVisibleAfter')}")

print(f"\n{len(fail)} gagal" if fail else "\nSEMUA LOLOS")
sys.exit(1 if fail else 0)
