// Driver render POC 1 — 20 shot statis Benih 3D, 1 frame per shot.
//
// Adaptasi render-step0.mjs (pola RESUME + report.json + per-shot seconds
// + sampling RSS) untuk shot statis POC 1.
//
// PERBEDAAN PENTING vs Step 0: driver Step 0 me-serve web/ sebagai root
// dan me-reject path di luar root (403), jadi web/ TIDAK bisa import
// ../../../engine/benih3d.js. Driver ini me-serve REPO ROOT
// (root = path.resolve(scriptDir, '../..')), halaman di
// /example/poc1-benih/web/index.html, import '../../../engine/benih3d.js'
// -> /engine/benih3d.js (tetap di dalam root). Guard 403 dipertahankan
// (normalize + startsWith root).
//
// Kontrak halaman (example/poc1-benih/web/):
//   - index.html memuat main.js; window.ready = true bila scene siap
//   - window.renderFrame(0) statis; window.TOTAL = 1
//   - window.setShot(id) menukar shot tanpa reload (satu sesi browser
//     untuk semua shot); window.SHOTS = daftar id shot
//   - varian via URL query ?variant=<nama>: ink | frugal | dof | full
//     (default ink = konfigurasi hemat POC 1: ink ON, shadow 2048,
//     MSAA 0, DoF OFF)
//
// RESUME: shot yang JPG-nya sudah ada di outdir/<id>.jpg (non-kosong)
// DILEWATI; report.json lama dimuat dan dilanjutkan. Jalankan ulang
// perintah yang sama untuk melanjutkan; hapus outdir (atau JPG tertentu)
// bila ingin render ulang.
//
// Pemakaian (dari folder proyek):
//   node example/poc1-benih/render-poc1.mjs [variant] <outdir> [shotId ...]
//   variant default ink. Tanpa shotId: render semua 20 shot.
//   Contoh smoke test 1 shot:
//     node example/poc1-benih/render-poc1.mjs ink /tmp/poc1-smoke prop-h14-depan-senang-berdiri
import { chromium } from 'playwright';
import { execFile } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SHOTS } from './web/story.js';

const VARIANTS = ['ink', 'frugal', 'dof', 'full'];
const [,, variantArg, outdir, ...shotArgs] = process.argv;
const variant = variantArg && VARIANTS.includes(variantArg) ? variantArg : 'ink';
if (!outdir) {
  console.error('usage: node render-poc1.mjs [variant] <outdir> [shotId ...]');
  console.error(`  variant: ${VARIANTS.join(' | ')} (default ink)`);
  console.error(`  shotId: salah satu dari ${SHOTS.map((s) => s.id).join(', ')}`);
  process.exit(2);
}
const wanted = shotArgs.length ? shotArgs : SHOTS.map((s) => s.id);
const unknown = wanted.filter((id) => !SHOTS.some((s) => s.id === id));
if (unknown.length) {
  console.error(`shot tidak dikenal: ${unknown.join(', ')}`);
  process.exit(2);
}
const shots = SHOTS.filter((s) => wanted.includes(s.id));

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '../..'); // REPO ROOT (bukan web/)
if (!fs.existsSync(path.join(root, 'example/poc1-benih/web/index.html'))) {
  console.error(`web dir tidak ditemukan: ${path.join(root, 'example/poc1-benih/web')}`);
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
await pg.goto(`http://localhost:${srv.address().port}/example/poc1-benih/web/index.html?variant=${variant}`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) { console.log('page error'); process.exit(1); }
const pageShots = await pg.evaluate(() => window.SHOTS);
console.log(`halaman siap: variant=${variant}, ${pageShots.length} shot dikenal`);
const pageStats = await pg.evaluate(() => window.__stats);
console.log('STATS', JSON.stringify(pageStats));

// --- RESUME: muat report.json lama (bila ada) ---
const tStart = Date.now();
const reportPath = path.join(outdir, 'report.json');
const shotPath = (id) => path.join(outdir, `${id}.jpg`);
const shotDone = (id) => {
  try { return fs.statSync(shotPath(id)).size > 0; } catch { return false; }
};
let report = {
  variant, shots: [], startedAt: new Date().toISOString(), finishedAt: null,
  resources: null, logs,
};
try {
  const prev = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
  if (prev && prev.variant === variant && Array.isArray(prev.shots)) {
    report = prev;
    report.logs = (prev.logs || []).concat(logs);
    report.finishedAt = null;
    console.log(`resume: report.json lama dimuat (${prev.shots.length} shot tercatat)`);
  }
} catch { /* tidak ada report lama — mulai dari awal */ }
const doneSeconds = new Map();
for (const s of report.shots) if (s.id && typeof s.seconds === 'number') doneSeconds.set(s.id, s.seconds);
let alreadyDone = 0;
for (const s of shots) if (shotDone(s.id)) alreadyDone++;
console.log(`resume: ${alreadyDone}/${shots.length} shot sudah ada — dilewati`);

const renderOne = (q = 0.92) => pg.evaluate((qq) => {
  window.renderFrame(0);
  return document.getElementById('c').toDataURL('image/jpeg', qq);
}, q);

const writeReport = (finishedAt) => {
  const entries = shots.map((s) => ({
    id: s.id, bodyH: s.bodyH, view: s.view, expression: s.expression, pose: s.pose,
    file: `${s.id}.jpg`,
    seconds: doneSeconds.has(s.id) ? doneSeconds.get(s.id) : null,
    rendered: shotDone(s.id),
  }));
  report.shots = entries;
  report.finishedAt = finishedAt || null;
  report.resources = {
    peakRssMB, samples: rssSamples,
    nodePeakRssMB, memNote: 'RSS chrome/chromium via ps tiap 2 dtk selama render',
  };
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
};

// --- Warmup: render sekali tanpa mencatat waktu (kompilasi shader) ---
console.log('warmup: 1 render tanpa catat waktu...');
try { await renderOne(); } catch (e) { console.log(`warmup: ERROR ${e.message}`); }

// --- Render: satu sesi browser, tukar shot via window.setShot ---
const sampler = setInterval(() => { sampleRssOnce(); trackNodeRss(); }, 2000);
await sampleRssOnce();
let renderedThisRun = 0;
for (const shot of shots) {
  if (shotDone(shot.id)) continue; // RESUME
  const tf = Date.now();
  try {
    const ok = await pg.evaluate((id) => window.setShot(id), shot.id);
    if (!ok) throw new Error(`setShot(${shot.id}) gagal`);
    const jpg = await renderOne();
    fs.writeFileSync(shotPath(shot.id), Buffer.from(jpg.split(',')[1], 'base64'));
    doneSeconds.set(shot.id, +((Date.now() - tf) / 1000).toFixed(2));
    renderedThisRun++;
    console.log(`shot ${shot.id}: ${doneSeconds.get(shot.id)} dtk`);
  } catch (e) {
    console.log(`shot ${shot.id}: ERROR ${e.message}`);
  }
  trackNodeRss();
  writeReport(null);
}
clearInterval(sampler);
await sampleRssOnce();
trackNodeRss();
writeReport(new Date().toISOString());
const secs = [...doneSeconds.values()];
const median = secs.length
  ? secs.slice().sort((a, c) => a - c)[Math.floor(secs.length / 2)]
  : null;
console.log(`done variant=${variant}: ${renderedThisRun} shot dirender run ini, ${shots.length - alreadyDone - renderedThisRun} gagal, median ${median} dtk/shot, peak RSS chrome ${peakRssMB} MB`);
await b.close(); srv.close();
