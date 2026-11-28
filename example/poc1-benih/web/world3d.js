// world3d.js — environment low-poly SEDERHANA untuk POC 1.
// Adaptasi world3d.js Step 0 yang disederhanakan: Benih jadi fokus.
// DIHAPUS vs Step 0: 4 pohon besar di tepi frame (QC Step 0 mencatat
// pohon terlalu dominan) + 1 batu. TERSISA: tanah lembut + 2 bukit jauh
// + 2 semak kecil jauh + 2 batu kecil + 3 awan tinggi.
// Warna kontekstual bebas (bukan palet Kertas Editorial): padang hijau
// lembut + langit biru (di main.js), hindari neon/terlalu jenuh.
// Anggaran: total scene < ~20.000 tris, < ~60 mesh.
import { toonGradient } from '../../../engine/benih3d.js';

export function buildWorld(THREE, scene) {
  const grad = toonGradient(THREE);
  const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
  const clouds = [];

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
    scene.add(c);
    clouds.push(c);
    return c;
  };
  cloud(-6, 7.5, -12, 1.2);
  cloud(5, 8.5, -16, 1.5);
  cloud(0.5, 6.8, -18, 1.0);

  return { clouds };
}
