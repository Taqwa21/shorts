// gestures.js — GESTUR LEVEL SISTEM untuk Benih 3D (FASE 1 video 3D pertama).
//
// Latar: pose "menunjuk" lama (benih3d.js setPose 'menunjuk', lengan kanan
// -1,05 rad) di-set di ruang pose LOKAL tanpa tahu di mana target sebenarnya
// di layar. Di POC 2 pose itu terbaca "menunjuk kanan-atas"; di POC 3 S2/S4
// orientasi grup/kamera berbeda sehingga lengan yang sama tampak mengarah
// ke KIRI-ATAS padahal diagram (prisma/spektrum) ada di KANAN-ATAS
// (poc3-report.md §4a, dikonfirmasi di f0326). Akar bug: sudut lengan tidak
// diturunkan dari posisi target di layar.
//
// Perbaikan (modul ini): untuk tiap gestur menunjuk, target (posisi WORLD)
// diproyeksikan dulu ke SCREEN, lalu dikonversi balik ke world-space
// (titik pada sinar kamera yang melewati target, pada kedalaman bahu),
// sehingga arah lengan dihitung dari bahu ke target DALAM KOORDINAT LOKAL
// tulang lengan (invers kuaternion world grup Benih). Hasilnya divalidasi
// dengan RE-PROYEKSI arah ujung jari balik ke screen: dilaporkan error
// sudut (derajat) + error piksel antara sinar ujung jari dan target di layar.
//
// API (dipakai story/animator per shot — story MEMILIH gestur, modul tidak
// memaksa menunjuk di tiap shot):
//   applyGesture(THREE, benih, camera, { type, target, side, width, height, debug })
//     type: 'point' | 'open-palm' | 'look-at'
//     target: THREE.Vector3 posisi world target (wajib untuk ketiganya)
//     side: 'R' | 'L' (lengan yang menunjuk; default 'R')
//     width/height: ukuran layar px (default 1080/1920)
//     debug: instance GestureDebug (opsional) — garis ujung-jari -> target
//       + marker di target; HANYA tampil bila debug.show() dipanggil.
//   solvePointAim(THREE, benih, camera, targetWorld, opts) -> laporan aim
//   validateAim(THREE, benih, camera, targetWorld, opts) -> ukur ulang dari
//     mesh lengan AKTUAL setelah sudut diterapkan (dipakai applyGesture).
//   worldToScreen(THREE, camera, point, W, H) -> { x, y, ndcX, ndcY, behind }
//   class GestureDebug(THREE, scene) — visual debug (default SEMBUNYI).
//
// Batasan model (bukan bug modul ini):
// - Lengan hanya berotasi di bidang XY lokal grup Benih (rotation.z via
//   setArmAngle, POC 2 B3). Bila target jauh dari bidang itu, solver
//   memproyeksikan arah ke bidang XY lalu me-refine lewat pencarian lokal
//   1D yang meminimalkan error layar; sisa error dilaporkan di laporan.
// - View samping DILARANG (keputusan POC 2 B1): solver tetap jalan, tapi
//   shot samping tidak dipakai di video nyata.
// - Benih tidak punya kepala terpisah: 'look-at' diwujudkan lewat yaw grup
//   (+ sedikit tilt) menuju target, lengan tetap santai.
// - Lengan adalah kapsul tanpa tangan: 'open-palm' dibedakan dari 'point'
//   lewat konfigurasi lengan (lengan penunjuk tetap mengarah ke target,
//   lengan satunya ikut terangkat menyambut) + sedikit lean badan, bukan
//   lewat bentuk telapak (tidak ada mesh telapak).
//
// Model kanonis TIDAK diubah: modul ini hanya memanggil API publik
// benih3d.js (setArmAngle) dan membaca userData.benih / userData.parts.
// THREE diteruskan sebagai argumen (pola buildBenih(THREE, spec)) supaya
// modul bisa diuji di Node tanpa DOM.

import { setArmAngle } from './benih3d.js';

// U = 0,9 m — SAMA seperti benih3d.js (tidak diekspor di sana); dipakai
// untuk posisi bahu (±0,70u, armY). Bila U berubah di model kanonis,
// konstanta ini harus ikut berubah.
const U = 0.9;
const SHOULDER_X = 0.70 * U; // |x| bahu dalam meter (× hs)
const ARM_EMBED = 0.08 * U;  // setArmAngle: pusat kapsul = bahu + embed·arah
const ARM_HALF = 0.21 * U;   // setengah panjang kapsul (0,32u + 2×0,05u)/2

export const GESTURE_TYPES = ['point', 'open-palm', 'look-at'];
// Yaw absolut grup Benih dijaga di rentang view yang diizinkan
// (depan 0 .. tiga-perempat ±0,6 rad — POC 2 B1).
const YAW_LIMIT = 0.65;
// Gestur point/open-palm hanya boleh menggeser yaw sejauh ini dari view
// yang di-set story (badan ikut menghadap target sedikit, bukan berputar).
const FACE_YAW_MAX = 0.15;

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const rad2deg = (r) => r * 180 / Math.PI;

// ---------- proyeksi ----------

// Proyeksikan titik world ke piksel layar (y ke bawah, origin kiri-atas).
export function worldToScreen(THREE, camera, point, W = 1080, H = 1920) {
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const v = point.clone().project(camera);
  return {
    x: (v.x + 1) / 2 * W,
    y: (1 - v.y) / 2 * H,
    ndcX: v.x,
    ndcY: v.y,
    behind: v.z > 1 || v.z < -1,
  };
}

// Posisi world bahu (sisi 'L'/'R') — poros lengan menurut setArmAngle.
export function shoulderWorld(THREE, benih, side = 'R') {
  const st = benih.userData.benih;
  const sgn = side === 'L' ? -1 : 1;
  benih.updateWorldMatrix(true, false);
  return benih.localToWorld(new THREE.Vector3(sgn * SHOULDER_X * st.hs, st.armY, 0));
}

// Posisi world ujung jari (ujung kapsul lengan) — dihitung dari mesh
// lengan AKTUAL (posisi + kuaternion world + setengah panjang kapsul
// dari geometri), bukan dari rumus sudut, supaya validasi mengukur
// keadaan nyata setelah setArmAngle diterapkan.
export function fingertipWorld(THREE, benih, side = 'R') {
  const P = benih.userData.parts;
  const arm = side === 'L' ? P.armL : P.armR;
  benih.updateWorldMatrix(true, true);
  const pos = arm.getWorldPosition(new THREE.Vector3());
  const q = arm.getWorldQuaternion(new THREE.Quaternion());
  const dir = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const gp = arm.geometry.parameters || {};
  const half = (gp.length != null && gp.radius != null)
    ? gp.length / 2 + gp.radius
    : ARM_HALF;
  return pos.addScaledVector(dir, half);
}

// ---------- solver ----------

// Hitung sudut lengan (rotation.z, ruang lokal grup Benih) supaya sinar
// ujung jari di LAYAR mengarah ke target. Langkah:
//   1. Proyeksikan target ke screen.
//   2. Ambil titik T' pada sinar kamera yang melewati target, pada
//      kedalaman bahu (jarak bahu sepanjang arah pandang kamera). T'
//      memproyeksikan ke titik layar YANG SAMA dengan target, jadi arah
//      bahu -> T' adalah arah world yang sinar layarnya tepat ke target.
//   3. Konversi arah itu ke koordinat lokal grup Benih (invers kuaternion
//      world) lalu proyeksikan ke bidang XY lokal (satu-satunya bidang
//      yang bisa dicapai rotation.z) -> sudut analitik.
//   4. Refine: pencarian lokal 1D di sekitar sudut analitik yang
//      meminimalkan error sudut LAYAR (menghitung ulang lewat proyeksi
//      ujung jari, bukan lewat aproksimasi). Bila error masih > 0,5°,
//      pindai satu putaran penuh dan ambil yang terbaik (fallback).
// Mengembalikan laporan (angle DALAM radian + metrik error layar).
export function solvePointAim(THREE, benih, camera, targetWorld, opts = {}) {
  const W = opts.width || 1080;
  const H = opts.height || 1920;
  const side = opts.side || 'R';
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  benih.updateWorldMatrix(true, true);

  const S = shoulderWorld(THREE, benih, side);
  const tScr = worldToScreen(THREE, camera, targetWorld, W, H);
  const sScr = worldToScreen(THREE, camera, S, W, H);
  const toTarget = new THREE.Vector2(tScr.x - sScr.x, tScr.y - sScr.y);
  const distST = toTarget.length();

  const fail = (reason) => ({
    ok: false, reason, angle: 0, analyticAngle: 0, errorDeg: NaN, errorPx: NaN,
    errorPxAlong: NaN, planeLoss: NaN, refined: false,
    shoulderScreen: [sScr.x, sScr.y], targetScreen: [tScr.x, tScr.y],
    fingertipScreen: null,
  });
  if (tScr.behind) return fail('target di belakang kamera');
  if (distST < 1) return fail('target menumpuk bahu di layar (arah tak terdefinisi)');

  // Langkah 2: titik T' pada sinar kamera melewati target, di kedalaman bahu.
  const ndc = new THREE.Vector2(tScr.ndcX, tScr.ndcY);
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(ndc, camera);
  const ray = raycaster.ray;
  const camPos = camera.getWorldPosition(new THREE.Vector3());
  const fwd = new THREE.Vector3();
  camera.getWorldDirection(fwd);
  const depth = S.clone().sub(camPos).dot(fwd); // jarak bahu sepanjang arah pandang
  const denom = ray.direction.dot(fwd);
  if (depth <= 0 || Math.abs(denom) < 1e-6) return fail('bahu/target di luar depan kamera');
  const Tp = ray.origin.clone().addScaledVector(ray.direction, depth / denom);

  // Langkah 3: arah bahu -> T' ke koordinat lokal grup Benih.
  const dWorld = Tp.sub(S).normalize();
  const q = benih.getWorldQuaternion(new THREE.Quaternion());
  const qInv = q.clone().invert();
  const dLocal = dWorld.clone().applyQuaternion(qInv);
  // Proyeksi ke bidang XY lokal; planeLoss = komponen yang hilang (|z|).
  const planeLoss = Math.abs(dLocal.z);
  const dxyLen = Math.hypot(dLocal.x, dLocal.y);
  let analyticAngle = 0;
  if (dxyLen > 1e-6) {
    const nx = dLocal.x / dxyLen, ny = dLocal.y / dxyLen;
    // Arah kapsul setelah rotation.z = a adalah (-sin a, cos a, 0):
    // sin a = -nx, cos a = ny  ->  a = atan2(-nx, ny).
    analyticAngle = Math.atan2(-nx, ny);
  }

  // Langkah 4: error sudut layar untuk suatu sudut lengan (murni proyeksi).
  const armLen = ARM_EMBED + ARM_HALF; // bahu -> ujung jari
  const screenAngleError = (ang) => {
    const dLoc = new THREE.Vector3(-Math.sin(ang), Math.cos(ang), 0).applyQuaternion(q);
    const F = S.clone().addScaledVector(dLoc, armLen);
    const fScr = worldToScreen(THREE, camera, F, W, H);
    const v1x = fScr.x - sScr.x, v1y = fScr.y - sScr.y;
    const v2x = toTarget.x, v2y = toTarget.y;
    const a1 = Math.atan2(v1y, v1x), a2 = Math.atan2(v2y, v2x);
    let d = Math.abs(a1 - a2);
    if (d > Math.PI) d = 2 * Math.PI - d;
    return d;
  };
  let best = analyticAngle;
  let bestErr = screenAngleError(best);
  let refined = false;
  for (let a = analyticAngle - 0.6; a <= analyticAngle + 0.6 + 1e-9; a += 0.004) {
    const e = screenAngleError(a);
    if (e < bestErr) { bestErr = e; best = a; refined = true; }
  }
  // Golden-section di sekitar terbaik (presisi ~1e-4 rad).
  let lo = best - 0.004, hi = best + 0.004;
  const gr = (Math.sqrt(5) - 1) / 2;
  let c1 = hi - gr * (hi - lo), d1 = lo + gr * (hi - lo);
  for (let i = 0; i < 24; i++) {
    if (screenAngleError(c1) < screenAngleError(d1)) { hi = d1; d1 = c1; c1 = hi - gr * (hi - lo); }
    else { lo = c1; c1 = d1; d1 = lo + gr * (hi - lo); }
  }
  const refinedAngle = (lo + hi) / 2;
  const refinedErr = screenAngleError(refinedAngle);
  if (refinedErr <= bestErr) { best = refinedAngle; bestErr = refinedErr; refined = true; }
  // Fallback: bila masih > 0,5°, pindai satu putaran penuh.
  if (bestErr > 0.5 * Math.PI / 180) {
    for (let a = -Math.PI; a <= Math.PI; a += 0.004) {
      const e = screenAngleError(a);
      if (e < bestErr) { bestErr = e; best = a; refined = true; }
    }
  }

  return {
    ok: true, reason: null, angle: best, analyticAngle,
    errorDeg: rad2deg(bestErr), errorPx: null, // errorPx diisi validateAim
    errorPxAlong: null, planeLoss, refined,
    shoulderScreen: [sScr.x, sScr.y], targetScreen: [tScr.x, tScr.y],
    fingertipScreen: null,
  };
}

// Validasi dari mesh lengan AKTUAL: terapkan sudut, lalu ukur ulang
// di layar — error sudut antara sinar bahu->ujung-jari dan bahu->target,
// plus error piksel (jarak tegak lurus target ke garis sinar) dan jarak
// sepanjang sinar (harus positif: target di depan arah jari).
export function validateAim(THREE, benih, camera, targetWorld, opts = {}) {
  const W = opts.width || 1080;
  const H = opts.height || 1920;
  const side = opts.side || 'R';
  const angle = opts.angle;
  if (angle == null || !Number.isFinite(angle)) {
    return { ok: false, reason: 'angle tidak diberikan', errorDeg: NaN, errorPx: NaN };
  }
  setArmAngle(benih, side, angle);
  benih.updateWorldMatrix(true, true);
  const S = shoulderWorld(THREE, benih, side);
  const F = fingertipWorld(THREE, benih, side);
  const sScr = worldToScreen(THREE, camera, S, W, H);
  const fScr = worldToScreen(THREE, camera, F, W, H);
  const tScr = worldToScreen(THREE, camera, targetWorld, W, H);
  const v1x = fScr.x - sScr.x, v1y = fScr.y - sScr.y;
  const v2x = tScr.x - sScr.x, v2y = tScr.y - sScr.y;
  const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
  if (l1 < 1e-6 || l2 < 1e-6) {
    return { ok: false, reason: 'sinar terlalu pendek di layar', errorDeg: NaN, errorPx: NaN };
  }
  const cosA = clamp((v1x * v2x + v1y * v2y) / (l1 * l2), -1, 1);
  const angErr = Math.acos(cosA);
  // Jarak tegak lurus target ke garis sinar (cross / |v1|).
  const perp = Math.abs(v1x * v2y - v1y * v2x) / l1;
  const along = (v1x * v2x + v1y * v2y) / l1;
  return {
    ok: true, reason: null, angle,
    errorDeg: rad2deg(angErr), errorPx: perp, errorPxAlong: along,
    shoulderScreen: [sScr.x, sScr.y],
    fingertipScreen: [fScr.x, fScr.y],
    targetScreen: [tScr.x, tScr.y],
    fingertipWorld: [F.x, F.y, F.z],
  };
}

// ---------- gestur ----------

// Yaw world (rad, rotasi Y) dari posisi Benih ke target — dipakai look-at
// dan faceTarget. Hanya komponen horizontal (x/z).
function yawToTarget(THREE, benih, targetWorld) {
  benih.updateWorldMatrix(true, false);
  const p = benih.getWorldPosition(new THREE.Vector3());
  return Math.atan2(targetWorld.x - p.x, targetWorld.z - p.z);
}

// Terapkan satu gestur ke Benih. Urutan: (1) yaw/tilt badan ke target,
// (2) update matriks, (3) solver lengan (point/open-palm), (4) validasi
// dari mesh aktual. Mengembalikan laporan (JSON-serializable).
// Catatan: pemanggil (story/renderFrame) WAJIB memanggil setView +
// setExpression + setPose('berdiri') SEBELUM applyGesture tiap frame,
// karena applyGesture hanya mengubah yang relevan dengan gestur.
export function applyGesture(THREE, benih, camera, opts = {}) {
  const type = opts.type || 'point';
  if (!GESTURE_TYPES.includes(type)) {
    throw new Error(`gestur tidak dikenal: ${type} (pilihan: ${GESTURE_TYPES.join(', ')})`);
  }
  const target = opts.target;
  if (!target || typeof target.x !== 'number') {
    throw new Error('applyGesture butuh opts.target (THREE.Vector3 posisi world)');
  }
  const W = opts.width || 1080;
  const H = opts.height || 1920;
  const side = opts.side || 'R';
  const other = side === 'R' ? 'L' : 'R';

  // (1) Badan menghadap target.
  const yawT = yawToTarget(THREE, benih, target);
  const yaw0 = benih.rotation.y;
  if (type === 'look-at') {
    // Look-at: yaw PENUH ke target (dibatasi rentang view depan/3/4) +
    // sedikit lean ke belakang bila target tinggi di layar.
    benih.rotation.y = clamp(yawT, -YAW_LIMIT, YAW_LIMIT);
    const tScr = worldToScreen(THREE, camera, target, W, H);
    const upness = clamp((H / 2 - tScr.y) / (H / 2), 0, 1);
    benih.rotation.x = -0.08 * upness;
  } else {
    // Point / open-palm: geser yaw sedikit saja ke arah target.
    const delta = clamp(yawT - yaw0, -FACE_YAW_MAX, FACE_YAW_MAX);
    benih.rotation.y = clamp(yaw0 + delta, -YAW_LIMIT, YAW_LIMIT);
    benih.rotation.x = 0;
  }
  benih.rotation.z = 0;
  benih.updateWorldMatrix(true, true);

  const base = {
    type, side,
    targetWorld: [target.x, target.y, target.z],
    yawApplied: benih.rotation.y - yaw0,
    tiltApplied: benih.rotation.x,
  };

  if (type === 'look-at') {
    // Lengan santai (posisi dasar berdiri) — TIDAK menunjuk.
    setArmAngle(benih, 'L', 0.5);
    setArmAngle(benih, 'R', -0.5);
    return {
      ...base, ok: true, angle: null, errorDeg: null, errorPx: null,
      errorPxAlong: null, planeLoss: null,
      fingertipWorld: null, fingertipScreen: null,
      targetScreen: worldToScreen(THREE, camera, target, W, H),
    };
  }

  // (3) Solver lengan penunjuk.
  const solved = solvePointAim(THREE, benih, camera, target, { width: W, height: H, side });
  if (!solved.ok) {
    // Target tak terjangkau di layar: lengan tetap di posisi dasar,
    // laporkan kegagalan (story bisa memilih gestur lain).
    setArmAngle(benih, side, side === 'R' ? -0.5 : 0.5);
    return { ...base, ...solved, angle: null, fingertipWorld: null };
  }
  // (4) Terapkan + validasi dari mesh aktual.
  const v = validateAim(THREE, benih, camera, target, { width: W, height: H, side, angle: solved.angle });
  if (type === 'open-palm') {
    // Lengan satunya ikut terangkat menyambut (cermin, dikurangi) +
    // lean kecil badan ke arah target — pembeda dari 'point' yang
    // hanya satu lengan.
    const mirror = side === 'R' ? 1 : -1;
    setArmAngle(benih, other, mirror * 1.0);
    // Lean kecil badan KE ARAH target (rotation.z negatif = puncak
    // condong ke +x; untuk side 'R' target di kanan).
    benih.rotation.z = -(side === 'R' ? 1 : -1) * 0.04;
    benih.updateWorldMatrix(true, true);
  } else {
    // Point: lengan satunya tetap santai.
    setArmAngle(benih, other, other === 'L' ? 0.5 : -0.5);
  }
  return {
    ...base, ...v,
    analyticAngle: solved.analyticAngle,
    planeLoss: solved.planeLoss,
    refined: solved.refined,
  };
}

// ---------- debug visual (dev only, default MATI) ----------
//
// GestureDebug membangun SATU grup berisi garis (silinder tipis) dari
// ujung jari ke target + marker oktahedron di target. Grup SEMBUNYI
// secara default; hanya tampil setelah show() dipanggil eksplisit.
//   - Mesh memakai MeshBasicMaterial (datar, tak kena cahaya) + warna
//     mencolok khas debug (magenta/amber) — BUKAN warna produksi.
//   - userData.ndSkip = true supaya pass normal+depth (ink/DoF) TIDAK
//     menggambarnya (kontrak swapForNd di main.js POC 2/3): debug tidak
//     boleh mencemari pass ink maupun frame final.
//   - castShadow = false, frustumCulled = false.
// Konfigurasi render FINAL harus memanggil hide() (atau tidak pernah
// show()) — lihat gesture-test: frame debug-on dan debug-off terpisah.
export class GestureDebug {
  constructor(THREE, scene) {
    this.THREE = THREE;
    this.group = new THREE.Group();
    this.group.name = 'gesture-debug';
    this.group.visible = false;
    const lineMat = new THREE.MeshBasicMaterial({ color: '#E0218A' });
    const markMat = new THREE.MeshBasicMaterial({ color: '#FFB000' });
    this.line = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), lineMat);
    this.line.name = 'gesture-debug-line';
    this.marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), markMat);
    this.marker.name = 'gesture-debug-marker';
    for (const m of [this.line, this.marker]) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.frustumCulled = false;
      m.userData.ndSkip = true;
    }
    this.group.add(this.line, this.marker);
    scene.add(this.group);
  }

  get visible() { return this.group.visible; }

  // Gambar garis ujung-jari -> target + marker di target, lalu tampilkan.
  show(fingertipWorld, targetWorld) {
    const THREE = this.THREE;
    const a = Array.isArray(fingertipWorld)
      ? new THREE.Vector3(...fingertipWorld)
      : fingertipWorld.clone();
    const b = Array.isArray(targetWorld)
      ? new THREE.Vector3(...targetWorld)
      : targetWorld.clone();
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-6) { this.hide(); return; }
    dir.normalize();
    this.line.position.copy(a).addScaledVector(dir, len / 2);
    this.line.scale.set(1, len, 1);
    this.line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    this.marker.position.copy(b);
    this.group.visible = true;
  }

  hide() { this.group.visible = false; }
}
