// Driver verifikasi model POC 2 — render statis konfigurasi B2/B3/B4.
//
// Memakai mode ?static=1 di web/main.js (tanpa ambient/timeline) untuk
// memeriksa perbaikan model kanonis secara visual, 1 frame per konfigurasi:
//   b2-34-senang      3/4 + senang     (B2: pipi jauh tidak melayang)
//   b2-34-penasaran   3/4 + penasaran  (B2, ekspresi kedua)
//   b4-depan-berpikir depan + berpikir (B4: droop 28° + alis asimetris kuat)
//   b4-depan-penasaran depan + penasaran (B4: pembanding berpikir)
//   b4-depan-menjelaskan depan + menjelaskan (B4: mulut besar + lidah)
//   b3-depan-menunjuk depan + senang + menunjuk (B3: lengan menempel bahu)
//   b3-depan-melayang depan + senang + melayang (B3: kedua lengan)
//   base-depan-senang-berdiri (kontrol: tidak ada regresi pose dasar)
//
// Pemakaian (dari folder proyek):
//   node example/poc2-shot/verify-model.mjs [variant] <outdir>
//   variant default frugal (cepat; ink hanya bila perlu cek outline).
// RESUME: JPG yang sudah ada dilewati.
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const CONFIGS = [
  { id: 'b2-34-senang', view: 'tiga-perempat', expression: 'senang', pose: 'berdiri' },
  { id: 'b2-34-penasaran', view: 'tiga-perempat', expression: 'penasaran', pose: 'berdiri' },
  { id: 'b4-depan-berpikir', view: 'depan', expression: 'berpikir', pose: 'berdiri' },
  { id: 'b4-depan-penasaran', view: 'depan', expression: 'penasaran', pose: 'berdiri' },
  { id: 'b4-depan-menjelaskan', view: 'depan', expression: 'menjelaskan', pose: 'berdiri' },
  { id: 'b3-depan-menunjuk', view: 'depan', expression: 'senang', pose: 'menunjuk' },
  { id: 'b3-depan-melayang', view: 'depan', expression: 'senang', pose: 'melayang' },
  { id: 'base-depan-senang-berdiri', view: 'depan', expression: 'senang', pose: 'berdiri' },
];

const [,, variantArg, outdir] = process.argv;
const variant = variantArg === 'ink' ? 'ink' : 'frugal';
if (!outdir) {
  console.error('usage: node verify-model.mjs [variant] <outdir>');
  process.exit(2);
}
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '../..');
fs.mkdirSync(outdir, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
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

for (const cfg of CONFIGS) {
  const out = path.join(outdir, `${cfg.id}.jpg`);
  if (fs.existsSync(out) && fs.statSync(out).size > 0) { console.log(`lewati ${cfg.id} (sudah ada)`); continue; }
  const url = `http://localhost:${srv.address().port}/example/poc2-shot/web/index.html?variant=${variant}&static=1&view=${cfg.view}&expression=${cfg.expression}&pose=${cfg.pose}`;
  await pg.goto(url);
  await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
  if (await pg.evaluate(() => window.err)) { console.log(`${cfg.id}: PAGE ERROR`); continue; }
  const jpg = await pg.evaluate(() => {
    window.renderFrame(0);
    return document.getElementById('c').toDataURL('image/jpeg', 0.92);
  });
  fs.writeFileSync(out, Buffer.from(jpg.split(',')[1], 'base64'));
  console.log(`render ${cfg.id}`);
}
console.log('logs:', logs.length ? logs.join(' | ') : '(bersih)');
await b.close(); srv.close();
