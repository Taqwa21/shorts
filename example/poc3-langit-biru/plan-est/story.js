// Story — "Kenapa Langit Berwarna Biru?"
// DIGENERATE oleh tools/director.py (director-v2.0-generic) dari plan.json.
// JANGAN edit manual: ubah naskah.json / director.py lalu generate ulang.
// plan.json adalah single source of truth; story.js ini turunannya.
// Komposisi Fase 1 dirender lewat composeScene (engine/compositions.js);
// shot kartu lama (plan lama) didelegasikan composeShot oleh composeScene.
// WORLD editorial, tema Alt 1 semua shot.
import { M, ramp, q } from './motion.js';
import { PALETTE, EDITORIAL_LIGHTS, EDITORIAL_GRADE } from './palette.js';
import { themeLights } from './themes.js';
import { composeScene } from './compositions.js';
import { registerProductionFonts } from './fonts.js';
import { scheduleFromPhrases, audioProgress, planToShot } from './audio-timing.js';
import { cameraFor, transitionOffset, underlineProgress, describeMotion, dofFor, expandFooterAlpha, maskFooter } from './shot-motion.js';
import { overlapWipe, morph, expand } from './transitions.js';

export const smooth = M.smooth;

await registerProductionFonts();

export const WORLD = 'editorial';
export const LIGHTS = { editorial: EDITORIAL_LIGHTS };
export const lightFor = (S) => themeLights(S.theme || 'alt1');
export const GRADE = EDITORIAL_GRADE;

export const TOTAL = 1484;
export const FPS = 30;

// Shot 1 — hook | HOOK | komposisi floating | 222 frame (f0-221)
// Narasi: Lihat ke atas di siang hari — langit berwarna biru. Tapi kenapa biru? Kenapa bukan hijau, atau ungu?
const PHRASES_1 = [{"text": "Lihat ke atas di siang hari — langit berwarna biru.", "s": 0.0, "e": 3.462}, {"text": "Tapi kenapa biru?", "s": 3.612, "e": 4.765, "emphasis": true}, {"text": "Kenapa bukan hijau,", "s": 4.915, "e": 6.069}, {"text": "atau ungu?", "s": 6.219, "e": 6.988}];
const AUDIO_PLAN_1 = scheduleFromPhrases(PHRASES_1, { fps: FPS });
// Jeda akhir shot 0.4 dtk (naskah.json): gambar ditahan.
AUDIO_PLAN_1.totalFrames += 12;
AUDIO_PLAN_1.totalSeconds += 0.4;
const SHOT_1 = planToShot(AUDIO_PLAN_1, 0, {
  "id": "shot-1",
  "theme": "alt1",
  "category": "SAINS",
  "ep": 3,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "langit biru",
      "accent": "langit biru"
    },
    {
      "t": "Tapi kenapa biru?",
      "accent": "Tapi kenapa biru?"
    }
  ],
  "key": "Lihat ke atas di siang hari — langit berwarna biru.",
  "motion": {
    "camera": "dolly",
    "transition": "expand",
    "emphasis": "underline"
  },
  "cameo": false,
  "composition": "floating",
  "preset": "demo-floating",
  "floatItems": [
    {
      "object": "sun",
      "cx": 0.3,
      "cy": 0.28,
      "w": 120,
      "h": 120,
      "phase": 0,
      "rot": 0.05
    },
    {
      "object": "cloud",
      "cx": 0.72,
      "cy": 0.24,
      "w": 120,
      "h": 60,
      "phase": 2,
      "rot": -0.04
    },
    {
      "object": "benih",
      "cx": 0.5,
      "cy": 0.68,
      "w": 110,
      "h": 150,
      "phase": 4,
      "rot": 0.03
    }
  ]
});

// Shot 2 — setup | SETUP | komposisi closeup | 198 frame (f222-419)
// Narasi: Jawabannya ada di cahaya matahari. Cahaya putih itu sebenarnya campuran semua warna — dari merah sampai ungu.
const PHRASES_2 = [{"text": "Jawabannya ada di cahaya matahari.", "s": 0.0, "e": 1.923, "emphasis": true}, {"text": "Cahaya putih itu sebenarnya campuran semua warna — dari merah sampai ungu.", "s": 2.073, "e": 6.304, "emphasis": true}];
const AUDIO_PLAN_2 = scheduleFromPhrases(PHRASES_2, { fps: FPS });
// Jeda akhir shot 0.3 dtk (naskah.json): gambar ditahan.
AUDIO_PLAN_2.totalFrames += 9;
AUDIO_PLAN_2.totalSeconds += 0.3;
const SHOT_2 = planToShot(AUDIO_PLAN_2, 222, {
  "id": "shot-2",
  "theme": "alt1",
  "category": "SAINS",
  "ep": 3,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "cahaya matahari",
      "accent": "cahaya matahari"
    },
    {
      "t": "Cahaya putih sebenarnya?",
      "accent": "Cahaya putih sebenarnya?"
    }
  ],
  "key": "Cahaya putih itu sebenarnya campuran semua warna — dari merah sampai ungu.",
  "motion": {
    "camera": "settle",
    "transition": "morph",
    "shared": {
      "from": {
        "x": 300,
        "y": 560,
        "s": 0.94
      },
      "to": {
        "x": 300,
        "y": 560,
        "s": 1
      }
    }
  },
  "cameo": true,
  "composition": "closeup",
  "preset": "demo-closeup",
  "cameoExpression": "penasaran",
  "cameoPose": "menunjuk",
  "object": "sun",
  "closeupLabel": "Cahaya putih itu sebenarnya campuran semua warna — dari merah sampai ungu."
});

// Shot 3 — explain | EXPLANATION | komposisi split | 242 frame (f420-661)
// Narasi: Begitu masuk atmosfer, cahaya itu dihamburkan oleh molekul udara. Cahaya biru dihamburkan paling kuat, karena panjang gelombangnya paling pendek.
const PHRASES_3 = [{"text": "Begitu masuk atmosfer,", "s": 0.0, "e": 1.154}, {"text": "cahaya itu dihamburkan oleh molekul udara.", "s": 1.304, "e": 3.612, "emphasis": true}, {"text": "Cahaya biru dihamburkan paling kuat,", "s": 3.762, "e": 5.685, "emphasis": true}, {"text": "karena panjang gelombangnya paling pendek.", "s": 5.835, "e": 7.758}];
const AUDIO_PLAN_3 = scheduleFromPhrases(PHRASES_3, { fps: FPS });
// Jeda akhir shot 0.3 dtk (naskah.json): gambar ditahan.
AUDIO_PLAN_3.totalFrames += 9;
AUDIO_PLAN_3.totalSeconds += 0.3;
const SHOT_3 = planToShot(AUDIO_PLAN_3, 420, {
  "id": "shot-3",
  "theme": "alt1",
  "category": "SAINS",
  "ep": 3,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "cahaya biru",
      "accent": "cahaya biru"
    },
    {
      "t": "Cahaya biru dihamburkan?",
      "accent": "Cahaya biru dihamburkan?"
    }
  ],
  "key": "Cahaya biru dihamburkan paling kuat, karena panjang gelombangnya paling pendek.",
  "motion": {
    "camera": "pan",
    "transition": "overlap",
    "emphasis": "underline"
  },
  "cameo": false,
  "composition": "split",
  "preset": "demo-split",
  "panels": [
    {
      "label": "DIHAMBURKAN",
      "note": "Begitu masuk atmosfer, cahaya itu dihamburkan oleh molekul udara.",
      "object": "sun"
    },
    {
      "label": "DIHAMBURKAN",
      "note": "Cahaya biru dihamburkan paling kuat, karena panjang gelombangnya paling pendek.",
      "object": "cloud"
    }
  ]
});

// Shot 4 — explain | EXPLANATION | komposisi closeup | 260 frame (f662-921)
// Narasi: Lalu kenapa bukan ungu? Ungu gelombangnya lebih pendek lagi, tapi mata kita lebih peka pada biru — dan sebagian ungu diserap ozon.
const PHRASES_4 = [{"text": "Lalu kenapa bukan ungu?", "s": 0.0, "e": 1.538, "emphasis": true}, {"text": "Ungu gelombangnya lebih pendek lagi,", "s": 1.688, "e": 3.612}, {"text": "tapi mata kita lebih peka pada biru — dan sebagian ungu diserap ozon.", "s": 3.762, "e": 8.377, "emphasis": true}];
const AUDIO_PLAN_4 = scheduleFromPhrases(PHRASES_4, { fps: FPS });
// Jeda akhir shot 0.3 dtk (naskah.json): gambar ditahan.
AUDIO_PLAN_4.totalFrames += 9;
AUDIO_PLAN_4.totalSeconds += 0.3;
const SHOT_4 = planToShot(AUDIO_PLAN_4, 662, {
  "id": "shot-4",
  "theme": "alt1",
  "category": "SAINS",
  "ep": 3,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "ungu",
      "accent": "ungu"
    },
    {
      "t": "Lalu kenapa bukan ungu?",
      "accent": "Lalu kenapa bukan ungu?"
    }
  ],
  "key": "Ungu gelombangnya lebih pendek lagi, tapi mata kita lebih peka pada biru — dan sebagian…",
  "motion": {
    "camera": "settle",
    "transition": "morph",
    "shared": {
      "from": {
        "x": 300,
        "y": 560,
        "s": 0.94
      },
      "to": {
        "x": 300,
        "y": 560,
        "s": 1
      }
    }
  },
  "cameo": true,
  "composition": "closeup",
  "preset": "demo-closeup",
  "cameoExpression": "berpikir",
  "cameoPose": "menunjuk",
  "object": "benih",
  "closeupLabel": "Ungu gelombangnya lebih pendek lagi, tapi mata kita lebih peka pada biru — dan sebagian…"
});

// Shot 5 — insight | DEEPER_INSIGHT | komposisi timeline | 249 frame (f922-1170)
// Narasi: Saat matahari terbenam, cahaya menempuh atmosfer yang lebih tebal. Biru sudah tersebar habis di perjalanan — yang tersisa merah dan jingga.
const PHRASES_5 = [{"text": "Saat matahari terbenam,", "s": 0.0, "e": 1.154}, {"text": "cahaya menempuh atmosfer yang lebih tebal.", "s": 1.304, "e": 3.612, "emphasis": true}, {"text": "Biru sudah tersebar habis di perjalanan — yang tersisa merah dan jingga.", "s": 3.762, "e": 7.992, "emphasis": true}];
const AUDIO_PLAN_5 = scheduleFromPhrases(PHRASES_5, { fps: FPS });
// Jeda akhir shot 0.3 dtk (naskah.json): gambar ditahan.
AUDIO_PLAN_5.totalFrames += 9;
AUDIO_PLAN_5.totalSeconds += 0.3;
const SHOT_5 = planToShot(AUDIO_PLAN_5, 922, {
  "id": "shot-5",
  "theme": "alt1",
  "category": "SAINS",
  "ep": 3,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "tersisa merah",
      "accent": "tersisa merah"
    },
    {
      "t": "Biru tersebar habis?",
      "accent": "Biru tersebar habis?"
    }
  ],
  "key": "Biru sudah tersebar habis di perjalanan — yang tersisa merah dan jingga.",
  "motion": {
    "camera": "pan",
    "transition": "wipe"
  },
  "cameo": false,
  "composition": "timeline",
  "preset": "demo-timeline",
  "data": {
    "events": [
      {
        "title": "Saat matahari terbenam,",
        "desc": ""
      },
      {
        "title": "cahaya menempuh atmosfer",
        "desc": "yang lebih tebal"
      },
      {
        "title": "Biru sudah tersebar",
        "desc": "habis di perjalanan"
      },
      {
        "title": "yang tersisa merah",
        "desc": "dan jingga"
      }
    ]
  }
});

// Shot 6 — conclusion | CONCLUSION | komposisi papercut | 229 frame (f1171-1399)
// Narasi: Jadi, langit biru bukan karena laut memantulkannya. Langit biru karena cahaya biru paling banyak dihamburkan ke segala arah.
const PHRASES_6 = [{"text": "Jadi,", "s": 0.0, "e": 0.385}, {"text": "langit biru bukan karena laut memantulkannya.", "s": 0.535, "e": 2.842, "emphasis": true}, {"text": "Langit biru karena cahaya biru paling banyak dihamburkan ke segala arah.", "s": 2.992, "e": 7.223, "emphasis": true}];
const AUDIO_PLAN_6 = scheduleFromPhrases(PHRASES_6, { fps: FPS });
// Jeda akhir shot 0.4 dtk (naskah.json): gambar ditahan.
AUDIO_PLAN_6.totalFrames += 12;
AUDIO_PLAN_6.totalSeconds += 0.4;
const SHOT_6 = planToShot(AUDIO_PLAN_6, 1171, {
  "id": "shot-6",
  "theme": "alt1",
  "category": "SAINS",
  "ep": 3,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "cahaya biru",
      "accent": "cahaya biru"
    }
  ],
  "key": "Jadi, langit biru bukan karena laut memantulkannya.",
  "motion": {
    "camera": "pan",
    "transition": "wipe"
  },
  "cameo": false,
  "composition": "papercut",
  "preset": "demo-papercut",
  "caption": "CAHAYA BIRU"
});

// Shot 7 — closing | CLOSING | komposisi kinetic | 84 frame (f1400-1483)
// Narasi: Coba lihat ke atas siang ini.
const PHRASES_7 = [{"text": "Coba lihat ke atas siang ini.", "s": 0.0, "e": 2.308, "emphasis": true}];
const AUDIO_PLAN_7 = scheduleFromPhrases(PHRASES_7, { fps: FPS });
// Jeda akhir shot 0.5 dtk (naskah.json): gambar ditahan.
AUDIO_PLAN_7.totalFrames += 15;
AUDIO_PLAN_7.totalSeconds += 0.5;
const SHOT_7 = planToShot(AUDIO_PLAN_7, 1400, {
  "id": "shot-7",
  "theme": "alt1",
  "category": "SAINS",
  "ep": 3,
  "title": [
    {
      "t": "Gimana sih"
    },
    {
      "t": "lihat ke atas",
      "accent": "lihat ke atas"
    }
  ],
  "key": "Coba lihat ke atas siang ini.",
  "motion": {
    "camera": "settle",
    "transition": "cut",
    "emphasis": "underline"
  },
  "cameo": false,
  "composition": "kinetic",
  "preset": "demo-kinetic",
  "words": [
    "LIHAT",
    "KE"
  ]
});

export const SHOTS = [SHOT_1, SHOT_2, SHOT_3, SHOT_4, SHOT_5, SHOT_6, SHOT_7];

function shotAt(f) {
  for (const s of SHOTS) if (f >= s.a && f <= s.b) return s;
  return SHOTS[SHOTS.length - 1];
}
export { shotAt };
// FASE 5: dofAt di-wire ke dofFor — kamera 'focus' butuh ini untuk rack
// focus (cinf 0 -> 10 -> 0, latar melunak sementara kartu tetap tajam).
// window.__dofOverride (bila disetel) dipakai profiling untuk mengukur
// biaya DoF; pola yang sama seperti smoke story Fase 3.
export const dofAt = (f) => (typeof window !== 'undefined' && window.__dofOverride ? window.__dofOverride : dofFor(shotAt(f), f));
export const worldAt = () => ({});
export const fxAt = () => [];
export function camAt(f) {
  const S = shotAt(f);
  const C = cameraFor(S, f);
  const tr = transitionOffset(S, f);
  if (tr.flash) C.flash = tr.flash;
  return C;
}

const CARDS = SHOTS.map((s) => ({ t: 'card', id: 'card-' + s.id, a: s.a, b: s.b, shot: s }));
export const actors = [{ id: 'bg', type: 'flat', a: 0, b: TOTAL - 1 }, ...CARDS];

const drawShot = (pen, S2) => composeScene(pen, S2);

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
  const wipeB = ((S.motion?.transition === 'wipe' || S.motion?.transition === 'overlap') && f <= S.a + 6)
    ? `-w${Math.floor((tr.wipeProgress ?? 0) * 6)}` : '';
  // FASE 5: bucket footer-alpha untuk expand — kanvas kartu di-cache per
  // key, jadi perubahan visibilitas footer (mask) butuh key ikut berubah,
  // kalau tidak fade-in footer tertahan di cache lama (pola demo Fase 1).
  const ffB = S.motion?.transition === 'expand' ? `-ff${Math.floor(expandFooterAlpha(S, f) * 3)}` : '';
  const key = `${S.id}-${themeKey}-${q(progress, 1)}${anim}${wipeB}${ffB}`;
  // Skala aktor dari transisi baru (pola demo Fase 1): morph (objek
  // "mendarat" dari skala awal shared -> 1) dan expand (adegan membesar
  // 0.6 -> 1) selama 12 frame pertama shot.
  let s = 2.88, y = 0.2;
  if (S.motion?.transition === 'morph') s = 2.88 * morph(S, f, S.motion.shared).s;
  else if (S.motion?.transition === 'expand') {
    s = 2.88 * expand(S, f).scale;
    // Kompensasi pivot (pola demo Fase 1): skala aktor berpusat di origin
    // mesh (bawah kartu), bukan di tengah kartu — tanpa kompensasi, kartu
    // "tumbuh" ke bawah dan konten bawahnya masuk zona subtitle layar
    // selama entrance (temuan Fase 1, diperbaiki Fase 3 di main.js).
    y = 3.278 - 1.06875 * s;
  }
  const actors = [{
    key,
    draw: (pen) => {
      const res = drawShot(pen, S2);
      // FASE 5 — footer expand (pola demo Fase 1 / smoke Fase 3):
      // selama entrance expand, footer (desain 978-996) menyapu zona
      // subtitle (terukur 0,54-0,80% piksel asing); tidak ada pivot yang
      // menghindarinya (lihat expandFooterAlpha di shot-motion.js).
      // Footer disembunyikan dengan overpaint warna latar selama
      // entrance + fade-in 6 frame setelahnya. Warna latar = paper
      // ('card') / cream (full-bleed).
      if (S.motion?.transition === 'expand') {
        maskFooter(pen, res, expandFooterAlpha(S, f),
          S.composition === 'card' ? PALETTE.paper : PALETTE.cream);
      }
    },
    x: 0, y, z: 0, s, blob: false, tint: '#ffffff', order: 2,
  }];
  // Transisi overlap: gambar juga shot sebelumnya — di belakang
  // (z -0.05, order 1), memudar (alpha) + ter-clip keluar dari kiri,
  // sementara shot baru ter-reveal masuk dari kiri. Selama jendela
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
