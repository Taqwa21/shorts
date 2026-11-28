// story.js — SHOT UJI MOTION (FASE 1 video 3D pertama).
//
// Satu shot 180 frame @30fps (6 detik), Benih melakukan 3 jenis gestur
// level sistem (engine/gestures.js) ke arah berbeda + ambient motion
// kontinu. Tujuan: (1) freeze gate LOLOS di tiap jendela 2 detik
// (f0-59 / f60-119 / f120-179) DAN keseluruhan, dinilai pada frugal;
// (2) tiap gestur terbaca visual (ujung jari mengarah ke target).
//
// Segmen (masing-masing 30 frame = 1 detik; transisi gestur dihaluskan
// di main.js — sudut lengan + yaw di-lerp menuju solusi solver tiap
// frame, supaya tidak ada pop satu frame di batas segmen):
//   f0-29    point kanan-atas,  view depan,         ekspresi menjelaskan
//   f30-59   point kiri-atas,   view depan,         ekspresi menjelaskan
//   f60-89   point tengah-atas, view tiga-perempat, ekspresi menjelaskan
//            (regresi konfigurasi POC 3 S2/S4 yang dulu terbalik)
//   f90-119  open-palm kanan-atas, view depan,      ekspresi senang
//   f120-149 look-at kiri-atas, view depan,         ekspresi penasaran
//   f150-179 point tengah-atas, view depan,         ekspresi senang (closing)
//
// Target diwujudkan sebagai marker oktahedron emas di posisi world
// target (alat tes saja, bukan bagian video final) — supaya arah
// menunjuk bisa dibaca langsung dari frame ("sumbu lengan mengenai
// marker?"). Kamera pola POC 2 / gesture-test: pos (0, 2.4, 9.5),
// bidik (0, 1.55, 0), fov 40 + drift kontinu.
//
// Pita subtitle y 1440-1610 DIBIARKAN BERSIH (kaki Benih jatuh di layar
// y ~1390; target/marker semua di y dunia >= 3,4 m; environment di
// z <= -1,5 — lihat world3d.js / ambient3d.js).
// TANPA subtitle dalam bentuk apa pun (workflow baru: subtitle oleh Ageel).
// TANPA VO/audio.

export const TOTAL = 180;
export const SHOT_ID = 'motion-test';

// Target world per segmen (z = 0, bidang Benih — sama seperti gesture-test,
// supaya posisi layar target sudah terkalibrasi: kanan/kiri x = ±1,6 m,
// y = 3,4 m -> layar ~x 90/990, y ~442; tengah (0, 3,6, 0) -> (540, 384)).
export const SEGMENTS = [
  { id: 'point-kanan-atas',   from: 0,   to: 29,  gesture: 'point',     side: 'R', view: 'depan',         expression: 'menjelaskan', target: [1.6, 3.4, 0] },
  { id: 'point-kiri-atas',    from: 30,  to: 59,  gesture: 'point',     side: 'L', view: 'depan',         expression: 'menjelaskan', target: [-1.6, 3.4, 0] },
  { id: 'point-tengah-34',    from: 60,  to: 89,  gesture: 'point',     side: 'R', view: 'tiga-perempat', expression: 'menjelaskan', target: [0, 3.6, 0] },
  { id: 'open-palm-kanan',    from: 90,  to: 119, gesture: 'open-palm', side: 'R', view: 'depan',         expression: 'senang',      target: [1.6, 3.4, 0] },
  { id: 'look-at-kiri-atas',  from: 120, to: 149, gesture: 'look-at',   side: 'L', view: 'depan',         expression: 'penasaran',    target: [-1.6, 3.4, 0] },
  { id: 'point-tengah-tutup', from: 150, to: 179, gesture: 'point',     side: 'R', view: 'depan',         expression: 'senang',      target: [0, 3.6, 0] },
];

export function segmentAt(f) {
  for (const s of SEGMENTS) if (f >= s.from && f <= s.to) return s;
  return SEGMENTS[SEGMENTS.length - 1];
}

export function expressionAt(f) {
  return segmentAt(f).expression;
}

// --- mengangguk kecil: rotasi.x grup Benih, ditambahkan SETELAH
// applyGesture (gestur men-set rotation.x sendiri) — lihat main.js ---
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export function nodAt(f) {
  const seg = segmentAt(f);
  // Angguk hanya di segmen point tengah + closing; masuk/keluar halus.
  if (seg.id !== 'point-tengah-34' && seg.id !== 'point-tengah-tutup') return 0;
  const env = smooth((f - seg.from) / 6) * (1 - smooth((f - (seg.to - 5)) / 5));
  return 0.04 * Math.sin(f * 0.3) * env;
}

// Kamera: drift lambat multi-frekuensi (pola POC 2 — tidak pernah statis
// penuh; frekuensi berbeda per sumbu supaya kecepatan tidak pernah nol
// bersamaan, pelajaran Step 0 A6).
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

// Pencahayaan per frame (statis; pola POC 2). Langit biru lembut
// kontekstual; matahari hangat dari kanan-atas.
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
