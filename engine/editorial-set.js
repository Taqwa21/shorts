// Set editorial — "Kertas Editorial" (Tahap 0) + variasi tema (Tahap 3).
// Latar datar + dinding + satu bentuk geometris samar. TANPA lanskap jauh
// (tanpa bukit/gunung/awan/desa/kuil), TANPA prop 3D Romawi.
// Ilustrasi tetap 2D flat via kartu (Card) yang sudah ada di main.js —
// file ini hanya membangun panggungnya, bukan isinya.
//
// Tahap 3: satu set per tema (Alt 1/2/3). main.js membangun ketiganya
// sekali di awal, lalu `showThemeSet()` mengaktifkan satu set per shot
// (tema bisa berbeda tiap shot dalam satu video uji). Warna set diambil
// dari themes.js (bukan hardcode) supaya set dan kartu selalu satu tema.
//
// Semua material MeshBasicMaterial (tanpa cahaya, tanpa bayangan): warna
// yang digambar = warna yang tampil, sesuai sifat flat Alt 1. Kamera
// editorial (lihat example/editorial-test/story.js) memandang panggung
// ini hampir frontal, seperti halaman majalah.
import * as THREE from './lib/three.module.js';
import { getTheme, THEMES } from './themes.js';

// Tekstur dot-grid sangat samar di atas dinding (PROPOSAL_FINAL.md §2.4:
// diizinkan bila tidak mengganggu keterbacaan). Warna grid mengikuti tema.
const dotGridTexture = (theme) => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576;
  const g = c.getContext('2d');
  g.fillStyle = theme.set.wall; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = theme.set.grid;
  for (let y = 16; y < c.height; y += 32) for (let x = 16; x < c.width; x += 32) {
    g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

// Membangun SATU set untuk satu tema. Ukuran mengacu frame 1080x1920
// dengan kamera editorial di z ~9.5: dinding 26x15 m menutupi seluruh
// pandangan, lantai 120x120 m memudar ke fog di kejauhan.
export const buildThemeSet = (scene, theme) => {
  const flat = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, fog: true, ...opts });
  const set = { theme: theme.name };

  // Lantai: bidang datar warna latar tema (menyatu seperti kertas,
  // bukan "tanah" 3D).
  set.floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), flat(theme.set.floor));
  set.floor.rotation.x = -Math.PI / 2; set.floor.position.y = 0;
  set.floor.castShadow = false; set.floor.receiveShadow = false;
  scene.add(set.floor);

  // Dinding belakang: warna panel tema dengan dot-grid samar — "halaman"
  // tempat kartu/diagram ditempel. Posisi z=-6, di belakang semua kartu.
  set.wall = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 15),
    new THREE.MeshBasicMaterial({ map: dotGridTexture(theme), fog: true }),
  );
  set.wall.position.set(0, 7.5, -6);
  set.wall.castShadow = false; set.wall.receiveShadow = false;
  scene.add(set.wall);

  // Satu bentuk geometris besar yang sangat samar di tepi (maks. 1 per
  // frame, PROPOSAL_FINAL.md §2.4): setengah lingkaran aksen di lantai,
  // di sisi kiri — "lantai" visual, tidak menabrak teks/kartu.
  // Alt 3: bentuknya segitiga ochre (modul geometris) di sisi kanan.
  if (theme.name === 'alt3') {
    const tri = new THREE.Shape();
    tri.moveTo(-2.2, 0); tri.lineTo(2.2, 0); tri.lineTo(0, 3.4); tri.closePath();
    set.accent = new THREE.Mesh(
      new THREE.ShapeGeometry(tri),
      flat(theme.ochre, { transparent: true, opacity: theme.set.accentOpacity }),
    );
    set.accent.rotation.x = -Math.PI / 2;
    set.accent.position.set(7.5, 0.02, -3);
  } else {
    set.accent = new THREE.Mesh(
      new THREE.CircleGeometry(4, 48, 0, Math.PI),
      flat(theme.set.accent, { transparent: true, opacity: theme.set.accentOpacity }),
    );
    set.accent.rotation.x = -Math.PI / 2; set.accent.rotation.z = Math.PI; // busur menghadap ke atas
    set.accent.position.set(-7.5, 0.02, -2);
  }
  set.accent.castShadow = false; set.accent.receiveShadow = false;
  scene.add(set.accent);

  return set;
};

// Membangun ketiga set sekaligus (dipanggil main.js sekali di awal).
// Mengembalikan { alt1, alt2, alt3 } — hanya alt1 yang terlihat awalnya.
export const buildThemeSets = (scene) => {
  const sets = {};
  for (const name of ['alt1', 'alt2', 'alt3']) {
    sets[name] = buildThemeSet(scene, THEMES[name]);
    setVisible(sets[name], name === 'alt1');
  }
  return sets;
};
const setVisible = (set, v) => {
  for (const k of ['floor', 'wall', 'accent']) if (set[k]) set[k].visible = v;
};
// Mengaktifkan satu set (dipanggil main.js tiap frame dari S.theme).
export function showThemeSet(sets, name) {
  if (!sets) return;
  const active = sets[name] || sets.alt1;
  for (const [n, s] of Object.entries(sets)) setVisible(s, s === active);
  return active;
}

// Kompatibilitas Tahap 0-2: buildEditorialSet(scene) = set Alt 1 saja.
export const buildEditorialSet = (scene) => buildThemeSet(scene, getTheme());
