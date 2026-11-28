// story.js — SATU SHOT POC 2: Benih beranimasi ~5 detik (150 frame @30fps).
//
// Desain shot (view DEPAN sepanjang shot — keputusan B1 POC 2: batasi ke
// depan + 3/4; view samping tidak dipakai):
//   f0-59    penasaran, idle (napas + sway + blink f19-22)
//   f60      ganti ekspresi -> senang (blink f77-80 menutupi transisi)
//   f60-89   MELAMBAI (lengan kanan ayun) + MENGANGGUK
//   f90-119  MENUNJUK ke kanan-atas (lengan kanan tahan diagonal)
//   f120-149 lengan turun kembali, idle senang, blink f135-138
// Kamera drift kontinu sepanjang shot (lihat camAt) + environment
// bergerak (ambient3d.js) — TIDAK ADA jendela diam: target gate gerak
// Step 0 §8 pada varian frugal: mean abs diff antar frame >= 0,5,
// segmen beku terpanjang <= 3 frame.
//
// Pita subtitle y 1440-1610 DIBIARKAN BERSIH: kamera membidik y = 1,55 m
// (kaki Benih y = 0 jatuh di layar y ~1390, di atas pita); tidak ada
// objek/environment di pita itu (rumput/bunga/debu/daun dijaga y >= ~0,5 m
// dunia, z <= -1,5 — lihat world3d.js / ambient3d.js).

export const TOTAL = 150;
export const SHOT_ID = 'poc2-shot';

// --- timeline ekspresi ---
export function expressionAt(f) {
  return f < 60 ? 'penasaran' : 'senang';
}

// --- timeline aksi lengan kanan (sudut rotation.z via setArmAngle) ---
// null = lengan di posisi dasar berdiri (-0,5 rad). Easing smoothstep
// di batas segmen supaya tidak ada lompatan antar frame.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export function armAngleR(f) {
  if (f < 60) return -0.5;
  if (f < 90) {
    // Melambai: blend masuk dari -0,5 ke ayunan (f60-65), ayun sekitar
    // -0,9 rad amplitudo 0,3 rad (~2 siklus), blend keluar (f84-89).
    const env = smooth((f - 60) / 6) * (1 - smooth((f - 84) / 5));
    const wave = -0.9 + 0.3 * Math.sin(f * 0.45);
    return -0.5 + (wave + 0.5) * env;
  }
  if (f < 120) {
    // Menunjuk: blend dari -0,5 ke -1,05 (f90-95), tahan, blend keluar
    // (f115-119) sampai -0,557 di f119.
    const env = smooth((f - 90) / 5) * (1 - smooth((f - 115) / 5));
    return -0.5 + (-1.05 + 0.5) * env;
  }
  // f120-149: lanjutkan peluruhan dari -0,557 (nilai f119) ke -0,5
  // selama 12 frame, lalu idle — tanpa lompatan antar frame.
  const env119 = 1 - smooth(4 / 5); // = 0,104 (env menunjuk di f119)
  return -0.5 + (-1.05 + 0.5) * env119 * (1 - smooth((f - 120) / 12));
}

// --- mengangguk: rotasi.x grup Benih, hanya saat melambai + menunjuk ---
export function nodAt(f) {
  if (f >= 60 && f < 90) return 0.06 * Math.sin(f * 0.35);
  if (f >= 90 && f < 120) return 0.04 * Math.sin(f * 0.25 + 1.0);
  return 0;
}

// Kamera: drift lambat multi-frekuensi (tidak pernah statis penuh).
// Amplitudo x total ±0,30 m, kecepatan maks ~0,033 m/frame (~9 px/frame
// di bidang Benih) — drift pelan yang terbaca sebagai gerakan kamera,
// bukan guncangan. Frekuensi berbeda per sumbu supaya kecepatan tidak
// pernah nol bersamaan dalam satu jendela (pelajaran Step 0 A6: diff
// menurun saat semua sinus mendekati titik balik bersamaan).
export function camAt(f) {
  return {
    pos: [
      0.22 * Math.sin(f * 0.09) + 0.08 * Math.sin(f * 0.17 + 1.7),
      2.40 + 0.10 * Math.sin(f * 0.05 + 0.5) + 0.05 * Math.sin(f * 0.11 + 2.0),
      9.5 + 0.25 * Math.sin(f * 0.04 + 2.0),
    ],
    look: [0.06 * Math.sin(f * 0.06 + 1.0), 1.55, 0],
    fov: 40,
    roll: 0,
  };
}

// Pencahayaan per frame (statis; struktur siap untuk per-shot).
// Langit biru lembut kontekstual; matahari hangat dari kanan-atas.
export function lightFor(_f) {
  return {
    sky: '#EAF3F8', ground: '#7D9B76',
    sun: '#FFF2DD', sunI: 2, hemi: 1,
    fog: '#DCEBF2', fogNear: 40, fogFar: 600,
    skyTop: '#7FB2DD', skyHor: '#DCEEF5',
    sunDisc: '#FFF6D8', sunSize: 0.02,
    sat: 1.0, gain: '#FFFFFF', lift: '#000000', vig: 0.18,
    az: 35, el: 50, shadowExt: 25,
  };
}
