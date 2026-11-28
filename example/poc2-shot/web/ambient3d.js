// ambient3d.js — gerakan kontinu DIPERKUAT untuk POC 2 (temuan Step 0 A1).
//
// Step 0 gagal gate kebekuan di varian frugal: mean abs diff antar frame
// hanya 0,406 (ambang 0,5), 89% pasangan beku. Akar masalah: amplitudo
// gerak ambient terlalu kecil (bob 0,0135 m, drift awan 1,2 m @ 0,008/f,
// debu 8 butir kecil, drift kamera ±0,15 m). Di sini SEMUA amplitudo
// dinaikkan ~2-4x DAN frekuensi dibuat multi-komponen supaya kecepatan
// gerak tidak pernah nol bersamaan (pelajaran Step 0 A6: diff menurun
// saat semua sinus mendekati titik balik bersamaan).
//
// Semua fungsi MURNI dari f (indeks frame): tanpa Math.random, tanpa
// Date.now — render deterministik, RESUME aman.
// Target: mean abs diff antar frame >= 0,5 secara konsisten pada varian
// frugal (tanpa bantuan ink), segmen beku terpanjang <= 3 frame.
//
// ctx: { benih, clouds, dust, leaves, grass, flowers }
//   benih = Group dari buildBenih (userData.parts + userData.benih).

import { setArmAngle } from '../../../engine/benih3d.js';
import { armAngleR, nodAt } from './story.js';

// hash deterministik 0..1 (pola hash01 particles.js)
const hash01 = (seed, i) => {
  const s = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const DUST_N = 24;   // Step 0: 8 butir kecil -> 24 butir lebih besar
const LEAF_N = 10;   // daun jatuh/berterbangan (BARU di POC 2)
const dustSeed = [];
const leafSeed = [];

export function buildDust(THREE, scene, grad) {
  const mat = new THREE.MeshToonMaterial({ gradientMap: grad, color: '#FFF8E0', transparent: true, opacity: 0.8 });
  const geo = new THREE.SphereGeometry(0.06, 6, 5); // Step 0: r 0,035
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
  // Daun kecil melayang (ping-pong, BUKAN wrap — wrap menimbulkan pop
  // saat daun teleport ke sisi lain). Warna kalem kontekstual.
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

  // --- idle Benih: bob 0,045 m (Step 0: 0,0135 m), tilt ±3,5° + harmonik ---
  const bob = 0.045 * Math.sin((f + 33) * 0.11) + 0.015 * Math.sin(f * 0.23 + 1.2);
  const tiltDeg = 3.5 * Math.sin((f + 21) * 0.05) + 1.0 * Math.sin(f * 0.13 + 0.7);
  benih.position.y = bob;
  benih.rotation.z = (tiltDeg * Math.PI) / 180;
  benih.rotation.x = nodAt(f);

  // --- blink: periode 58 frame, frame 0-1 setengah, 2-3 penuh ---
  // Skala dikalikan skala dasar ekspresi (st.eyeScale, dicatat
  // setExpression) supaya blink tidak menimpa skala mata ekspresi.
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

  // --- aksi lengan kanan (melambai/menunjuk) via pivot B3 ---
  setArmAngle(benih, 'R', armAngleR(f));

  // --- drift awan: amplitudo 2,5 m @ 0,03/f (Step 0: 1,2 m @ 0,008/f) ---
  clouds.forEach((c, i) => {
    c.position.x = c.userData.baseX + 2.5 * Math.sin(f * 0.03 + i * 2.1);
    c.position.y = c.userData.baseY + 0.3 * Math.sin(f * 0.02 + i * 1.3);
  });

  // --- partikel debu: 24 butir, sapuan 0,9 m, SELALU di belakang Benih
  // (z -3,5..-0,5) supaya tidak pernah menutupi wajah Benih ---
  dust.forEach((m, i) => {
    const [h1, h2, h3] = dustSeed[i];
    m.position.set(
      (h1 - 0.5) * 9 + 0.9 * Math.sin(f * 0.06 + i * 1.3),
      0.3 + h2 * 2.9 + 0.3 * Math.sin(f * 0.09 + i * 2.7),
      -3.5 + h3 * 3.0,
    );
  });

  // --- daun melayang: ping-pong kiri-kanan + naik-turun + putar pelan ---
  // Daun dijaga di SISI frame (|x| >= 1,7 m) supaya tidak pernah
  // menutupi wajah Benih (temuan verifikasi visual f0: daun terracotta
  // melayang tepat di depan mulut).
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

  // --- rumput + bunga bergoyang (rotation di sekitar pangkal) ---
  grass.forEach((g, i) => {
    g.rotation.z = 0.12 * Math.sin(f * 0.09 + i * 1.3);
    g.rotation.x = 0.05 * Math.sin(f * 0.07 + i * 0.9);
  });
  flowers.forEach((fl, i) => {
    fl.rotation.z = 0.15 * Math.sin(f * 0.11 + i * 1.7);
  });
}
