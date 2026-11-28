// Driver render SHOT UJI MOTION — satu shot beranimasi 180 frame @30fps (6 detik).
//
// Adaptasi render-poc2.mjs (serve REPO ROOT agar web/ bisa import
// ../../../../engine/*.js) + pola frame/resume render-poc2.mjs.
//
// Kontrak halaman (example/video1-phase1/motion-test/web/):
//   - index.html memuat main.js; window.ready = true bila scene siap
//   - window.renderFrame(f) deterministik untuk f = 0..179; window.TOTAL = 180
//   - window.__gestureReport[f] = laporan solver gestur per frame
//   - varian via URL query ?variant=<nama>: frugal | ink (default ink)
//     frugal = tanpa ink/DoF, shadow 1024, MSAA 0
//     ink    = ink ON, shadow 2048, MSAA 0, DoF OFF
//
// RESUME: frame yang JPG-nya sudah ada di outdir/fNNNN.jpg (non-kosong)
// DILEWATI; report.json lama dimuat dan dilanjutkan. Jalankan ulang
// perintah yang sama untuk melanjutkan; hapus outdir (atau frame
// tertentu) bila ingin render ulang.
//
// Pemakaian (dari folder proyek):
//   node example/video1-phase1/motion-test/render-motion.mjs [variant] <outdir> [frames] [start]
//   variant default ink. frames default 180, start default 0.
//   Contoh smoke test 1 frame:
//     node example/video1-phase1/motion-test/render-motion.mjs frugal /tmp/motion-smoke 1 0
//   Contoh render penuh (tugas agen render, BUKAN agen build):
//     node example/video1-phase1/motion-test/render-motion.mjs frugal runs/frugal/rep1 180 0
import { chromium } from 'playwright';
import { execFile } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const VARIANTS = ['frugal', 'ink'];
const [,, variantArg, outdir, framesArg, startArg] = process.argv;
const variant = variantArg && VARIANTS.includes(variantArg) ? variantArg : 'ink';
if (!outdir) {
  console.error('usage: node render-motion.mjs [variant] <outdir> [frames] [start]');
  console.error(`  variant: ${VARIANTS.join(' | ')} (default ink)`);
  console.error('  frames: jumlah frame (default 180), start: frame awal (default 0)');
  process.exit(2);
}
const FRAMES = framesArg ? Number(framesArg) : 180;
const START = startArg ? Number(startArg) : 0;
if (!Number.isInteger(FRAMES) || FRAMES < 1 || !Number.isInteger(START) || START < 0) {
  console.error('frames/start harus bilangan bulat >= 0 (frames >= 1)');
  process.exit(2);
}
const frames = Array.from({ length: FRAMES }, (_, i) => START + i);

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '../../..'); // REPO ROOT (bukan web/)
if (!fs.existsSync(path.join(root, 'example/video1-phase1/motion-test/web/index.html'))) {
  console.error(`web dir tidak ditemukan: ${path.join(root, 'example/video1-phase1/motion-test/web')}`);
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
await pg.goto(`http://localhost:${srv.address().port}/example/video1-phase1/motion-test/web/index.html?variant=${variant}`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) { console.log('page error'); process.exit(1); }
console.log(`halaman siap: variant=${variant}, TOTAL=${await pg.evaluate(() => window.TOTAL)}`);
const pageStats = await pg.evaluate(() => window.__stats);
console.log('STATS', JSON.stringify(pageStats));

// --- RESUME: muat report.json lama (bila ada) ---
const tStart = Date.now();
const reportPath = path.join(outdir, 'report.json');
const framePath = (f) => path.join(outdir, `f${String(f).padStart(4, '0')}.jpg`);
const frameDone = (f) => {
  try { return fs.statSync(framePath(f)).size > 0; } catch { return false; }
};
let report = {
  variant, start: START, frames: FRAMES, entries: [], startedAt: new Date().toISOString(),
  finishedAt: null, resources: null, logs,
};
try {
  const prev = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
  if (prev && prev.variant === variant && Array.isArray(prev.entries)) {
    report = prev;
    report.logs = (prev.logs || []).concat(logs);
    report.finishedAt = null;
    console.log(`resume: report.json lama dimuat (${prev.entries.length} frame tercatat)`);
  }
} catch { /* tidak ada report lama — mulai dari awal */ }
const doneSeconds = new Map();
for (const e of report.entries) if (typeof e.frame === 'number' && typeof e.seconds === 'number') doneSeconds.set(e.frame, e.seconds);
let alreadyDone = 0;
for (const f of frames) if (frameDone(f)) alreadyDone++;
console.log(`resume: ${alreadyDone}/${frames.length} frame sudah ada — dilewati`);

const renderOne = (f, q = 0.92) => pg.evaluate(([ff, qq]) => {
  window.renderFrame(ff);
  return document.getElementById('c').toDataURL('image/jpeg', qq);
}, [f, q]);

const writeReport = (finishedAt) => {
  const entries = frames.map((f) => ({
    frame: f, file: `f${String(f).padStart(4, '0')}.jpg`,
    seconds: doneSeconds.has(f) ? doneSeconds.get(f) : null,
    rendered: frameDone(f),
  }));
  report.entries = entries;
  report.finishedAt = finishedAt || null;
  report.resources = {
    peakRssMB, samples: rssSamples,
    nodePeakRssMB, memNote: 'RSS chrome/chromium via ps tiap 2 dtk selama render',
    loadavgStart: report.resources?.loadavgStart ?? null,
    loadavgEnd: readLoadavg(),
  };
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
};

// --- Warmup: render frame START sekali tanpa mencatat waktu ---
console.log('warmup: 1 render tanpa catat waktu...');
try { await renderOne(frames[0]); } catch (e) { console.log(`warmup: ERROR ${e.message}`); }
report.resources = { loadavgStart: readLoadavg() };

const sampler = setInterval(() => { sampleRssOnce(); trackNodeRss(); }, 2000);
await sampleRssOnce();
let renderedThisRun = 0;
let failed = 0;
for (const f of frames) {
  if (frameDone(f)) continue; // RESUME
  const tf = Date.now();
  try {
    const jpg = await renderOne(f);
    fs.writeFileSync(framePath(f), Buffer.from(jpg.split(',')[1], 'base64'));
    doneSeconds.set(f, +((Date.now() - tf) / 1000).toFixed(2));
    renderedThisRun++;
    if (renderedThisRun % 10 === 0 || renderedThisRun === 1) console.log(`frame f${String(f).padStart(4, '0')}: ${doneSeconds.get(f)} dtk`);
  } catch (e) {
    failed++;
    console.log(`frame f${String(f).padStart(4, '0')}: ERROR ${e.message}`);
  }
  trackNodeRss();
  if (renderedThisRun % 10 === 0) writeReport(null);
}
clearInterval(sampler);
await sampleRssOnce();
trackNodeRss();
writeReport(new Date().toISOString());
try {
  const gestureReport = await pg.evaluate(() => window.__gestureReport);
  fs.writeFileSync(path.join(outdir, 'gesture-report.json'), JSON.stringify(gestureReport, null, 2));
  console.log(`gesture-report.json ditulis (${Object.keys(gestureReport).length} frame)`);
} catch (e) { console.log(`gesture-report.json GAGAL: ${e.message}`); }
const secs = [...doneSeconds.values()];
const median = secs.length
  ? secs.slice().sort((a, c) => a - c)[Math.floor(secs.length / 2)]
  : null;
console.log(`done variant=${variant}: ${renderedThisRun} frame dirender run ini, ${failed} gagal, median ${median} dtk/frame, peak RSS chrome ${peakRssMB} MB`);
await b.close(); srv.close();
