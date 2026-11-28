// Motion helpers: smooth, continuous, "animated" movement for cameras and cards.
// Import in story.js:  import { M } from './motion.js';
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const ramp = (f, a, b) => clamp((f - a) / (b - a));
export const M = {
  smooth: (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); },           // smootherstep (glides)
  easeOut: (t) => 1 - Math.pow(1 - clamp(t), 3),                                          // fast start, soft land (reference "burst" moves)
  easeIn: (t) => Math.pow(clamp(t), 3),
  back: (t, s = 1.7) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; },        // overshoot then settle (pops, arrivals)
  anticip: (t, s = 0.12) => { t = clamp(t); return t < 0.25 ? -s * Math.sin(t / 0.25 * Math.PI) : M.back((t - 0.25) / 0.75); }, // wind-up then go
  spring: (t, freq = 3, damp = 5) => { t = Math.max(0, t); return 1 - Math.exp(-damp * t) * Math.cos(freq * 2 * Math.PI * t); },  // settle wobble (t in s)
};
/** Centripetal Catmull-Rom through 3D points; u in [0,1] over the whole path (constant-ish speed). */
export const spline = (pts, u) => {
  const n = pts.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  return p1.map((_, k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t));
};
/** Camera from keys {f,pos,look,fov,roll,ease?}. 3+ keys inside one glide use a spline (no corners).
 *  Every hold creeps (push-in) so nothing ever freezes; add kicks for impacts. */
export const camFromKeys = (K, f, { creep = 0.0012, kicks = [] } = {}) => {
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else {
    const i = K.findIndex((k, j) => f >= k.f && f <= K[j + 1].f), a = K[i], b = K[i + 1];
    const ease = M[b.ease || 'smooth'], t = ease((f - a.f) / (b.f - a.f));
    if (b.path) { // optional via-points for curved moves: b.path = [[x,y,z], ...]
      const pts = [a.pos, ...b.path, b.pos]; c = { pos: spline(pts, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
    } else c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  c.fov *= 1 - creep * Math.max(0, f - K[0].f) * 0.15; // gentle push-in during holds
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  return c;
};
/** Idle life for a card: breathing bob + small sway, deterministic per seed. Use on EVERY on-screen character. */
export const idle = (f, seed = 1) => ({
  bob: 0.006 * Math.sin((f + seed * 11) * 0.11),
  tilt: 1.2 * Math.sin((f + seed * 7) * 0.05),
  headTilt: 1.5 * Math.sin((f + seed * 5) * 0.037 + 1),
});
/** Blink: 4-frame lid every 0.5-2.3 s. */
export const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
/** Walk: phase for step cycles + planted travel. speed m/s, stride m. */
export const walk = (f, f0, speed = 1.1, stride = 0.8) => { const t = Math.max(0, f - f0) / 30; return { dist: t * speed, phase: (t * speed / (2 * stride)) % 1 }; };
/** Round values used in card keys so canvas redraws happen only when the pose visibly changes. */
export const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;

// ---------- FASE 3: primitif animasi 2D (master prompt §6) ----------
// Semua fungsi di bawah MURNI dari (t | f) — tanpa Date.now/Math.random —
// jadi render tetap deterministik per indeks frame (master prompt §6.2).
// Aturan pakai: t = progres ternormalisasi 0..1; f = indeks frame global
// (30 fps -> detik = f/30). Jangan pernah memakai waktu real-time.

/** Cubic-bezier evaluator (Newton 8 iterasi + fallback bisection,
 *  deterministik — jumlah iterasi tetap). Mengembalikan fungsi easing
 *  t -> y untuk titik kontrol (x1,y1,x2,y2) seperti CSS cubic-bezier(). */
export const bezier = (x1, y1, x2, y2) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    x = clamp(x);
    if (x === 0 || x === 1) return x;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x;
      if (Math.abs(e) < 1e-6) return sy(t);
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    let lo = 0, hi = 1;
    t = x;
    for (let i = 0; i < 24; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
};
// Kurva standar engine (§6): cubic-bezier(0.22, 1, 0.36, 1) — ease-out
// halus untuk semua entrance. Dipakai sebagai M.standard / ease:'standard'
// di camFromKeys. Nilai acuan: (0.25 -> 0.765, 0.5 -> 0.961).
M.standard = bezier(0.22, 1, 0.36, 1);
/** Ease-in-out kubik (lambat di kedua ujung, cepat di tengah). */
M.easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

/** Squash & stretch: skala (sx, sy) yang menjaga "volume" (sx*sy = 1).
 *  t: 0..1 progres aksi (mis. mendarat/terkejut); amt: amplitudo (0.25
 *  = 25%). Di t=0 dan t=1 kembali ke (1,1); puncak squash di tengah.
 *  amt negatif = stretch (lebih tinggi, lebih ramping). */
export const squashStretch = (t, amt = 0.25) => {
  const k = Math.sin(clamp(t) * Math.PI) * amt;
  return { sx: 1 + k, sy: 1 / (1 + k) };
};

/** Staggered animation: progres 0..1 elemen ke-i dari n dalam jendela
 *  global t 0..1. window: durasi tiap elemen (fraksi t); overlap: fraksi
 *  durasi yang tumpang tindih antar elemen (0 = berurutan rapat,
 *  0.5 = elemen berikut mulai saat sebelumnya setengah jalan). Jendela
 *  dinormalisasi supaya elemen terakhir selesai tepat di t=1 — tidak ada
 *  elemen yang muncul bersamaan, tidak ada yang tertinggal. */
export const stagger = (i, n, t, { window = 0.5, overlap = 0.5 } = {}) => {
  if (n <= 1) return clamp(t / Math.max(window, 1e-6));
  const step = window * (1 - clamp(overlap, 0, 0.95));
  const total = window + (n - 1) * step;
  const start = (i * step) / total, dur = window / total;
  return clamp((clamp(t) - start) / dur);
};

/** Motion overlap: dua fase gerakan yang tumpang tindih — fase B mulai
 *  sebelum fase A selesai. Mengembalikan [pA, pB] (progres 0..1 tiap
 *  fase) dari progres global t. overlap 0.4 = B mulai saat A 70%
 *  (durasi tiap fase 0.7 dari total). */
export const overlapPhases = (t, { overlap = 0.4 } = {}) => {
  const d = (1 + clamp(overlap, 0, 0.9)) / 2;
  return [clamp(t / d), clamp((clamp(t) - (1 - d)) / d)];
};

/** Follow-through (versi sederhana): progres yang sama tapi tertunda
 *  `delay` (fraksi t) — elemen sekunder (daun, ekor, jubah) mengikuti
 *  primer dengan jeda, lalu menyusul di akhir. */
export const trail = (t, delay = 0.15) => clamp((clamp(t) - delay) / (1 - delay));

/** Spring berbasis indeks frame (bukan detik): nilai 0 di frame f0,
 *  overshoot, lalu settle ke 1. Pembungkus M.spring supaya pemanggil
 *  memakai frame (f/30 dihitung di sini) — deterministik per frame.
 *  Dipakai untuk follow-through sekunder: elemen mengejar primer dengan
 *  osilasi teredam, bukan berhenti mendadak. */
export const springAt = (f, f0, { freq = 3, damp = 5 } = {}) => M.spring(Math.max(0, f - f0) / 30, freq, damp);

/** Layered movement: faktor parallax sebuah lapis dari kedalamannya.
 *  depth 0 = latar terjauh (bergerak 15% dari amp), 1 = terdepan (100%).
 *  Dipakai gerakan berlapis di dalam kartu (mis. lapis papercut). */
export const parallaxFactor = (depth) => 0.15 + 0.85 * clamp(depth);
/** Drift lambat sebuah lapis (sinus deterministik per frame + seed). */
export const layerDrift = (f, depth, amp = 6, seed = 1) =>
  parallaxFactor(depth) * amp * Math.sin((f + seed * 13) * 0.03);

/** Kinetic typography: transform satu kata pada progres shot p (0..1).
 *  Mengembalikan { t, scale, alpha, rise } — t: progres kata 0..1,
 *  scale: overshoot M.back, alpha: fade-in, rise: naik dari bawah
 *  (M.anticip). Jendela tiap kata: mulai (i/n)*0.6, durasi 0.35 — SAMA
 *  PERSIS dengan drawKinetic (engine/compositions.js) supaya primitif
 *  ini dan komposisi Fase 1 sepakat; komposisi baru / Director memakai
 *  helper ini, bukan menduplikasi rumusnya. */
export const wordStagger = (i, n, p, { startSpan = 0.6, dur = 0.35 } = {}) => {
  const start = (i / n) * startSpan;
  const t = clamp((p - start) / dur);
  return { t, scale: Math.max(0.001, M.back(t)), alpha: clamp(t * 2, 0, 1), rise: (1 - M.anticip(t)) * 24 };
};
