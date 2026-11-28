// Driver render TES GESTUR — 9 frame statis @1080x1920 (satu per konfigurasi).
//
// Adaptasi render-poc2.mjs (serve REPO ROOT agar web/ bisa import
// ../../../engine/*.js). Tanpa RESUME (9 frame, murah) — jalankan ulang
// untuk render ulang penuh.
//
// Kontrak halaman (example/video1-phase1/gesture-test/web/):
//   - index.html memuat main.js; window.ready = true bila scene siap
//   - window.renderFrame(f) deterministik untuk f = 0..8; window.TOTAL = 9
//   - window.__gestureReport[f] = laporan solver per frame
//   - varian via URL query ?variant=<nama>: frugal | ink (default ink)
//
// Pemakaian (dari folder proyek):
//   node example/video1-phase1/gesture-test/render-gesture.mjs [variant] <outdir>
//   Contoh: node example/video1-phase1/gesture-test/render-gesture.mjs ink example/video1-phase1/gesture-test/runs/ink/rep1
// Keluaran: f0000.jpg..f0008.jpg + report.json + gesture-report.json
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const VARIANTS = ['frugal', 'ink'];
const [,, variantArg, outdir] = process.argv;
const variant = variantArg && VARIANTS.includes(variantArg) ? variantArg : 'ink';
if (!outdir) {
  console.error('usage: node render-gesture.mjs [variant] <outdir>');
  console.error(`  variant: ${VARIANTS.join(' | ')} (default ink)`);
  process.exit(2);
}
const FRAMES = 9;

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '../../..'); // REPO ROOT (bukan web/)
if (!fs.existsSync(path.join(root, 'example/video1-phase1/gesture-test/web/index.html'))) {
  console.error(`web dir tidak ditemukan: ${path.join(root, 'example/video1-phase1/gesture-test/web')}`);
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

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
const logs = [];
pg.on('console', (m) => { logs.push('PAGE ' + m.text()); if (m.type() === 'error') console.log('PAGE-ERR', m.text()); });
pg.on('pageerror', (e) => { logs.push('ERR ' + e.message); console.log('ERR', e.message); });
await pg.goto(`http://localhost:${srv.address().port}/example/video1-phase1/gesture-test/web/index.html?variant=${variant}`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) { console.log('page error'); process.exit(1); }
console.log(`halaman siap: variant=${variant}, TOTAL=${await pg.evaluate(() => window.TOTAL)}`);
console.log('STATS', JSON.stringify(await pg.evaluate(() => window.__stats)));

const tStart = Date.now();
const framePath = (f) => path.join(outdir, `f${String(f).padStart(4, '0')}.jpg`);
const renderOne = (f, qq = 0.92) => pg.evaluate(([ff, q2]) => {
  window.renderFrame(ff);
  return document.getElementById('c').toDataURL('image/jpeg', q2);
}, [f, qq]);

const report = { variant, frames: FRAMES, entries: [], startedAt: new Date().toISOString(), finishedAt: null, logs };
let failed = 0;
for (let f = 0; f < FRAMES; f++) {
  const tf = Date.now();
  try {
    const jpg = await renderOne(f);
    fs.writeFileSync(framePath(f), Buffer.from(jpg.split(',')[1], 'base64'));
    const secs = +((Date.now() - tf) / 1000).toFixed(2);
    report.entries.push({ frame: f, file: `f${String(f).padStart(4, '0')}.jpg`, seconds: secs, rendered: true });
    console.log(`frame f${String(f).padStart(4, '0')}: ${secs} dtk`);
  } catch (e) {
    failed++;
    report.entries.push({ frame: f, file: null, seconds: null, rendered: false, error: e.message });
    console.log(`frame f${String(f).padStart(4, '0')}: ERROR ${e.message}`);
  }
}
const gestureReport = await pg.evaluate(() => window.__gestureReport);
report.finishedAt = new Date().toISOString();
report.wallSeconds = +((Date.now() - tStart) / 1000).toFixed(1);
fs.writeFileSync(path.join(outdir, 'report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(outdir, 'gesture-report.json'), JSON.stringify(gestureReport, null, 2));
console.log(`done variant=${variant}: ${FRAMES - failed}/${FRAMES} frame, ${failed} gagal, wall ${report.wallSeconds} dtk`);
await b.close(); srv.close();
process.exit(failed ? 1 : 0);
