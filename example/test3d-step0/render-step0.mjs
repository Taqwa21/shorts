// Driver ukur STEP 0 — scene uji 30 frame, overhaul 3D Low-Poly "Gimana Sih?".
//
// Adaptasi tools/render-full.mjs (pola RESUME/checkpoint + progress.json +
// report.json + per-frame seconds) untuk scene uji Step 0. BUKAN driver
// render penuh: default 30 frame, default 3 repetisi, SATU sesi browser
// per varian (bukan per rep) — realistis untuk render video panjang.
//
// Kontrak halaman (example/test3d-step0/web/):
//   - index.html memuat main.js; window.ready = true bila scene siap
//   - window.renderFrame(f) deterministik untuk f = 0..29; window.TOTAL = 30
//   - varian via URL query ?variant=<nama>: frugal | ink | dof | shadow2048
//     | msaa4 | full
//
// Metodologi (assessment §7.5 + docs/60fps-decision.md §7):
//   - yang diukur = renderFrame(f) + toDataURL (readback); render_ms saja
//     TIDAK dipakai (WebGL SwiftShader dieksekusi asinkron, rasterisasi
//     baru terjadi saat readback)
//   - warmup: frame 0-2 TANPA mencatat waktu (kompilasi shader + font +
//     encoder JPEG)
//   - frame berurutan 0..29 (bukan frame sama 2x — cache single-slot membuat
//     pengukuran frame-ulang menipu)
//   - kriteria lanjut: median <= ~3,5 dtk/frame pada varian hemat
//
// RESUME (pola render-full.mjs): frame yang JPG-nya sudah ada di
// outdir/rep<N>/ (non-kosong) DILEWATI; report.json lama dimuat dan
// dilanjutkan. Jalankan ulang perintah yang sama untuk melanjutkan;
// hapus outdir (atau frame tertentu) bila ingin render ulang.
//
// Pemakaian (dari folder proyek):
//   node example/test3d-step0/render-step0.mjs <variant> <outdir> [reps] [frames]
//   variant: frugal | ink | dof | shadow2048 | msaa4 | full
//   reps default 3, frames default 30.
//   WEB env var (default: <dir skrip ini>/web) menunjuk folder web yang
//   di-serve (berguna untuk harness test dengan stub di /tmp).
//
// Resource: tiap 2 detik selama render, catat RSS total + peak proses
// chrome/chromium via `ps`, loadavg sistem di awal/akhir tiap rep, dan
// peak RSS proses Node. Disimpan di report.json -> resources.
import { chromium } from 'playwright';
import { execFile } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const VARIANTS = ['frugal', 'ink', 'dof', 'shadow2048', 'msaa4', 'full'];
const [,, variant, outdir, repsArg, framesArg] = process.argv;
if (!variant || !VARIANTS.includes(variant) || !outdir) {
  console.error('usage: node render-step0.mjs <variant> <outdir> [reps] [frames]');
  console.error(`  variant: ${VARIANTS.join(' | ')}`);
  process.exit(2);
}
const REPS = repsArg ? Number(repsArg) : 3;
const FRAMES = framesArg ? Number(framesArg) : 30;
if (!Number.isInteger(REPS) || REPS < 1) { console.error('reps harus bilangan bulat >= 1'); process.exit(2); }
if (!Number.isInteger(FRAMES) || FRAMES < 1) { console.error('frames harus bilangan bulat >= 1'); process.exit(2); }

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = process.env.WEB || path.join(scriptDir, 'web');
if (!fs.existsSync(path.join(root, 'index.html'))) {
  console.error(`web dir tidak ditemukan / index.html tidak ada: ${root}`);
  console.error('Tunggu agen build scene selesai, atau set env WEB ke folder web stub.');
  process.exit(2);
}
fs.mkdirSync(outdir, { recursive: true });

// --- HTTP server statis (pola render-full.mjs) ---
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
};
const srv = http.createServer((q, s) => {
  const urlPath = decodeURIComponent(q.url.split('?')[0]);
  const p = path.normalize(path.join(root, urlPath));
  if (!p.startsWith(path.normalize(root))) { s.writeHead(403); return s.end(); }
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(s);
}).listen(0);
await new Promise((r) => srv.on('listening', r));

// --- Sampling resource: RSS chrome/chromium tiap 2 detik ---
const rssSamples = []; // { t, rssMB, nProc }
let peakRssMB = 0;
function sampleRssOnce() {
  return new Promise((resolve) => {
    execFile('ps', ['-eo', 'rss=,comm='], (err, stdout) => {
      if (err) return resolve();
      let totalKB = 0; let n = 0;
      for (const line of stdout.split('\n')) {
        const m = line.trim().match(/^(\d+)\s+(.+)$/);
        if (!m) continue;
        const comm = m[2].toLowerCase();
        // Playwright Chromium: "chrome" / "chromium" / "headless_shell"
        if (comm.includes('chrome') || comm.includes('chromium') || comm.includes('headless_shell')) {
          totalKB += Number(m[1]); n++;
        }
      }
      const rssMB = +(totalKB / 1024).toFixed(1);
      if (rssMB > peakRssMB) peakRssMB = rssMB;
      rssSamples.push({ t: +((Date.now() - tStart) / 1000).toFixed(1), rssMB, nProc: n });
      resolve();
    });
  });
}
const readLoadavg = () => fs.readFileSync('/proc/loadavg', 'utf-8').trim().split(/\s+/).slice(0, 3).map(Number);
let nodePeakRssMB = 0;
const trackNodeRss = () => {
  const mb = process.memoryUsage().rss / 1024 / 1024;
  if (mb > nodePeakRssMB) nodePeakRssMB = +mb.toFixed(1);
};

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
const logs = [];
pg.on('console', (m) => { logs.push('PAGE ' + m.text()); if (m.type() === 'error') console.log('PAGE-ERR', m.text()); });
pg.on('pageerror', (e) => { logs.push('ERR ' + e.message); console.log('ERR', e.message); });
await pg.goto(`http://localhost:${srv.address().port}/index.html?variant=${variant}`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) { console.log('page error'); process.exit(1); }
const pageTotal = await pg.evaluate(() => (typeof window.TOTAL === 'number' ? window.TOTAL : null));
const totalFrames = pageTotal !== null ? Math.min(FRAMES, pageTotal) : FRAMES;
if (pageTotal !== null && pageTotal !== FRAMES) {
  console.log(`catatan: window.TOTAL=${pageTotal}, frames diminta=${FRAMES} -> render ${totalFrames} frame`);
}
const fontsAtReady = await pg.evaluate(() => window.__fontsStatus || null);
console.log('FONTS_AT_READY', JSON.stringify(fontsAtReady));

// --- RESUME: muat report.json lama (bila ada) ---
const tStart = Date.now();
const reportPath = path.join(outdir, 'report.json');
const framePath = (rep, f) => path.join(outdir, `rep${rep}`, `f${String(f).padStart(4, '0')}.jpg`);
const frameDone = (rep, f) => {
  try { return fs.statSync(framePath(rep, f)).size > 0; } catch { return false; }
};
const stats = (arr) => {
  const xs = arr.filter((x) => typeof x === 'number').sort((a, c) => a - c);
  if (!xs.length) return { n: 0, mean: null, median: null, min: null, max: null, p95: null };
  const mean = xs.reduce((a, c) => a + c, 0) / xs.length;
  const median = xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2;
  return {
    n: xs.length,
    mean: +mean.toFixed(2),
    median: +median.toFixed(2),
    min: xs[0],
    max: xs[xs.length - 1],
    p95: xs[Math.max(0, Math.ceil(0.95 * xs.length) - 1)],
  };
};
let report = {
  variant, reps: REPS, frames: totalFrames, windowTotal: pageTotal,
  fontsAtReady, startedAt: new Date().toISOString(), finishedAt: null,
  perRep: [], combined: null, resources: null, logs,
};
try {
  const prev = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
  if (prev && prev.variant === variant && prev.frames === totalFrames && Array.isArray(prev.perRep)) {
    report = prev;
    report.fontsAtReady = fontsAtReady;
    report.logs = (prev.logs || []).concat(logs);
    report.finishedAt = null;
    console.log(`resume: report.json lama dimuat (${prev.perRep.length} rep tercatat)`);
  }
} catch { /* tidak ada report lama — mulai dari awal */ }
const repState = new Map(); // rep -> { seconds: Array(totalFrames), errors: [], loadavgStart, loadavgEnd }
for (const pr of report.perRep) {
  if (pr.rep >= 1 && pr.rep <= REPS) {
    repState.set(pr.rep, {
      seconds: Array.isArray(pr.seconds) ? pr.seconds.slice(0, totalFrames) : new Array(totalFrames).fill(null),
      errors: pr.errors || [], loadavgStart: pr.loadavgStart || null, loadavgEnd: pr.loadavgEnd || null,
    });
  }
}
let alreadyDoneTotal = 0;
for (let rep = 1; rep <= REPS; rep++) {
  if (!repState.has(rep)) repState.set(rep, { seconds: new Array(totalFrames).fill(null), errors: [], loadavgStart: null, loadavgEnd: null });
  for (let f = 0; f < totalFrames; f++) if (frameDone(rep, f)) alreadyDoneTotal++;
}
console.log(`resume: ${alreadyDoneTotal}/${REPS * totalFrames} frame sudah ada — dilewati`);

const renderOne = (f, q = 0.92) => pg.evaluate(([f, q]) => {
  window.renderFrame(f);
  return document.getElementById('c').toDataURL('image/jpeg', q);
}, [f, q]);

const writeProgress = (finishedAt) => {
  let done = 0;
  for (let rep = 1; rep <= REPS; rep++) for (let f = 0; f < totalFrames; f++) if (frameDone(rep, f)) done++;
  fs.writeFileSync(path.join(outdir, 'progress.json'), JSON.stringify({
    variant, done, total: REPS * totalFrames,
    elapsed_s: +((Date.now() - tStart) / 1000).toFixed(0), finishedAt: finishedAt || null,
  }));
};
const writeReport = () => {
  const perRep = [];
  const allSeconds = [];
  for (let rep = 1; rep <= REPS; rep++) {
    const st = repState.get(rep);
    const secs = st.seconds.filter((x) => typeof x === 'number');
    allSeconds.push(...secs);
    perRep.push({
      rep, seconds: st.seconds,
      totalWall_s: +secs.reduce((a, c) => a + c, 0).toFixed(2),
      framesRendered: secs.length, framesSkipped: totalFrames - secs.length,
      errors: st.errors, loadavgStart: st.loadavgStart, loadavgEnd: st.loadavgEnd,
      ...stats(st.seconds),
    });
  }
  report.perRep = perRep;
  report.combined = stats(allSeconds);
  report.resources = {
    peakRssMB, samples: rssSamples,
    nodePeakRssMB, memNote: 'RSS chrome/chromium via ps tiap 2 dtk selama render',
  };
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
};

// --- Warmup: frame 0-2 tanpa mencatat waktu ---
console.log('warmup: frame 0-2 (tanpa catat waktu)...');
for (const f of [0, 1, 2]) {
  if (f >= totalFrames) break;
  try { await renderOne(f); } catch (e) { console.log(`warmup frame ${f}: ERROR ${e.message}`); }
}

// --- Render: tiap rep, frame 0..29 berurutan, satu sesi browser ---
const sampler = setInterval(() => { sampleRssOnce(); trackNodeRss(); }, 2000);
await sampleRssOnce(); // sampel awal — run pendek (< 2 dtk) tetap punya data
let renderedThisRun = 0;
for (let rep = 1; rep <= REPS; rep++) {
  fs.mkdirSync(path.join(outdir, `rep${rep}`), { recursive: true });
  const st = repState.get(rep);
  if (!st.loadavgStart) st.loadavgStart = readLoadavg();
  const tRep = Date.now();
  for (let f = 0; f < totalFrames; f++) {
    if (frameDone(rep, f)) continue; // RESUME
    const tf = Date.now();
    try {
      const jpg = await renderOne(f);
      fs.writeFileSync(framePath(rep, f), Buffer.from(jpg.split(',')[1], 'base64'));
      st.seconds[f] = +((Date.now() - tf) / 1000).toFixed(2);
    } catch (e) {
      console.log(`rep ${rep} frame ${f}: ERROR ${e.message}`);
      st.errors.push({ frame: f, error: String(e.message) });
      st.seconds[f] = null;
    }
    renderedThisRun++;
    trackNodeRss();
    if (renderedThisRun % 10 === 0) {
      writeProgress(null);
      writeReport();
      console.log(`progress rep ${rep}: frame ${f + 1}/${totalFrames}, ${((Date.now() - tRep) / 1000).toFixed(0)}s rep ini`);
    }
  }
  st.loadavgEnd = readLoadavg();
  writeProgress(null);
  writeReport();
  const secs = st.seconds.filter((x) => typeof x === 'number');
  console.log(`rep ${rep} selesai: ${secs.length} frame, total ${secs.reduce((a, c) => a + c, 0).toFixed(1)}s, median ${stats(st.seconds).median} dtk/frame`);
}
clearInterval(sampler);
await sampleRssOnce(); // sampel akhir (di-await, bukan dibuang)
trackNodeRss();
report.finishedAt = new Date().toISOString();
writeReport();
writeProgress(report.finishedAt);
console.log(`done variant=${variant}: ${REPS} rep x ${totalFrames} frame, median gabungan ${report.combined.median} dtk/frame, peak RSS chrome ${peakRssMB} MB`);
await b.close(); srv.close();
