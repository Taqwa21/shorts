#!/usr/bin/env python3
"""Profiling render engine Gimana Sih? (Fase 3) — ukur biaya per pass
render + proyeksi 60 fps, lalu tulis ringkasannya sebagai JSON.

METODOLOGI (diperbaiki setelah run pertama 28 Nov 2026 yang hasilnya
tidak dapat dipakai — lihat catatan di bawah):
  * HANYA total_ms yang diukur: renderFrame(f) + toDataURL. `render_ms`
    (performance.now di sekitar renderFrame saja) TIDAK bermakna karena
    perintah WebGL SwiftShader dieksekusi asinkron; rasterisasi baru
    terjadi saat readback toDataURL. Run pertama mencatat render_ms
    0,003-0,073 dtk — angka itu hanya overhead pemanggilan JS.
  * SPOILER sebelum tiap render terukur: cache kanvas kartu di main.js
    itu single-slot per kartu (Card.draw: key sama -> lewati gambar
    ulang). Tanpa spoiler, render ke-2 frame yang sama memakai cache
    sehingga selisih antar kondisi tercemar biaya redraw kanvas.
    Spoiler = render penuh frame dari shot lain (+ readback, tidak
    diukur waktunya) yang mengganti key cache, jadi tiap render terukur
    adalah render "fresh" seperti pada render berurutan nyata.
  * INTERLEAVED dalam SATU sesi Chromium: kondisi A/B untuk frame yang
    sama dirender bergantian per repetisi, urutan diputar, supaya drift
    beban mesin (VM berbagi CPU) mengenai kedua kondisi secara merata.
    Run pertama memakai dua sesi terpisah sehingga pangsa ink+DoF
    negatif di 2 dari 6 frame dan biaya DoF negatif — murni noise.
  * Warmup 3x frame 0 (buang) sebelum mengukur: kompilasi shader +
    muat font + encoder JPEG. Run pertama hanya warmup 1x sehingga
    frame pertama tercatat 19,959 dtk (outlier).
  * Median 5 repetisi per (frame, kondisi).

Yang diukur (semua di Chromium headless SwiftShader, mesin yang sama
dengan render pilot/demo — angka absolut HANYA berlaku di sini; yang
dibandingkan adalah pangsa relatif antar pass):
  A. full render per shot/komposisi (median 5 repetisi, fresh).
  B. mode DEBUG_ND (pass warna + normal/depth saja; ink/grade + DoF
     dilewati) pada frame yang sama -> pangsa ink+DoF = A - B.
     Di story demo DoF mati (cinf=0 -> early return), jadi ini murni
     pangsa ink+grade.
  C. DoF hidup vs mati pada frame fokus yang sama via
     window.__dofOverride (cinf=10 vs 0) -> biaya DoF.
  D. render ulang frame yang sama berturut-turut (tanpa spoiler di
     antara keduanya) -> pangsa redraw kanvas 2D, batas atas caching
     layer statis. Cache single-slot: render ke-2 memakai key sama.
  E. verifikasi RESUME render-full.mjs (jalan 2x, kedua harus skip
     semua). Run pertama GAGAL instan (0,3 dtk) karena `import
     'playwright'` tidak ter-resolve dari tools/ repo — ESM tidak
     memakai NODE_PATH; perbaikan: salin skrip ke folder kerja yang
     punya node_modules lalu jalankan salinannya.

Pemakaian (dari folder yang punya node_modules playwright, mis.
tahap3/fase3-work):
  python3 tools/profile_render.py --web <dir-web> --out profile.json
  python3 tools/profile_render.py --all   (semua mode A-E + ringkasan)
Mode bisa dipilih satu-satu: --mode full|nd|dof|cache|resume.
--web-focus dipakai mode dof (web shot focus dengan __dofOverride).
"""
import argparse
import json
import os
import shutil
import statistics
import subprocess
import sys
import tempfile
import time

PROBE_JS = r"""
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const [,, webdir, tasksFile] = process.argv;
const tasks = JSON.parse(fs.readFileSync(tasksFile, 'utf-8'));
const root = path.resolve(webdir);
const srv = http.createServer((q, s) => {
  const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : 'text/html' });
  fs.createReadStream(p).pipe(s);
}).listen(0);
await new Promise((r) => srv.on('listening', r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('pageerror', (e) => console.log('ERR', e.message));
await pg.goto(`http://localhost:${srv.address().port}/index.html`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) { console.log('page error'); process.exit(1); }
// Warmup 3x frame 0 (buang): kompilasi shader + font + encoder JPEG.
for (let i = 0; i < 3; i++) {
  await pg.evaluate(() => { window.DEBUG_ND = 0; window.__dofOverride = null; window.renderFrame(0); document.getElementById('c').toDataURL('image/jpeg', 0.92); });
}
const out = {};
for (const t of tasks) {
  // Spoiler: render penuh frame shot lain (+readback, tak diukur) agar
  // key cache kanvas kartu berganti -> render terukur selalu "fresh".
  if (t.spoiler !== null && t.spoiler !== undefined) {
    await pg.evaluate((s) => { window.DEBUG_ND = 0; window.__dofOverride = null; window.renderFrame(s); document.getElementById('c').toDataURL('image/jpeg', 0.92); }, t.spoiler);
  }
  const ms = await pg.evaluate((t) => {
    window.DEBUG_ND = t.nd ? 1 : 0;
    window.__dofOverride = t.dof || null;
    const t0 = performance.now();
    window.renderFrame(t.frame);
    document.getElementById('c').toDataURL('image/jpeg', 0.92);
    return performance.now() - t0;
  }, t);
  (out[t.label] = out[t.label] || []).push(ms);
}
console.log('PROBE_JSON ' + JSON.stringify(out));
await b.close(); srv.close();
"""


def run_tasks(cwd, webdir, tasks):
    """Jalankan daftar tugas [{label, frame, nd, dof, spoiler}] dalam
    satu sesi Chromium; kembalikan {label: [total_ms, ...]}."""
    with tempfile.NamedTemporaryFile("w", suffix=".mjs", dir=cwd, delete=False) as tf:
        tf.write(PROBE_JS)
        probe = tf.name
    with tempfile.NamedTemporaryFile("w", suffix=".json", dir=cwd, delete=False) as tf:
        json.dump(tasks, tf)
        tasks_file = tf.name
    try:
        r = subprocess.run(
            ["node", probe, webdir, tasks_file],
            cwd=cwd, capture_output=True, text=True, timeout=1800)
    finally:
        os.unlink(probe)
        os.unlink(tasks_file)
    if r.returncode != 0:
        raise RuntimeError(f"probe gagal ({webdir}): {r.stdout[-2000:]}\n{r.stderr[-2000:]}")
    for line in r.stdout.splitlines():
        if line.startswith("PROBE_JSON "):
            return json.loads(line[len("PROBE_JSON "):])
    raise RuntimeError(f"probe tidak mengembalikan JSON: {r.stdout[-2000:]}")


def med(vals):
    return statistics.median(vals)


def summarize_seconds(raw):
    """{label: [ms...]} -> {label: {med_s, samples_s}} (detik, 3 desimal)."""
    return {k: {"med_s": round(med(v) / 1000, 3),
                "samples_s": [round(x / 1000, 3) for x in v]}
            for k, v in raw.items()}


def spoiler_for(f, total):
    """Frame dari shot lain (offset setengah total) untuk mengganti key cache."""
    return (f + total // 2) % total


def run_resume_check(cwd, repo_tools, webdir, tmpdir):
    """Jalankan render-full.mjs 2x pada total kecil; run ke-2 harus skip semua.
    Skrip disalin ke cwd supaya `import 'playwright'` (ESM, NODE_PATH
    tidak berlaku) ter-resolve dari node_modules di cwd."""
    outdir = os.path.join(tmpdir, "resume-frames")
    copy = os.path.join(cwd, "render-full-copy.mjs")
    shutil.copy(os.path.join(repo_tools, "render-full.mjs"), copy)
    env = dict(os.environ, WEB=os.path.abspath(webdir))
    cmd = ["node", copy, outdir, "6"]
    try:
        t0 = time.time()
        r1 = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, timeout=900)
        t1 = time.time() - t0
        t0 = time.time()
        r2 = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, timeout=900)
        t2 = time.time() - t0
    finally:
        os.unlink(copy)
    skip_line = [l for l in r2.stdout.splitlines() if "frame sudah ada" in l]
    return {"run1_s": round(t1, 1), "run2_s": round(t2, 1),
            "run2_skipped_all": ("6/6 frame sudah ada" in r2.stdout),
            "run2_note": skip_line[0].strip() if skip_line else "",
            "run1_ok": r1.returncode == 0, "run2_ok": r2.returncode == 0,
            "run1_tail": (r1.stdout + r1.stderr)[-500:] if r1.returncode != 0 else "",
            "run2_tail": (r2.stdout + r2.stderr)[-500:] if r2.returncode != 0 else ""}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--web", default="web", help="folder web (story demo)")
    ap.add_argument("--web-focus", default=None, help="folder web shot focus (DoF hidup, dukung __dofOverride)")
    ap.add_argument("--web-pilot", default=None, help="folder web story pilot")
    ap.add_argument("--mode", default="all",
                    choices=["all", "full", "nd", "dof", "cache", "resume"])
    ap.add_argument("--reps", type=int, default=5)
    ap.add_argument("--frames", default="0,60,120,195,270,345",
                    help="frame yang diukur, pisah koma (default: 1/shot demo)")
    ap.add_argument("--total", type=int, default=405, help="total frame story demo (untuk spoiler)")
    ap.add_argument("--total-focus", type=int, default=180, help="total frame story focus")
    ap.add_argument("--out", default="profile.json")
    ap.add_argument("--cwd", default=".", help="folder kerja node (punya node_modules playwright)")
    args = ap.parse_args()
    repo_tools = os.path.dirname(os.path.abspath(__file__))
    res = {"mode": args.mode, "reps": args.reps,
           "method": "total_ms saja (render+toDataURL); spoiler ganti key cache sebelum tiap render; interleaved 1 sesi; median; warmup 3x"}
    modes = ["full", "nd", "dof", "cache", "resume"] if args.mode == "all" else [args.mode]
    demo_frames = [int(x) for x in args.frames.split(",") if x.strip() != ""]
    if "full" in modes or "nd" in modes:
        # A+B digabung dalam satu sesi interleaved: per frame, per rep,
        # full dan nd bergantian, urutan diputar tiap rep.
        print("== A+B. full vs DEBUG_ND per shot demo (interleaved, fresh) ==")
        tasks = []
        for rep in range(args.reps):
            for f in demo_frames:
                conds = [("full", 0), ("nd", 1)] if rep % 2 == 0 else [("nd", 1), ("full", 0)]
                for name, nd in conds:
                    tasks.append({"label": f"{name}:{f}", "frame": f, "nd": nd,
                                  "dof": None, "spoiler": spoiler_for(f, args.total)})
        raw = run_tasks(args.cwd, args.web, tasks)
        summ = summarize_seconds(raw)
        res["full_demo"] = {f: summ[f"full:{f}"] for f in map(str, demo_frames)}
        res["nd_demo"] = {f: summ[f"nd:{f}"] for f in map(str, demo_frames)}
        shares = {}
        for f in map(str, demo_frames):
            full = res["full_demo"][f]["med_s"]
            nd = res["nd_demo"][f]["med_s"]
            shares[f] = {"ink_dof_s": round(full - nd, 3),
                         "ink_dof_pct": round(100 * (full - nd) / full, 1)}
        res["ink_dof_share"] = shares
        print("full:", json.dumps(res["full_demo"], indent=2))
        print("nd:", json.dumps(res["nd_demo"], indent=2))
        print("pangsa ink+DoF:", json.dumps(shares, indent=2))
    if "dof" in modes:
        if not args.web_focus:
            print("mode dof butuh --web-focus; dilewati")
        else:
            print("== C. DoF hidup (cinf=10) vs mati, frame fokus f150 (interleaved) ==")
            tasks = []
            for rep in range(args.reps):
                conds = [("dof10", {"focus": 9, "cinf": 10}), ("dof0", {"focus": 9, "cinf": 0})] \
                    if rep % 2 == 0 else [("dof0", {"focus": 9, "cinf": 0}), ("dof10", {"focus": 9, "cinf": 10})]
                for name, dof in conds:
                    tasks.append({"label": f"{name}:150", "frame": 150, "nd": 0,
                                  "dof": dof, "spoiler": spoiler_for(150, args.total_focus)})
            raw = run_tasks(args.cwd, args.web_focus, tasks)
            summ = summarize_seconds(raw)
            res["dof"] = {"on_cinf10_s": summ["dof10:150"]["med_s"],
                          "off_cinf0_s": summ["dof0:150"]["med_s"],
                          "dof_cost_s": round(summ["dof10:150"]["med_s"] - summ["dof0:150"]["med_s"], 3),
                          "on_samples_s": summ["dof10:150"]["samples_s"],
                          "off_samples_s": summ["dof0:150"]["samples_s"]}
            print(json.dumps(res["dof"], indent=2))
    if "cache" in modes:
        print("== D. redraw kanvas: frame sama 2x berturut-turut (key cache) ==")
        # Per rep: spoiler, A fresh, A cached (tanpa spoiler di antaranya),
        # spoiler, B fresh, B cached. Cache single-slot -> render ke-2
        # memakai key sama.
        tasks = []
        for _ in range(args.reps):
            for f, name in [(30, "A30"), (120, "B120")]:
                tasks.append({"label": f"fresh:{name}", "frame": f, "nd": 0,
                              "dof": None, "spoiler": spoiler_for(f, args.total)})
                tasks.append({"label": f"cached:{name}", "frame": f, "nd": 0,
                              "dof": None, "spoiler": None})
        raw = run_tasks(args.cwd, args.web, tasks)
        summ = summarize_seconds(raw)
        res["cache"] = {}
        for name in ["A30", "B120"]:
            fresh = summ[f"fresh:{name}"]["med_s"]
            cached = summ[f"cached:{name}"]["med_s"]
            res["cache"][name] = {"first_total_s": fresh, "cached_total_s": cached,
                                  "canvas_redraw_s": round(fresh - cached, 3),
                                  "fresh_samples_s": summ[f"fresh:{name}"]["samples_s"],
                                  "cached_samples_s": summ[f"cached:{name}"]["samples_s"]}
        print(json.dumps(res["cache"], indent=2))
    if "resume" in modes:
        print("== E. verifikasi RESUME render-full.mjs ==")
        with tempfile.TemporaryDirectory() as tmp:
            res["resume"] = run_resume_check(args.cwd, repo_tools, args.web, tmp)
        print(json.dumps(res["resume"], indent=2))
    json.dump(res, open(args.out, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    print(f"\nprofiling tersimpan di {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
