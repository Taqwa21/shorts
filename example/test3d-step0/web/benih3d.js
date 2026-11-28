// benih3d.js — DRAF Benih 3D low-poly prosedural (Step 0).
// Spesifikasi mengikat: assessment §4 (cast.js).
// Proporsi: tunas 0,5 : badan 2 : kaki 0,25 (u = h/2,75), u = 0,9 m.
// Warna identitas: badan sage #A8B5A0, perut krem #F5F1E8,
// daun/batang #7A8B74, kuncup + pipi terracotta #C58F70, outline/kaki #30383B.
// Material: MeshToonMaterial + gradientMap 2-stop (pola roman-world.js).
// Grup origin di kaki (y=0) supaya tilt/squash bertumpu di kaki.

export const BENIH_COLORS = {
  body: '#A8B5A0',
  belly: '#F5F1E8',
  leaf: '#7A8B74',
  accent: '#C58F70', // kuncup + pipi
  charcoal: '#30383B',
  white: '#FFFFFF',
};

// gradientMap 2-stop, dipakai bersama semua material toon Benih.
export function toonGradient(THREE) {
  const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 2, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

const U = 0.9; // 1 unit desain = 0,9 m

// Sampel satu kurva bezier kubik (x = radius, y = tinggi).
function cubic(p0, c1, c2, p1, n, out) {
  for (let i = 0; i <= n; i++) {
    const t = i / n, mt = 1 - t;
    out.push([
      mt * mt * mt * p0[0] + 3 * mt * mt * t * c1[0] + 3 * mt * t * t * c2[0] + t * t * t * p1[0],
      mt * mt * mt * p0[1] + 3 * mt * mt * t * c1[1] + 3 * mt * t * t * c2[1] + t * t * t * p1[1],
    ]);
  }
  return out;
}

// Profil tetes tampak depan (port teardropPath cast.js, sumbu y ke atas).
// Badan: botY 0,25u .. topY 2,25u, lebar w = 1,5u.
function teardropProfile() {
  const r = 0.75 * U, topY = 2.25 * U, botY = 0.25 * U, H = topY - botY;
  const midY = topY - H * 0.55;
  const pts = [];
  // Paruh atas: puncak -> titik terlebar.
  cubic([0, topY], [0.95 * r, topY - 0.28 * H], [r, midY],
    [0.92 * r, midY - 0.45 * (midY - botY)], 12, pts);
  // Paruh bawah: titik terlebar -> bawah membulat.
  pts.pop(); // buang duplikat sambungan
  cubic([0.92 * r, midY - 0.45 * (midY - botY)], [0.8 * r, botY + 0.25 * r],
    [0.45 * r, botY], [0, botY], 12, pts);
  return pts;
}

export function buildBenih(THREE) {
  const grad = toonGradient(THREE);
  const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
  const g = new THREE.Group();
  g.name = 'benih';

  // --- badan tetes (LatheGeometry dari profil tetes) ---
  const profile = teardropProfile().map(([x, y]) => new THREE.Vector2(Math.max(x, 0), y));
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 24),
    toon({ color: BENIH_COLORS.body, side: THREE.DoubleSide }),
  );
  body.name = 'body'; body.castShadow = true; g.add(body);

  // --- perut krem (elips di depan bawah badan) ---
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 14),
    toon({ color: BENIH_COLORS.belly }),
  );
  // Perut krem: elips di depan bawah badan. Di 3D, tambalan datar pada
  // badan yang melengkung akan "tenggelam" di tepinya — jadi perut dibuat
  // lebih pendek + dimiringkan sedikit ke depan (rotation.x) supaya tepian
  // atasnya tetap di luar permukaan badan dan terbaca sebagai elips,
  // bukan sabit/senyum.
  belly.name = 'belly';
  belly.scale.set(0.36, 0.25, 0.12);
  belly.position.set(0, 0.60, 0.55);
  belly.rotation.x = 0.30; // tepi atas condong ke luar (ke arah kamera)
  g.add(belly);

  // --- tunas: batang tipis + TEPAT 2 daun + kuncup terracotta ---
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02 * U, 0.025 * U, 0.42 * U, 8),
    toon({ color: BENIH_COLORS.leaf }),
  );
  stem.name = 'stem';
  stem.position.set(0, 2.25 * U + 0.21 * U, 0);
  stem.castShadow = true; g.add(stem);

  const leafGeo = new THREE.SphereGeometry(1, 12, 8);
  const leafMat = toon({ color: BENIH_COLORS.leaf });
  const mkLeaf = (name, side) => {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.name = name;
    leaf.scale.set(0.16 * U, 0.08 * U, 0.03 * U);
    leaf.position.set(side * 0.13 * U, 2.25 * U + 0.32 * U, 0);
    leaf.rotation.z = -side * 0.6; // daun miring ke luar
    leaf.castShadow = true; g.add(leaf);
    return leaf;
  };
  const leafL = mkLeaf('leafL', -1);
  const leafR = mkLeaf('leafR', 1);
  const bud = new THREE.Mesh(
    new THREE.SphereGeometry(0.05 * U, 10, 8),
    toon({ color: BENIH_COLORS.accent }),
  );
  bud.name = 'bud';
  bud.position.set(0, 2.25 * U + 0.02 * U, 0);
  g.add(bud);

  // --- wajah: mata bulat (bola putih + pupil + highlight), pipi, mulut ---
  const eyeR = 0.15 * U, eyeDX = 0.27 * U, cy = 2.25 * U - 0.62 * U;
  const whiteMat = toon({ color: BENIH_COLORS.white });
  const pupilMat = toon({ color: BENIH_COLORS.charcoal });
  const mkEye = (name, side) => {
    const eye = new THREE.Group();
    eye.name = name;
    eye.position.set(side * eyeDX, cy, 0.60 * U);
    const white = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 16, 12), whiteMat);
    white.scale.set(1, 1, 0.5);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.48, 12, 10), pupilMat);
    pupil.scale.set(1, 1, 0.5);
    pupil.position.set(0, 0, eyeR * 0.45);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.14, 8, 6), whiteMat);
    hl.position.set(-eyeR * 0.3, eyeR * 0.35, eyeR * 0.62);
    eye.add(white, pupil, hl);
    g.add(eye);
    return eye;
  };
  const eyeL = mkEye('eyeL', -1);
  const eyeR_ = mkEye('eyeR', 1);

  const mouthY = 2.25 * U - 1.02 * U;
  const cheekMat = toon({ color: BENIH_COLORS.accent, transparent: true, opacity: 0.55 });
  const mkCheek = (name, side) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), cheekMat);
    cheek.name = name;
    cheek.scale.set(0.42 * eyeR, 0.30 * eyeR, 0.02 * U);
    cheek.position.set(side * eyeDX * 1.65, mouthY - 0.3 * eyeR, 0.52 * U);
    g.add(cheek);
    return cheek;
  };
  const cheekL = mkCheek('cheekL', -1);
  const cheekR = mkCheek('cheekR', 1);

  // Mulut: senyum kecil (setengah torus bawah).
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.08 * U, 0.016 * U, 8, 20, Math.PI),
    toon({ color: BENIH_COLORS.charcoal }),
  );
  mouth.name = 'mouth';
  mouth.position.set(0, mouthY, 0.68 * U); // di depan permukaan badan (~0,66) supaya tidak tenggelam
  mouth.rotation.z = Math.PI; // arc bawah = senyum
  g.add(mouth);

  // --- lengan sederhana (kapsul, tangan menyatu) ---
  const armGeo = new THREE.CapsuleGeometry(0.05 * U, 0.32 * U, 4, 10);
  const armMat = toon({ color: BENIH_COLORS.body });
  const mkArm = (name, side) => {
    const arm = new THREE.Mesh(armGeo, armMat);
    arm.name = name;
    arm.position.set(side * 0.70 * U, 1.25 * U - 0.15 * U, 0);
    arm.rotation.z = side * 0.5; // ujung bawah mengarah ke luar
    arm.castShadow = true; g.add(arm);
    return arm;
  };
  const armL = mkArm('armL', -1);
  const armR = mkArm('armR', 1);

  // --- kaki: 2 elips gelap polos ---
  const footGeo = new THREE.SphereGeometry(1, 12, 8);
  const footMat = toon({ color: BENIH_COLORS.charcoal });
  const mkFoot = (name, side) => {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.name = name;
    foot.scale.set(0.11 * U, 0.06 * U, 0.13 * U);
    foot.position.set(side * 0.2 * 1.5 * U, 0.07 * U, 0.05 * U);
    g.add(foot);
    return foot;
  };
  const footL = mkFoot('footL', -1);
  const footR = mkFoot('footR', 1);

  // Bagian bernama untuk animator (kontrak Step 0).
  g.userData.parts = { body, belly, leafL, leafR, stem, eyeL, eyeR: eyeR_, cheekL, cheekR, mouth, footL, footR, armL, armR, bud };
  return g;
}
