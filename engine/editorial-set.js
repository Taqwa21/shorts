// Set editorial minimal — "Kertas Editorial" (Tahap 0).
// Latar datar krim + dinding kertas + satu bentuk geometris samar. TANPA
// lanskap jauh (tanpa bukit/gunung/awan/desa/kuil), TANPA prop 3D Romawi.
// Ilustrasi tetap 2D flat via kartu (Card) yang sudah ada di main.js —
// file ini hanya membangun panggungnya, bukan isinya.
// Dibuat 27 Nov 2026 (Tahap 0, PROPOSAL_FINAL.md §2.4, §6).
//
// Semua material MeshBasicMaterial (tanpa cahaya, tanpa bayangan): warna
// yang digambar = warna yang tampil, sesuai sifat flat Alt 1. Kamera
// editorial (lihat example/editorial-test/story.js) memandang panggung
// ini hampir frontal, seperti halaman majalah.
import * as THREE from './lib/three.module.js';
import { PALETTE } from './palette.js';

// Tekstur dot-grid sangat samar di atas kertas (PROPOSAL_FINAL.md §2.4:
// diizinkan bila tidak mengganggu keterbacaan).
const dotGridTexture = () => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576;
  const g = c.getContext('2d');
  g.fillStyle = PALETTE.paper; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(113,134,154,0.12)'; // blueGrey, sangat samar
  for (let y = 16; y < c.height; y += 32) for (let x = 16; x < c.width; x += 32) {
    g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

// Membangun set editorial ke dalam `scene`. Mengembalikan referensi
// mesh-nya (untuk Tahap 1+; Tahap 0 set ini statis — tidak ada worldState).
// Ukuran mengacu frame 1080x1920 dengan kamera editorial di z ~9.5:
// dinding 26x15 m menutupi seluruh pandangan, lantai 120x120 m memudar
// ke fog krem di kejauhan.
export const buildEditorialSet = (scene) => {
  const flat = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, fog: true, ...opts });
  const set = {};

  // Lantai: bidang krim datar (sama dengan warna background — menyatu
  // seperti kertas, bukan "tanah" 3D).
  set.floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), flat(PALETTE.cream));
  set.floor.rotation.x = -Math.PI / 2; set.floor.position.y = 0;
  set.floor.castShadow = false; set.floor.receiveShadow = false;
  scene.add(set.floor);

  // Dinding belakang: kertas putih dengan dot-grid samar — "halaman"
  // tempat kartu/diagram ditempel. Posisi z=-6, di belakang semua kartu.
  set.wall = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 15),
    new THREE.MeshBasicMaterial({ map: dotGridTexture(), fog: true }),
  );
  set.wall.position.set(0, 7.5, -6);
  set.wall.castShadow = false; set.wall.receiveShadow = false;
  scene.add(set.wall);

  // Satu bentuk geometris besar yang sangat samar di tepi (maks. 1 per
  // frame, PROPOSAL_FINAL.md §2.4): setengah lingkaran sage pucat di
  // lantai, di sisi kiri — "lantai" visual, tidak menabrak teks/kartu.
  set.accent = new THREE.Mesh(
    new THREE.CircleGeometry(4, 48, 0, Math.PI),
    flat(PALETTE.sage, { transparent: true, opacity: 0.28 }),
  );
  set.accent.rotation.x = -Math.PI / 2; set.accent.rotation.z = Math.PI; // busur menghadap ke atas
  set.accent.position.set(-7.5, 0.02, -2);
  set.accent.castShadow = false; set.accent.receiveShadow = false;
  scene.add(set.accent);

  return set;
};
