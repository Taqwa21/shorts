#!/usr/bin/env python3
"""QC tambahan video 1 (di luar tools/qc3d-freeze.py) — pola qc-poc2.py.

Cek (pada frame FRUGAL):
  (a) kelengkapan 1251/1251, ukuran > 0
  (b) 0 frame hitam (mean brightness < 5)
  (c) pita subtitle y1440-1610 bersih (mean >= 60, piksel gelap < 50 maks 10%)
  (d) keberadaan Benih per shot — fraksi piksel palet Benih di region
      benih_body manifest, min 1% di SEMUA frame
  (e) transisi antar shot — diff pasangan batas shot harus BESAR (hard cut),
      dilaporkan (bukan gate)
  (f) sinkronisasi VO<->animasi — tidak ada frasa phrases-final.json yang
      terpotong batas shot, KECUALI pengecualian terdokumentasi S4->S5
      (frasa "Tapi hari ketujuh..." onset lunak 26,02, jeda dramatis
      26,01-26,60; shot 5 efektif mulai f798 — lihat storyboard.md)
  (g) identitas Benih — fraksi palet per shot dilaporkan (min/median)

Pemakaian:
  python3 qc-video1-extra.py <frames-dir-frugal> <out-qc.json> [contact-sheet-dir]
      [--manifest qc-manifest.json] [--phrases audio/phrases-final.json]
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
BENIH_PALETTE = np.array([
    [0xA8, 0xB5, 0xA0],  # badan sage
    [0xF5, 0xF1, 0xE8],  # perut krem
    [0xC5, 0x8F, 0x70],  # kuncup + pipi terracotta
    [0x30, 0x38, 0x3B],  # outline/kaki charcoal
    [0xFF, 0xFF, 0xFF],  # mata putih
    [0x7A, 0x8B, 0x74],  # daun/batang
], dtype=np.float32)
BENIH_DIST_MAX = 45.0
BENIH_FRAC_MIN = 0.01
FPS = 30


def load_frame(p):
    return np.asarray(Image.open(p).convert("RGB")).astype(np.float32)


def luminance(a):
    return 0.2126 * a[:, :, 0] + 0.7152 * a[:, :, 1] + 0.0722 * a[:, :, 2]


def benih_fraction(a, region):
    x0, y0, x1, y1 = region  # manifest: [x0, y0, x1, y1]
    reg = a[y0:y1, x0:x1, :]
    best = np.full(reg.shape[:2], 1e9, dtype=np.float32)
    for col in BENIH_PALETTE:
        d = np.sqrt(((reg - col) ** 2).sum(axis=2))
        best = np.minimum(best, d)
    return float((best < BENIH_DIST_MAX).mean())


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("frames_dir")
    ap.add_argument("out_qc")
    ap.add_argument("contact_sheet_dir", nargs="?", default=None)
    ap.add_argument("--manifest", default="qc-manifest.json")
    ap.add_argument("--phrases", default="audio/phrases-final.json")
    ap.add_argument("--total", type=int, default=1251)
    args = ap.parse_args()

    with open(args.manifest, encoding="utf-8") as fh:
        manifest = json.load(fh)
    shots = manifest["shots"]
    # region benih_body per shot: [x0,y0,x1,y1]
    benih_region = {}
    for s in shots:
        for el in s["elements"]:
            if el["name"] == "benih_body":
                benih_region[s["id"]] = el["region"]

    def shot_of(f):
        for s in shots:
            if s["start"] <= f <= s["end"]:
                return s["id"]
        return None

    frames_dir, total = args.frames_dir, args.total
    missing, empty, black = [], [], []
    band_mean, band_dark_pct, mean_bright = [], [], []
    benih_frac = {}  # shot_id -> list[(frame, frac)]
    prev = None
    boundary_diffs = {}
    boundaries = {s["start"] for s in shots[1:]}  # frame pertama tiap shot > 1
    for f in range(total):
        p = os.path.join(frames_dir, f"f{f:04d}.jpg")
        if not os.path.exists(p):
            missing.append(f)
            prev = None
            continue
        if os.path.getsize(p) == 0:
            empty.append(f)
            prev = None
            continue
        a = load_frame(p)
        lum = luminance(a)
        m = float(lum.mean())
        mean_bright.append(m)
        if m < BLACK_MEAN:
            black.append(f)
        band = lum[SUBTITLE_BAND_Y0:SUBTITLE_BAND_Y1, :]
        band_mean.append(float(band.mean()))
        band_dark_pct.append(float(100.0 * (band < DARK_PIXEL_LUM).mean()))
        sid = shot_of(f)
        if sid is not None:
            benih_frac.setdefault(sid, []).append(
                (f, benih_fraction(a, benih_region[sid])))
        if prev is not None and f in boundaries:
            boundary_diffs[f] = round(float(np.abs(prev - a).mean()), 3)
        prev = a

    # --- VO sync: frasa vs batas shot ---
    vo_issues = []
    vo_notes = []
    try:
        with open(args.phrases, encoding="utf-8") as fh:
            phrases = json.load(fh)
        plist = phrases["phrases"] if isinstance(phrases, dict) else phrases
        for ph in plist:
            st = ph.get("start", ph.get("start_s"))
            en = ph.get("end", ph.get("end_s"))
            if st is None or en is None:
                continue
            f0, f1 = int(st * FPS), int(en * FPS)
            s_start = shot_of(f0)
            s_end = shot_of(max(f1 - 1, f0))
            if s_start != s_end:
                txt = ph.get("text", "")[:60]
                if f0 == 780 and s_start == 4 and s_end == 5:
                    vo_notes.append(
                        f"DIKETAHUI S4->S5: '{txt}' {st:.2f}-{en:.2f} dtk "
                        f"(f{f0}-f{f1}) — onset 'Tapi' lunak, jeda dramatis "
                        f"26,01-26,60; shot 5 efektif mulai f798 (storyboard).")
                else:
                    vo_issues.append(
                        f"TERPOTONG: '{txt}' {st:.2f}-{en:.2f} dtk "
                        f"(f{f0}-f{f1}) melintasi batas shot "
                        f"{s_start}->{s_end}")
    except FileNotFoundError:
        vo_issues.append("phrases-final.json tidak ditemukan — cek VO dilewati")

    band_mean_all = float(np.mean(band_mean)) if band_mean else 0.0
    band_dark_max = float(np.max(band_dark_pct)) if band_dark_pct else 0.0
    per_shot_benih = {}
    benih_low = []
    for sid, vals in sorted(benih_frac.items()):
        fracs = [v for _, v in vals]
        mn = min(fracs)
        per_shot_benih[sid] = {
            "frames": len(vals),
            "frac_min": round(mn, 4),
            "frac_median": round(float(np.median(fracs)), 4),
            "frames_below_min": [f for f, v in vals if v < BENIH_FRAC_MIN],
        }
        benih_low += [f for f, v in vals if v < BENIH_FRAC_MIN]

    v_complete = len(missing) == 0 and len(empty) == 0
    v_black = len(black) == 0
    v_band = band_mean_all >= BAND_MEAN_MIN and band_dark_max <= BAND_DARK_MAX_PCT
    v_benih = len(benih_low) == 0 and v_complete
    v_vo = len(vo_issues) == 0
    verdict = all([v_complete, v_black, v_band, v_benih, v_vo])

    report = {
        "frames_dir": os.path.abspath(frames_dir),
        "total_expected": total,
        "frames_found": total - len(missing) - len(empty),
        "missing": missing,
        "empty_size0": empty,
        "black_frames": black,
        "subtitle_band": {
            "y_range": [SUBTITLE_BAND_Y0, SUBTITLE_BAND_Y1],
            "mean_brightness": round(band_mean_all, 2),
            "dark_pixel_pct_max_frame": round(band_dark_max, 3),
            "worst_frame_dark_pct": None,
        },
        "benih_presence_per_shot": per_shot_benih,
        "benih_frames_below_min": benih_low,
        "transitions_boundary_diffs": boundary_diffs,
        "vo_sync": {"issues": vo_issues, "notes": vo_notes},
        "brightness": {
            "global_mean": round(float(np.mean(mean_bright)), 2) if mean_bright else None,
        },
        "checks": {
            "completeness": {"pass": v_complete,
                             "detail": f"{total - len(missing) - len(empty)}/{total} frame ada & non-kosong"},
            "black_frames": {"pass": v_black, "detail": f"{len(black)} frame hitam"},
            "subtitle_band": {"pass": v_band,
                              "detail": f"mean {band_mean_all:.1f} (min {BAND_MEAN_MIN}), "
                                        f"piksel gelap maks {band_dark_max:.2f}% (maks {BAND_DARK_MAX_PCT}%)"},
            "benih_presence": {"pass": v_benih,
                               "detail": f"{len(benih_low)} frame di bawah fraksi min {BENIH_FRAC_MIN}"},
            "vo_sync": {"pass": v_vo,
                        "detail": f"{len(vo_issues)} frasa terpotong batas shot; "
                                  f"{len(vo_notes)} pengecualian terdokumentasi"},
            "transitions": {"pass": None,
                            "detail": f"diff batas shot {boundary_diffs} — hard cut harus >> diff normal (~1)"},
        },
        "verdict": "LOLOS" if verdict else "GAGAL",
    }
    if band_dark_pct:
        worst = int(np.argmax(band_dark_pct))
        report["subtitle_band"]["worst_frame_dark_pct"] = {
            "frame": worst, "pct": round(band_dark_pct[worst], 3)}

    if args.contact_sheet_dir:
        os.makedirs(args.contact_sheet_dir, exist_ok=True)
        # 1 sheet per shot: 6 frame kunci (awal+10, tengah-awal, tengah, tengah-akhir, akhir-10, akhir)
        for s in shots:
            picks = sorted(set([
                s["start"] + 10, s["start"] + (s["end"] - s["start"]) // 4,
                (s["start"] + s["end"]) // 2,
                s["end"] - (s["end"] - s["start"]) // 4,
                s["end"] - 10, s["end"]]))
            cols, rows = 3, 2
            tw, th = 360, 640
            sheet = Image.new("RGB", (cols * tw, rows * th), (20, 20, 20))
            draw = ImageDraw.Draw(sheet)
            for k, f in enumerate(picks):
                r, c = divmod(k, cols)
                x0, y0 = c * tw, r * th
                p = os.path.join(frames_dir, f"f{f:04d}.jpg")
                if os.path.exists(p):
                    tile = Image.open(p).convert("RGB").resize((tw, th), Image.LANCZOS)
                    sheet.paste(tile, (x0, y0))
                else:
                    draw.rectangle([x0, y0, x0 + tw - 1, y0 + th - 1], fill=(40, 0, 0))
                    draw.text((x0 + 8, y0 + 8), f"f{f:04d} HILANG", fill=(255, 120, 120))
                draw.rectangle([x0, y0 + th - 26, x0 + 110, y0 + th], fill=(0, 0, 0))
                draw.text((x0 + 6, y0 + th - 22), f"f{f:04d}", fill=(255, 255, 255))
            out = os.path.join(args.contact_sheet_dir, f"sheet-S{s['id']}-{s['name']}.jpg")
            sheet.save(out, "JPEG", quality=85)
            report.setdefault("contact_sheets", []).append(os.path.abspath(out))

    with open(args.out_qc, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)
    print(json.dumps(report, indent=2, ensure_ascii=False))
    sys.exit(0 if verdict else 1)


if __name__ == "__main__":
    main()
