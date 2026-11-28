#!/usr/bin/env python3
"""QC beku 3 LAPIS + STREAMING untuk video 3D "Gimana Sih?" (Three.js r160).

Pengganti qc-poc3.py untuk cek kebekuan — qc-poc3.py LAMA JANGAN DIUBAH
(itu artefak POC 3). Tool ini TIDAK PERNAH memuat semua frame ke memori:
satu pass streaming, hanya frame sebelumnya + frame sekarang yang dipegang
(~2 frame 1080x1920 float32 + satu peta diff 2D; peak RSS terukur < 200 MB
untuk 1525 frame, vs ~38 GB qc-poc3.py yang menyimpan semua frame).

LAPIS A — MOTION CONTRACT per shot (assessment §8: setiap shot wajib punya
  gerakan kontinu). Manifest per shot mendeklarasikan elemen yang harus
  bergerak: daun/badan/kepala Benih + objek hero + kamera (probe region
  geometri statis — gerak di sana hanya bisa berasal dari drift kamera)
  + minimal 1 elemen environment. Gerakan diukur PER REGION (mean abs diff
  pasangan berurutan) dan dilaporkan per elemen beserta ambangnya; verdict
  kontrak memakai mean FULL-series (semua pasangan berurutan) karena
  sampling stride-10 terbukti ber-varians besar pada region gerak bursty
  (contoh POC 3 S3 camera_probe: sampled 2,665 vs full 0,663; S6 x_merah:
  sampled 5,195 vs full 1,977) — mean sampled (stride 10, "sampling tiap
  10-15 frame") tetap dilaporkan sebagai cross-check. Teks on-screen
  TIDAK dihitung sebagai gerakan karakter: region teks di manifest
  di-mask dari semua skor.
LAPIS B — FREEZE GATE per region (ambang POC 2/3, dinilai pada varian
  frugal tanpa ink — Step 0 A4: ink menggelembungkan diff lewat garis
  tepi, jadi gate pada ink bersifat referensi saja). Untuk tiap region
  (termasuk region sintetis "frame" = seluruh frame minus region teks)
  dihitung deret mean-abs-diff pasangan BERURUTAN: pasangan beku bila
  diff < freeze_thresh (default 0,5); segmen beku terpanjang <=
  freeze_max_run (default 3 frame). Verdict shot memakai region "frame"
  — identik dengan gate qc-poc2/qc-poc3 — sementara flag beku per region
  dilaporkan sebagai diagnostik.
  CATATAN DESAIN (penting): sampling stride-10 TIDAK dipakai untuk gate
  ini. Pasangan (f, f+10) mengukur gerak 10 frame sekaligus sehingga
  penurunan 4 frame (kasus S2 POC 3, f419-422) tidak terlihat. Gate
  beku HARUS memakai pasangan berurutan; stride hanya untuk kontrak
  Lapis A (statistik gerak per elemen sepanjang shot, bukan deteksi
  penurunan sub-detik).
LAPIS C — KONTINUITAS GERAKAN. Dari deret diff per shot: (1) semua
  "dip" — segmen berurutan di bawah ambang — beserta batas segmen,
  kedalaman penurunan (ambang - diff minimum), dan apakah gerakan pulih
  sesudahnya (stop-then-resume); (2) pasangan marginal — diff di atas
  ambang tapi dalam `marginal_pct` (default 10%) dari ambang; (3) tren
  peluruhan — mean diff sepertiga akhir shot vs sepertiga awal (flag bila
  turun > 30%, pola Step 0 A6).

Cek tambahan dalam pass yang sama (hampir gratis): kelengkapan frame +
frame hitam (mean luminance < 5). Cek pita subtitle / keberadaan Benih
TIDAK ada di tool ini — sudah ditangani qc-poc2/qc-poc3.py.

Pemakaian:
  python3 tools/qc3d-freeze.py --frames-dir DIR --manifest MAN.json \
      --out OUT.json [--variant frugal] [--total N] [--start S]
      [--freeze-thresh 0.5] [--freeze-max-run 3] [--contract-stride 10]
      [--marginal-pct 0.10]

Manifest (JSON): lihat tools/qc-manifest.example.json. Isinya: frame_size,
fps, thresholds default, text_regions (list [x0,y0,x1,y1] yang di-mask),
dan shots: [{id, name, start, end, elements: [{name, role, region,
min_mean_diff?, required?}]}]. Role: benih_body | benih_leaves |
benih_head | hero | environment | camera. Region: [x0, y0, x1, y1]
dalam piksel layar 1080x1920 (x: 0-1080, y: 0-1920).

Exit code 0 bila semua gate LOLOS, 1 bila ada yang GAGAL.
"""
import argparse
import json
import os
import resource
import sys
import time

import numpy as np
from PIL import Image

BLACK_MEAN = 5.0
ROLES = {"benih_body", "benih_leaves", "benih_head", "hero",
         "environment", "camera"}


def load_frame(p):
    return np.asarray(Image.open(p).convert("RGB")).astype(np.float32)


def luminance_mean(a):
    return float(0.2126 * a[:, :, 0].mean() + 0.7152 * a[:, :, 1].mean()
                 + 0.0722 * a[:, :, 2].mean())


def region_mean(diff2d, region, text_mask):
    x0, y0, x1, y1 = region
    sub = diff2d[y0:y1, x0:x1]
    if text_mask is None:
        return float(sub.mean())
    m = text_mask[y0:y1, x0:x1]
    if m.all():
        return 0.0
    return float(sub[~m].mean())


def runs_of(frozen):
    """Daftar (start_idx, length) run berurutan dari list bool."""
    out = []
    i = 0
    n = len(frozen)
    while i < n:
        if frozen[i]:
            j = i
            while j + 1 < n and frozen[j + 1]:
                j += 1
            out.append((i, j - i + 1))
            i = j + 1
        else:
            i += 1
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--frames-dir", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--variant", default="frugal",
                    help="varian frame (frugal/ink/...). Gate freeze "
                         "bersifat otoritatif hanya pada frugal (Step 0 A4).")
    ap.add_argument("--total", type=int, default=None)
    ap.add_argument("--start", type=int, default=0)
    ap.add_argument("--freeze-thresh", type=float, default=None)
    ap.add_argument("--freeze-max-run", type=int, default=None)
    ap.add_argument("--contract-stride", type=int, default=None)
    ap.add_argument("--marginal-pct", type=float, default=0.10)
    args = ap.parse_args()

    t0 = time.time()
    with open(args.manifest, encoding="utf-8") as fh:
        man = json.load(fh)
    W, H = man.get("frame_size", [1080, 1920])
    th = man.get("thresholds", {})
    freeze_thresh = (args.freeze_thresh if args.freeze_thresh is not None
                     else th.get("freeze_diff", 0.5))
    freeze_max_run = (args.freeze_max_run if args.freeze_max_run is not None
                      else th.get("freeze_max_run_frames", 3))
    contract_stride = (args.contract_stride if args.contract_stride is not None
                       else th.get("contract_stride", 10))
    contract_min = th.get("contract_min_mean_diff", 0.5)
    camera_min = th.get("camera_min_mean_diff", 0.2)
    marginal_pct = args.marginal_pct

    shots = sorted(man["shots"], key=lambda s: s["start"])
    total = args.total if args.total is not None else shots[-1]["end"] + 1 - args.start
    start = args.start

    # --- validasi manifest ---
    for s in shots:
        assert s["start"] <= s["end"], f"shot {s['id']}: start > end"
        for el in s["elements"]:
            assert el["role"] in ROLES, f"shot {s['id']}: role tak dikenal {el['role']}"
            x0, y0, x1, y1 = el["region"]
            assert 0 <= x0 < x1 <= W and 0 <= y0 < y1 <= H, (
                f"shot {s['id']} elemen {el['name']}: region {el['region']} "
                f"di luar frame {W}x{H}")
    for a, b in zip(shots, shots[1:]):
        assert b["start"] == a["end"] + 1, (
            f"shot {a['id']} dan {b['id']} tidak bersambung "
            f"({a['end']} -> {b['start']})")

    def shot_of(f):
        for s in shots:
            if s["start"] <= f <= s["end"]:
                return s
        return None

    # --- mask teks (sekali, 2 MB) ---
    text_mask = None
    text_regions = man.get("text_regions", [])
    if text_regions:
        text_mask = np.zeros((H, W), dtype=bool)
        for x0, y0, x1, y1 in text_regions:
            text_mask[y0:y1, x0:x1] = True

    # --- akumulator streaming (hanya statistik berjalan) ---
    missing, empty, black = [], [], []
    # deret diff global ("frame" region): list float per pasangan (1524 angka)
    global_diffs = []          # (f_from, diff)
    # per region: {key: {"shot": id, "name":, "role":, "diffs": [(f, d)], ...}}
    regions = {}
    for s in shots:
        for el in s["elements"]:
            key = (s["id"], el["name"])
            regions[key] = {"shot": s["id"], "shot_name": s.get("name", ""),
                            "name": el["name"], "role": el["role"],
                            "region": el["region"],
                            "min_mean_diff": el.get(
                                "min_mean_diff",
                                camera_min if el["role"] == "camera" else contract_min),
                            "required": el.get("required", True),
                            "diffs": []}

    prev = None
    prev_f = None
    frames_seen = 0
    for f in range(start, start + total):
        p = os.path.join(args.frames_dir, f"f{f:04d}.jpg")
        if not os.path.exists(p):
            missing.append(f)
            prev = None
            prev_f = None
            continue
        if os.path.getsize(p) == 0:
            empty.append(f)
            prev = None
            prev_f = None
            continue
        cur = load_frame(p)
        frames_seen += 1
        lum = luminance_mean(cur)
        if lum < BLACK_MEAN:
            black.append(f)
        if prev is not None and prev_f == f - 1:
            # SATU-SATUNYA tempat dua frame hidup bersamaan di memori.
            d2 = np.abs(cur - prev).mean(axis=2)  # HxW float32
            if text_mask is None:
                g = float(d2.mean())
            else:
                g = float(d2[~text_mask].mean())
            global_diffs.append((f - 1, g))
            s = shot_of(f - 1)
            if s is not None:
                for el in s["elements"]:
                    key = (s["id"], el["name"])
                    regions[key]["diffs"].append(
                        (f - 1, region_mean(d2, el["region"], text_mask)))
            del d2
        prev = cur
        prev_f = f

    # --- Lapis B: freeze gate (global + per region) ---
    gvals = [d for _, d in global_diffs]
    gfrozen = [d < freeze_thresh for d in gvals]
    gruns = runs_of(gfrozen)
    g_longest_pairs = max((ln for _, ln in gruns), default=0)
    g_longest_frames = g_longest_pairs + 1 if gruns else 0

    def per_shot_stats(pairs):
        """pairs: list (f_from, diff) berurutan -> statistik + run beku."""
        vals = [d for _, d in pairs]
        fr = [d < freeze_thresh for d in vals]
        rr = runs_of(fr)
        lp = max((ln for _, ln in rr), default=0)
        return {
            "pairs": len(pairs),
            "mean": round(float(np.mean(vals)), 3) if vals else None,
            "min": round(float(np.min(vals)), 3) if vals else None,
            "frozen_pairs": [pairs[i][0] for i, b in enumerate(fr) if b],
            "longest_frozen_run_pairs": lp,
            "longest_frozen_run_frames": lp + 1 if rr else 0,
        }

    shots_b = {}
    for s in shots:
        sp = [(f, d) for f, d in global_diffs if s["start"] <= f <= s["end"] - 1]
        st = per_shot_stats(sp)
        st["frames"] = [s["start"], s["end"]]
        st["pass"] = st["longest_frozen_run_frames"] <= freeze_max_run
        shots_b[s["id"]] = st

    regions_b = {}
    for key, r in regions.items():
        st = per_shot_stats(r["diffs"])
        st["shot"] = r["shot"]
        st["name"] = r["name"]
        st["role"] = r["role"]
        st["region"] = r["region"]
        st["freeze_flag"] = st["longest_frozen_run_frames"] > freeze_max_run
        regions_b[f"{r['shot']}:{r['name']}"] = st

    gate_authoritative = (args.variant == "frugal")
    v_freeze = all(st["pass"] for st in shots_b.values())
    v_complete = (len(missing) == 0 and len(empty) == 0)
    v_black = len(black) == 0

    # --- Lapis A: motion contract (sampling stride) ---
    shots_a = {}
    for s in shots:
        items = []
        env_pass = 0
        env_total = 0
        all_req_pass = True
        for el in s["elements"]:
            r = regions[(s["id"], el["name"])]
            sampled = [(f, d) for i, (f, d) in enumerate(r["diffs"])
                       if (f - s["start"]) % contract_stride == 0]
            full = [d for _, d in r["diffs"]]
            svals = [d for _, d in sampled]
            mean_s = float(np.mean(svals)) if svals else 0.0
            mean_f = float(np.mean(full)) if full else 0.0
            # Verdict memakai mean FULL-series (stabil); sampled hanya
            # cross-check "sampling tiap 10-15 frame" (lihat docstring).
            ok = mean_f >= r["min_mean_diff"]
            if el["role"] == "environment":
                env_total += 1
                env_pass += 1 if ok else 0
            if r["required"] and not ok:
                all_req_pass = False
            items.append({
                "name": el["name"], "role": el["role"], "region": el["region"],
                "required": r["required"],
                "min_mean_diff": r["min_mean_diff"],
                "sampled_pairs": len(sampled),
                "mean_diff_sampled": round(mean_s, 3),
                "mean_diff_full": round(mean_f, 3),
                "min_diff_full": round(float(np.min(full)), 3) if full else None,
                "pass": bool(ok),
            })
        env_ok = (env_pass >= 1) if env_total else True
        shots_a[s["id"]] = {
            "frames": [s["start"], s["end"]],
            "elements": items,
            "environment_moved": f"{env_pass}/{env_total}",
            "pass": bool(all_req_pass and env_ok),
        }
    v_contract = all(st["pass"] for st in shots_a.values())

    # --- Lapis C: kontinuitas ---
    shots_c = {}
    for s in shots:
        sp = [(f, d) for f, d in global_diffs if s["start"] <= f <= s["end"] - 1]
        vals = [d for _, d in sp]
        fr = [d < freeze_thresh for d in vals]
        dips = []
        for idx0, ln in runs_of(fr):
            seg = sp[idx0:idx0 + ln]
            mn = min(d for _, d in seg)
            recovered = (idx0 + ln < len(sp)
                         and sp[idx0 + ln][1] >= freeze_thresh)
            dips.append({
                "frames": [seg[0][0], seg[-1][0] + 1],
                "frozen_pairs": [f for f, _ in seg],
                "length_frames": ln + 1,
                "min_diff": round(mn, 3),
                "depth_below_threshold": round(freeze_thresh - mn, 3),
                "recovered_after": bool(recovered),
            })
        marginal = [f for f, d in sp
                    if freeze_thresh <= d < freeze_thresh * (1 + marginal_pct)]
        n = len(vals)
        decay = None
        if n >= 30:
            k = n // 3
            first = float(np.mean(vals[:k]))
            last = float(np.mean(vals[-k:]))
            decay = {"first_third_mean": round(first, 3),
                     "last_third_mean": round(last, 3),
                     "ratio_last_first": round(last / first, 3) if first else None,
                     "flag_decay_gt30pct": bool(last < 0.7 * first)}
        shots_c[s["id"]] = {
            "frames": [s["start"], s["end"]],
            "dips": dips,
            "marginal_pairs": marginal,
            "marginal_min_diff": (round(min(d for f, d in sp if f in set(marginal)), 3)
                                  if marginal else None),
            "decay": decay,
        }

    peak_rss_mb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024.0
    wall = time.time() - t0
    all_pass = all([v_complete, v_black, v_freeze, v_contract])
    if not all_pass:
        verdict = "GAGAL"
    elif not gate_authoritative:
        # Semua cek lolos, tapi pada varian non-frugal gate freeze tidak
        # otoritatif (Step 0 A4) — jangan klaim LOLOS.
        verdict = "REFERENSI"
    else:
        verdict = "LOLOS"

    report = {
        "tool": "tools/qc3d-freeze.py (QC beku 3 lapis + streaming)",
        "frames_dir": os.path.abspath(args.frames_dir),
        "manifest": os.path.abspath(args.manifest),
        "variant": args.variant,
        "gate_authoritative": gate_authoritative,
        "gate_note": ("Gate freeze otoritatif pada varian frugal (tanpa ink). "
                      "Pada varian lain (ink dsb.) angka tetap dihitung tapi "
                      "verdict freeze bersifat REFERENSI (Step 0 A4: garis "
                      "tepi ink menggelembungkan diff)." if not gate_authoritative
                      else "Varian frugal — gate freeze otoritatif."),
        "total_expected": total,
        "start_frame": start,
        "frames_found": frames_seen,
        "missing": missing,
        "empty_size0": empty,
        "black_frames": black,
        "thresholds": {
            "freeze_diff": freeze_thresh,
            "freeze_max_run_frames": freeze_max_run,
            "contract_stride": contract_stride,
            "contract_min_mean_diff": contract_min,
            "camera_min_mean_diff": camera_min,
            "marginal_pct": marginal_pct,
        },
        "layer_b_freeze": {
            "pairs_evaluated": len(global_diffs),
            "mean_abs_diff": round(float(np.mean(gvals)), 3) if gvals else None,
            "min_abs_diff": round(float(np.min(gvals)), 3) if gvals else None,
            "frozen_pairs": [f for f, d in global_diffs if d < freeze_thresh],
            "frozen_pair_pct": (round(100.0 * sum(gfrozen) / max(len(gfrozen), 1), 2)
                                if gfrozen else 0.0),
            "longest_frozen_run_frames": g_longest_frames,
            "pair_diffs": [{"from": f, "mean_abs_diff": round(d, 3)}
                           for f, d in global_diffs],
            "per_shot": shots_b,
            "per_region": regions_b,
        },
        "layer_a_motion_contract": {
            "stride": contract_stride,
            "per_shot": shots_a,
        },
        "layer_c_continuity": {"per_shot": shots_c},
        "checks": {
            "completeness": {"pass": bool(v_complete),
                             "detail": f"{frames_seen}/{total} frame ada & non-kosong"},
            "black_frames": {"pass": bool(v_black),
                             "detail": f"{len(black)} frame hitam"},
            "freeze_gate": {"pass": bool(v_freeze),
                            "authoritative": gate_authoritative,
                            "detail": f"mean diff {report_mean(gvals)}, segmen beku "
                                      f"terpanjang {g_longest_frames} frame "
                                      f"(maks {freeze_max_run})"},
            "motion_contract": {"pass": bool(v_contract),
                                "detail": "semua elemen required bergerak + "
                                          ">=1 elemen environment bergerak per shot"},
        },
        "streaming": {
            "frames_held_in_memory_max": 2,
            "peak_rss_mb": round(peak_rss_mb, 1),
            "peak_rss_note": "ru_maxrss proses (getrusage); bandingkan dengan "
                             "~38 GB qc-poc3.py (semua frame float32).",
            "wall_clock_s": round(wall, 1),
        },
        "verdict": verdict,
    }

    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)

    print(f"verdict: {verdict} | variant={args.variant} "
          f"(gate otoritatif: {gate_authoritative})")
    print(f"frame: {frames_seen}/{total} ada, {len(missing)} hilang, "
          f"{len(black)} hitam")
    print(f"freeze global: mean {report_mean(gvals)}, min "
          f"{round(min(gvals), 3) if gvals else None}, "
          f"pasangan beku {[f for f, d in global_diffs if d < freeze_thresh]}, "
          f"segmen terpanjang {g_longest_frames} frame (maks {freeze_max_run})")
    for s in shots:
        b = shots_b[s["id"]]
        a = shots_a[s["id"]]
        c = shots_c[s["id"]]
        print(f"  S{s['id']} {s.get('name', '')} f{s['start']}-{s['end']}: "
              f"freeze mean {b['mean']} min {b['min']} "
              f"segmen {b['longest_frozen_run_frames']}f "
              f"{'LOLOS' if b['pass'] else 'GAGAL'} | "
              f"kontrak {'LOLOS' if a['pass'] else 'GAGAL'} "
              f"(env {a['environment_moved']}) | "
              f"dip {len(c['dips'])} marginal {len(c['marginal_pairs'])}")
    print(f"streaming: peak RSS {peak_rss_mb:.1f} MB, wall {wall:.1f} dtk")
    sys.exit(0 if verdict in ("LOLOS", "REFERENSI") else 1)


def report_mean(vals):
    return round(float(np.mean(vals)), 3) if vals else None


if __name__ == "__main__":
    main()
