// ambient3d.js — gerakan kontinu untuk SHOT UJI MOTION.
//
// Salinan ambient3d.js POC 2 (amplitudo yang terbukti lolos freeze gate:
// mean diff frugal 0,972, min 0,701) dengan DUA perubahan:
//   1. Aksi lengan DIHAPUS — lengan diatur modul gestur level sistem
//      (engine/gestures.js via main.js), bukan sudut hardcode story.
//   2. Mengangguk (rotation.x) DIHAPUS dari sini — rotation.x di-set
//      applyGesture; nod kecil ditambahkan di main.js SETELAH gestur
//      (story.js nodAt, sebagai += supaya tidak menimpa tilt gestur).
//
// Semua fungsi MURNI dari f (indeks frame): tanpa Math.random, tanpa
// Date.now — render deterministik, RESUME aman.
// ctx: { benih, clouds, dust, leaves, grass, flowers }

const hash01 = (seed, i) => {
  const s = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const DUST_N = 24;
const LEAF_N = 10;
const dustSeed = [];
const leafSeed = [];

export function buildDust(THREE, scene, grad) {
  const mat = new THREE.MeshToonMaterial({ gradientMap: grad, color: '#FFF8E0', transparent: true, opacity: 0.8 });
  const geo = new THREE.SphereGeometry(0.06, 6, 5);
  const dust = [];
  for (let i = 0; i < DUST_N; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.name = 'dust' + i;
    scene.add(m);
    dust.push(m);
    dustSeed.push([hash01(3, i), hash01(7, i), hash01(11, i)]);
  }
  return dust;
}

export function buildLeaves(THREE, scene, grad) {
  const colors = ['#7A8B74', '#A8B5A0', '#C58F70', '#8FAE87'];
  const geo = new THREE.SphereGeometry(1, 8, 6);
  const leaves = [];
  for (let i = 0; i < LEAF_N; i++) {
    const mat = new THREE.MeshToonMaterial({ gradientMap: grad, color: colors[i % colors.length] });
    const m = new THREE.Mesh(geo, mat);
    m.name = 'leaf' + i;
    m.scale.set(0.09 + 0.05 * hash01(5, i), 0.045, 0.02);
    scene.add(m);
    leaves.push(m);
    leafSeed.push([hash01(13, i), hash01(17, i), hash01(19, i)]);
  }
  return leaves;
}

export function updateAmbient(f, ctx) {
  const { benih, clouds, dust, leaves, grass, flowers } = ctx;
  const P = benih.userData.parts;
  const st = benih.userData.benih;

  // --- idle Benih: bob 0,045 m + tilt ±3,5° + harmonik ---
  // rotation.z DITAMBAH (+=), bukan di-set — applyGesture sudah men-set
  // rotation.z (0, atau lean -0,04 untuk open-palm); tilt ambient tidak
  // boleh menimpanya.
  const bob = 0.045 * Math.sin((f + 33) * 0.11) + 0.015 * Math.sin(f * 0.23 + 1.2);
  const tiltDeg = 3.5 * Math.sin((f + 21) * 0.05) + 1.0 * Math.sin(f * 0.13 + 0.7);
  benih.position.y = bob;
  benih.rotation.z += (tiltDeg * Math.PI) / 180;

  // --- blink: periode 58 frame, frame 0-1 setengah, 2-3 penuh ---
  const per = 38 + (3 * 17) % 31; // 58
  const ph = (f + 3 * 13) % per;
  const blink = ph < 2 ? 0.5 : ph < 4 ? 1 : 0;
  const es = st.eyeScale || { x: 1, y: 1 };
  P.eyeL.scale.set(es.x, es.y * (1 - blink * 0.9));
  P.eyeR.scale.set(es.x, es.y * (1 - blink * 0.9));

  // --- sway tunas + daun: di atas droop ekspresi (st.sproutDroop) ---
  const sway = 0.22 * Math.sin(f * 0.13 + 6) + tiltDeg * 0.02;
  st.sprout.rotation.z = (st.sproutDroop || 0) + sway * 0.4;
  P.leafL.rotation.z = 0.6 + sway;
  P.leafR.rotation.z = -0.6 - sway;
  P.stem.rotation.z = tiltDeg * 0.01;

  // --- drift awan: amplitudo 2,5 m @ 0,03/f ---
  clouds.forEach((c, i) => {
    c.position.x = c.userData.baseX + 2.5 * Math.sin(f * 0.03 + i * 2.1);
    c.position.y = c.userData.baseY + 0.3 * Math.sin(f * 0.02 + i * 1.3);
  });

  // --- partikel debu: 24 butir, SELALU di belakang Benih (z -3,5..-0,5) ---
  dust.forEach((m, i) => {
    const [h1, h2, h3] = dustSeed[i];
    m.position.set(
      (h1 - 0.5) * 9 + 0.9 * Math.sin(f * 0.06 + i * 1.3),
      0.3 + h2 * 2.9 + 0.3 * Math.sin(f * 0.09 + i * 2.7),
      -3.5 + h3 * 3.0,
    );
  });

  // --- daun melayang: ping-pong, dijaga di SISI frame (|x| >= 1,7 m) ---
  leaves.forEach((m, i) => {
    const [h1, h2, h3] = leafSeed[i];
    const side = h1 > 0.5 ? 1 : -1;
    m.position.set(
      side * (1.7 + 1.8 * (0.5 + 0.5 * Math.sin(f * 0.03 + i * 1.9))),
      1.2 + h2 * 2.2 + 0.5 * Math.sin(f * 0.05 + i * 2.3),
      -2.0 + h3 * 3.0,
    );
    m.rotation.z = 0.6 * Math.sin(f * 0.04 + i * 1.1);
    m.rotation.x = 0.4 * Math.sin(f * 0.03 + i * 0.7);
  });

  // --- rumput + bunga bergoyang ---
  grass.forEach((g, i) => {
    g.rotation.z = 0.12 * Math.sin(f * 0.09 + i * 1.3);
    g.rotation.x = 0.05 * Math.sin(f * 0.07 + i * 0.9);
  });
  flowers.forEach((fl, i) => {
    fl.rotation.z = 0.15 * Math.sin(f * 0.11 + i * 1.7);
  });
}
