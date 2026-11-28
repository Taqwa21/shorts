// Uji unit gestures.js (Node, tanpa DOM/render).
// Pemakaian: npm test   (dari root repo) atau: node tests/test-gestures.mjs
// THREE diambil dari salinan vendor r160 yang sama dengan browser
// (example/poc2-shot/web/lib/three.module.js) — tanpa install npm.
import * as THREE from '../example/poc2-shot/web/lib/three.module.js';
import { buildBenih, setExpression, setPose, setView, setArmAngle } from '../engine/benih3d.js';
import {
  GESTURE_TYPES, worldToScreen, shoulderWorld, fingertipWorld,
  solvePointAim, validateAim, applyGesture, GestureDebug,
} from '../engine/gestures.js';

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name} ${extra}`); }
};
const near = (a, b, eps) => Math.abs(a - b) <= eps;

// --- fixture: kamera + Benih seperti shot POC 2 (view depan) ---
function fixture(view = 'depan') {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.08, 1500);
  camera.position.set(0, 2.4, 9.5);
  camera.lookAt(0, 1.55, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const benih = buildBenih(THREE, { bodyH: 1.4, view, expression: 'menjelaskan', pose: 'berdiri' });
  scene.add(benih);
  scene.updateMatrixWorld(true);
  return { scene, camera, benih };
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// --- 1. worldToScreen: tengah frame + kanan-atas ---
{
  const { camera } = fixture();
  const c = worldToScreen(THREE, camera, V3(0, 1.55, 0));
  check('worldToScreen: titik bidik di tengah frame', near(c.x, 540, 2) && near(c.y, 960, 2), JSON.stringify(c));
  const r = worldToScreen(THREE, camera, V3(1.6, 3.4, 0));
  check('worldToScreen: target kanan-atas di kuadran kanan-atas', r.x > 540 && r.y < 960, JSON.stringify(r));
  const l = worldToScreen(THREE, camera, V3(-1.6, 3.4, 0));
  check('worldToScreen: target kiri-atas di kuadran kiri-atas', l.x < 540 && l.y < 960, JSON.stringify(l));
}

// --- 2. Solver: 3 arah, view depan ---
for (const [nama, target, side] of [
  ['kanan-atas', V3(1.6, 3.4, 0), 'R'],
  ['kiri-atas', V3(-1.6, 3.4, 0), 'L'],
  ['tengah-atas', V3(0, 3.6, 0), 'R'],
]) {
  const { camera, benih } = fixture();
  const s = solvePointAim(THREE, benih, camera, target, { side });
  check(`solve ${nama}: ok`, s.ok, JSON.stringify(s));
  check(`solve ${nama}: error sudut < 0,5 derajat`, s.ok && s.errorDeg < 0.5, `errorDeg=${s.errorDeg}`);
  const v = validateAim(THREE, benih, camera, target, { side, angle: s.angle });
  check(`validate ${nama}: error sudut < 0,5 derajat`, v.ok && v.errorDeg < 0.5, `errorDeg=${v.errorDeg}`);
  check(`validate ${nama}: error piksel < 3 px`, v.ok && v.errorPx < 3, `errorPx=${v.errorPx}`);
  check(`validate ${nama}: target di depan arah jari (along > 0)`, v.ok && v.errorPxAlong > 0, `along=${v.errorPxAlong}`);
}

// --- 3. Solver: view tiga-perempat (konfigurasi POC 3 S2/S4 yang dulu terbalik) ---
{
  const { camera, benih } = fixture('tiga-perempat');
  const target = V3(1.6, 3.4, 0);
  const s = solvePointAim(THREE, benih, camera, target, { side: 'R' });
  const v = validateAim(THREE, benih, camera, target, { side: 'R', angle: s.angle });
  check('solve 3/4 kanan-atas: ok', s.ok, JSON.stringify(s));
  check('validate 3/4 kanan-atas: error sudut < 1 derajat', v.ok && v.errorDeg < 1, `errorDeg=${v.errorDeg}`);
  check('validate 3/4 kanan-atas: error piksel < 5 px', v.ok && v.errorPx < 5, `errorPx=${v.errorPx}`);
  // Sudut hasil solver HARUS berbeda dari -1,05 rad lama (yang terbalik):
  // lengan kanan di 3/4 mengarah kanan-atas = sudut negatif kecil, bukan -1,05.
  check('solve 3/4: sudut bukan -1,05 rad lama', Math.abs(s.angle - (-1.05)) > 0.2, `angle=${s.angle}`);
}

// --- 4. Solver deterministik ---
{
  const { camera, benih } = fixture();
  const t = V3(1.6, 3.4, 0);
  const a = solvePointAim(THREE, benih, camera, t, { side: 'R' }).angle;
  const b = solvePointAim(THREE, benih, camera, t, { side: 'R' }).angle;
  check('solve deterministik (dua kali = sudut sama)', a === b, `${a} vs ${b}`);
}

// --- 5. Solver negatif: target di belakang kamera ---
{
  const { camera, benih } = fixture();
  const s = solvePointAim(THREE, benih, camera, V3(0, 2, 20), { side: 'R' });
  check('NEGATIF: target di belakang kamera -> ok=false', s.ok === false, JSON.stringify(s));
}

// --- 6. applyGesture: 3 jenis gestur ---
{
  const { camera, benih } = fixture();
  const t = V3(1.6, 3.4, 0);
  const r1 = applyGesture(THREE, benih, camera, { type: 'point', target: t, side: 'R' });
  check('point: ok + error < 0,5 derajat', r1.ok && r1.errorDeg < 0.5, JSON.stringify(r1));
  check('point: lengan kanan terangkat (sudut != -0,5 dasar)', Math.abs(r1.angle - (-0.5)) > 0.05, `angle=${r1.angle}`);
  const r2 = applyGesture(THREE, benih, camera, { type: 'open-palm', target: t, side: 'R' });
  check('open-palm: ok + error < 0,5 derajat', r2.ok && r2.errorDeg < 0.5, JSON.stringify(r2));
  // Lengan kiri ikut terangkat di open-palm (bukan 0,5 dasar).
  const armL = benih.userData.parts.armL;
  check('open-palm: lengan kiri ikut terangkat', Math.abs(armL.rotation.z - 0.5) > 0.2, `rotZ=${armL.rotation.z}`);
  const r3 = applyGesture(THREE, benih, camera, { type: 'look-at', target: V3(-1.6, 3.4, 0), side: 'L' });
  check('look-at: ok, lengan santai', r3.ok && r3.angle === null, JSON.stringify(r3));
  check('look-at: yaw grup mengarah ke target kiri (negatif)', benih.rotation.y < -0.05, `yaw=${benih.rotation.y}`);
  check('look-at: lengan kembali ke dasar', near(benih.userData.parts.armR.rotation.z, -0.5, 1e-9));
}
check('GESTURE_TYPES berisi 3 jenis', GESTURE_TYPES.length === 3
  && GESTURE_TYPES.includes('point') && GESTURE_TYPES.includes('open-palm')
  && GESTURE_TYPES.includes('look-at'));

// --- 7. applyGesture negatif ---
{
  const { camera, benih } = fixture();
  let threw = false;
  try { applyGesture(THREE, benih, camera, { type: 'menunjuk', target: V3(1, 2, 0) }); } catch { threw = true; }
  check('NEGATIF: gestur tak dikenal melempar', threw);
  threw = false;
  try { applyGesture(THREE, benih, camera, { type: 'point' }); } catch { threw = true; }
  check('NEGATIF: tanpa target melempar', threw);
}

// --- 8. GestureDebug: default MATI, show/hide, ndSkip ---
{
  const { scene, camera, benih } = fixture();
  const dbg = new GestureDebug(THREE, scene);
  check('debug default SEMBUNYI', dbg.visible === false);
  const f = fingertipWorld(THREE, benih, 'R');
  dbg.show(f, V3(1.6, 3.4, 0));
  check('debug show() -> tampil', dbg.visible === true);
  check('debug line + marker ndSkip (tidak cemari pass ink)', dbg.line.userData.ndSkip === true && dbg.marker.userData.ndSkip === true);
  dbg.hide();
  check('debug hide() -> sembunyi lagi', dbg.visible === false);
  // show() dengan titik sama -> sembunyi (tidak ada garis nol).
  dbg.show(f, f);
  check('debug show() titik sama -> tetap sembunyi', dbg.visible === false);
}

// --- 9. API model kanonis tetap utuh (regresi benih3d.js) ---
{
  const { benih } = fixture();
  check('benih3d: buildBenih + parts lengkap', !!benih.userData.parts.armR && !!benih.userData.parts.eyeL);
  setExpression(benih, 'senang');
  check('benih3d: setExpression senang jalan', benih.userData.benih.spec.expression === 'senang');
  setPose(benih, 'menunjuk');
  check('benih3d: setPose menunjuk lama tetap -1,05 rad', near(benih.userData.parts.armR.rotation.z, -1.05, 1e-9));
  setView(benih, 'tiga-perempat');
  check('benih3d: setView 3/4 jalan', near(benih.rotation.y, 0.6, 1e-9));
  setArmAngle(benih, 'R', -0.5);
  check('benih3d: setArmAngle jalan', near(benih.userData.parts.armR.rotation.z, -0.5, 1e-9));
  const s = shoulderWorld(THREE, benih, 'R');
  check('shoulderWorld: bahu kanan di +x', s.x > 0.3 && s.x < 0.9, JSON.stringify(s));
}

console.log(`\n${pass} lolos, ${fail} gagal`);
process.exit(fail ? 1 : 0);
