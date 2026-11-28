// benih3d.js — MODEL KANONIS Benih 3D low-poly prosedural (POC 1).
//
// Satu-satunya sumber kebenaran bentuk Benih 3D. Menggantikan draf Step 0
// (example/test3d-step0/web/benih3d.js — JANGAN diubah, hanya referensi).
// Spesifikasi mengikat: assessment §4 (cast.js) + koreksi Ageel 28 Nov 2026:
// Benih Step 0 sudah sesuai tapi TERLALU TINGGI — dibuat LEBIH PENDEK dan
// LEBIH LUCU (chibi). Hanya proporsi tinggi badan yang berubah; warna/ciri
// tetap. Default bodyH = 1.4u (rekomendasi chibi); varian 2.0 (baseline
// Step 0) dan 1.6 tetap didukung.
//
// Proporsi (u = 0,9 m): botY = 0,25u, topY = botY + bodyH, lebar r = 0,75u
// TETAP (badan lebih pendek = tetes lebih bulat/gemuk). Wajah:
// cy = topY − 0,62u, eyeDX = 0,27u, eyeR = 0,15u, mouthY = topY − 1,02u.
// Perut: y = botY + 0,175·bodyH, scale.y = 0,125·bodyH (0,25 pada bodyH 2.0).
// Lengan: y = botY + 0,425·bodyH. Tunas: batang dari topY sepanjang 0,42u,
// daun di topY + 0,32u, kuncup di topY + 0,02u. Kaki di y ≈ 0,07u.
//
// PENTING: posisi z mata/pipi/mulut/perut/hidung TIDAK di-hardcode —
// dihitung dari radius profil tetes aktual pada ketinggian y masing-masing
// (radiusAt), lalu tambah offset kecil ke luar permukaan, supaya tidak
// tenggelam dan tidak melayang di semua varian bodyH.
// POC 2 (28 Nov 2026): pipi + alis memakai rumus lingkaran
// z = sqrt(R(y)^2 - x^2) — radiusAt(y) saja SALAH untuk fitur di x != 0
// (jarak titik ke sumbu jadi > R, pipi melayang di luar siluet — B2).
// Lengan memakai pivot setArmAngle (B3): ujung dalam kapsul selalu
// tertanam di badan, berapa pun sudut rotasinya.
// Ekspresi diperkuat (B4): droop berpikir 14° -> 28°, alis asimetris
// lebih kuat, mulut menjelaskan lebih besar + lidah lebih besar.
// View samping: KEPUTUSAN POC 2 = opsi (b) BATASI ke depan + 3/4.
// Alasan: badan lathe simetris radial — wajah profil yang terbaca butuh
// geometri profil asimetris (teardropProfilePath cast.js) + fitur wajah
// khusus samping, yaitu remodel, bukan perbaikan kecil; risikonya
// merusak model kanonis yang sudah terverifikasi POC 1. setView('samping')
// tetap ada untuk kompatibilitas, tapi TIDAK dipakai shot POC 2.
//
// Warna identitas (TETAP): badan sage #A8B5A0, perut krem #F5F1E8,
// daun/batang #7A8B74, kuncup + pipi terracotta #C58F70, outline/kaki
// charcoal #30383B, mata putih #FFFFFF + pupil charcoal.
// Material: MeshToonMaterial + gradientMap 2-stop (pola Step 0 /
// roman-world.js); body DoubleSide; castShadow pada body/daun/lengan.
// Primitif prosedural saja — TANPA model eksternal (GLTF/Blender).
//
// Grup origin di kaki (y=0) supaya tilt/squash bertumpu di kaki.
// Bagian bernama di g.userData.parts: body, belly, leafL, leafR, stem,
// eyeL, eyeR, cheekL, cheekR, mouth, footL, footR, armL, armR, bud,
// browL, browR, nose (+ sparkle untuk ekspresi terkejut).

export const BENIH_COLORS = {
  body: '#A8B5A0',
  belly: '#F5F1E8',
  leaf: '#7A8B74',
  accent: '#C58F70', // kuncup + pipi
  charcoal: '#30383B',
  white: '#FFFFFF',
};

export const BENIH_EXPRESSIONS = ['senang', 'penasaran', 'berpikir', 'terkejut', 'menjelaskan'];
export const BENIH_POSES = ['berdiri', 'menunjuk', 'melayang'];
export const BENIH_VIEWS = ['depan', 'tiga-perempat', 'samping'];

// gradientMap 2-stop, dipakai bersama semua material toon Benih.
export function toonGradient(THREE) {
  const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 2, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

const U = 0.9; // 1 unit desain = 0,9 m

// Sampel satu kurva bezier kubik (x = radius, y = tinggi, dalam meter).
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

// Profil tetes tampak depan (port teardropPath cast.js, sumbu y ke atas),
// diparameterisasi bodyH (dalam satuan u). Struktur bezier SAMA seperti
// Step 0; yang berubah hanya topY/botY/H — lebar r = 0,75u TETAP.
function teardropProfile(bodyH) {
  const r = 0.75 * U, botY = 0.25 * U, topY = botY + bodyH * U, H = topY - botY;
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

// Radius profil tetes pada ketinggian y (meter), interpolasi linear dari
// sampel profil. pts terurut dari puncak (y besar) ke bawah (y kecil).
function radiusAt(pts, y) {
  if (y >= pts[0][1]) return Math.max(pts[0][0], 0);
  const last = pts[pts.length - 1];
  if (y <= last[1]) return Math.max(last[0], 0);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    if (y <= y0 && y >= y1) {
      const t = y1 === y0 ? 0 : (y0 - y) / (y0 - y1);
      return x0 + (x1 - x0) * t;
    }
  }
  return 0;
}

export function buildBenih(THREE, spec = {}) {
  const bodyH = spec.bodyH == null ? 1.4 : spec.bodyH; // satuan u; default chibi
  const bodyW = spec.bodyW == null ? 1.5 : spec.bodyW; // satuan u; lebar 1,5u
  const expression = spec.expression || 'senang';
  const pose = spec.pose || 'berdiri';
  const view = spec.view || 'depan';
  const hs = bodyW / 1.5; // faktor skala horizontal (1,0 pada default)

  const grad = toonGradient(THREE);
  const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
  const g = new THREE.Group();
  g.name = 'benih';

  const botY = 0.25 * U, topY = botY + bodyH * U;
  const profile = teardropProfile(bodyH);
  // Radius permukaan pada ketinggian y, sudah termasuk skala horizontal —
  // dipakai untuk posisi z semua fitur wajah/perut/hidung.
  const surfR = (y) => radiusAt(profile, y) * hs;
  const eyeR = 0.15 * U, eyeDX = 0.27 * U;
  const cy = topY - 0.62 * U;
  const mouthY = topY - 1.02 * U;
  const armY = (0.25 + 0.425 * bodyH) * U;

  // --- badan tetes (LatheGeometry dari profil tetes) ---
  const profilePts = profile.map(([x, y]) => new THREE.Vector2(Math.max(x, 0), y));
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(profilePts, 24),
    toon({ color: BENIH_COLORS.body, side: THREE.DoubleSide }),
  );
  body.name = 'body'; body.castShadow = true;
  body.scale.set(hs, 1, hs);
  g.add(body);

  // --- perut krem (elips di depan bawah badan) ---
  // z pusat = radius permukaan − 0,06 m: tepi atas tetap di luar permukaan
  // (miring rotation.x 0,30 seperti Step 0) dan terbaca sebagai elips.
  const bellyY = (0.25 + 0.175 * bodyH) * U;
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 14),
    toon({ color: BENIH_COLORS.belly }),
  );
  belly.name = 'belly';
  belly.scale.set(0.36, 0.125 * bodyH, 0.12);
  belly.position.set(0, bellyY, surfR(bellyY) - 0.06);
  belly.rotation.x = 0.30;
  g.add(belly);

  // --- tunas: batang tipis + TEPAT 2 daun + kuncup terracotta ---
  // Dikelompokkan dalam sprout group berporos di pangkal batang (topY)
  // supaya droop (berpikir 14°) memutar seluruh tunas dari pangkalnya.
  const sprout = new THREE.Group();
  sprout.name = 'sprout';
  sprout.position.set(0, topY, 0);
  g.add(sprout);
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02 * U, 0.025 * U, 0.42 * U, 8),
    toon({ color: BENIH_COLORS.leaf }),
  );
  stem.name = 'stem';
  stem.position.set(0, 0.21 * U, 0);
  stem.castShadow = true; sprout.add(stem);

  const leafGeo = new THREE.SphereGeometry(1, 12, 8);
  const leafMat = toon({ color: BENIH_COLORS.leaf });
  const mkLeaf = (name, side) => {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.name = name;
    leaf.scale.set(0.16 * U, 0.08 * U, 0.03 * U);
    leaf.position.set(side * 0.13 * U, 0.32 * U, 0);
    leaf.rotation.z = -side * 0.6; // daun miring ke luar
    leaf.castShadow = true; sprout.add(leaf);
    return leaf;
  };
  const leafL = mkLeaf('leafL', -1);
  const leafR = mkLeaf('leafR', 1);
  const bud = new THREE.Mesh(
    new THREE.SphereGeometry(0.05 * U, 10, 8),
    toon({ color: BENIH_COLORS.accent }),
  );
  bud.name = 'bud';
  bud.position.set(0, 0.02 * U, 0);
  sprout.add(bud);

  // --- wajah: mata bulat (bola putih + pupil + highlight), pipi, mulut ---
  // z mata = radius permukaan di cy + 0,02: bola putih (setengah tebal
  // 0,5·eyeR) tertanam ~0,05 ke badan, depan menonjol ~0,09 — menempel,
  // tidak tenggelam, tidak melayang.
  const whiteMat = toon({ color: BENIH_COLORS.white });
  const pupilMat = toon({ color: BENIH_COLORS.charcoal });
  const mkEye = (name, side) => {
    const eye = new THREE.Group();
    eye.name = name;
    eye.position.set(side * eyeDX * hs, cy, surfR(cy) + 0.02);
    const white = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 16, 12), whiteMat);
    white.scale.set(1, 1, 0.5);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.48, 12, 10), pupilMat);
    pupil.scale.set(1, 1, 0.5);
    pupil.position.set(0, 0, eyeR * 0.45);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.14, 8, 6), whiteMat);
    hl.position.set(-eyeR * 0.3, eyeR * 0.35, eyeR * 0.62);
    // Mata senang = busur tertutup (∩), tanpa bola mata (cast.js §4.4).
    // Torus setengah (arc π) = paruh atas = ∩; tube tebal supaya terbaca.
    const happyArc = new THREE.Mesh(
      new THREE.TorusGeometry(eyeR * 0.85, 0.022 * U, 8, 20, Math.PI),
      toon({ color: BENIH_COLORS.charcoal }),
    );
    happyArc.name = name + '-happyArc';
    happyArc.position.set(0, 0, eyeR * 0.55);
    happyArc.visible = false;
    eye.add(white, pupil, hl, happyArc);
    eye.userData = { white, pupil, hl, happyArc };
    g.add(eye);
    return eye;
  };
  const eyeL = mkEye('eyeL', -1);
  const eyeR_ = mkEye('eyeR', 1);

  // --- alis (BARU di POC 1 — Step 0 tidak punya alis) ---
  // Busur torus tipis di atas mata; diputar/diangkat per ekspresi.
  // browY = cy + 1,7·eyeR (di atas mata, sumbu y ke atas).
  const browY = cy + 1.7 * eyeR;
  const browGeo = new THREE.TorusGeometry(0.11 * U, 0.02 * U, 6, 16, Math.PI * 0.75);
  const browMat = toon({ color: BENIH_COLORS.charcoal });
  // B2 (POC 2): z alis dari rumus lingkaran penampang badan pada browY,
  // bukan radiusAt(y) mentah — alis di x != 0 harus menempel permukaan.
  const surfZ = (y, x) => Math.sqrt(Math.max(surfR(y) * surfR(y) - x * x, 0));
  const mkBrow = (name, side) => {
    const brow = new THREE.Mesh(browGeo, browMat);
    brow.name = name;
    brow.position.set(side * eyeDX * hs, browY, surfZ(browY, side * eyeDX * hs) + 0.01);
    brow.rotation.z = Math.PI * 0.125; // pusatkan busur di atas (∩)
    g.add(brow);
    return brow;
  };
  const browL = mkBrow('browL', -1);
  const browR = mkBrow('browR', 1);

  // --- pipi terracotta ---
  // B2 (POC 2): z pipi dari rumus lingkaran penampang badan pada cheekY:
  // z = sqrt(R(y)^2 - x^2). Rumus lama (surfR(cheekY) + 0,005) memakai
  // radius di x = 0, sehingga titik pipi (x = ±0,4455u) berjarak
  // sqrt(x^2 + z^2) > R dari sumbu — pipi melayang di luar siluet,
  // paling jelas di view 3/4. Pipi jauh juga DISEMBUNYIKAN pada 3/4
  // dan samping (lihat setView) — pola yang sama seperti mata jauh
  // yang disembunyikan pada view samping.
  const cheekMat = toon({ color: BENIH_COLORS.accent, transparent: true, opacity: 0.55 });
  const cheekY = mouthY - 0.3 * eyeR;
  const mkCheek = (name, side) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), cheekMat);
    cheek.name = name;
    cheek.scale.set(0.42 * eyeR, 0.30 * eyeR, 0.02 * U);
    const cheekX = side * eyeDX * 1.65 * hs;
    cheek.position.set(cheekX, cheekY, surfZ(cheekY, cheekX) + 0.008);
    g.add(cheek);
    return cheek;
  };
  const cheekL = mkCheek('cheekL', -1);
  const cheekR = mkCheek('cheekR', 1);

  // --- mulut: 3 varian dalam satu grup (assessment §7.4) ---
  // PERBAIKAN cacat Step 0 ("mulut terbaca sebagai dua goresan kecil"):
  // senyum torus BESAR (r 0,17u, tube 0,032u — ~2× Step 0) + lidah
  // terracotta, grup dimiringkan rotation.x −0,10 mengikuti lengkung badan.
  // z grup = radius permukaan di mouthY + 0,005 (pusat torus menempel).
  const mouth = new THREE.Group();
  mouth.name = 'mouth';
  mouth.position.set(0, mouthY, surfR(mouthY) + 0.005);
  mouth.rotation.x = -0.10;
  g.add(mouth);
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.17 * U, 0.032 * U, 10, 24, Math.PI),
    toon({ color: BENIH_COLORS.charcoal }),
  );
  smile.name = 'mouth-smile';
  smile.position.set(0, 0.02 * U, 0.01);
  smile.rotation.z = Math.PI; // arc bawah = senyum (∪)
  mouth.add(smile);
  const mouthO = new THREE.Mesh(
    new THREE.SphereGeometry(1, 14, 10),
    toon({ color: BENIH_COLORS.charcoal }),
  );
  mouthO.name = 'mouth-o';
  mouthO.visible = false;
  mouth.add(mouthO);
  const mouthFlat = new THREE.Mesh(
    new THREE.BoxGeometry(0.14 * U, 0.02 * U, 0.025 * U),
    toon({ color: BENIH_COLORS.charcoal }),
  );
  mouthFlat.name = 'mouth-flat';
  mouthFlat.position.set(0, 0, 0.01);
  mouthFlat.visible = false;
  mouth.add(mouthFlat);
  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    toon({ color: BENIH_COLORS.accent }),
  );
  tongue.name = 'mouth-tongue';
  tongue.scale.set(0.085 * U, 0.045 * U, 0.03 * U);
  tongue.position.set(0, -0.10 * U, 0.015);
  mouth.add(tongue);

  // --- hidung kecil (HANYA view samping; lihat setView) ---
  // Di tepi depan badan (z = radius permukaan + 0,005, x = 0): setelah
  // rotasi Y 90°, hidung menonjol ke +x, melewati siluet badan.
  const noseY = topY - 0.82 * U;
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    toon({ color: BENIH_COLORS.body }),
  );
  nose.name = 'nose';
  nose.scale.set(0.07 * U, 0.06 * U, 0.05 * U);
  nose.position.set(0, noseY, surfR(noseY) + 0.005);
  nose.visible = false;
  g.add(nose);

  // --- kilau "aha" (terkejut): bintang 4-titik terracotta ---
  const sparkle = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.05 * U, 0),
    toon({ color: BENIH_COLORS.accent }),
  );
  sparkle.name = 'sparkle';
  sparkle.scale.set(1, 1, 0.4);
  sparkle.position.set(eyeDX * 2.1 * hs, cy + 2.3 * eyeR, surfR(cy + 2.3 * eyeR) + 0.02);
  sparkle.visible = false;
  g.add(sparkle);

  // --- lengan sederhana (kapsul, tangan menyatu) ---
  const armGeo = new THREE.CapsuleGeometry(0.05 * U, 0.32 * U, 4, 10);
  const armMat = toon({ color: BENIH_COLORS.body });
  const mkArm = (name, side) => {
    const arm = new THREE.Mesh(armGeo, armMat);
    arm.name = name;
    arm.position.set(side * 0.70 * U * hs, armY, 0);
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
    foot.position.set(side * 0.2 * 1.5 * U * hs, 0.07 * U, 0.05 * U);
    g.add(foot);
    return foot;
  };
  const footL = mkFoot('footL', -1);
  const footR = mkFoot('footR', 1);

  // Bagian bernama untuk animator (kontrak POC 1).
  const parts = {
    body, belly, leafL, leafR, stem, eyeL, eyeR: eyeR_,
    cheekL, cheekR, mouth, footL, footR, armL, armR, bud,
    browL, browR, nose, sparkle,
  };
  g.userData.parts = parts;

  // Transform dasar (untuk restore di setPose/setExpression).
  const base = {
    armL: { pos: armL.position.clone(), rot: armL.rotation.clone() },
    armR: { pos: armR.position.clone(), rot: armR.rotation.clone() },
    footL: { pos: footL.position.clone() },
    footR: { pos: footR.position.clone() },
    browL: { pos: browL.position.clone(), rot: browL.rotation.clone() },
    browR: { pos: browR.position.clone(), rot: browR.rotation.clone() },
    eyeL: { pos: eyeL.position.clone() },
    eyeR: { pos: eyeR_.position.clone() },
  };
  g.userData.benih = {
    spec: { bodyH, bodyW, expression, pose, view },
    base, sprout, cheekMat, mouthParts: { smile, mouthO, mouthFlat, tongue },
    eyeR, eyeDX, armY, hs,
  };

  setExpression(g, expression);
  setPose(g, pose);
  setView(g, view);
  return g;
}

// ---------- ekspresi ----------
// Mekanisme (assessment §7.4): varian mulut (senyum torus / "o" bola
// pipih / garis datar box tipis), skala/offset pupil, alis diputar/diangkat,
// opacity pipi (senang 0,85 / normal 0,55 / sedih 0,30 — POC 1 hanya
// memakai 5 ekspresi, jadi sedih tidak ada; nilai normal dipakai di
// keempat ekspresi non-senang), droop tunas (berpikir 14°).
export function setExpression(group, name) {
  if (!BENIH_EXPRESSIONS.includes(name)) {
    throw new Error(`ekspresi tidak dikenal: ${name} (pilihan: ${BENIH_EXPRESSIONS.join(', ')})`);
  }
  const st = group.userData.benih;
  const P = group.userData.parts;
  const { eyeR } = st;
  const { smile, mouthO, mouthFlat, tongue } = st.mouthParts;

  const eyes = [P.eyeL, P.eyeR];
  const setEyeScale = (sx, sy) => eyes.forEach((e) => e.scale.set(sx, sy, 1));
  const setPupil = (dx, dy, s = 1) => eyes.forEach((e) => {
    const p = e.userData.pupil;
    p.position.set(dx, dy, eyeR * 0.45);
    p.scale.set(s, s, 0.5);
  });
  const showEyeBalls = (show) => eyes.forEach((e) => {
    e.userData.white.visible = show;
    e.userData.pupil.visible = show;
    e.userData.hl.visible = show;
    e.userData.happyArc.visible = !show;
  });
  const setBrow = (brow, liftY, tilt) => {
    brow.visible = true;
    brow.position.y = st.base[brow.name].pos.y + liftY;
    brow.rotation.z = st.base[brow.name].rot.z + tilt;
  };
  const hideBrows = () => { P.browL.visible = false; P.browR.visible = false; };
  const setMouth = (kind, oScale = null) => {
    smile.visible = kind === 'senyum';
    mouthO.visible = kind === 'o';
    mouthFlat.visible = kind === 'datar';
    tongue.visible = kind === 'senyum' || kind === 'bicara';
    if (kind === 'o' && oScale) mouthO.scale.set(...oScale);
    if (kind === 'bicara') {
      mouthO.visible = true;
      // B4 (POC 2): mulut menjelaskan JAUH lebih besar dari "o" penasaran
      // (0,78/0,95 vs 0,42 eyeR) + lidah lebih besar, supaya pasangan
      // penasaran vs menjelaskan terbaca jelas di frame full-res.
      mouthO.scale.set(0.78 * eyeR, 0.95 * eyeR, 0.6 * eyeR);
      // Lidah MENYEMBUL di bawah oval: pusat y -0,11u (bawah oval
      // -0,128 m) + z 0,03 ke depan permukaan oval — bila di tengah oval
      // (posisi lama y -0,05u, z 0,015) lidah tenggelam di belakang
      // bola mulut dan tidak terlihat sama sekali.
      tongue.scale.set(0.10 * U, 0.05 * U, 0.04 * U);
      tongue.position.set(0, -0.11 * U, 0.03);
    } else {
      tongue.scale.set(0.085 * U, 0.045 * U, 0.03 * U);
      tongue.position.set(0, -0.10 * U, 0.015);
    }
  };

  // Reset bersama: mata normal, pupil tengah, tunas tegak, sparkle mati.
  setEyeScale(1, 1);
  setPupil(0, 0, 1);
  showEyeBalls(true);
  st.sprout.rotation.z = 0;
  mouthFlat.rotation.z = 0;
  P.sparkle.visible = false;
  st.cheekMat.opacity = 0.55;

  if (name === 'senang') {
    showEyeBalls(false); // mata busur ∩, tanpa bola mata
    hideBrows(); // senang tidak pakai alis (cast.js)
    setMouth('senyum');
    st.cheekMat.opacity = 0.85;
  } else if (name === 'penasaran') {
    setEyeScale(1.15, 1.15);
    setPupil(0, 0.25 * eyeR, 1); // pupil terangkat ke atas (3D: y ke atas = +)
    // B4 (POC 2): alis kiri penasaran LEBIH terangkat/miring (0,55 eyeR,
    // tilt 0,30) — pembeda vs menjelaskan yang alisnya naik dua-duanya.
    setBrow(P.browL, 0.55 * eyeR, 0.30);
    setBrow(P.browR, 0, 0);
    setMouth('o', [0.42 * eyeR * 0.8, 0.42 * eyeR, 0.42 * eyeR * 0.4]);
  } else if (name === 'berpikir') {
    setEyeScale(1, 1.12); // mata sedikit lebih tinggi
    setPupil(-0.15 * eyeR, 0.55 * eyeR, 1); // pupil JELAS terangkat (3D: +y)
    // B4 (POC 2): asimetri alis DIPERKUAT (kiri naik 0,85 eyeR + miring
    // 0,32; kanan TURUN 0,05 eyeR + miring -0,28), mulut datar miring,
    // droop tunas 14° -> 28° — harus terlihat jelas di frame full-res.
    setBrow(P.browL, 0.85 * eyeR, 0.32);
    setBrow(P.browR, -0.05 * eyeR, -0.28);
    setMouth('datar');
    mouthFlat.rotation.z = 0.10;
    st.sprout.rotation.z = -28 * Math.PI / 180; // droop tunas 28°
  } else if (name === 'terkejut') {
    setEyeScale(1.3, 1.3);
    setPupil(0, 0, 0.42 / 0.48); // pupil relatif lebih kecil
    setBrow(P.browL, 0.5 * eyeR, 0);
    setBrow(P.browR, 0.5 * eyeR, 0);
    setMouth('o', [0.62 * eyeR * 0.8, 0.62 * eyeR, 0.62 * eyeR * 0.4]);
    P.sparkle.visible = true;
  } else if (name === 'menjelaskan') {
    setEyeScale(1, 1);
    setPupil(0, 0, 1);
    // B4 (POC 2): alis menjelaskan naik DUA-DUANYA lebih tinggi
    // (0,45 eyeR) — beda dari penasaran yang hanya kiri naik.
    setBrow(P.browL, 0.45 * eyeR, 0);
    setBrow(P.browR, 0.45 * eyeR, 0);
    setMouth('bicara');
  }
  // Skala mata dasar ekspresi ini — dipakai animator (blink) supaya blink
  // mengalikan skala ekspresi, bukan menimpanya (POC 2).
  st.eyeScale = { x: P.eyeL.scale.x, y: P.eyeL.scale.y };
  // Droop tunas dasar ekspresi ini — dipakai animator (sway) supaya sway
  // menambah di atas droop, bukan menimpanya (POC 2).
  st.sproutDroop = st.sprout.rotation.z;
  st.spec.expression = name;
  return group;
}

// ---------- pose ----------
// B3 (POC 2) — pivot lengan: kapsul lengan diposisikan dari BAHU
// (±0,70u, armY) sepanjang arah sumbu hasil rotasi, dengan EMBED 0,08u:
// pusat = bahu + 0,08u * arah, sehingga ujung dalam kapsul
// (= pusat − 0,21u * arah) selalu tertanam ~0,13u DI DALAM badan,
// berapa pun sudut rotasinya. Rumus lama menaruh pusat di posisi
// absolut (0,88u, armY + 0,28u) saat menunjuk — ujung dalam jatuh
// 0,175u DI ATAS bahu sehingga lengan tampak lepas. setArmAngle dipakai
// setPose DAN animator (melambai/menunjuk di POC 2) supaya tidak ada
// lompatan posisi saat pose berubah.
const ARM_HALF = 0.21 * U; // setengah panjang kapsul (0,32u batang + 2x0,05u ujung)
const ARM_EMBED = 0.08 * U;
export function setArmAngle(group, side, angle) {
  const st = group.userData.benih;
  const P = group.userData.parts;
  const arm = side === 'L' ? P.armL : P.armR;
  const sgn = side === 'L' ? -1 : 1;
  // Arah sumbu kapsul setelah rotation.z = angle: (+Y) -> (-sin, cos).
  const dirX = -Math.sin(angle), dirY = Math.cos(angle);
  arm.rotation.z = angle;
  arm.position.set(
    sgn * 0.70 * U * st.hs + ARM_EMBED * dirX,
    st.armY + ARM_EMBED * dirY,
    0,
  );
  return group;
}

// Implementasi via rotasi/translasi bagian bernama (dari transform dasar).
export function setPose(group, name) {
  if (!BENIH_POSES.includes(name)) {
    throw new Error(`pose tidak dikenal: ${name} (pilihan: ${BENIH_POSES.join(', ')})`);
  }
  const st = group.userData.benih;
  const P = group.userData.parts;
  // Lengan selalu lewat setArmAngle (B3) — bukan restore posisi absolut.
  setArmAngle(group, 'L', 0.5);
  setArmAngle(group, 'R', -0.5);
  P.footL.position.copy(st.base.footL.pos);
  P.footR.position.copy(st.base.footR.pos);

  if (name === 'menunjuk') {
    // Lengan kanan terangkat diagonal ke atas (ke arah diagram).
    // Ujung dalam tetap tertanam di bahu via setArmAngle (B3).
    setArmAngle(group, 'R', -1.05);
  } else if (name === 'melayang') {
    // Kaki +0,14u, kedua lengan terangkat ke luar-atas.
    P.footL.position.y += 0.14 * U;
    P.footR.position.y += 0.14 * U;
    setArmAngle(group, 'L', 1.05);
    setArmAngle(group, 'R', -1.05);
  }
  st.spec.pose = name;
  return group;
}

// ---------- view ----------
// depan = rotasi Y 0; tiga-perempat = rotasi Y +0,6 rad (~35°);
// samping = rotasi Y 90° + sembunyikan mata jauh (eyeR: setelah rotasi
// +90°, eyeR jatuh di sisi jauh kamera) + tampilkan hidung kecil di tepi
// depan badan. CATATAN: lathe body simetris radial, jadi profil samping
// TIDAK memakai bentuk asimetris teardropProfilePath cast.js — view dicapai
// murni lewat rotasi grup (sesuai assessment §7.4); asimetri profil adalah
// keterbatasan yang didokumentasikan, bukan bug.
export function setView(group, name) {
  if (!BENIH_VIEWS.includes(name)) {
    throw new Error(`view tidak dikenal: ${name} (pilihan: ${BENIH_VIEWS.join(', ')})`);
  }
  const P = group.userData.parts;
  // B2 (POC 2): pipi jauh (+x, cheekR) DISEMBUNYIKAN pada 3/4 dan samping
  // — setelah rotasi Y, pipi jauh jatuh di sisi jauh dan melayang di luar
  // siluet; pola yang sama seperti mata jauh pada view samping.
  if (name === 'depan') {
    group.rotation.y = 0;
    P.nose.visible = false;
    P.eyeL.visible = true; P.eyeR.visible = true;
    P.cheekL.visible = true; P.cheekR.visible = true;
  } else if (name === 'tiga-perempat') {
    group.rotation.y = 0.6;
    P.nose.visible = false;
    P.eyeL.visible = true; P.eyeR.visible = true;
    P.cheekL.visible = true; P.cheekR.visible = false;
  } else if (name === 'samping') {
    group.rotation.y = Math.PI / 2;
    P.nose.visible = true;
    P.eyeL.visible = true; P.eyeR.visible = false; // mata jauh disembunyikan
    P.cheekL.visible = true; P.cheekR.visible = false;
  }
  group.userData.benih.spec.view = name;
  return group;
}
