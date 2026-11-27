// Uji unit cast.js + validateLayout (Node).
// Pemakaian: npm test   (dari root repo) atau: node tests/test-cast.mjs
// Canvas 2D diganti stub (semua metode no-op; measureText mengembalikan
// lebar tetap) — yang diuji: geometri box, aturan zona, dan guard subtitle,
// bukan raster piksel (itu diuji lewat render nyata).
import { PALETTE, MASCOT_CAMEO } from '../engine/palette.js';
import { LAYOUT, CAMEO_DESIGN, validateLayout } from '../engine/type.js';
import {
  BENIH, PENANYA, ILMUWAN, PEDAGANG, EXPRESSIONS, POSES,
  makeCharacter, drawCharacter, placeCameo,
} from '../engine/cast.js';

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name} ${extra}`); }
};

// --- stub konteks 2D ---
function stubCtx() {
  const methods = ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'closePath',
    'fill', 'stroke', 'arc', 'ellipse', 'arcTo', 'quadraticCurveTo', 'bezierCurveTo',
    'fillRect', 'strokeRect', 'fillText', 'clip', 'translate', 'rotate', 'scale',
    'setLineDash', 'clearRect', 'rect'];
  const g = { canvas: { width: 1200, height: 2000 } };
  for (const m of methods) g[m] = () => {};
  g.measureText = () => ({ width: 50 });
  g.createLinearGradient = () => ({ addColorStop: () => {} });
  return g;
}
const g = stubCtx();
const warnings = [];
const origWarn = console.warn;
console.warn = (...a) => { warnings.push(a.join(' ')); };

// 1) Preset factory: 4 karakter berbeda dari factory yang sama.
check('preset BENIH body tetes + sprout', BENIH.spec.body === 'tetes' && BENIH.spec.sprout === true);
check('preset BENIH warna sage', BENIH.spec.bodyColor === PALETTE.sage);
check('preset PENANYA != ILMUWAN (body/warna/aksesori)',
  PENANYA.spec.bodyColor !== ILMUWAN.spec.bodyColor && ILMUWAN.spec.accessory === 'kacamata');
check('preset PEDAGANG topi + koin', PEDAGANG.spec.hair === 'topi' && PEDAGANG.spec.prop === 'koin');
check('makeCharacter kustom', makeCharacter({ kind: 'x', bodyColor: '#ff0000' }).spec.bodyColor === '#ff0000');

// 2) drawCharacter: semua ekspresi (6) + semua pose (4) + 3 view
//    mengembalikan box di dalam bounds, tanpa warning subtitle.
for (const e of EXPRESSIONS) {
  warnings.length = 0;
  const b = drawCharacter(g, BENIH.spec, { x: 100, y: 100, w: 120, h: 150, expression: e, f: 10, progress: 1 });
  check(`Benih ekspresi ${e}: box dalam bounds`, b.x0 === 100 && b.y0 === 100 && b.x1 === 220 && b.y1 === 250);
  check(`Benih ekspresi ${e}: tanpa warning subtitle`, warnings.length === 0);
}
for (const p of POSES) {
  warnings.length = 0;
  const b = drawCharacter(g, PENANYA.spec, { x: 50, y: 50, w: 110, h: 140, pose: p, f: 20, progress: 1 });
  check(`Penanya pose ${p}: box dalam bounds`, b.x1 - b.x0 === 110 && b.y1 - b.y0 === 140);
  check(`Penanya pose ${p}: tanpa warning subtitle`, warnings.length === 0);
}
for (const v of ['depan', 'samping', 'tiga-perempat']) {
  const b = drawCharacter(g, BENIH.spec, { x: 0, y: 0, w: 100, h: 140, view: v, f: 0 });
  check(`Benih view ${v}: box ok`, b.x0 === 0 && b.y1 === 140);
}
// Determinisme: frame sama -> box sama; progress 0 -> alpha/scale sama (box tetap).
const b1 = drawCharacter(g, BENIH.spec, { x: 10, y: 10, w: 100, h: 140, f: 33, progress: 0.5 });
const b2 = drawCharacter(g, BENIH.spec, { x: 10, y: 10, w: 100, h: 140, f: 33, progress: 0.5 });
check('deterministik: f sama -> box sama', JSON.stringify(b1) === JSON.stringify(b2));

// 3) placeCameo: box di dalam zona cameo, tidak sentuh subtitle.
warnings.length = 0;
const cb = placeCameo(g, { character: BENIH, f: 5, progress: 1 });
check('placeCameo box di dalam CAMEO_DESIGN',
  cb.x0 >= CAMEO_DESIGN.x0 - 0.5 && cb.y0 >= CAMEO_DESIGN.y0 - 0.5
  && cb.x1 <= CAMEO_DESIGN.x1 + 0.5 && cb.y1 <= CAMEO_DESIGN.y1 + 0.5,
  JSON.stringify(cb));
check('placeCameo tidak sentuh subtitle',
  !(cb.y0 < LAYOUT.subtitle.y1 && cb.y1 > LAYOUT.subtitle.y0));
check('placeCameo tanpa warning', warnings.length === 0);
check('placeCameo tinggi <= 15% frame (desain)',
  (cb.y1 - cb.y0) * 1.799 <= 1920 * 0.15 + 1);

// 4) NEGATIF: Benih dipaksa ke zona subtitle HARUS ditandai validateLayout.
const forced = { name: 'cameo-benih', x0: 450, y0: 850, x1: 570, y1: 950 };
const neg = validateLayout([forced]);
check('NEGATIF: box di zona subtitle ditandai', !neg.ok && neg.issues.some((i) => i.includes('subtitle')),
  JSON.stringify(neg.issues));
// NEGATIF: box masuk zona cameo + reserveCameo HARUS ditandai; tanpa reserve lolos.
const inCameo = { name: 'konten', x0: 460, y0: 700, x1: 560, y1: 800 };
const neg2 = validateLayout([inCameo], { reserveCameo: true });
check('NEGATIF: box masuk zona cameo + reserve ditandai',
  !neg2.ok && neg2.issues.some((i) => i.includes('cameo')), JSON.stringify(neg2.issues));
const neg3 = validateLayout([inCameo]);
check('tanpa reserveCameo, box yang sama lolos', neg3.ok);
// NEGATIF: dua box tumpang tindih ditandai.
const ov = validateLayout([
  { name: 'a', x0: 10, y0: 10, x1: 100, y1: 100 },
  { name: 'b', x0: 50, y0: 50, x1: 150, y1: 150 },
]);
check('NEGATIF: tumpang tindih ditandai', !ov.ok && ov.issues.some((i) => i.includes('tumpang tindih')));
// NEGATIF: placeCameo dengan zona yang menabrak subtitle -> dipangkas + warning.
warnings.length = 0;
const badZone = { x0: 800, y0: 1500, x1: 1040, y1: 1800 };
const cb2 = placeCameo(g, { character: BENIH, zone: badZone, f: 0 });
check('NEGATIF: zona cameo menabrak subtitle dipangkas',
  cb2.y1 <= LAYOUT.subtitle.y0 - 4 + 0.5, JSON.stringify(cb2));
check('NEGATIF: pemangkasan memberi warning', warnings.length > 0);
// NEGATIF: drawCharacter yang bounds-nya masuk subtitle -> warning + clip.
warnings.length = 0;
drawCharacter(g, BENIH.spec, { x: 100, y: 850, w: 120, h: 150, f: 0 });
check('NEGATIF: karakter masuk zona subtitle memberi warning', warnings.length > 0);

console.warn = origWarn;
console.log(`\n${pass} lolos, ${fail} gagal`);
process.exit(fail ? 1 : 0);
