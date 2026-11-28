// world3d.js — environment low-poly prosedural (Step 0).
// Warna kontekstual bebas (bukan palet Kertas Editorial): padang hijau
// lembut + langit biru (di main.js), hindari neon/terlalu jenuh.
// Anggaran: total scene < ~20.000 tris, < ~60 mesh.
import { toonGradient } from './benih3d.js';

export function buildWorld(THREE, scene) {
  const grad = toonGradient(THREE);
  const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
  const clouds = [];

  // --- tanah: lingkaran besar + 2 bukit gepeng ---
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

  // --- pohon low-poly: batang silinder + 2 kerucut (4 pohon) ---
  const tree = (x, z, s, leafColor) => {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14 * s, 0.2 * s, 1.1 * s, 7),
      toon({ color: '#8A6F55' }),
    );
    trunk.position.y = 0.55 * s; trunk.castShadow = true;
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.95 * s, 1.9 * s, 7), toon({ color: leafColor }));
    c1.position.y = 1.9 * s; c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.65 * s, 1.3 * s, 7), toon({ color: leafColor }));
    c2.position.y = 2.9 * s; c2.castShadow = true;
    t.add(trunk, c1, c2);
    t.position.set(x, 0, z);
    scene.add(t);
    return t;
  };
  // Pohon di dalam frustum kamera (fov 40, aspek 9:16 — setengah lebar
  // frame hanya ~0,205 x jarak): dua pohon membingkai Benih, dua di belakang.
  tree(-2.3, -4.5, 1.15, '#5E8F6A');
  tree(2.4, -5, 1.35, '#6FA072');
  tree(-3.0, -8, 0.9, '#67986B');
  tree(3.0, -8.5, 1.0, '#5E8F6A');

  // --- batu: icosahedron segmen rendah (3 batu) ---
  const rock = (x, z, s, color) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), toon({ color }));
    m.scale.y = 0.65;
    m.position.set(x, s * 0.45, z);
    m.rotation.y = x * 1.7;
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  rock(-2.0, -3.0, 0.55, '#9A9A92');
  rock(2.6, -6, 0.6, '#8F8F88');
  rock(2.2, -7.5, 0.45, '#A3A39B');

  // --- awan: 4 gugus bola gepeng putih (bergerak di ambient3d.js) ---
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
    scene.add(c);
    clouds.push(c);
    return c;
  };
  cloud(-6, 7.5, -12, 1.2);
  cloud(5, 8.5, -16, 1.5);
  cloud(0.5, 6.8, -18, 1.0);
  cloud(9, 7.2, -10, 0.9);

  return { clouds };
}
