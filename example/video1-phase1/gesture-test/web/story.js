// story.js — TES GESTUR LEVEL SISTEM (FASE 1 video 3D pertama).
//
// 9 frame statis @1080x1920, satu frame per konfigurasi (bukan animasi):
// Benih menunjuk target yang TERLIHAT di layar — kanan-atas, kiri-atas,
// tengah — plus 1 frame konfigurasi POC 3 S2/S4 yang dulu terbalik
// (view tiga-perempat, target kanan-atas). Target diwujudkan sebagai
// marker oktahedron emas di posisi world target, supaya verifikasi visual
// ("sinar ujung jari mengenai target?") bisa dibaca langsung dari frame.
//
// Frame:
//   f0  point kanan-atas, view depan, lengan R, debug OFF (final)
//   f1  point kiri-atas, view depan, lengan L, debug OFF (final)
//   f2  point tengah-atas, view depan, lengan R, debug OFF (final)
//   f3  = f0 dengan debug ON  (garis magenta ujung-jari -> target)
//   f4  = f1 dengan debug ON
//   f5  = f2 dengan debug ON
//   f6  open-palm kanan-atas, view depan, lengan R, debug OFF
//   f7  look-at kiri-atas, view depan, debug OFF (lengan santai)
//   f8  point kanan-atas, view TIGA-PEREMPAT, lengan R, debug OFF
//       (regresi konfigurasi POC 3 yang terbalik)
//
// Kamera statis (pola POC 2): pos (0, 2,4, 9,5), bidik (0, 1,55, 0),
// fov 40. Target di z = 0 (bidang Benih): kanan/kiri x = ±1,6 m,
// y = 3,4 m (layar ~x 90/990, y ~442); tengah (0, 3,6, 0) (layar 540, 384).
// Semua target JAUH di atas pita subtitle y 1440-1610 (pita tetap bersih:
// tanah hijau polos, seperti POC 2).
//
// TANPA subtitle dalam bentuk apa pun (workflow baru: subtitle oleh Ageel).
// TANPA VO/audio. Frame statis by design: yang diuji arah gestur, bukan
// freeze gate (itu urusan shot beranimasi Fase 2).

export const TOTAL = 9;
export const SHOT_ID = 'gesture-test';

export const SHOTS = [
  { id: 'point-kanan-atas', gesture: 'point', side: 'R', view: 'depan', expression: 'menjelaskan', target: [1.6, 3.4, 0], debug: false },
  { id: 'point-kiri-atas', gesture: 'point', side: 'L', view: 'depan', expression: 'menjelaskan', target: [-1.6, 3.4, 0], debug: false },
  { id: 'point-tengah', gesture: 'point', side: 'R', view: 'depan', expression: 'menjelaskan', target: [0, 3.6, 0], debug: false },
  { id: 'point-kanan-atas-debug', gesture: 'point', side: 'R', view: 'depan', expression: 'menjelaskan', target: [1.6, 3.4, 0], debug: true },
  { id: 'point-kiri-atas-debug', gesture: 'point', side: 'L', view: 'depan', expression: 'menjelaskan', target: [-1.6, 3.4, 0], debug: true },
  { id: 'point-tengah-debug', gesture: 'point', side: 'R', view: 'depan', expression: 'menjelaskan', target: [0, 3.6, 0], debug: true },
  { id: 'open-palm-kanan-atas', gesture: 'open-palm', side: 'R', view: 'depan', expression: 'menjelaskan', target: [1.6, 3.4, 0], debug: false },
  { id: 'look-at-kiri-atas', gesture: 'look-at', side: 'L', view: 'depan', expression: 'penasaran', target: [-1.6, 3.4, 0], debug: false },
  { id: 'point-kanan-atas-34', gesture: 'point', side: 'R', view: 'tiga-perempat', expression: 'menjelaskan', target: [1.6, 3.4, 0], debug: false },
];

// Kamera statis (sama semua frame supaya arah hanya dipengaruhi gestur).
export function camAt(_f) {
  return { pos: [0, 2.4, 9.5], look: [0, 1.55, 0], fov: 40, roll: 0 };
}

// Pencahayaan per frame (statis; struktur siap untuk per-shot).
// Langit biru lembut kontekstual; matahari hangat dari kanan-atas (pola POC 2).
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
