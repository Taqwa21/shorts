// world3d.js — environment low-poly untuk POC 2.
// Adaptasi world3d.js POC 1 (tanah + bukit + semak + batu + awan; tanpa
// pohon besar di tepi frame) + BARU: rumput bergoyang + bunga (untuk
// ambient motion) — semuanya di z <= -1,5 dan y dunia >= ~0,5 m supaya
// TIDAK PERNAH masuk pita subtitle y 1440-1610 (lihat story.js).
// Warna kontekstual bebas (bukan palet Kertas Editorial): padang hijau
// lembut + langit biru (di main.js), hindari neon/terlalu jenuh.
// Anggaran: total scene < ~20.000 tris, < ~60 mesh.
import { toonGradient } from '../../../../engine/benih3d.js';

export function buildWorld(THREE, scene) {
  const grad = toonGradient(THREE);
  const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
  const clouds = [];
  const grass = [];
  const flowers = [];

  // --- tanah: lingkaran besar + 2 bukit gepeng jauh ---
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(40, 40),
    toon({ color: '#8FAE87' }),
  );
  ground.name = 'ground';
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const hill = (x, z, r, h, color) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), toon({ color }));
    m.scale.y = h / r;
    m.position.set(x, 0, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  hill(-9, -14, 7, 1.8, '#7FA37A');
  hill(10, -16, 9, 2.2, '#93B184');

  // --- semak kecil jauh (pengganti pohon tepi frame): gepeng, tidak dominan ---
  const bush = (x, z, s, color) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), toon({ color }));
    m.scale.y = 0.55;
    m.position.set(x, s * 0.4, z);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  bush(-4.5, -10, 0.9, '#6FA072');
  bush(5, -11, 1.0, '#67986B');

  // --- batu kecil: icosahedron segmen rendah (2 batu) ---
  const rock = (x, z, s, color) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), toon({ color }));
    m.scale.y = 0.65;
    m.position.set(x, s * 0.45, z);
    m.rotation.y = x * 1.7;
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  rock(-2.2, -3.5, 0.5, '#9A9A92');
  rock(2.4, -4.5, 0.45, '#8F8F88');

  // --- rumput bergoyang (BARU POC 2): rumpun 3 kerucut, z -1,5..-4,5 ---
  const tuft = (x, z, s) => {
    const t = new THREE.Group();
    const mat = toon({ color: '#5E8F6A' });
    const mat2 = toon({ color: '#6FA072' });
    [[-0.09, 0, 0.9, mat], [0, 0, 1.15, mat2], [0.09, 0, 0.85, mat]].forEach(([dx, _dz, h, m]) => {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.07 * s, h * s, 5), m);
      blade.position.set(dx * s, (h * s) / 2, 0);
      blade.castShadow = true;
      t.add(blade);
    });
    t.position.set(x, 0, z);
    scene.add(t);
    grass.push(t);
    return t;
  };
  tuft(-3.2, -2.5, 1.0); tuft(-2.4, -4.0, 1.2); tuft(-1.7, -1.8, 0.9);
  tuft(1.6, -2.0, 1.0); tuft(2.3, -3.5, 1.1); tuft(3.1, -2.2, 0.9);
  tuft(-0.9, -4.2, 1.0); tuft(0.8, -4.6, 1.2);

  // --- bunga kecil (BARU POC 2): batang + kepala bulat, z -1,5..-3 ---
  const flower = (x, z, color) => {
    const fl = new THREE.Group();
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.025, 0.55, 6),
      toon({ color: '#5E8F6A' }),
    );
    stem.position.y = 0.275;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 8),
      toon({ color }),
    );
    head.position.y = 0.6;
    head.castShadow = true;
    fl.add(stem, head);
    fl.position.set(x, 0, z);
    scene.add(fl);
    flowers.push(fl);
    return fl;
  };
  flower(-2.9, -1.8, '#D9A05B'); flower(-1.2, -3.0, '#C58F70');
  flower(1.9, -1.7, '#D9A05B'); flower(2.8, -3.2, '#E8B4A0');
  flower(0.4, -2.6, '#C58F70');

  // --- awan: 3 gugus bola gepeng putih, tinggi (di luar jalur Benih) ---
  const cloudMat = toon({ color: '#FFFFFF' });
  const cloud = (x, y, z, s) => {
    const c = new THREE.Group();
    const puffs = [[0, 0, 0, 1], [1.1, -0.1, 0.2, 0.75], [-1.05, -0.15, -0.1, 0.7]];
    for (const [px, py, pz, ps] of puffs) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.7 * s * ps, 12, 8), cloudMat);
      p.scale.y = 0.55;
      p.position.set(px * s, py * s, pz * s);
      c.add(p);
    }
    c.position.set(x, y, z);
    c.userData.baseX = x;
    c.userData.baseY = y;
    scene.add(c);
    clouds.push(c);
    return c;
  };
  cloud(-6, 7.5, -12, 1.2);
  cloud(5, 8.5, -16, 1.5);
  cloud(0.5, 6.8, -18, 1.0);

  return { clouds, grass, flowers };
}
