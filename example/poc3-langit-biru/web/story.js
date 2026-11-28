// story.js — POC 3 "Kenapa Langit Berwarna Biru?" (7 shot, 1525 frame @30fps).
//
// TIMING WHISPER (phrases-final.json, VO Eric 50,82 dtk — diterima dari
// agen AUDIO 28 Nov 2026): batas shot = awal frasa pertama shot berikut
// (cut di jeda antar-shot, dibulatkan ke frame). Total 1525 frame.
// Perubahan vs estimasi plan (1484 frame): S1 222->217, S2 198->220,
// S3 242->291 (+1,63 dtk — LEBIH PANJANG, bagus untuk Rayleigh),
// S4 260->266, S5 249->272, S6 229->221, S7 84->38 (-1,53 dtk —
// closing jauh lebih pendek: ujaran hanya 1,26 dtk; lambaian S7 harus
// muat dalam 38 frame). Detail di build-notes.md § re-time.
//
//   S1 0-221    HOOK        floating  Benih menengadah ke langit biru
//   S2 222-419  SETUP       closeup   prisma: cahaya putih -> spektrum
//   S3 420-661  EXPLANATION split     HAMBURAN RAYLEIGH (shot kritis)
//   S4 662-921  EXPLANATION closeup   kenapa bukan ungu (mata + ozon)
//   S5 922-1170 INSIGHT     timeline  matahari terbenam, atmosfer tebal
//   S6 1171-1399 CONCLUSION papercut  bantahan mitos pantulan laut
//   S7 1400-1483 CLOSING    kinetic   Benih mengajak lihat ke atas
//
// View Benih: depan + 3/4 SAJA (keputusan POC 2 B1 — samping DILARANG).
// Framing LEBIH DEKAT dari POC 2 (kamera z ~7,0-7,2 vs 9,5; Benih ~37%
// tinggi frame vs ~27%) — temuan POC 2 §6. Supaya kaki Benih tetap di
// atas pita subtitle (y layar < 1440), look y dijaga ~1,3 m pada shot
// Benih (kamera y 2,3, z 7,2: kaki jatuh di layar y ~1415).
//
// Pita subtitle y 1440-1610 DIBIARKAN BERSIH: tidak ada objek/diagram
// di bawah y dunia ~0,5 m di zona itu; tanah/laut di pita hanya latar.

export const TOTAL = 1525;
export const SHOT_ID = 'poc3-langit-biru';

export const SHOTS = [
  { id: 1, a: 0, b: 216, role: 'HOOK', comp: 'floating', benih: true },
  { id: 2, a: 217, b: 436, role: 'SETUP', comp: 'closeup', benih: true },
  { id: 3, a: 437, b: 727, role: 'EXPLANATION', comp: 'split', benih: false },
  { id: 4, a: 728, b: 993, role: 'EXPLANATION', comp: 'closeup', benih: true },
  { id: 5, a: 994, b: 1265, role: 'INSIGHT', comp: 'timeline', benih: false },
  { id: 6, a: 1266, b: 1486, role: 'CONCLUSION', comp: 'papercut', benih: false },
  { id: 7, a: 1487, b: 1524, role: 'CLOSING', comp: 'kinetic', benih: true },
];

export function shotAt(f) {
  for (const s of SHOTS) if (f >= s.a && f <= s.b) return s;
  return SHOTS[SHOTS.length - 1];
}
// Frame lokal di dalam shot (0 = frame pertama shot).
export function localF(f) {
  const s = shotAt(f);
  return f - s.a;
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

// --- ekspresi Benih per shot ---
export function expressionAt(f) {
  const s = shotAt(f).id;
  if (s === 1) return 'penasaran';
  if (s === 2) return 'penasaran';
  if (s === 4) return 'berpikir';
  if (s === 7) return 'senang';
  return 'senang'; // shot tanpa Benih: tidak dipakai
}

// --- pose dasar Benih per shot ('berdiri' | 'menunjuk') ---
export function poseAt(f) {
  const s = shotAt(f).id;
  if (s === 2 || s === 4) return 'menunjuk';
  return 'berdiri';
}

// --- sudut lengan kanan (rad, via setArmAngle; -0,5 = dasar berdiri) ---
// S7: melambai. S2/S4: menunjuk (pose) tapi lengan masuk perlahan di
// 10 frame pertama shot supaya tidak ada pop saat cut.
export function armAngleR(f) {
  const s = shotAt(f).id;
  const lf = localF(f);
  if (s === 7) {
    const env = smooth(lf / 8);
    return -0.5 + (-0.9 + 0.3 * Math.sin(f * 0.45) + 0.5) * env;
  }
  if (s === 2 || s === 4) {
    return -0.5 + (-1.05 + 0.5) * smooth(lf / 10);
  }
  return -0.5;
}

// --- pitch Benih (rotation.x): S1 menengadah (-0,14 rad), S7 angguk ---
export function pitchAt(f) {
  const s = shotAt(f).id;
  const lf = localF(f);
  if (s === 1) return -0.14 * smooth(lf / 15); // menengadah ke langit
  if (s === 7) return 0.05 * Math.sin(f * 0.35);
  return 0;
}

// --- penempatan Benih per shot: [x, y, z], view, skala ---
export function benihAt(f) {
  const s = shotAt(f).id;
  if (s === 1) return { pos: [0, 0, 0], view: 'depan', scale: 1.0 };
  if (s === 2) return { pos: [-1.2, 0, 0.2], view: 'tiga-perempat', scale: 0.6 };
  if (s === 4) return { pos: [-0.85, 0, 1.6], view: 'depan', scale: 0.55 };
  if (s === 7) return { pos: [0, 0, 0], view: 'depan', scale: 1.0 };
  return { pos: [0, 0, 0], view: 'depan', scale: 1.0 };
}

// --- kamera per shot: drift multi-frekuensi, tidak pernah statis ---
// Amplitudo per sumbu memakai frekuensi berbeda supaya kecepatan tidak
// nol bersamaan (pelajaran Step 0 A6).
export function camAt(f) {
  const s = shotAt(f).id;
  const lf = localF(f);
  const d = (ax, ay, az, fx, fy, fz, px, py, pz) => [
    ax * Math.sin(lf * fx + px) + 0.04 * Math.sin(lf * 0.19 + 1.1),
    ay * Math.sin(lf * fy + py) + 0.03 * Math.sin(lf * 0.13 + 2.2),
    az * Math.sin(lf * fz + pz),
  ];
  switch (s) {
    case 1: { // HOOK: dolly pelan mendekat (z 7,6 -> 7,0) + drift
      const p = d(0.20, 0.08, 0, 0.09, 0.05, 0.04, 0, 0.5, 2.0);
      return { pos: [p[0], 2.30 + p[1], 7.6 - 0.6 * smooth(lf / 200)], look: [0.05 * Math.sin(lf * 0.06 + 1.0), 1.30, 0], fov: 40, roll: 0 };
    }
    case 2: { // SETUP closeup prisma
      const p = d(0.14, 0.06, 0.18, 0.08, 0.06, 0.045, 1.0, 0.3, 0.7);
      return { pos: [-0.5 + p[0], 2.05 + p[1], 7.2 + p[2]], look: [-0.4, 1.5, 0], fov: 40, roll: 0 };
    }
    case 3: { // RAYLEIGH: pan pelan kiri -> kanan mengikuti sinar
      const pan = -0.4 + 0.8 * smooth(lf / 270);
      const p = d(0.10, 0.05, 0.15, 0.07, 0.05, 0.04, 0.4, 1.2, 0.2);
      return { pos: [pan + p[0], 2.3 + p[1], 8.2 + p[2]], look: [pan * 0.55, 2.0, 0], fov: 40, roll: 0 };
    }
    case 4: { // UNGU closeup: settle di spektrum + Benih kanan
      const p = d(0.14, 0.06, 0.18, 0.08, 0.06, 0.045, 2.0, 0.9, 1.4);
      return { pos: [p[0], 2.05 + p[1], 7.6 + p[2]], look: [0, 1.5, 0], fov: 40, roll: 0 };
    }
    case 5: { // SUNSET: pan pelan mengikuti matahari turun
      const p = d(0.12, 0.05, 0.2, 0.06, 0.05, 0.035, 0.8, 0.2, 1.9);
      return { pos: [p[0], 2.5 + p[1], 9.2 + p[2]], look: [0, 2.1 - 0.35 * smooth(lf / 260), 0], fov: 40, roll: 0 };
    }
    case 6: { // MITOS: pan pelan laut -> langit (drift diperbesar: laut
      // datar + langit gradien nyaris tak bergerak oleh drift kecil)
      const p = d(0.22, 0.08, 0.25, 0.07, 0.05, 0.04, 1.5, 0.6, 0.3);
      return { pos: [p[0], 2.6 + p[1], 8.6 + p[2]], look: [0, 1.9 + 0.25 * Math.sin(lf * 0.02 + 0.5), 0], fov: 40, roll: 0 };
    }
    default: { // S7 CLOSING: settle dekat, Benih besar
      const p = d(0.16, 0.07, 0, 0.09, 0.05, 0.04, 0.2, 1.1, 0.9);
      return { pos: [p[0], 2.25 + p[1], 6.9], look: [0, 1.30, 0], fov: 40, roll: 0 };
    }
  }
}

// --- pencahayaan + langit per shot (warna bebas kontekstual, §9) ---
export function lightFor(f) {
  const s = shotAt(f).id;
  const base = {
    sky: '#EAF3F8', ground: '#7D9B76', sun: '#FFF2DD', sunI: 2, hemi: 1,
    fog: '#DCEBF2', fogNear: 40, fogFar: 600,
    skyTop: '#7FB2DD', skyHor: '#DCEEF5',
    sunDisc: '#FFF6D8', sunSize: 0.02,
    sat: 1.0, gain: '#FFFFFF', lift: '#000000', vig: 0.18,
    az: 35, el: 50, shadowExt: 25,
  };
  switch (s) {
    case 1: return base; // siang biru cerah
    case 2: return { ...base, skyTop: '#8FC0E8', skyHor: '#E8F4FA', sunDisc: '#FFFFFF', sunSize: 0.03, az: 20, el: 60 };
    case 3: return { ...base, skyTop: '#3E6FA8', skyHor: '#9CC0E0', fog: '#8FB4D4', sunDisc: '#FFF3C4', sunSize: 0.035, az: -55, el: 28, hemi: 0.9 };
    case 4: return { ...base, skyTop: '#7FA8D8', skyHor: '#E4EEF7', sunDisc: '#FFF6D8', sunSize: 0.02, az: 30, el: 55 };
    case 5: return { // senja hangat: langit oranye-merah
      ...base, sky: '#F7D9B8', ground: '#8A6B52', sun: '#FFB36B', sunI: 1.7, hemi: 0.85,
      fog: '#F2C49A', skyTop: '#C96A3E', skyHor: '#F7B267',
      sunDisc: '#000000', sunSize: 0, az: -70, el: 12, shadowExt: 30,
    };
    case 6: return { ...base, skyTop: '#6FA8D8', skyHor: '#CFE8F2', sunDisc: '#FFF6D8', sunSize: 0.02, az: 40, el: 45 };
    default: return base;
  }
}
