// rayleigh3d.js — SHOT 3 (KRITIS): visualisasi Hamburan Rayleigh.
//
// Pelajaran TEST 2 V1: Rayleigh TIDAK divisualkan di 2D — shot ini WAJIB
// menunjukkannya secara gerak, bukan sekadar label:
//   - sinar putih matahari masuk dari kiri ke wilayah atmosfer (pita
//     tembus pandang) tempat molekul udara (bola kecil) berada;
//   - partikel BIRU terpancar dari tiap molekul KE SEGALA ARAH dan
//     BERGERAK (loop radial: muncul di molekul, menjauh, memudar);
//   - partikel MERAH lurus menembus atmosfer tanpa dihamburkan
//     (sinar merah lurus + titik merah mengalir lurus ke kanan).
// Perbedaan biru-vs-merah harus terbaca dari GERAKANNYA: biru menyebar,
// merah lurus. Jangan asumsikan dari nama komposisi — uji visual shot ini.
import { toonGradient } from '../../../engine/benih3d.js';

const hash01 = (seed, i) => {
  const s = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function buildRayleigh(THREE, grad) {
  const group = new THREE.Group();
  const mat = (color, extra = {}) =>
    new THREE.MeshToonMaterial({ gradientMap: grad, color, ...extra });

  // --- wilayah atmosfer: pita tembus pandang ---
  const atmo = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 3.0, 0.6),
    mat('#9CC0E0', { transparent: true, opacity: 0.18 }),
  );
  atmo.position.set(0, 2.1, -0.6);
  group.add(atmo);
  // batas atmosfer (garis tepi tipis atas/bawah)
  [-0.0, 3.0].forEach((dy) => {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.1), mat('#6FA8D8'));
    edge.position.set(0, 0.6 + dy, -0.6);
    group.add(edge);
  });

  // --- sinar putih masuk (kiri) ---
  const whiteBeam = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.1), mat('#FFFFFF'));
  whiteBeam.position.set(-1.35, 2.1, -0.5);
  group.add(whiteBeam);
  // --- sinar merah lurus keluar (kanan) ---
  const redBeam = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.1), mat('#D94F3D'));
  redBeam.position.set(1.35, 2.1, -0.5);
  group.add(redBeam);

  // --- molekul udara: 24 bola kecil di wilayah atmosfer ---
  const molecules = [];
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), mat('#DCEBF2'));
    m.position.set(
      -1.4 + hash01(3, i) * 2.8,
      0.9 + hash01(7, i) * 2.4,
      -0.9 + hash01(11, i) * 0.8,
    );
    m.userData.base = m.position.clone();
    group.add(m);
    molecules.push(m);
  }

  // --- partikel BIRU terhambur: 48 butir, tiap butir terikat satu molekul
  // dan memancar ke arah acak (bola penuh: ke segala arah), loop 0..1.
  const blueDots = [];
  for (let i = 0; i < 48; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat('#3E7CC4', { transparent: true }));
    const mol = molecules[i % molecules.length];
    const th = hash01(13, i) * Math.PI * 2;
    const ph = Math.acos(2 * hash01(17, i) - 1);
    d.userData = {
      mol,
      dir: new THREE.Vector3(
        Math.sin(ph) * Math.cos(th),
        Math.cos(ph) * 0.8,
        Math.sin(ph) * Math.sin(th) * 0.6,
      ),
      seed: hash01(19, i),
      speed: 0.011 + hash01(23, i) * 0.008,
    };
    group.add(d);
    blueDots.push(d);
  }

  // --- partikel MERAH lurus: 14 butir mengalir lurus sepanjang sinar ---
  const redDots = [];
  for (let i = 0; i < 14; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), mat('#E86A4D'));
    d.userData = { seed: hash01(29, i), y: 2.1 + (hash01(31, i) - 0.5) * 0.3 };
    group.add(d);
    redDots.push(d);
  }

  const ticks = [
    (lf) => {
      // molekul bergetar halus (tidak pernah diam)
      molecules.forEach((m, i) => {
        m.position.x = m.userData.base.x + 0.05 * Math.sin(lf * 0.07 + i * 1.3);
        m.position.y = m.userData.base.y + 0.05 * Math.sin(lf * 0.09 + i * 2.1);
      });
      // biru: memancar keluar dari molekul, memudar seiring menjauh
      blueDots.forEach((d) => {
        const u = d.userData;
        const t = ((lf * u.speed * 30 + u.seed) % 1);
        const r = 0.15 + t * 1.7;
        d.position.copy(u.mol.position).addScaledVector(u.dir, r);
        d.material.opacity = 0.95 * (1 - t * 0.8);
        d.visible = t < 0.97;
      });
      // merah: lurus, kecepatan tetap, tanpa menyebar
      redDots.forEach((d) => {
        const t = ((lf * 0.012 + d.userData.seed) % 1);
        d.position.set(-1.2 + t * 3.4, d.userData.y, -0.45);
      });
      whiteBeam.scale.x = 1 + 0.015 * Math.sin(lf * 0.10);
    },
  ];
  return { group, ticks };
}
