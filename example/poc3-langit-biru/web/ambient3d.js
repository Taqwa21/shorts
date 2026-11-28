// ambient3d.js — gerakan kontinu POC 3 (§8 assessment: JANGAN BIARKAN ADEGAN DIAM).
//
// Pola POC 2 (amplitudo diperkuat, frekuensi multi-komponen) + perluasan:
//   - Benih: bob/tilt/sway/blink + pitch menengadah (S1) / angguk (S7)
//     + lengan via armAngleR per shot.
//   - Dunia bersama (awan, debu, daun, rumput, bunga): hanya aktif di
//     shot Benih (S1/S2/S4/S7); disembunyikan di shot diagram.
//   - Shot diagram (S3/S5/S6 + properti S2/S4): gerak lewat `ticks`
//     per shot dari sky3d.js / rayleigh3d.js — dipanggil tiap frame.
//
// Semua fungsi MURNI dari f: tanpa Math.random / Date.now — render
// deterministik, RESUME aman. Target gate gerak: mean abs diff antar
// frame >= 0,5 pada varian frugal, segmen beku terpanjang <= 3 frame.
import { setArmAngle } from '../../../engine/benih3d.js';
import { armAngleR, pitchAt, localF, shotAt } from './story.js';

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
  const { benih, clouds, dust, leaves, grass, flowers, shotTicks } = ctx;
  const shot = shotAt(f);
  const lf = localF(f);
  const hasBenih = shot.benih;

  if (hasBenih) {
    const P = benih.userData.parts;
    const st = benih.userData.benih;
    // idle: bob 0,045 m + tilt ±3,5° + harmonik (pola POC 2)
    const bob = 0.045 * Math.sin((f + 33) * 0.11) + 0.015 * Math.sin(f * 0.23 + 1.2);
    const tiltDeg = 3.5 * Math.sin((f + 21) * 0.05) + 1.0 * Math.sin(f * 0.13 + 0.7);
    benih.position.y = bob;
    benih.rotation.z = (tiltDeg * Math.PI) / 180;
    benih.rotation.x = pitchAt(f);
    // blink: periode 58 frame
    const per = 58;
    const ph = (f + 39) % per;
    const blink = ph < 2 ? 0.5 : ph < 4 ? 1 : 0;
    const es = st.eyeScale || { x: 1, y: 1 };
    P.eyeL.scale.set(es.x, es.y * (1 - blink * 0.9));
    P.eyeR.scale.set(es.x, es.y * (1 - blink * 0.9));
    // sway tunas + daun di atas droop ekspresi
    const sway = 0.22 * Math.sin(f * 0.13 + 6) + tiltDeg * 0.02;
    st.sprout.rotation.z = (st.sproutDroop || 0) + sway * 0.4;
    P.leafL.rotation.z = 0.6 + sway;
    P.leafR.rotation.z = -0.6 - sway;
    P.stem.rotation.z = tiltDeg * 0.01;
    setArmAngle(benih, 'R', armAngleR(f));
  }

  // dunia bersama: hanya terlihat di shot Benih
  const worldVisible = hasBenih;
  clouds.forEach((c, i) => {
    c.visible = worldVisible;
    if (!worldVisible) return;
    c.position.x = c.userData.baseX + 2.5 * Math.sin(f * 0.03 + i * 2.1);
    c.position.y = c.userData.baseY + 0.3 * Math.sin(f * 0.02 + i * 1.3);
  });
  dust.forEach((m, i) => {
    m.visible = worldVisible;
    if (!worldVisible) return;
    const [h1, h2, h3] = dustSeed[i];
    m.position.set(
      (h1 - 0.5) * 9 + 0.9 * Math.sin(f * 0.06 + i * 1.3),
      0.3 + h2 * 2.9 + 0.3 * Math.sin(f * 0.09 + i * 2.7),
      -3.5 + h3 * 3.0,
    );
  });
  leaves.forEach((m, i) => {
    m.visible = worldVisible;
    if (!worldVisible) return;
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
  grass.forEach((g, i) => {
    g.rotation.z = 0.12 * Math.sin(f * 0.09 + i * 1.3);
    g.rotation.x = 0.05 * Math.sin(f * 0.07 + i * 0.9);
  });
  flowers.forEach((fl, i) => {
    fl.rotation.z = 0.15 * Math.sin(f * 0.11 + i * 1.7);
  });

  // gerak khusus shot (properti + diagram): selalu jalan
  if (shotTicks) for (const tick of shotTicks) tick(lf, f);
}
