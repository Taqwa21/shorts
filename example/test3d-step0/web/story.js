// story.js — 1 shot, 30 frame (Step 0).
// Benih di tengah-atas frame; pita subtitle y ≈ 1440–1610 DIBIARKAN BERSIH:
// tidak ada Benih/properti di pita itu (kamera membidik y ≈ 1,55 m,
// tanah di bawah frame hanya latar, bukan objek).
// Kamera: drift lambat sinusoidal (tidak pernah statis penuh, §8 assessment).

export const TOTAL = 30;

// Kamera: posisi + target per frame (drift lambat, f = 0..29).
export function camAt(f) {
  return {
    pos: [
      0.15 * Math.sin(f * 0.05),          // drift x ±0,15 m
      2.20 + 0.08 * Math.sin(f * 0.03),   // drift y ±0,08 m
      8.2,
    ],
    look: [0, 1.25, 0], // bidik di bawah dada Benih -> Benih di tengah-atas frame
    fov: 40,
    roll: 0,
  };
}

// Pencahayaan per frame (statis di Step 0; struktur siap untuk per-shot).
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
