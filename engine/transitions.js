// engine/transitions.js — TransitionComposer (Fase 1-C, audit §2.2 #4, §5.1).
//
// Pengganti "kartu lama hilang mendadak -> layar kosong -> kartu baru
// wipe-in" (audit §2.2 #4: di frame pertama shot baru hanya ~15% kartu
// terlihat, sisanya latar dot-grid kosong). Semua transisi di sini menjaga
// kesinambungan: selalu ada sesuatu di layar selama cut.
//
// DETERMINISTIK (mengikat): semua fungsi murni dari (S, f) — tanpa state
// global, tanpa Math.random, tanpa Date.now. S = objek shot { a, b, motion }
// seperti di shot-motion.js; f = indeks frame global; 30 fps.
//
// API PERSIS (dipakai story.js / story demo):
//
//   overlapWipe(S, f)
//     Wipe TANPA layar kosong: selama 6 frame pertama shot, kartu
//     sebelumnya tetap terlihat (memudar + ter-clip keluar) sementara
//     kartu baru ter-reveal masuk. story.js merender DUA aktor sekaligus:
//     prev dengan prevAlpha/prevClip, lalu current dengan curClip.
//     Return: { keepPrev, prevAlpha, prevClip, curClip }
//       keepPrev  bool    — true selama transisi berjalan (f < a+5),
//                           false sesudahnya (prev boleh tidak digambar).
//       prevAlpha number  — 1 -> 0, opasitas kartu sebelumnya.
//       prevClip  number  — 1 -> 0, fraksi lebar kartu sebelumnya yang
//                           masih terlihat (1 = penuh, 0 = hilang).
//       curClip   number  — 0 -> 1, fraksi lebar kartu baru yang sudah
//                           ter-reveal (sama dengan wipeProgress lama:
//                           M.smooth(ramp(f, a-1, a+5))).
//     Semua angka 0..1.
//
//   morph(S, f, shared)
//     Morphing objek bersama: objek yang sama di dua shot (mis. sayap
//     shot 2 -> airfoil shot 3) diinterpolasi posisi/skalanya selama
//     ~12 frame pertama shot baru, supaya penonton membaca "objek yang
//     sama berubah", bukan "gambar diganti".
//     shared = { from: { x, y, s }, to: { x, y, s } } dalam satuan
//       desain 600x1000 (x, y = posisi, s = skala). Bila shared tidak
//       diberikan, dibaca dari S.motion.shared { from, to }.
//     Return: { x, y, s } — transform hasil interpolasi (smootherstep).
//
//   matchcut(S, f)
//     Match cut: objek/framing yang sama dipertahankan melintasi cut.
//     story.js menggambar objek S.motion.matchObject (atau
//     S.motion.sharedObject) di posisi/framing yang sama di kedua shot,
//     sehingga cut terasa seperti kelanjutan, bukan lompatan.
//     Return: { keepObject, objectId }
//       keepObject bool   — true bila ada objek bersama yang dikonfigurasi.
//       objectId   string|null — id objek bersama (null bila tidak ada).
//
//   expand(S, f)
//     Scene expansion: kartu mulai skala 0.6 di tengah lalu membesar ke
//     1 selama 12 frame pertama shot (easeOut — cepat di awal, mendarat
//     lembut; bukan zoom dramatis).
//     Return: { scale } — 0.6 -> 1.
//
//   character(S, f)
//     Character-driven transition: Benih berpindah posisi melintasi cut
//     (dari satu sisi kartu ke sisi lain) selama 12 frame pertama shot.
//     Posisi dari S.motion.benihFrom / S.motion.benihTo ([x, y] satuan
//     desain); default [90, 780] -> [510, 780] — y = 780 tetap DI ATAS
//     zona subtitle (833-956), jadi transisi ini tidak pernah menyentuh
//     zona subtitle.
//     Return: { benihX, benihY } — posisi Benih dalam satuan desain.
//
//   TRANSITIONS — registry nama -> { fn, frames, desc }:
//     overlap   -> overlapWipe,  6 frame
//     morph     -> morph,        12 frame
//     matchcut  -> matchcut,      0 frame (cut instan, objek dipertahankan)
//     expand    -> expand,       12 frame
//     character -> character,    12 frame
//
// Aturan pakai (sama seperti shot-motion.js): 1 transisi per shot,
// masuk 6-12 frame, smootherstep/easeOut, tanpa putaran/zoom dramatis.
// Zona subtitle (y desain 833-956) tidak disentuh transisi apa pun.
import { M, ramp, clamp, lerp } from './motion.js';

// Durasi transisi dalam frame (30 fps). Wipe 6 frame = konvensi lama
// shot-motion.js; morph/expand/character 12 frame = "masuk 6-12 frame".
export const TRANSITION_FRAMES = { overlap: 6, morph: 12, matchcut: 0, expand: 12, character: 12 };

export function overlapWipe(S, f) {
  // Ramp mulai 1 frame SEBELUM shot (a-1 -> a+5) — konvensi yang sama
  // dengan wipe lama: di frame pertama shot sudah ada selipan kartu baru
  // ~7% lebar, jadi tidak pernah ada 1 frame latar kosong di titik potong.
  const t = M.smooth(ramp(f, S.a - 1, S.a + 5));
  return { keepPrev: t < 1, prevAlpha: 1 - t, prevClip: 1 - t, curClip: t };
}

export function morph(S, f, shared) {
  const sh = shared || S.motion?.shared || {};
  const from = sh.from || { x: 300, y: 400, s: 1 };
  const to = sh.to || { x: 300, y: 400, s: 1 };
  const t = M.smooth(ramp(f, S.a, S.a + TRANSITION_FRAMES.morph));
  return {
    x: lerp(from.x, to.x, t),
    y: lerp(from.y, to.y, t),
    s: lerp(from.s, to.s, t),
  };
}

export function matchcut(S, f) {
  const objectId = S.motion?.matchObject || S.motion?.sharedObject || null;
  return { keepObject: objectId !== null, objectId };
}

export function expand(S, f) {
  const t = M.easeOut(ramp(f, S.a, S.a + TRANSITION_FRAMES.expand));
  return { scale: 0.6 + 0.4 * t };
}

export function character(S, f) {
  const from = S.motion?.benihFrom || [90, 780];
  const to = S.motion?.benihTo || [510, 780];
  const t = M.smooth(ramp(f, S.a, S.a + TRANSITION_FRAMES.character));
  return { benihX: lerp(from[0], to[0], t), benihY: lerp(from[1], to[1], t) };
}

export const TRANSITIONS = {
  overlap: {
    fn: overlapWipe,
    frames: TRANSITION_FRAMES.overlap,
    desc: 'Wipe tanpa layar kosong: kartu lama memudar/ter-clip keluar sementara kartu baru ter-reveal masuk (6 frame).',
  },
  morph: {
    fn: morph,
    frames: TRANSITION_FRAMES.morph,
    desc: 'Morphing objek bersama: posisi/skala objek yang sama diinterpolasi antar-shot (12 frame).',
  },
  matchcut: {
    fn: matchcut,
    frames: TRANSITION_FRAMES.matchcut,
    desc: 'Match cut: objek/framing yang sama dipertahankan melintasi cut (instan, tanpa animasi).',
  },
  expand: {
    fn: expand,
    frames: TRANSITION_FRAMES.expand,
    desc: 'Scene expansion: kartu membesar dari skala 0.6 di tengah ke 1 (12 frame, easeOut).',
  },
  character: {
    fn: character,
    frames: TRANSITION_FRAMES.character,
    desc: 'Character-driven transition: Benih berpindah posisi melintasi cut (12 frame).',
  },
};
