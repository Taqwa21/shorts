// Story demo FASE 1 — TEST 1 (benchmark pesawat, audit §9).
// Judul sama dengan pilot: "Kenapa Pesawat Bisa Terbang Padahal Berat Banget?"
// Demo SMOKE, bukan video penuh: 6 shot, TOTAL 405 frame @30fps (13,5 dtk).
// Durasi per shot FIXED (tanpa VO/audio) — progress = ramp halus,
// bukan scheduleFromPhrases; tidak ada klaim audio di sini.
//
// FAKTA hanya dari example/pilot-pesawat/fakta.json + naskah.json:
//   400 ton (F1), 300 km/jam (F2), 2x -> 4x (F3), "puluhan gajah" (naskah).
//   Shot scale memakai data DEFAULT ScaleComparison (747 19 m / gajah
//   3 m / Benih 1 m) — TIDAK mengarang bobot per gajah.
//
// Komposisi (6 BERBEDA, kartu 'card' 0x, tidak ada yang berulang):
//   S1 fullscreen  | S2 closeup | S3 split | S4 scale |
//   S5 environmental | S6 wide
// Kamera baru: dollyWide (S1), push (S2), pan (S3), tracking (S5),
//   reframe (S6). Transisi baru: morph (S2), overlap (S3, S6),
//   expand (S5). Benih berperan aktif di S1/S2/S4/S5/S6
//   (terkejut, penasaran menunjuk, pembanding skala, khawatir + nod,
//   menonton dari wide) — bukan cameo pasif.
// Partikel airflow: S1 (fullscreen, bawaan) + S2 (closeup, S.airflow).
import { M, ramp, q } from './motion.js';
import { EDITORIAL_LIGHTS, EDITORIAL_GRADE } from './palette.js';
import { themeLights } from './themes.js';
import { composeScene } from './compositions.js';
import { registerProductionFonts } from './fonts.js';
import { cameraFor, transitionOffset, underlineProgress, describeMotion, expandFooterAlpha, maskFooter } from './shot-motion.js';
import { P as PALETTE } from './themes.js';
import { overlapWipe, morph, expand } from './transitions.js';

export const smooth = M.smooth;

await registerProductionFonts();

export const WORLD = 'editorial';
export const LIGHTS = { editorial: EDITORIAL_LIGHTS };
export const lightFor = (S) => themeLights(S.theme || 'alt1');
export const GRADE = EDITORIAL_GRADE;

export const TOTAL = 405;
export const FPS = 30;

// Shot 1 — hook | fullscreen | 60 frame (f0-59)
// Narasi (naskah shot 1): Bayangkan ini. Pesawat Boeing 747 beratnya
// hampir 400 ton — setara puluhan gajah dewasa. Tapi benda sebesar itu
// bisa terbang. Kok bisa?
const SHOT_1 = {
  id: 'demo-1', a: 0, b: 59, preset: 'demo-fullscreen', theme: 'alt1',
  category: 'SAINS • FISIKA', ep: 1,
  title: [
    { t: 'Gimana sih' },
    { t: '400 ton bisa', accent: '400 ton' },
    { t: 'terbang?', accent: 'terbang?' },
  ],
  key: 'Pesawat Boeing 747 beratnya hampir 400 ton — tapi benda sebesar itu bisa terbang.',
  motion: { camera: 'dollyWide', transition: 'cut', emphasis: 'underline' },
  composition: 'fullscreen',
  cameo: true, cameoExpression: 'terkejut', cameoPointDir: 'kiri',
};

// Shot 2 — setup | closeup airfoil + airflow | 60 frame (f60-119)
// Narasi (naskah shot 2): Rahasianya ada di sayap. Saat pesawat bergerak
// maju, sayap membelah udara jadi dua aliran — satu lewat atas sayap,
// satu lewat bawah.
// Transisi morph: sayap (fullscreen S1) -> airfoil close-up (objek sama).
const SHOT_2 = {
  id: 'demo-2', a: 60, b: 119, preset: 'demo-closeup', theme: 'alt1',
  category: 'SAINS • FISIKA', ep: 1,
  title: [
    { t: 'Gimana sih' },
    { t: 'sayap', accent: 'sayap' },
    { t: 'membelah udara?' },
  ],
  key: 'Rahasianya ada di sayap: sayap membelah udara jadi dua aliran.',
  motion: {
    camera: 'push', transition: 'morph',
    shared: { from: { x: 300, y: 560, s: 0.94 }, to: { x: 300, y: 560, s: 1 } },
  },
  composition: 'closeup',
  object: 'airfoil', airflow: true,
  closeupLabel: 'Penampang sayap: atas melengkung, bawah datar — udara membelah jadi dua aliran.',
  cameo: true, cameoExpression: 'penasaran', cameoPointDir: 'kiri',
};

// Shot 3 — explain-pressure | split atas/bawah | 75 frame (f120-194)
// Narasi (naskah shot 3): Bentuk sayap itu melengkung di atas. Udara yang
// lewat atas bergerak lebih cepat, tekanannya turun. Di bawah sayap,
// tekanannya lebih tinggi. Selisih tekanan ini mendorong sayap ke atas.
// Transisi overlap: kartu S2 tetap terlihat memudar saat S3 ter-reveal.
const SHOT_3 = {
  id: 'demo-3', a: 120, b: 194, preset: 'demo-split', theme: 'alt1',
  category: 'SAINS • FISIKA', ep: 1,
  title: [
    { t: 'Gimana sih' },
    { t: 'tekanan', accent: 'tekanan' },
    { t: 'mendorong ke atas?' },
  ],
  key: 'Udara atas lebih cepat, tekanannya turun — selisih tekanan mendorong sayap ke atas.',
  motion: { camera: 'pan', transition: 'overlap' },
  composition: 'split',
  panels: [
    { label: 'ATAS SAYAP', note: 'Udara lebih cepat — tekanannya turun.', object: 'airfoil' },
    { label: 'BAWAH SAYAP', note: 'Tekanan lebih tinggi — mendorong ke atas.', object: 'plane' },
  ],
  cameo: false,
};

// Shot 4 — scale | pesawat vs gajah vs Benih | 75 frame (f195-269)
// Narasi (naskah shot 1, "setara puluhan gajah dewasa"): perbandingan
// ukuran visual — data DEFAULT ScaleComparison (tinggi: 747 19 m,
// gajah 3 m, Benih 1 m). Benih hadir sebagai pembanding skala ketiga.
const SHOT_4 = {
  id: 'demo-4', a: 195, b: 269, preset: 'demo-scale', theme: 'alt1',
  category: 'SAINS • FISIKA', ep: 1,
  title: [
    { t: 'Gimana sih' },
    { t: '400 ton', accent: '400 ton' },
    { t: 'setara gajah?' },
  ],
  key: 'Boeing 747 hampir 400 ton — setara puluhan gajah dewasa.',
  motion: { camera: 'settle', transition: 'wipe' },
  composition: 'scale',
  cameo: false,
};

// Shot 5 — explain-speed | environmental landasan + speedometer | 75 frame (f270-344)
// Narasi (naskah shot 5): Gaya angkat naik mengikuti kuadrat kecepatan —
// dua kali lebih cepat, empat kali lebih besar. Makanya pesawat harus
// berlari sampai sekitar 300 kilometer per jam sebelum lepas landas.
// Transisi expand: adegan "membuka" dari skala 0.6 ke 1.
const SHOT_5 = {
  id: 'demo-5', a: 270, b: 344, preset: 'demo-environmental', theme: 'alt1',
  category: 'SAINS • FISIKA', ep: 1,
  title: [
    { t: 'Gimana sih' },
    { t: 'makin cepat,', accent: 'cepat,' },
    { t: 'makin terangkat?' },
  ],
  key: 'Dua kali lebih cepat, empat kali lebih besar — lepas landas sekitar 300 kilometer per jam.',
  motion: {
    camera: 'tracking', transition: 'expand',
    trackTarget: { from: [-0.2, 3.278], to: [0.35, 3.1] },
  },
  composition: 'environmental',
  environment: 'runway',
  caption: 'LANDASAN PACU — 300 KM/JAM',
  speedValue: 0.85,
  cameo: true, cameoExpression: 'khawatir', cameoPointDir: 'kiri',
  cameoOpts: { nod: true, nodFrame: 278 },
};

// Shot 6 — closing | wide editorial | 60 frame (f345-404)
// Narasi (naskah shot 6): Jadi, pesawat terbang bukan karena keajaiban.
// Sayap mengubah kecepatan menjadi gaya angkat — dan saat gaya angkat
// mengalahkan berat, 400 ton pun melayang.
// Transisi overlap dari S5. Benih kecil menonton di lanskap (bawaan wide).
const SHOT_6 = {
  id: 'demo-6', a: 345, b: 404, preset: 'demo-wide', theme: 'alt1',
  category: 'SAINS • FISIKA', ep: 1,
  title: [
    { t: 'Gimana sih' },
    { t: '400 ton', accent: '400 ton' },
    { t: 'pun melayang.' },
  ],
  key: 'Sayap mengubah kecepatan menjadi gaya angkat — 400 ton pun melayang.',
  motion: { camera: 'reframe', transition: 'overlap', emphasis: 'underline' },
  composition: 'wide',
  wideWord: 'MELAYANG',
  cameo: false,
};

export const SHOTS = [SHOT_1, SHOT_2, SHOT_3, SHOT_4, SHOT_5, SHOT_6];

function shotAt(f) {
  for (const s of SHOTS) if (f >= s.a && f <= s.b) return s;
  return SHOTS[SHOTS.length - 1];
}
export { shotAt };
export const dofAt = () => ({ focus: 9, cinf: 0 });
export const worldAt = () => ({});
export const fxAt = () => [];
export function camAt(f) {
  const S = shotAt(f);
  const C = cameraFor(S, f);
  const tr = transitionOffset(S, f);
  if (tr.flash) C.flash = tr.flash;
  return C;
}

const drawShot = (pen, S2) => composeScene(pen, S2);

export function actorsAt(f) {
  const S = shotAt(f);
  // Demo tanpa audio: progress = ramp halus awal..akhir shot.
  const progress = M.smooth(ramp(f, S.a + 2, S.b - 2));
  const theme = (typeof window !== 'undefined' && window.__themeOverride) || S.theme;
  const tr = transitionOffset(S, f);
  const S2 = {
    ...S, theme, progress, steamPhase: (f - S.a) / 30, frame: f, cameoBox: null,
    underlineProgress: S.motion?.emphasis === 'underline' ? underlineProgress(S, f) : undefined,
    wipeProgress: tr.wipeProgress,
  };
  const themeKey = S2.theme || 'alt1';
  const anim = S.cameo ? `-a${Math.floor((f - S.a) / 5)}` : '';
  const wipeB = ((S.motion?.transition === 'wipe' || S.motion?.transition === 'overlap') && f <= S.a + 6)
    ? `-w${Math.floor((tr.wipeProgress ?? 0) * 6)}` : '';
  // FASE 3: bucket footer-alpha untuk expand — kanvas kartu di-cache per
  // key, jadi perubahan visibilitas footer (mask) butuh key ikut berubah,
  // kalau tidak fade-in footer tertahan di cache lama.
  const ffB = S.motion?.transition === 'expand' ? `-ff${Math.floor(expandFooterAlpha(S, f) * 3)}` : '';
  const key = `${S.id}-${themeKey}-${q(progress, 1)}${anim}${wipeB}${ffB}`;
  // Skala aktor dari transisi baru: morph (objek "mendarat" dari skala
  // awal shared -> 1) dan expand (kartu membesar 0.6 -> 1) selama
  // 12 frame pertama shot. Bukan zoom dramatis (morph 0.94 -> 1).
  let s = 2.88, y = 0.2;
  if (S.motion?.transition === 'morph') s = 2.88 * morph(S, f, S.motion.shared).s;
  else if (S.motion?.transition === 'expand') {
    s = 2.88 * expand(S, f).scale;
    // Kompensasi pivot: skala aktor di main.js berpusat di origin mesh
    // (bawah kartu), bukan di tengah kartu — tanpa kompensasi, kartu
    // "tumbuh" ke bawah dan konten bawahnya (landasan hitam) masuk
    // zona subtitle layar selama entrance (smoke f0270: 17,3% piksel
    // asing di zona). y dijaga agar tengah kartu tetap di look y
    // 3.278 — expand "di tengah", sesuai transitions.js.
    y = 3.278 - 1.06875 * s;
  }
  const actors = [{
    key,
    draw: (pen) => {
      const res = drawShot(pen, S2);
      // FASE 3 — footer expand: selama entrance, footer (desain 978-996)
      // menyapu zona subtitle (terukur 0,54-0,80% piksel asing f0271-
      // f0275); tidak ada pivot yang menghindarinya (lihat
      // expandFooterAlpha di shot-motion.js). Footer disembunyikan
      // dengan overpaint warna latar selama entrance + fade-in 6 frame
      // setelahnya. Warna latar = cream (full-bleed) / paper ('card').
      if (S.motion?.transition === 'expand') {
        maskFooter(pen, res, expandFooterAlpha(S, f),
          S.composition === 'card' ? PALETTE.paper : PALETTE.cream);
      }
    },
    x: 0, y, z: 0, s, blob: false, tint: '#ffffff', order: 2,
  }];
  // Transisi overlap: gambar juga kartu shot sebelumnya — di belakang
  // (z -0.05, order 1), memudar (alpha) + ter-clip keluar dari kiri,
  // sementara kartu baru ter-reveal masuk dari kiri. Selama jendela
  // transisi layar selalu terisi penuh (tidak ada frame latar kosong).
  if (S.motion?.transition === 'overlap' && tr.prevAlpha != null && tr.prevAlpha > 0) {
    const prev = SHOTS[SHOTS.indexOf(S) - 1];
    if (prev) {
      const w = overlapWipe(S, f);
      const prevS2 = {
        ...prev, theme, progress: 1, steamPhase: (prev.b - prev.a) / 30,
        frame: f, cameoBox: null, wipeProgress: undefined,
        underlineProgress: undefined,
      };
      actors.unshift({
        key: `${prev.id}-prev-${Math.floor(w.prevClip * 6)}`,
        draw: (pen) => {
          const g = pen.g || pen;
          g.save();
          g.beginPath();
          g.rect(600 * (1 - w.prevClip), 0, 600 * w.prevClip, 1000);
          g.clip();
          drawShot(pen, prevS2);
          g.restore();
        },
        x: 0, y: 0.2, z: -0.05, s: 2.88, blob: false, tint: '#ffffff',
        alpha: w.prevAlpha, order: 1,
      });
    }
  }
  return actors;
}

export function transitionInfo(f) {
  const S = shotAt(f);
  return { type: S.motion?.transition || 'cut', signature: describeMotion(S) };
}
