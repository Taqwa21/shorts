// ambient3d.js — gerakan kontinu WAJIB (pelajaran TEST 2: 52% video beku).
// Semua fungsi MURNI dari f (indeks frame): tanpa Math.random, tanpa Date.now.
// - idle Benih: bob/tilt dari motion.js (Benih seed 3), skala ke meter
// - blink mata: interval deterministik 58 frame (blinkAt, seed 3), tutup 4 frame
// - sway daun: mengikuti napas + sinus
// - drift awan + partikel debu deterministik (seeded hash, pola particles.js)
// - drift kamera lambat ada di story.js (camAt) — satu sumber kebenaran kamera.

// hash deterministik 0..1 (pola hash01 particles.js)
const hash01 = (seed, i) => {
  const s = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const DUST_N = 8; // cukup untuk debu terlihat; jaga total mesh < 60
const dustSeed = [];

export function buildDust(THREE, scene, grad) {
  const mat = new THREE.MeshToonMaterial({ gradientMap: grad, color: '#FFF8E0', transparent: true, opacity: 0.7 });
  const geo = new THREE.SphereGeometry(0.035, 6, 5);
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

// ctx: { benih, clouds, dust } — benih = Group dari buildBenih (userData.parts).
export function updateAmbient(f, ctx) {
  const { benih, clouds, dust } = ctx;
  const P = benih.userData.parts;

  // --- idle Benih (motion.js idle, seed 3; bob meter = 0,006 * 2,25 m) ---
  const bob = 0.006 * 2.25 * Math.sin((f + 3 * 11) * 0.11);
  const tiltDeg = 1.2 * Math.sin((f + 3 * 7) * 0.05);
  benih.position.y = bob;
  benih.rotation.z = (tiltDeg * Math.PI) / 180;

  // --- blink: periode 58 frame, frame 0-1 setengah, 2-3 penuh ---
  const per = 38 + (3 * 17) % 31; // 58
  const ph = (f + 3 * 13) % per;
  const blink = ph < 2 ? 0.5 : ph < 4 ? 1 : 0;
  const eyeScaleY = 1 - blink * 0.9;
  P.eyeL.scale.y = eyeScaleY;
  P.eyeR.scale.y = eyeScaleY;

  // --- sway daun: napas + sinus lambat (secondary motion) ---
  const sway = 0.08 * Math.sin(f * 0.13 + 3 * 2) + tiltDeg * 0.008;
  P.leafL.rotation.z = 0.6 + sway;
  P.leafR.rotation.z = -0.6 - sway;
  P.stem.rotation.z = tiltDeg * 0.004;

  // --- drift awan: sinus lambat, tetap dalam jangkauan ---
  clouds.forEach((c, i) => {
    c.position.x = c.userData.baseX + 1.2 * Math.sin(f * 0.008 + i * 2.1);
  });

  // --- partikel debu: melayang pelan, posisi deterministik per (i, f) ---
  dust.forEach((m, i) => {
    const [h1, h2, h3] = dustSeed[i];
    m.position.set(
      (h1 - 0.5) * 9 + 0.35 * Math.sin(f * 0.02 + i * 1.3),
      0.3 + h2 * 2.6 + 0.18 * Math.sin(f * 0.05 + i * 2.7),
      -2.5 + h3 * 5,
    );
  });
}
