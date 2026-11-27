// Story pilot — "Kenapa Pesawat Bisa Terbang Padahal Berat Banget?"
// DIGENERATE oleh tools/director.py (director v1, rule-based) dari naskah.json.
// JANGAN edit manual: ubah naskah.json / director.py lalu generate ulang.
// Timing = WHISPER NYATA (faster-whisper base, VO Eric 69,753 dtk;
// director.py --phrases dari work/phrases-final.json). Estimasi awal
// disimpan di work/story-estimate.json (TOTAL 1938 frame).
// WORLD editorial, tema Alt 1 semua shot (pilot pertama, tanpa Alt 2/3).
import { M, ramp, q } from './motion.js';
import { PALETTE, EDITORIAL_LIGHTS, EDITORIAL_GRADE } from './palette.js';
import { themeLights } from './themes.js';
import { composeShot } from './layout.js';
import { registerProductionFonts } from './fonts.js';
import { scheduleFromPhrases, audioProgress, planToShot } from './audio-timing.js';
import { cameraFor, transitionOffset, underlineProgress, describeMotion } from './shot-motion.js';

export const smooth = M.smooth;

await registerProductionFonts();

export const WORLD = 'editorial';
export const LIGHTS = { editorial: EDITORIAL_LIGHTS };
export const lightFor = (S) => themeLights(S.theme || 'alt1');
export const GRADE = EDITORIAL_GRADE;

export const TOTAL = 2093;
export const FPS = 30;

// Shot 1 — hook | intent=feeling entities=['berat', '400 ton', 'gajah', '747', 'boeing']; pendekatan=karakter+metafora; hook kuantitas: Benih + angka besar 400 TON + perbandingan | preset pesawat-hook (tingkat C) | 344 frame (f0-343)
// Narasi: Bayangkan ini. Pesawat Boeing 747 beratnya hampir 400 ton — setara puluhan gajah dewasa. Tapi benda sebesar itu bisa terbang. Kok bisa?
const PHRASES_1 = [{"text": "Bayangkan ini.", "s": 0.0, "e": 0.7}, {"text": "Pesawat Boeing 747 beratnya hampir 400 ton — setara puluhan gajah dewasa.", "s": 1.44, "e": 7.18, "emphasis": true}, {"text": "Tapi benda sebesar itu bisa terbang.", "s": 7.7, "e": 9.38, "emphasis": true}, {"text": "Kok bisa?", "s": 10.0, "e": 10.54}];
const AUDIO_PLAN_1 = scheduleFromPhrases(PHRASES_1, { fps: FPS });
// Jeda akhir shot 0.9 dtk (naskah.json): kartu menahan gambar.
AUDIO_PLAN_1.totalFrames += 28;
AUDIO_PLAN_1.totalSeconds += 0.92;
const SHOT_1 = planToShot(AUDIO_PLAN_1, 0, {
  "id": "shot-1",
  "preset": "pesawat-hook",
  "theme": "alt1",
  "category": "SAINS • FISIKA",
  "ep": 1,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "400 ton bisa",
      "accent": "400 ton"
    },
    {
      "t": "terbang?",
      "accent": "terbang?"
    }
  ],
  "key": "Pesawat Boeing 747 beratnya hampir 400 ton — tapi benda sebesar itu bisa terbang.",
  "motion": {
    "camera": "dolly",
    "transition": "cut",
    "emphasis": "underline"
  },
  "cameo": false,
  "custom": "hook",
  "character": true
});

// Shot 2 — setup | intent=mechanism entities=['sayap', 'udara', 'aliran']; pendekatan=diagram; airfoil + aliran atas/bawah = visual harfiah 'sayap membelah udara'; preset sains-a  | preset sains-a (tingkat A) | 282 frame (f344-625)
// Narasi: Rahasianya ada di sayap. Saat pesawat bergerak maju, sayap membelah udara jadi dua aliran — satu lewat atas sayap, satu lewat bawah.
const PHRASES_2 = [{"text": "Rahasianya ada di sayap.", "s": 0.0, "e": 1.4, "emphasis": true}, {"text": "Saat pesawat bergerak maju,", "s": 1.84, "e": 3.18}, {"text": "sayap membelah udara jadi dua aliran — satu lewat atas sayap,", "s": 3.72, "e": 7.52, "emphasis": true}, {"text": "satu lewat bawah.", "s": 7.84, "e": 8.8}];
const AUDIO_PLAN_2 = scheduleFromPhrases(PHRASES_2, { fps: FPS });
// Jeda akhir shot 0.6 dtk (naskah.json): kartu menahan gambar.
AUDIO_PLAN_2.totalFrames += 18;
AUDIO_PLAN_2.totalSeconds += 0.6;
const SHOT_2 = planToShot(AUDIO_PLAN_2, 344, {
  "id": "shot-2",
  "preset": "sains-a",
  "theme": "alt1",
  "category": "SAINS • FISIKA",
  "ep": 1,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "sayap",
      "accent": "sayap"
    },
    {
      "t": "membelah udara?"
    }
  ],
  "key": "Saat pesawat bergerak maju, sayap membelah udara jadi dua aliran.",
  "motion": {
    "camera": "settle",
    "transition": "wipe"
  },
  "cameo": true
});

// Shot 3 — explain-pressure | intent=mechanism entities=['sayap', 'udara', 'tekanan', 'gaya angkat', 'ke atas', 'lebih cepat', 'lebih tinggi']; pendekatan=diagram; airfoil + chip tekanan ata | preset sains-a (tingkat A) | 413 frame (f626-1038)
// Narasi: Bentuk sayap itu melengkung di atas. Udara yang lewat atas bergerak lebih cepat, tekanannya turun. Di bawah sayap, tekanannya lebih tinggi. Selisih tekanan ini mendorong sayap ke atas — itulah gaya angkat.
const PHRASES_3 = [{"text": "Bentuk sayap itu melengkung di atas.", "s": 0.0, "e": 2.4}, {"text": "Udara yang lewat atas bergerak lebih cepat,", "s": 2.8, "e": 5.06, "emphasis": true}, {"text": "tekanannya turun.", "s": 5.06, "e": 6.38, "emphasis": true}, {"text": "Di bawah sayap,", "s": 6.7, "e": 7.6}, {"text": "tekanannya lebih tinggi.", "s": 7.88, "e": 9.0, "emphasis": true}, {"text": "Selisih tekanan ini mendorong sayap ke atas — itulah gaya angkat.", "s": 9.58, "e": 13.34, "emphasis": true}];
const AUDIO_PLAN_3 = scheduleFromPhrases(PHRASES_3, { fps: FPS });
// Jeda akhir shot 0.4 dtk (naskah.json): kartu menahan gambar.
AUDIO_PLAN_3.totalFrames += 13;
AUDIO_PLAN_3.totalSeconds += 0.42;
const SHOT_3 = planToShot(AUDIO_PLAN_3, 626, {
  "id": "shot-3",
  "preset": "sains-a",
  "theme": "alt1",
  "category": "SAINS • FISIKA",
  "ep": 1,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "tekanan",
      "accent": "tekanan"
    },
    {
      "t": "mendorong ke atas?"
    }
  ],
  "key": "Udara atas lebih cepat, tekanannya turun — selisih tekanan mendorong sayap ke atas.",
  "motion": {
    "camera": "settle",
    "transition": "cut",
    "emphasis": "underline"
  },
  "cameo": true
});

// Shot 4 — explain-newton | intent=mechanism entities=['sayap', 'udara', 'reaksi', 'ke bawah', 'ke atas']; pendekatan=diagram; tidak ada preset untuk defleksi udara ke bawah + reaksi ke at | preset sains-downwash (tingkat C) | 304 frame (f1039-1342)
// Narasi: Tapi itu baru separuh cerita. Sayap juga membelokkan udara ke bawah. Dan setiap aksi ada reaksi: udara yang didorong ke bawah, mendorong sayap ke atas.
const PHRASES_4 = [{"text": "Tapi itu baru separuh cerita.", "s": 0.0, "e": 1.46}, {"text": "Sayap juga membelokkan udara ke bawah.", "s": 2.28, "e": 4.54, "emphasis": true}, {"text": "Dan setiap aksi ada reaksi:", "s": 4.82, "e": 6.56, "emphasis": true}, {"text": "udara yang didorong ke bawah,", "s": 6.88, "e": 8.26, "emphasis": true}, {"text": "mendorong sayap ke atas.", "s": 8.46, "e": 9.66}];
const AUDIO_PLAN_4 = scheduleFromPhrases(PHRASES_4, { fps: FPS });
// Jeda akhir shot 0.5 dtk (naskah.json): kartu menahan gambar.
AUDIO_PLAN_4.totalFrames += 14;
AUDIO_PLAN_4.totalSeconds += 0.48;
const SHOT_4 = planToShot(AUDIO_PLAN_4, 1039, {
  "id": "shot-4",
  "preset": "sains-downwash",
  "theme": "alt1",
  "category": "SAINS • FISIKA",
  "ep": 1,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "udara",
      "accent": "udara"
    },
    {
      "t": "didorong ke bawah?"
    }
  ],
  "key": "Sayap membelokkan udara ke bawah — dan setiap aksi ada reaksi ke atas.",
  "motion": {
    "camera": "settle",
    "transition": "wipe"
  },
  "cameo": false,
  "custom": "downwash"
});

// Shot 5 — explain-speed | intent=quantity entities=['gaya angkat', 'kecepatan', 'kuadrat', '300 kilometer per jam', 'lebih cepat']; pendekatan=grafik; tidak ada preset untuk grafik 1x->1 | preset sains-speed (tingkat C) | 458 frame (f1343-1800)
// Narasi: Semakin cepat pesawat, semakin besar gaya angkatnya. Gaya angkat naik mengikuti kuadrat kecepatan — dua kali lebih cepat, empat kali lebih besar. Makanya pesawat harus berlari sampai sekitar 300 kilometer per jam sebelum lepas landas.
const PHRASES_5 = [{"text": "Semakin cepat pesawat,", "s": 0.0, "e": 1.06}, {"text": "semakin besar gaya angkatnya.", "s": 1.42, "e": 2.84}, {"text": "Gaya angkat naik mengikuti kuadrat kecepatan — dua kali lebih cepat,", "s": 3.6, "e": 7.58, "emphasis": true}, {"text": "empat kali lebih besar.", "s": 7.7, "e": 8.68}, {"text": "Makanya pesawat harus berlari sampai sekitar 300 kilometer per jam sebelum lepas landas.", "s": 8.68, "e": 14.62, "emphasis": true}];
const AUDIO_PLAN_5 = scheduleFromPhrases(PHRASES_5, { fps: FPS });
// Jeda akhir shot 0.6 dtk (naskah.json): kartu menahan gambar.
AUDIO_PLAN_5.totalFrames += 19;
AUDIO_PLAN_5.totalSeconds += 0.64;
const SHOT_5 = planToShot(AUDIO_PLAN_5, 1343, {
  "id": "shot-5",
  "preset": "sains-speed",
  "theme": "alt1",
  "category": "SAINS • FISIKA",
  "ep": 1,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "makin cepat,",
      "accent": "cepat,"
    },
    {
      "t": "makin terangkat?"
    }
  ],
  "key": "Gaya angkat naik mengikuti kuadrat kecepatan — dua kali lebih cepat, empat kali lebih besar.",
  "motion": {
    "camera": "settle",
    "transition": "wipe"
  },
  "cameo": false,
  "custom": "speed"
});

// Shot 6 — closing | intent=concept entities=['sayap', 'gaya angkat', 'kecepatan', 'melayang', 'keajaiban', 'berat', '400 ton']; pendekatan=metafora+karakter; kutipan payoff + ringk | preset sains-closing (tingkat C) | 292 frame (f1801-2092)
// Narasi: Jadi, pesawat terbang bukan karena keajaiban. Sayap mengubah kecepatan menjadi gaya angkat — dan saat gaya angkat mengalahkan berat, 400 ton pun melayang.
const PHRASES_6 = [{"text": "Jadi,", "s": 0.0, "e": 0.36}, {"text": "pesawat terbang bukan karena keajaiban.", "s": 0.36, "e": 2.44, "emphasis": true}, {"text": "Sayap mengubah kecepatan menjadi gaya angkat — dan saat gaya angkat mengalahkan berat,", "s": 3.08, "e": 7.72, "emphasis": true}, {"text": "400 ton pun melayang.", "s": 8.08, "e": 9.52, "emphasis": true}];
const AUDIO_PLAN_6 = scheduleFromPhrases(PHRASES_6, { fps: FPS });
// Jeda akhir shot 0.2 dtk (naskah.json): kartu menahan gambar.
AUDIO_PLAN_6.totalFrames += 6;
AUDIO_PLAN_6.totalSeconds += 0.213;
const SHOT_6 = planToShot(AUDIO_PLAN_6, 1801, {
  "id": "shot-6",
  "preset": "sains-closing",
  "theme": "alt1",
  "category": "SAINS • FISIKA",
  "ep": 1,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "400 ton",
      "accent": "400 ton"
    },
    {
      "t": "pun melayang."
    }
  ],
  "key": "Jadi, pesawat terbang bukan karena keajaiban — sayap mengubah kecepatan menjadi gaya angkat.",
  "motion": {
    "camera": "dolly",
    "transition": "wipe",
    "emphasis": "underline"
  },
  "cameo": true,
  "custom": "closing"
});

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
  if (S.motion?.camera && S.motion.camera !== 'dolly') {
    const C = cameraFor(S, f);
    const tr = transitionOffset(S, f);
    if (tr.flash) C.flash = tr.flash;
    return C;
  }
  const t = M.smooth(ramp(f, S.a, S.b));
  const C = { pos: [0, 3.278, 9.5 - 0.2 * t], look: [0, 3.278, 0], fov: 40, roll: 0, flash: 0 };
  const tr = transitionOffset(S, f);
  if (tr.flash) C.flash = tr.flash;
  return C;
}

const CARDS = SHOTS.map((s) => ({ t: 'card', id: 'card-' + s.id, a: s.a, b: s.b, shot: s }));
export const actors = [{ id: 'bg', type: 'flat', a: 0, b: TOTAL - 1 }, ...CARDS];

const drawShot = (pen, S2) => composeShot(pen, S2);

export function actorsAt(f) {
  const S = shotAt(f);
  const progress = S.audio ? audioProgress(S.audio, f) : M.smooth(ramp(f, S.a + 2, S.b - 2));
  const theme = (typeof window !== 'undefined' && window.__themeOverride) || S.theme;
  const tr = transitionOffset(S, f);
  const S2 = {
    ...S, theme, progress, steamPhase: (f - S.a) / 30, frame: f, cameoBox: null,
    underlineProgress: S.motion?.emphasis === 'underline' ? underlineProgress(S, f) : undefined,
    wipeProgress: tr.wipeProgress,
  };
  const themeKey = S2.theme || 'alt1';
  // Bucket animasi tiap 5 frame untuk shot berkarakter/cameo (Benih bernapas,
  // berkedip, melompat) supaya Card digambar ulang dan animasi tidak beku.
  const anim = (S.cameo || S.character)
    ? `-a${Math.floor((f - S.a) / 5)}` : '';
  const wipeB = (S.motion?.transition === 'wipe' && f <= S.a + 6)
    ? `-w${Math.floor((tr.wipeProgress ?? 0) * 6)}` : '';
  const key = `${S.id}-${themeKey}-${q(progress, 1)}${anim}${wipeB}`;
  return [{
    key,
    draw: (pen) => drawShot(pen, S2),
    x: 0, y: 0.2, z: 0, s: 2.88, blob: false, tint: '#ffffff',
  }];
}

export function transitionInfo(f) {
  const S = shotAt(f);
  return { type: S.motion?.transition || 'cut', signature: describeMotion(S) };
}
