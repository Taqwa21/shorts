// Uji unit engine/shot-motion.js (Tahap 3 pass 2, §5) — node saja.
// Bukti: signature kamera berbeda-beda, transisi wipe/flash/cut,
// underline tumbuh, dolly sama persis dengan rumus Tahap 2.
// Pemakaian: npm test   (dari root repo) atau: node tests/test-motion.mjs
import { cameraFor, transitionOffset, underlineProgress, describeMotion } from '../engine/shot-motion.js';

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.log(`  GAGAL ${name} ${extra}`); }
};
const S = (motion) => ({ id: 'uji', a: 100, b: 129, motion });

console.log('== kamera ==');
const d0 = cameraFor(S(), 100), d1 = cameraFor(S(), 129);
check('dolly awal z=9,5', d0.pos[2] === 9.5, `z=${d0.pos[2]}`);
check('dolly akhir z=9,3', Math.abs(d1.pos[2] - 9.3) < 1e-9, `z=${d1.pos[2]}`);
check('dolly look tetap [0,3.278,0]', d0.look[0] === 0 && d0.look[1] === 3.278);
const p1 = cameraFor(S({ camera: 'push' }), 129);
// KALIBRASI Fase 1-E (smoke demo f0119): amplitudo lama (z 8,8 / fov 38)
// memotong header + membelah Benih di tepi kanan — dikalibrasi ke z 9,2 / fov 39.
check('push lebih dekat dari dolly (z 9,2 < 9,3)', p1.pos[2] === 9.2, `z=${p1.pos[2]}`);
check('push fov mengecil (39 < 40)', p1.fov === 39, `fov=${p1.fov}`);
check('push look turun ke area diagram', p1.look[1] < 3.278, `lookY=${p1.look[1]}`);
const pan0 = cameraFor(S({ camera: 'pan' }), 100), pan1 = cameraFor(S({ camera: 'pan' }), 129);
check('pan look TETAP di tengah kartu (tidak memotong judul)',
  pan0.look[0] === 0 && pan1.look[0] === 0, `look.x=${pan0.look[0]}..${pan1.look[0]}`);
check('pan kamera bergeser lateral x -0,3 -> +0,3 (parallax latar)',
  pan0.pos[0] === -0.3 && Math.abs(pan1.pos[0] - 0.3) < 1e-9, `x=${pan0.pos[0]}..${pan1.pos[0]}`);
check('pan z tetap 9,4', pan0.pos[2] === 9.4 && pan1.pos[2] === 9.4);
const set0 = cameraFor(S({ camera: 'settle' }), 100), set1 = cameraFor(S({ camera: 'settle' }), 129);
check('settle hampir diam (z 9,5 -> 9,45)', set0.pos[2] === 9.5 && set1.pos[2] === 9.45);
check('kamera tak dikenal -> dolly', cameraFor(S({ camera: 'ngawur' }), 100).pos[2] === 9.5);

console.log('== transisi ==');
const w0 = transitionOffset(S({ transition: 'wipe' }), 100);
const w3 = transitionOffset(S({ transition: 'wipe' }), 103);
const w6 = transitionOffset(S({ transition: 'wipe' }), 106);
check('wipe TIDAK menggeser kartu (x selalu 0 — reveal, bukan slide)',
  w0.x === 0 && w3.x === 0 && w6.x === 0, `x=${w0.x}/${w3.x}/${w6.x}`);
check('wipe awal sudah ada selipan kartu (bukan kosong penuh)',
  w0.wipeProgress > 0 && w0.wipeProgress < 0.2, `wp=${w0.wipeProgress}`);
check('wipe tengah reveal setengah jalan', w3.wipeProgress > 0 && w3.wipeProgress < 1, `wp=${w3.wipeProgress}`);
check('wipe selesai wipeProgress=1', w6.wipeProgress === 1, `wp=${w6.wipeProgress}`);
check('wipe sudah penuh di frame a+5', transitionOffset(S({ transition: 'wipe' }), 105).wipeProgress === 1);
const f0 = transitionOffset(S({ transition: 'flash' }), 100);
const f2 = transitionOffset(S({ transition: 'flash' }), 102);
const f4 = transitionOffset(S({ transition: 'flash' }), 104);
check('flash awal 1 (putih penuh)', f0.flash === 1, `flash=${f0.flash}`);
check('flash memudar', f2.flash === 0.5, `flash=${f2.flash}`);
check('flash habis di frame ke-4', f4.flash === 0, `flash=${f4.flash}`);
check('cut tidak memberi offset', JSON.stringify(transitionOffset(S({ transition: 'cut' }), 100)) === '{"type":"cut"}');
check('tanpa motion -> cut', transitionOffset(S(), 100).type === 'cut');

console.log('== underline + signature ==');
check('underline 0 sebelum frame a+8', underlineProgress(S({ emphasis: 'underline' }), 107) === 0);
check('underline 1 di frame a+20', underlineProgress(S({ emphasis: 'underline' }), 120) === 1);
const mid = underlineProgress(S({ emphasis: 'underline' }), 114);
check('underline tumbuh di tengah (0..1)', mid > 0 && mid < 1, `p=${mid.toFixed(3)}`);
check('signature mendeskripsikan shot',
  describeMotion({ a: 0, b: 29, motion: { camera: 'push', transition: 'wipe' } }) === 'push+wipe+-+fixed-30f');
check('signature audio-driven',
  describeMotion({ a: 0, b: 59, motion: { camera: 'dolly', transition: 'cut' }, audio: { totalFrames: 60 } }) === 'dolly+cut+-+audio-driven');

console.log(`\n${pass} lolos, ${fail} gagal`);
process.exit(fail ? 1 : 0);
