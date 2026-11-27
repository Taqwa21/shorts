// engine/shot-motion.js — signature motion per shot (Tahap 3 pass 2, §5).
//
// BUKAN animasi sekali pakai per shot: registry kecil yang dipakai
// story.js (camAt / actorsAt) + layout.js, di atas motion.js yang sudah
// ada (M.smooth, ramp, clamp — jangan definisikan ulang).
//
// Aturan motion (PROPOSAL_FINAL.md §4 — mengikat):
//   - 1 gerakan utama per shot. Gerakan lain sangat kecil / tidak ada.
//   - Gerakan mengikuti VO (draw-on mengikuti arah penjelasan, elemen
//     muncul bertahap sinkron frasa) — bukan gerakan demi gerakan.
//   - Halus, bukan dramatis: smootherstep/easeOut, masuk 6-12 frame,
//     tanpa putaran / zoom dramatis / bounce berlebihan.
//   - Transisi sesuai fungsi: hard cut untuk lompat tempat/waktu,
//     wipe lembut untuk kelanjutan penjelasan, flash putih 4 frame
//     untuk lompatan waktu. JANGAN satu template transisi untuk semua.
//   - Penekanan visual maks. 1 kata kunci per shot (underline tumbuh).
//   - Benih tetap pendukung (maks. 3x/video), tidak menutupi penjelasan.
//   - Keterbacaan HP: gerakan tidak boleh membuat teks/diagram
//     tidak terbaca di frame mana pun (zona subtitle tetap kosong).
//
// Kamera (pos/look dalam meter dunia, fov derajat):
//   dolly  — VERBATIM Tahap 2: z 9.5 -> 9.3, pusat kartu. Default.
//   push   — zoom halus ke detail: z 9.5 -> 8.8 + look turun ke area
//            diagram (y 3.278 -> 3.0) + fov 40 -> 38. Untuk shot
//            cutaway / close-up detail (bukan zoom dramatis).
//   pan    — kamera BERGESER LATERAL x -0.3 -> +0.3, look TETAP di tengah
//            kartu (0, 3.278, 0): kartu tetap terpusat, latar belakang
//            (dot-grid + lantai set) ber-parallax. REVISI pass 2: pan
//            lama menggeser look.x -0.5 -> +0.5 — di ujung pan judul
//            TERPOTONG kiri ("Gimana sih" jadi "imana sih") + tepi
//            bawah kartu menyilang zona subtitle (f359: 1320 piksel
//            gelap di zona). Pan posisi + look tetap = aman.
//   settle — hampir diam, creep sangat kecil (z 9.5 -> 9.45). Untuk
//            shot yang gerakannya sudah ada di dalam kartu (draw-on).
// Transisi (diterapkan story.js — main.js TIDAK diubah):
//   cut   — tidak ada apa-apa (default).
//   wipe  — REVEAL kiri -> kanan selama 6 frame (clip di composeShot,
//           layout.js) — kelanjutan penjelasan. REVISI pass 2: wipe
//           lama menggeser kartu x -2.2 -> 0 — di frame awal kartu
//           keluar layar + tepi bawah kartu (garis charcoal) menyilang
//           zona subtitle (f300/f420: 1328 piksel gelap di zona).
//           Clip-reveal: kartu tetap terpusat, yang bergerak hanya
//           batas reveal (bukan garis gambar).
//   flash — kilat putih 4 frame via C.flash (uniform ink yang sudah
//           ada di main.js) — lompatan waktu.
// Emphasis:
//   underline — garis bawah terracotta tumbuh di bawah kata kunci
//   judul selama frame a+8..a+20 (lihat type.js drawTitleUnderline).
//   Hanya 1 kata kunci per shot (§4.4: batas performa — kartu digambar
//   ulang tiap perubahan key, jadi penekanan yang butuh redraw tiap
//   frame dibatasi ke garis ini saja).
import { M, ramp } from './motion.js';

export const CAMERAS = {
  dolly: (S, f, t) => ({ pos: [0, 3.278, 9.5 - 0.2 * t], look: [0, 3.278, 0], fov: 40, roll: 0 }),
  push: (S, f, t) => ({ pos: [0, 3.278 - 0.28 * t, 9.5 - 0.7 * t], look: [0, 3.278 - 0.28 * t, 0], fov: 40 - 2 * t, roll: 0 }),
  pan: (S, f, t) => ({ pos: [-0.3 + 0.6 * t, 3.278, 9.4], look: [0, 3.278, 0], fov: 40, roll: 0 }),
  settle: (S, f, t) => ({ pos: [0, 3.278, 9.5 - 0.05 * t], look: [0, 3.278, 0], fov: 40, roll: 0 }),
};

// Kamera per shot. S.motion?.camera: 'dolly' | 'push' | 'pan' | 'settle'.
// Tanpa S.motion -> dolly (sama persis dengan camAt Tahap 2).
export function cameraFor(S, f) {
  const name = S.motion?.camera || 'dolly';
  const fn = CAMERAS[name] || CAMERAS.dolly;
  const t = M.smooth(ramp(f, S.a, S.b));
  return { ...fn(S, f, t), flash: 0 };
}

// Offset transisi untuk frame f. Dipakai story.js:
//   wipe  -> { wipeProgress } dipakai composeShot sebagai clip-reveal
//            (kartu TIDAK digeser — x selalu 0); wipeProgress 0..1
//            selama 6 frame pertama shot;
//   flash -> { flash } dipakai sebagai C.flash (uniform ink main.js);
//   cut   -> {} (tidak ada).
export function transitionOffset(S, f) {
  const tr = S.motion?.transition || 'cut';
  if (tr === 'wipe') {
    // Ramp mulai 1 frame SEBELUM shot (a-1 -> a+5): di frame pertama
    // shot sudah ada selipan kartu ~7% lebar (wipeProgress ~0,074) —
    // reveal yang mulai dari KOSONG penuh (ramp a -> a+6) terbaca
    // seperti 1 frame glitch latar kosong di titik potong.
    return { type: 'wipe', x: 0, wipeProgress: M.smooth(ramp(f, S.a - 1, S.a + 5)) };
  }
  if (tr === 'flash') {
    const t = ramp(f, S.a, S.a + 4);
    return { type: 'flash', flash: 1 - t };
  }
  return { type: 'cut' };
}

// Progres garis bawah kata kunci (0..1) — frame a+8..a+20.
export function underlineProgress(S, f) {
  return M.smooth(ramp(f, S.a + 8, S.a + 20));
}

// Signature motion satu shot, untuk log driver + dokumentasi PLAN.
// Format: kamera+transisi+emphasis+sumber-timing.
export function describeMotion(S) {
  const m = S.motion || {};
  return [
    m.camera || 'dolly',
    m.transition || 'cut',
    m.emphasis || '-',
    S.audio ? 'audio-driven' : 'fixed-30f',
  ].join('+');
}
