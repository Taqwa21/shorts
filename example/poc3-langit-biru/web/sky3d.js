// sky3d.js — builder properti per shot POC 3 (selain Rayleigh, lihat rayleigh3d.js).
//
// Setiap builder mengembalikan { group, ticks } — ticks = daftar fungsi
// (lf, f) yang dipanggil ambient3d tiap frame supaya TIDAK ADA shot diam.
// Semua properti memakai MeshToonMaterial + gradientMap (toon low-poly).
// Warna kontekstual per adegan (§9 assessment): langit biru ya biru,
// senja ya hangat; saturasi > ~0,85 hanya aksen kecil (<10% frame).
import { toonGradient } from '../../../engine/benih3d.js';

const SPECTRUM = ['#D94F3D', '#E8862E', '#E8C33A', '#6FA96B', '#4E8FBF', '#4A5FBF', '#7A4FBF'];

// --- S1 HOOK: matahari low-poly besar + awan ekstra di langit siang ---
export function buildShot1Sun(THREE, grad) {
  const group = new THREE.Group();
  const mat = (g, color, extra = {}) => new THREE.MeshToonMaterial({ gradientMap: grad, color, ...extra });
  const sun = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 24),
    mat(grad, '#FFDF6B'),
  );
  sun.add(disc);
  const rays = [];
  for (let i = 0; i < 8; i++) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 4), mat(grad, '#FFD34D'));
    const a = (i / 8) * Math.PI * 2;
    ray.position.set(Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0);
    ray.rotation.z = a - Math.PI / 2;
    sun.add(ray);
    rays.push(ray);
  }
  sun.position.set(-2.2, 5.0, -14);
  group.add(sun);
  const ticks = [
    (lf) => { sun.rotation.z = 0.12 * Math.sin(lf * 0.01); },
    (lf) => { const s = 1 + 0.05 * Math.sin(lf * 0.06); rays.forEach((r) => r.scale.set(s, s, 1)); },
  ];
  return { group, ticks };
}

// --- S2 SETUP: prisma — sinar putih masuk, spektrum keluar ---
// Prisma segitiga di tengah (x ~0,3, y ~1,9); sinar putih dari kiri,
// kipas 7 warna ke kanan-bawah. Kipas "tumbuh" 30 frame pertama.
export function buildPrism(THREE, grad) {
  const group = new THREE.Group();
  const mat = (g, color, extra = {}) => new THREE.MeshToonMaterial({ gradientMap: grad, color, ...extra });
  const shape = new THREE.Shape();
  shape.moveTo(-0.7, -0.55); shape.lineTo(0.7, -0.55); shape.lineTo(0, 0.75); shape.closePath();
  const prism = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false }),
    mat(grad, '#BFE3F2', { transparent: true, opacity: 0.85 }),
  );
  prism.position.set(0.2, 1.9, -0.5);
  prism.castShadow = true;
  group.add(prism);

  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.16, 0.1),
    mat(grad, '#FFFFFF'),
  );
  beam.position.set(-1.2, 2.15, -0.5);
  beam.rotation.z = -0.10;
  group.add(beam);

  const fan = new THREE.Group();
  const bars = [];
  SPECTRUM.forEach((c, i) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.13, 0.1),
      mat(grad, c),
    );
    const a = -0.34 + i * 0.113; // kipas: merah paling bawah -> ungu paling atas
    bar.position.set(1.1, 1.85 - (i - 3) * 0.02, -0.5);
    bar.rotation.z = a;
    // geser sepanjang arah kipas supaya pangkal bertemu di prisma
    bar.position.x += Math.cos(a) * 0.0;
    bar.position.y += 0;
    fan.add(bar);
    bars.push(bar);
  });
  // pangkal kipas: geser tiap bar supaya ujung kiri bertemu di prisma
  bars.forEach((bar, i) => {
    const a = bar.rotation.z;
    bar.userData.baseRot = a;
    bar.position.set(0.2 + Math.cos(a) * 0.9, 1.9 + Math.sin(a) * 0.9 - 0.15, -0.5);
  });
  group.add(fan);

  const ticks = [
    (lf) => { // kipas tumbuh mengikuti narasi (frame 0-30 shot)
      const g = Math.min(1, lf / 30);
      fan.scale.set(g, 1, 1);
      fan.position.x = 0.2 * (1 - g);
    },
    (lf) => { beam.scale.x = 1 + 0.03 * Math.sin(lf * 0.12); },
    (lf) => { // kipas bergoyang pelan (bukan statis): rotasi absolut di sekitar pangkal
      bars.forEach((b, i) => { b.rotation.z = b.userData.baseRot + 0.015 * Math.sin(lf * 0.09 + i * 1.3); });
    },
  ];
  return { group, ticks };
}

// --- S4 UNGU: strip spektrum horizontal + lapisan ozon + mata ---
// Layout ringkas (lebar frame vertikal hanya ~±1,6 m di kedalaman diagram):
// strip spektrum horizontal di atas (ungu di kanan), pita ozon teal di
// bawahnya; sinar UNGU vertikal pendek dari segmen ungu berhenti di ozon
// (partikel ungu memudar di pita); sinar BIRU diagonal dari segmen biru
// lolos ke "mata" di kanan-bawah. Benih cameo kiri-bawah (story.js).
export function buildOzone(THREE, grad) {
  const group = new THREE.Group();
  const mat = (g, color, extra = {}) => new THREE.MeshToonMaterial({ gradientMap: grad, color, ...extra });
  const strip = new THREE.Group();
  SPECTRUM.forEach((c, i) => {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.1), mat(grad, c));
    seg.position.set((i - 3) * 0.44, 0, 0);
    strip.add(seg);
  });
  strip.position.set(0, 3.4, -1.0);
  group.add(strip);

  const ozone = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.35, 0.1),
    mat(grad, '#5FA8A0', { transparent: true, opacity: 0.55 }),
  );
  ozone.position.set(0, 2.55, -1.0);
  group.add(ozone);

  // sinar ungu: vertikal pendek, segmen ungu (x ~1,32) -> ozon, berhenti
  const violetBeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.55, 0.1),
    mat(grad, '#7A4FBF', { transparent: true, opacity: 0.9 }),
  );
  violetBeam.position.set(1.32, 2.9, -1.0);
  group.add(violetBeam);
  // sinar biru: diagonal dari segmen biru (x ~-0,44) ke mata
  const blueBeam = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.12, 0.1),
    mat(grad, '#4E8FBF'),
  );
  blueBeam.position.set(0.7, 2.2, -1.0);
  blueBeam.rotation.z = -1.29;
  group.add(blueBeam);

  // mata penerima: lingkaran putih + pupil charcoal
  const eye = new THREE.Group();
  const white = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), mat(grad, '#FFFFFF'));
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), mat(grad, '#30383B'));
  pupil.position.z = 0.06;
  eye.add(white, pupil);
  eye.position.set(0.95, 1.35, -1.0);
  group.add(eye);

  // partikel ungu yang diserap: turun dari strip, memudar di pita ozon
  const violetDots = [];
  for (let i = 0; i < 8; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(grad, '#7A4FBF', { transparent: true }));
    d.userData.seed = i * 0.7;
    group.add(d);
    violetDots.push(d);
  }
  // partikel biru yang lolos ke mata
  const blueDots = [];
  for (let i = 0; i < 10; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(grad, '#4E8FBF'));
    d.userData.seed = i * 0.9;
    group.add(d);
    blueDots.push(d);
  }
  const ticks = [
    (lf) => {
      violetDots.forEach((d) => {
        const t = ((lf * 0.02 + d.userData.seed) % 1);
        d.position.set(1.32, 3.15 - t * 0.55, -0.9);
        d.material.opacity = 0.9 * (1 - t);
        d.visible = t < 0.95;
      });
      blueDots.forEach((d) => {
        const t = ((lf * 0.015 + d.userData.seed) % 1);
        d.position.set(0.44 + t * 0.51, 3.1 - t * 1.75, -0.9);
      });
      pupil.scale.setScalar(1 + 0.08 * Math.sin(lf * 0.08));
    },
  ];
  return { group, ticks };
}

// --- S5 SUNSET: matahari rendah + atmosfer tebal berlapis ---
// Matahari oranye besar di cakrawala, turun perlahan. Tiga pita atmosfer
// (tembus pandang, makin hangat ke bawah) yang dilintasi sinar panjang;
// titik biru tersebar & memudar di sepanjang jalur, titik merah/jingga
// terus sampai ke tanah.
export function buildSunset(THREE, grad) {
  const group = new THREE.Group();
  const mat = (g, color, extra = {}) => new THREE.MeshToonMaterial({ gradientMap: grad, color, ...extra });
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 28),
    mat(grad, '#FF9E4D'),
  );
  sun.position.set(-3.0, 2.6, -16);
  group.add(sun);
  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 28),
    mat(grad, '#FFB36B', { transparent: true, opacity: 0.35 }),
  );
  halo.position.set(-3.0, 2.6, -16.1);
  group.add(halo);

  const bands = [];
  const bandCols = ['#E8A06B', '#E88A4D', '#D96A3E'];
  bandCols.forEach((c, i) => {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(7, 0.4, 0.1),
      mat(grad, c, { transparent: true, opacity: 0.30 + i * 0.06 }),
    );
    b.position.set(0.3, 1.2 + i * 0.85, -6);
    b.rotation.z = 0.10;
    group.add(b);
    bands.push(b);
  });

  // sinar panjang menembus atmosfer (miring, dari matahari ke kanan-bawah)
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(7, 0.18, 0.1),
    mat(grad, '#FFC27A'),
  );
  beam.position.set(0.2, 1.9, -5.5);
  beam.rotation.z = -0.12;
  group.add(beam);

  // titik biru yang habis tersebar di perjalanan
  const blueDots = [];
  for (let i = 0; i < 16; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat(grad, '#4E8FBF', { transparent: true }));
    d.userData.seed = i * 0.37;
    group.add(d);
    blueDots.push(d);
  }
  // titik merah/jingga yang tersisa sampai ke tanah
  const redDots = [];
  for (let i = 0; i < 12; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(grad, i % 2 ? '#D94F3D' : '#E8862E'));
    d.userData.seed = i * 0.53;
    group.add(d);
    redDots.push(d);
  }
  // bukit siluet senja di cakrawala
  const hill = new THREE.Mesh(
    new THREE.SphereGeometry(9, 16, 10),
    mat(grad, '#7A4A38'),
  );
  hill.scale.y = 0.16;
  hill.position.set(2, -0.4, -14);
  group.add(hill);

  const ticks = [
    (lf) => { // matahari turun perlahan sepanjang shot
      sun.position.y = 2.6 - 0.55 * (lf / 272);
      halo.position.y = sun.position.y;
    },
    (lf) => {
      blueDots.forEach((d) => {
        const t = ((lf * 0.012 + d.userData.seed) % 1);
        d.position.set(-2.8 + t * 4.5, 2.3 - t * 0.5 + 0.35 * Math.sin(lf * 0.05 + d.userData.seed * 9), -5.2);
        d.material.opacity = 0.95 * (1 - t);
        d.visible = t < 0.9;
      });
      redDots.forEach((d) => {
        const t = ((lf * 0.01 + d.userData.seed) % 1);
        d.position.set(-2.6 + t * 6.5, 2.1 - t * 1.5, -5.0);
      });
      bands.forEach((b, i) => { b.position.x = 0.3 + 0.25 * Math.sin(lf * 0.02 + i * 1.4); });
    },
  ];
  return { group, ticks };
}

// --- S6 MITOS: laut di bawah, langit di atas, panah pantulan dicoret ---
// Laut (bidang biru gelap) terpisah dari langit; panah "pantulan" dari
// laut ke langit muncul dulu, lalu dicoret X merah + memudar, sementara
// titik biru hamburan di langit makin terang — biru karena dihamburkan,
// BUKAN karena dipantulkan laut.
export function buildMyth(THREE, grad) {
  const group = new THREE.Group();
  const mat = (g, color, extra = {}) => new THREE.MeshToonMaterial({ gradientMap: grad, color, ...extra });
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    mat(grad, '#3E7CA8'),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, 0.02, -3);
  group.add(sea);
  // garis pantai / cakrawala laut
  const horizon = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.18, 0.1),
    mat(grad, '#7FB2DD'),
  );
  horizon.position.set(0, 0.15, -6.2);
  group.add(horizon);

  // panah pantulan (laut -> langit): batang + kepala segitiga
  const arrow = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.2, 0.1), mat(grad, '#2E6B8F', { transparent: true }));
  shaft.position.y = 1.6;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 4), mat(grad, '#2E6B8F', { transparent: true }));
  head.position.y = 3.5;
  arrow.add(shaft, head);
  arrow.position.set(-0.5, 0.2, -3);
  arrow.rotation.z = 0.5;
  group.add(arrow);

  // X merah penanda "salah" — muncul setelah frame ~70 shot
  const cross = new THREE.Group();
  const bar1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, 0.1), mat(grad, '#D94F3D', { transparent: true }));
  const bar2 = bar1.clone();
  bar1.rotation.z = 0.6; bar2.rotation.z = -0.6;
  cross.add(bar1, bar2);
  cross.position.set(-0.5, 2.2, -2.8);
  cross.scale.setScalar(0.001);
  group.add(cross);

  // ombak: 6 garis putih-biru di permukaan laut, bergerak + berdenyut —
  // penambah gerak lingkungan S6 (laut datar + langit gradien saja tidak
  // cukup menggerakkan diff antar frame).
  const waves = [];
  for (let i = 0; i < 6; i++) {
    const w = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.07, 0.12),
      mat(grad, '#BFE3F2', { transparent: true, opacity: 0.7 }),
    );
    w.userData.seed = i * 0.83;
    w.position.set(-4 + i * 1.6, 0.06, -2.5 - (i % 3) * 1.2);
    group.add(w);
    waves.push(w);
  }

  // titik biru hamburan di langit (yang benar-benar membuat langit biru)
  const blueDots = [];
  for (let i = 0; i < 22; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(grad, '#4E8FBF', { transparent: true }));
    d.userData.seed = i * 0.41;
    d.userData.bx = -2.2 + ((i * 37) % 100) / 100 * 4.4;
    d.userData.by = 3.0 + ((i * 53) % 100) / 100 * 3.0;
    group.add(d);
    blueDots.push(d);
  }
  const ticks = [
    (lf) => {
      const appear = Math.min(1, Math.max(0, (lf - 70) / 20)); // X muncul f70-90
      cross.scale.setScalar(Math.max(0.001, appear));
      const fade = 1 - Math.min(1, Math.max(0, (lf - 80) / 30)); // panah memudar f80-110
      arrow.traverse((o) => { if (o.isMesh) o.material.opacity = fade; });
      arrow.visible = fade > 0.02;
      waves.forEach((w) => {
        const s = w.userData.seed;
        w.position.x = -4 + (s * 1.6) + 1.2 * Math.sin(lf * 0.05 + s * 2.0);
        w.material.opacity = 0.45 + 0.3 * Math.sin(lf * 0.08 + s * 3.0);
        w.scale.x = 1 + 0.2 * Math.sin(lf * 0.06 + s * 1.5);
      });
      blueDots.forEach((d) => {
        const s = d.userData.seed;
        d.position.set(
          d.userData.bx + 0.3 * Math.sin(lf * 0.09 + s * 12),
          d.userData.by + 0.4 * Math.sin(lf * 0.07 + s * 9),
          -4 - (s % 0.5) * 4,
        );
        d.material.opacity = 0.45 + 0.5 * Math.min(1, lf / 100) + 0.1 * Math.sin(lf * 0.07 + s * 20);
      });
    },
  ];
  return { group, ticks };
}
