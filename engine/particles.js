// engine/particles.js — ParticleSystem2D (Fase 1-C, audit §2.2 penyebab #5/#6, §5.1).
//
// Partikel 2D deterministik untuk menghidupkan diagram yang selama ini
// "garis mati": udara yang mengalir terus-menerus di atas sayap, debu
// halus yang melayang, dan sinar cahaya lembut. Dipakai story.js di dalam
// kartu (canvas 2D ruang desain 600x1000), BUKAN di dunia 3D.
//
// DETERMINISTIK (mengikat — sama seperti motion.js):
//   - Semua fungsi murni dari (g, region, f, seed). JANGAN Math.random,
//     JANGAN Date.now, JANGAN state global. Frame yang sama + seed yang
//     sama = piksel yang sama (regresi piksel-identik tetap berlaku).
//   - Keacakan per partikel berasal dari hash01(seed, i) — hash integer
//     murni, bukan PRNG ber-state.
//
// ATURAN PAKAI:
//   - region { x, y, w, h } dalam satuan desain 600x1000. Region sebaiknya
//     berada DI ATAS zona subtitle; sebagai pengaman, semua gambar di-clip
//     ke y < 833 (zona subtitle y desain 833-956 + footer TIDAK BOLEH
//     disentuh gerakan apa pun — lihat shot-motion.js).
//   - Warna dari P (proxy themes.js) supaya ikut tema aktif; alpha RENDAH
//     (partikel = suasana, bukan subjek). Satu jenis partikel per shot
//     sudah cukup — jangan menumpuk ketiganya sekaligus.
//   - 30 fps. Kecepatan dinyatakan per frame; f = indeks frame global.
//
// API:
//   airflow(g, region, f, seed)  — udara mengalir (garis pendek bergerak
//                                  sepanjang arah aliran, kiri -> kanan).
//   dust(g, region, f, seed)     — debu/partikel halus melayang pelan.
//   rays(g, region, f, seed)     — sinar cahaya lembut dari satu titik
//                                  sumber (garis lebar alpha rendah).
//   PARTICLES                    — { airflow, dust, rays } nama -> deskripsi.
import { P as PALETTE } from './themes.js';

// Hash integer murni -> [0, 1). Deterministik untuk (seed, i) apa pun.
const hash01 = (seed, i) => {
  let h = (Math.floor(seed) * 374761393 + i * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

// '#RRGGBB' -> 'rgba(r,g,b,a)'.
const rgba = (hex, a) => {
  const n = parseInt(String(hex).slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// Zona aman: y desain 0..833 (di atas zona subtitle 833-956).
const SAFE_H = 833;

const clipSafe = (g) => {
  g.save();
  g.beginPath();
  g.rect(0, 0, 600, SAFE_H);
  g.clip();
};

const validRegion = (region) =>
  region && region.w > 0 && region.h > 0;

// Udara mengalir: 14 garis pendek bergerak kiri -> kanan sepanjang region,
// dengan goyangan vertikal sinus pelan. Kecepatan fungsi dari f (posisi =
// f * speed, dibungkus modulo lebar region) sehingga aliran tidak pernah
// berhenti — mengisi jeda antar-frasa yang dulu membeku (audit §2.2 #5).
// Warna sage (garis aliran), alpha 0.28, lebar garis 2.
export function airflow(g, region, f, seed = 1) {
  if (!g || !validRegion(region)) return;
  clipSafe(g);
  const N = 14;
  g.lineCap = 'round';
  for (let i = 0; i < N; i++) {
    const h0 = hash01(seed, i * 3 + 0);
    const h1 = hash01(seed, i * 3 + 1);
    const h2 = hash01(seed, i * 3 + 2);
    const speed = 3 + 5 * h1; // satuan desain per frame
    const len = 8 + 10 * h2;
    const y0 = region.y + h0 * region.h;
    const amp = 2 + 4 * h1;
    const ph = h2 * Math.PI * 2;
    const x = region.x + ((h0 * region.w + f * speed) % region.w);
    const y = y0 + amp * Math.sin(f * 0.08 + ph);
    g.strokeStyle = rgba(PALETTE.sage, 0.28);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - len, y);
    g.lineTo(x, y);
    g.stroke();
  }
  g.restore();
}

// Debu halus: 18 titik kecil melayang pelan — naik perlahan (dibungkus
// modulo tinggi region) + goyangan horizontal sinus. Alpha 0.12-0.18,
// radius 1.2-2.4. Memberi "napas" pada latar tanpa menarik perhatian.
export function dust(g, region, f, seed = 1) {
  if (!g || !validRegion(region)) return;
  clipSafe(g);
  const N = 18;
  for (let i = 0; i < N; i++) {
    const h0 = hash01(seed, i * 3 + 0);
    const h1 = hash01(seed, i * 3 + 1);
    const h2 = hash01(seed, i * 3 + 2);
    const r = 1.2 + 1.2 * h1;
    const x0 = region.x + h0 * region.w;
    const y0 = region.y + h1 * region.h;
    const x = x0 + 6 * Math.sin(f * 0.02 + h2 * Math.PI * 2);
    const y = region.y + ((y0 - region.y + f * 0.3 * (0.5 + h2)) % region.h);
    g.fillStyle = rgba(PALETTE.blueGrey, 0.12 + 0.06 * h2);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

// Sinar cahaya lembut: 5 garis lebar alpha rendah dari satu titik sumber
// (pojok atas region) mengipasi ke bawah. Sudut tiap sinar bergoyang
// pelan mengikuti f. Warna paper, alpha 0.08 — nyaris subliminal.
export function rays(g, region, f, seed = 1) {
  if (!g || !validRegion(region)) return;
  clipSafe(g);
  const N = 5;
  const sx = region.x + region.w * 0.2;
  const sy = region.y;
  const reach = Math.max(region.w, region.h) * 1.4;
  for (let i = 0; i < N; i++) {
    const h0 = hash01(seed, i * 2 + 0);
    const h1 = hash01(seed, i * 2 + 1);
    // Kipas dari tegak lurus ke bawah (-90deg) menyebar ke kanan.
    const base = -Math.PI / 2 + (i / (N - 1) - 0.5) * 1.1;
    const ang = base + 0.02 * Math.sin(f * 0.03 + h0 * Math.PI * 2);
    const ex = sx + Math.cos(ang) * reach;
    const ey = sy + Math.sin(ang) * reach;
    g.strokeStyle = rgba(PALETTE.paper, 0.06 + 0.04 * h1);
    g.lineWidth = 16 + 14 * h0;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(ex, ey);
    g.stroke();
  }
  g.restore();
}

// Registry nama -> deskripsi (untuk Director / story demo).
export const PARTICLES = {
  airflow: 'Partikel udara mengalir: garis pendek bergerak sepanjang arah aliran (kasus pertama: aliran udara di sayap).',
  dust: 'Debu halus melayang pelan: titik kecil naik + bergoyang sinus, memberi napas pada latar.',
  rays: 'Sinar cahaya lembut: garis lebar alpha rendah dari satu titik sumber, mengipasi ke bawah.',
};
