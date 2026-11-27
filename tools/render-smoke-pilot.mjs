// Driver smoke test pilot pesawat (2 frame per shot: awal + akhir).
// Merender 12 frame batas shot pilot, menangkap per frame:
//   window.__fontsStatus, window.__layout (boxes + issues + cameo + inner),
//   console PAGE/ERR.
// Frame dari plan.json pilot (2093 frame): shot 1 f0-343, shot 2 f344-625,
// shot 3 f626-1038, shot 4 f1039-1342, shot 5 f1343-1800, shot 6 f1801-2092.
// Pemakaian: node tools/render-smoke-pilot.mjs <outdir>  (dari folder proyek)
//   WEB env var (default: ./web) menunjuk folder web yang di-serve.
// Masuk repo di Fase 0 (konsolidasi drive-pilot-smoke2.mjs pilot).
// Untuk smoke story lain, pakai tools/render.mjs dengan daftar frame.
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';

const [,, outdir] = process.argv;
if (!outdir) { console.error('usage: node tools/render-smoke-pilot.mjs <outdir>'); process.exit(2); }
const FRAMES = [0, 343, 344, 625, 626, 1038, 1039, 1342, 1343, 1800, 1801, 2092];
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
pg.on('console', (m) => { logs.push('PAGE ' + m.text()); console.log('PAGE', m.text()); });
pg.on('pageerror', (e) => { logs.push('ERR ' + e.message); console.log('ERR', e.message); });
await pg.goto(`http://localhost:${srv.address().port}/index.html`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) { console.log('page error'); process.exit(1); }
const fontsAtReady = await pg.evaluate(() => window.__fontsStatus || null);
console.log('FONTS_AT_READY', JSON.stringify(fontsAtReady));
const report = { fontsAtReady, frames: [], logs };
const renderOne = (f, q = 0.96) => pg.evaluate(([f, q]) => {
  window.renderFrame(f);
  return {
    jpg: document.getElementById('c').toDataURL('image/jpeg', q),
    fonts: window.__fontsStatus || null,
    layout: window.__layout || null,
  };
}, [f, q]);
const saveJpg = (name, dataUrl) => fs.writeFileSync(
  path.join(outdir, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
const t0 = Date.now();
for (const f of FRAMES) {
  const tf = Date.now();
  const d = await renderOne(f);
  saveJpg(`f${String(f).padStart(4, '0')}.jpg`, d.jpg);
  const secs = (Date.now() - tf) / 1000;
  const lay = d.layout || {};
  report.frames.push({ frame: f, seconds: +secs.toFixed(2), fonts: d.fonts, layout: d.layout });
  console.log(`frame ${f}: ${secs.toFixed(2)}s shot=${lay.shot || '?'} preset=${lay.preset || '?'} issues=${(lay.issues || []).length} innerIssues=${((lay.inner || {}).issues || []).length} cameo=${lay.cameo ? JSON.stringify(lay.cameo) : '-'}`);
  if ((lay.issues || []).length) console.log('  ISSUES: ' + lay.issues.join(' | '));
  if (((lay.inner || {}).issues || []).length) console.log('  INNER: ' + lay.inner.issues.join(' | '));
}
report.avgSecondsPerFrame = +((Date.now() - t0) / FRAMES.length / 1000).toFixed(2);
console.log(`done ${FRAMES.length} frames, ${report.avgSecondsPerFrame} s/frame`);
fs.writeFileSync(path.join(outdir, 'report.json'), JSON.stringify(report, null, 2));
await b.close(); srv.close();
