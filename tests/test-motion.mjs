// Uji unit engine/shot-motion.js (Tahap 3 pass 2, §5) — node saja.
// Bukti: signature kamera berbeda-beda, transisi wipe/flash/cut,
// underline tumbuh, dolly sama persis dengan rumus Tahap 2.
// Pemakaian: npm test   (dari root repo) atau: node tests/test-motion.mjs
import { cameraFor, transitionOffset, underlineProgress, describeMotion, dofFor, expandFooterAlpha, maskFooter } from '../engine/shot-motion.js';
import { M, bezier, squashStretch, stagger, overlapPhases, trail, springAt, parallaxFactor, layerDrift, wordStagger } from '../engine/motion.js';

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

console.log('== FASE 3: primitif animasi (master prompt §6) ==');
// Kurva standar cubic-bezier(0.22,1,0.36,1) — nilai acuan dihitung
// independen (Python, implementasi terpisah): 0.1->0.4011, 0.25->0.7649,
// 0.5->0.9614, 0.75->0.9969, 0.9->0.9998.
const std = M.standard;
check('bezier standar ujung 0 dan 1', std(0) === 0 && std(1) === 1);
check('bezier standar 0.25 -> ~0.765', Math.abs(std(0.25) - 0.7649) < 0.002, `v=${std(0.25).toFixed(4)}`);
check('bezier standar 0.5 -> ~0.961', Math.abs(std(0.5) - 0.9614) < 0.002, `v=${std(0.5).toFixed(4)}`);
check('bezier standar 0.9 -> ~1.000', Math.abs(std(0.9) - 0.9998) < 0.002, `v=${std(0.9).toFixed(4)}`);
check('bezier standar monoton naik',
  [0.1, 0.3, 0.5, 0.7, 0.9].every((v, i, a) => i === 0 || std(a[i - 1]) < std(v)));
check('bezier kustom linear (0,0,1,1) = identitas',
  Math.abs(bezier(0, 0, 1, 1)(0.37) - 0.37) < 1e-4);
check('bezier deterministik (panggil 2x sama)',
  std(0.42) === std(0.42));
check('easeInOut ujung + tengah 0.5', M.easeInOut(0) === 0 && M.easeInOut(1) === 1 && M.easeInOut(0.5) === 0.5);
check('easeInOut lebih lambat dari linear di awal', M.easeInOut(0.25) < 0.25, `v=${M.easeInOut(0.25).toFixed(3)}`);
check('easeInOut simetris', Math.abs(M.easeInOut(0.25) - (1 - M.easeInOut(0.75))) < 1e-9);
// Squash & stretch: volume terjaga, kembali ke (1,1) di ujung.
const sq0 = squashStretch(0), sqM = squashStretch(0.5), sq1 = squashStretch(1);
check('squash ujung (1,1)', sq0.sx === 1 && sq0.sy === 1 && sq1.sx === 1 && sq1.sy === 1);
check('squash menjaga volume (sx*sy=1)', Math.abs(sqM.sx * sqM.sy - 1) < 1e-9, `sx*sy=${(sqM.sx * sqM.sy).toFixed(6)}`);
check('squash tengah melebar + memendek', sqM.sx > 1 && sqM.sy < 1, `sx=${sqM.sx.toFixed(2)} sy=${sqM.sy.toFixed(2)}`);
check('stretch (amt negatif) meninggi', squashStretch(0.5, -0.25).sy > 1);
// Stagger: jendela berurutan, elemen terakhir selesai di t=1, tidak
// ada yang muncul bersamaan.
check('stagger elemen pertama mulai di 0', stagger(0, 3, 0) === 0 && stagger(0, 3, 0.01) > 0);
check('stagger elemen terakhir selesai di 1', stagger(2, 3, 1) === 1 && stagger(2, 3, 0.99) < 1);
check('stagger elemen tengah mulai belakangan', stagger(1, 3, 0.2) === 0 && stagger(0, 3, 0.2) > 0, `p1=${stagger(1, 3, 0.2)} p0=${stagger(0, 3, 0.2).toFixed(2)}`);
check('stagger tanpa overlap: elemen 2 mulai saat elemen 1 selesai',
  stagger(1, 2, 0.5, { window: 0.5, overlap: 0 }) === 0 && stagger(0, 2, 0.5, { window: 0.5, overlap: 0 }) === 1);
check('stagger 1 elemen = progres langsung', stagger(0, 1, 0.4) === 0.8);
// Motion overlap: fase B mulai sebelum A selesai.
const [oA, oB] = overlapPhases(0.5);
check('overlap: A berjalan, B sudah mulai di tengah', oA > 0 && oA < 1 && oB > 0 && oB < 1, `A=${oA.toFixed(2)} B=${oB.toFixed(2)}`);
check('overlap: A selesai sebelum B', overlapPhases(0.7)[0] === 1 && overlapPhases(0.7)[1] < 1);
check('overlap: keduanya selesai di t=1', overlapPhases(1)[0] === 1 && overlapPhases(1)[1] === 1);
// Trail / spring frame-based / layered.
check('trail tertunda lalu menyusul', trail(0.1) === 0 && trail(1) === 1 && trail(0.5) < 0.5, `v=${trail(0.5).toFixed(2)}`);
check('springAt 0 di frame awal', springAt(10, 10) === 0);
check('springAt overshoot lalu settle ke ~1', springAt(10, 10, { freq: 3, damp: 5 }) < springAt(16, 10) && Math.abs(springAt(300, 10) - 1) < 1e-6, `v16=${springAt(16, 10).toFixed(2)} v300=${springAt(300, 10).toFixed(4)}`);
check('springAt deterministik per frame', springAt(42, 10) === springAt(42, 10));
check('parallaxFactor latar < depan', parallaxFactor(0) < parallaxFactor(1) && parallaxFactor(0) > 0);
check('layerDrift 0 di f=0 seed default', layerDrift(0, 1, 6, 0) === 0);
check('layerDrift latar bergerak lebih kecil dari depan',
  Math.abs(layerDrift(10, 0)) < Math.abs(layerDrift(10, 1)));
// Kinetic typography: jendela kata sama dengan drawKinetic.
const kw0 = wordStagger(0, 3, 0), kw1 = wordStagger(1, 3, 0.2), kw2 = wordStagger(2, 3, 0.45);
check('kinetic kata 1 mulai di p=0', kw0.t === 0 && kw0.scale < 0.01);
check('kinetic kata 2 belum muncul di p=0.2', Math.abs(kw1.t) < 1e-9, `t=${kw1.t}`);
check('kinetic kata 3 muncul di p=0.45', kw2.t > 0 && kw2.t < 1, `t=${kw2.t.toFixed(2)}`);
check('kinetic overshoot (scale > 1 di tengah)', wordStagger(0, 3, 0.15).scale > 1, `scale=${wordStagger(0, 3, 0.15).scale.toFixed(2)}`);
check('kinetic selesai scale 1 alpha 1 rise 0',
  wordStagger(0, 3, 1).scale === 1 && wordStagger(0, 3, 1).alpha === 1 && wordStagger(0, 3, 1).rise === 0);

console.log('== FASE 3: kamera baru (master prompt §6.1) ==');
const z0 = cameraFor(S({ camera: 'zoom' }), 100), z1 = cameraFor(S({ camera: 'zoom' }), 129);
check('zoom fov mengecil 40 -> 38,5', z0.fov === 40 && z1.fov === 38.5, `fov=${z0.fov}..${z1.fov}`);
check('zoom posisi/look TETAP (zoom optik murni)', z0.pos[2] === 9.5 && z1.pos[2] === 9.5 && z0.look[0] === 0 && z1.look[0] === 0);
check('zoom fov akhir aman (lebar desain terlihat ~576 px, cameo x1=578 aman)',
  z1.fov >= 38.5);
const fc0 = cameraFor(S({ camera: 'focus' }), 100), fc1 = cameraFor(S({ camera: 'focus' }), 129);
check('focus kamera hampir diam (settle-like)', fc0.pos[2] === 9.5 && Math.abs(fc1.pos[2] - 9.45) < 1e-9);
check('dofFor non-focus = DoF mati (sama seperti sebelumnya)',
  JSON.stringify(dofFor(S({ camera: 'dolly' }), 115)) === '{"focus":9,"cinf":0}');
const dMid = dofFor(S({ camera: 'focus' }), 115);
check('dofFor focus: cinf naik di tengah shot', dMid.cinf > 0 && dMid.cinf <= 10 && dMid.focus === 9.5, `cinf=${dMid.cinf.toFixed(2)}`);
check('dofFor focus: cinf 0 di awal + akhir shot',
  dofFor(S({ camera: 'focus' }), 100).cinf === 0 && dofFor(S({ camera: 'focus' }), 129).cinf === 0);
check('dofFor focus: cinf maks 10 di tengah', dofFor(S({ camera: 'focus' }), 115).cinf === 10);

console.log('== FASE 3: perbaikan footer expand ==');
const ex = S({ transition: 'expand' });
check('expandFooterAlpha 0 selama entrance', expandFooterAlpha(ex, 100) === 0 && expandFooterAlpha(ex, 111) === 0);
check('expandFooterAlpha fade-in setelah entrance', expandFooterAlpha(ex, 112) === 0 && expandFooterAlpha(ex, 115) === 0.5 && expandFooterAlpha(ex, 118) === 1);
check('expandFooterAlpha 1 untuk non-expand', expandFooterAlpha(S({ transition: 'wipe' }), 103) === 1);
// maskFooter: tidak melakukan apa-apa bila alpha 1 / tanpa kotak footer.
let masked = false;
const fakePen = { g: { save() {}, restore() {}, fillRect() { masked = true; }, set globalAlpha(v) {}, set fillStyle(v) {} } };
maskFooter(fakePen, { boxes: [{ name: 'footer', x0: 244, y0: 978, x1: 356, y1: 996 }] }, 1, '#E9E4D8');
check('maskFooter diam bila alpha=1', masked === false);
maskFooter(fakePen, { boxes: [] }, 0, '#E9E4D8');
check('maskFooter diam bila kotak footer tidak ada', masked === false);
maskFooter(fakePen, { boxes: [{ name: 'footer', x0: 244, y0: 978, x1: 356, y1: 996 }] }, 0, '#E9E4D8');
check('maskFooter mengecat bila alpha=0 + kotak ada', masked === true);

console.log(`\n${pass} lolos, ${fail} gagal`);
process.exit(fail ? 1 : 0);
