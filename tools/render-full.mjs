// Driver render PENUH (semua frame 0..TOTAL-1) dengan RESUME/checkpoint.
// Merender frame berurutan dalam SATU sesi, urutan tetap (aturan
// determinisme Fase A). Menangkap layout ringkas per frame (issues saja)
// + PAGE/ERR. Progress ditulis berkala ke progress.json.
//
// RESUME (baru di Fase 0): frame yang JPG-nya sudah ada di outdir
// (non-kosong) DILEWATI — crash di tengah jalan tidak lagi berarti ulang
// dari awal. report.json yang sudah ada dimuat dan dilanjutkan, jadi
// catatan per-frame tidak hilang. Jalankan ulang perintah yang sama
// untuk melanjutkan dari frame terakhir yang selesai.
//   - progress.json: { done, total, elapsed_s, finishedAt } — checkpoint.
//   - Jalankan ulang tanpa menghapus outdir untuk resume; hapus outdir
//     (atau frame tertentu) bila ingin render ulang frame itu.
//
// Pemakaian (dari folder proyek):
//   node tools/render-full.mjs <outdir> [total]
//   TOTAL default 2093 (pilot pesawat); isi argumen ke-2 untuk video lain.
//   WEB env var (default: ./web) menunjuk folder web yang di-serve.
// Estimasi pilot: ~2,3 dtk/frame x 2093 frame = ~80 menit.
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';

const [,, outdir, totalArg] = process.argv;
if (!outdir) { console.error('usage: node tools/render-full.mjs <outdir> [total]'); process.exit(2); }
const TOTAL = totalArg ? Number(totalArg) : 2093;
fs.mkdirSync(outdir, { recursive: true });
const root = process.env.WEB || path.resolve('web');
const srv = http.createServer((q, s) => {
  const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : 'text/html' });
  fs.createReadStream(p).pipe(s);
}).listen(0);
await new Promise((r) => srv.on('listening', r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
const logs = [];
pg.on('console', (m) => { logs.push('PAGE ' + m.text()); if (m.type() === 'error') console.log('PAGE-ERR', m.text()); });
pg.on('pageerror', (e) => { logs.push('ERR ' + e.message); console.log('ERR', e.message); });
await pg.goto(`http://localhost:${srv.address().port}/index.html`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) { console.log('page error'); process.exit(1); }
const fontsAtReady = await pg.evaluate(() => window.__fontsStatus || null);
console.log('FONTS_AT_READY', JSON.stringify(fontsAtReady));

// --- RESUME: muat report.json lama (bila ada) + lewati frame yang sudah ada.
const framePath = (f) => path.join(outdir, `f${String(f).padStart(4, '0')}.jpg`);
const frameDone = (f) => {
  try { return fs.statSync(framePath(f)).size > 0; } catch { return false; }
};
let report = { fontsAtReady, total: TOTAL, frames: [], logs, startedAt: new Date().toISOString() };
const reportPath = path.join(outdir, 'report.json');
try {
  const prev = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
  if (prev && prev.total === TOTAL && Array.isArray(prev.frames)) {
    report = prev;
    report.fontsAtReady = fontsAtReady;
    report.logs = (prev.logs || []).concat(logs);
    console.log(`resume: report.json lama dimuat (${prev.frames.length} entri frame)`);
  }
} catch { /* tidak ada report lama — mulai dari awal */ }
const recorded = new Set(report.frames.map((x) => x.frame));
const alreadyDone = [];
for (let f = 0; f < TOTAL; f++) if (frameDone(f)) alreadyDone.push(f);
console.log(`resume: ${alreadyDone.length}/${TOTAL} frame sudah ada di ${outdir} — dilewati`);
const renderOne = (f, q = 0.92) => pg.evaluate(([f, q]) => {
  window.renderFrame(f);
  return {
    jpg: document.getElementById('c').toDataURL('image/jpeg', q),
    layout: window.__layout || null,
  };
}, [f, q]);
const t0 = Date.now();
let done = alreadyDone.length;
const writeProgress = (finishedAt) => fs.writeFileSync(path.join(outdir, 'progress.json'),
  JSON.stringify({ done, total: TOTAL, elapsed_s: +((Date.now() - t0) / 1000).toFixed(0), finishedAt: finishedAt || null }));
for (let f = 0; f < TOTAL; f++) {
  if (frameDone(f)) continue; // RESUME: lewati frame yang sudah ada
  const tf = Date.now();
  try {
    const d = await renderOne(f);
    fs.writeFileSync(framePath(f), Buffer.from(d.jpg.split(',')[1], 'base64'));
    const lay = d.layout || {};
    const issues = (lay.issues || []).length + (((lay.inner || {}).issues || []).length);
    const entry = { frame: f, seconds: +((Date.now() - tf) / 1000).toFixed(2), shot: lay.shot || null, preset: lay.preset || null, issues };
    if (recorded.has(f)) report.frames[report.frames.findIndex((x) => x.frame === f)] = entry;
    else { report.frames.push(entry); recorded.add(f); }
    if (issues) console.log(`frame ${f}: ISSUES=${issues} ${JSON.stringify((lay.issues || []).concat((lay.inner || {}).issues || []))}`);
  } catch (e) {
    console.log(`frame ${f}: ERROR ${e.message}`);
    const entry = { frame: f, error: String(e.message) };
    if (recorded.has(f)) report.frames[report.frames.findIndex((x) => x.frame === f)] = entry;
    else { report.frames.push(entry); recorded.add(f); }
  }
  done++;
  if (done % 25 === 0) {
    const el = ((Date.now() - t0) / 1000).toFixed(0);
    console.log(`progress ${done}/${TOTAL} frames, ${el}s elapsed, avg ${(el / Math.max(done - alreadyDone.length, 1)).toFixed(2)} s/frame (sesi ini)`);
    writeProgress(null);
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  }
}
report.frames.sort((a, c) => a.frame - c.frame);
report.avgSecondsPerFrame = +((Date.now() - t0) / TOTAL / 1000).toFixed(2);
report.finishedAt = new Date().toISOString();
console.log(`done ${TOTAL} frames, ${report.avgSecondsPerFrame} s/frame`);
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
writeProgress(report.finishedAt);
await b.close(); srv.close();
