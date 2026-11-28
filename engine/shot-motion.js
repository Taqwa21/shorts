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
//   push   — zoom halus ke detail: z 9.5 -> 9.2 + look turun ke area
//            diagram (y 3.278 -> 3.12) + fov 40 -> 39. Untuk shot
//            cutaway / close-up detail (bukan zoom dramatis).
//            KALIBRASI Fase 1-E (smoke demo f0119): amplitudo lama
//            (z 8.8, look 3.0, fov 38) memotong header kartu dan
//            membelah Benih di tepi kanan pada akhir shot — kartu
//            mengisi tepat lebar viewport di default, jadi zoom apa
//            pun memotong tepi. Amplitudo baru menjaga header + cameo
//            tetap utuh sambil tetap terasa push-in.
//   pan    — kamera BERGESER LATERAL x -0.3 -> +0.3, look TETAP di tengah
//            kartu (0, 3.278, 0): kartu tetap terpusat, latar belakang
//            (dot-grid + lantai set) ber-parallax. REVISI pass 2: pan
//            lama menggeser look.x -0.5 -> +0.5 — di ujung pan judul
//            TERPOTONG kiri ("Gimana sih" jadi "imana sih") + tepi
//            bawah kartu menyilang zona subtitle (f359: 1320 piksel
//            gelap di zona). Pan posisi + look tetap = aman.
//   settle — hampir diam, creep sangat kecil (z 9.5 -> 9.45). Untuk
//            shot yang gerakannya sudah ada di dalam kartu (draw-on).
//   tracking — look MENGIKUTI target S.trackTarget yang bergerak halus:
//            [x, y] = titik dunia diam (look meluncur halus dari tengah
//            kartu ke titik itu), atau { from: [x,y], to: [x,y] } = target
//            yang bergerak (look mengikuti sepanjang shot). Pos hampir
//            diam (z 9.5 -> 9.4). Untuk mengikuti objek yang bergerak
//            (mis. pesawat melintas, angka yang membesar).
//   parallax — geser lateral LEBIH TEGAS dari pan (x -0.5 -> +0.5,
//            z 9.4) + look TETAP di tengah kartu: kartu tetap terpusat,
//            latar (dot-grid + lantai set) ber-parallax lebih terasa.
//            Dipakai hemat — hanya bila latar memang perlu "hidup".
//   reframe  — DUA FASE: mulai wide (z 9.5, look tengah) lalu reframing
//            ke detail di tengah shot (z -> 9.2, look y 3.278 -> 3.14,
//            fov 40 -> 39; fase kedua mulai ~45% shot, smootherstep).
//            Untuk shot yang mulai sebagai gambaran umum lalu masuk ke
//            detail tanpa cut.
//            KALIBRASI Fase 1-E (smoke demo f0404): amplitudo lama
//            (z 9.0, look 3.0, fov 38) memotong header kartu di akhir
//            shot — kartu atas (GIMANA SIH? / SAINS • FISIKA) keluar
//            frame. Amplitudo baru menjaga seluruh kartu tetap terlihat
//            (margin atas ~70 px) sambil tetap terasa reframing.
//   dollyWide — dolly dengan amplitudo lebih besar tapi tetap halus:
//            z 9.5 -> 9.0 (5,3% vs dolly 2,1%). Untuk shot pembuka /
//            penutup yang butuh gerakan kamera terasa tanpa zoom dramatis.
//   zoom — FASE 3: zoom OPTIK murni (fov 40 -> 38,5, posisi/look TETAP):
//          tidak ada parallax, hanya pembesaran ~4%. Amplitudo dibatasi
//          supaya konten kartu tetap utuh (lebar desain terlihat
//          ~576 px — cameo x1=578 aman, header aman). Untuk penekanan
//          detail tanpa gerakan dolly. BUKAN dekorasi: dipakai saat satu
//          angka/objek harus membesar mengikuti VO.
//   focus — FASE 3: rack focus. Kamera hampir diam (settle) + DoF focus
//          pull lewat dofFor(): cinf 0 -> 10 -> 0, focus tetap di bidang
//          kartu (9,5) — latar set melunak sesaat sementara kartu tetap
//          tajam, perhatian ditarik ke kartu. Perlu wiring dofAt di
//          story.js: dofAt = (f) => dofFor(shotAt(f), f). Tanpa wiring
//          itu kamera focus = settle (DoF mati, aman).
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
//   overlap — wipe TANPA layar kosong (transitions.js overlapWipe):
//           selama 6 frame pertama shot, kartu sebelumnya tetap terlihat
//           (prevAlpha 1 -> 0) sementara kartu baru ter-reveal masuk
//           (wipeProgress 0 -> 1). story.js merender dua aktor sekaligus.
//   morph — morphing objek bersama (transitions.js morph): objek yang
//           sama di dua shot diinterpolasi posisi/skalanya selama 12
//           frame (morphProgress 0 -> 1). Untuk sayap shot 2 -> airfoil
//           shot 3 dan kasus "objek yang sama berubah" lainnya.
//   expand — scene expansion (transitions.js expand): kartu mulai skala
//           0.6 di tengah lalu membesar ke 1 selama 12 frame
//           (expandProgress 0 -> 1, easeOut). Untuk momen "membuka" adegan.
//   matchcut / character — lihat transitions.js (matchcut, character):
//           TIDAK lewat transitionOffset karena tidak mengubah offset
//           gambar shot ini — matchcut mempertahankan objek/framing,
//           character menggerakkan Benih; story.js memakainya langsung.
// Emphasis:
//   underline — garis bawah terracotta tumbuh di bawah kata kunci
//   judul selama frame a+8..a+20 (lihat type.js drawTitleUnderline).
//   Hanya 1 kata kunci per shot (§4.4: batas performa — kartu digambar
//   ulang tiap perubahan key, jadi penekanan yang butuh redraw tiap
//   frame dibatasi ke garis ini saja).
import { M, ramp, clamp, lerp } from './motion.js';
import { overlapWipe } from './transitions.js';

// Posisi look kamera tracking pada progres t (0..1, sudah smootherstep
// oleh cameraFor). S.trackTarget:
//   [x, y]                    -> titik dunia diam; look meluncur halus
//                                dari tengah kartu [0, 3.278] ke titik itu.
//   { from: [x,y], to: [x,y] } -> target bergerak; look mengikuti dari
//                                from ke to sepanjang shot.
// Tanpa S.trackTarget -> tengah kartu (sama dengan dolly).
const trackLook = (S, t) => {
  const tt = S.trackTarget;
  if (!tt) return [0, 3.278];
  if (Array.isArray(tt)) return [lerp(0, tt[0], t), lerp(3.278, tt[1], t)];
  const fx = tt.from || [0, 3.278];
  const tx = tt.to || fx;
  return [lerp(fx[0], tx[0], t), lerp(fx[1], tx[1], t)];
};

export const CAMERAS = {
  dolly: (S, f, t) => ({ pos: [0, 3.278, 9.5 - 0.2 * t], look: [0, 3.278, 0], fov: 40, roll: 0 }),
  push: (S, f, t) => ({ pos: [0, 3.278 - 0.16 * t, 9.5 - 0.3 * t], look: [0, 3.278 - 0.16 * t, 0], fov: 40 - 1 * t, roll: 0 }),
  pan: (S, f, t) => ({ pos: [-0.3 + 0.6 * t, 3.278, 9.4], look: [0, 3.278, 0], fov: 40, roll: 0 }),
  settle: (S, f, t) => ({ pos: [0, 3.278, 9.5 - 0.05 * t], look: [0, 3.278, 0], fov: 40, roll: 0 }),
  tracking: (S, f, t) => {
    const lk = trackLook(S, t);
    return { pos: [0, 3.278, 9.5 - 0.1 * t], look: [lk[0], lk[1], 0], fov: 40, roll: 0 };
  },
  parallax: (S, f, t) => ({ pos: [-0.5 + 1.0 * t, 3.278, 9.4], look: [0, 3.278, 0], fov: 40, roll: 0 }),
  reframe: (S, f, t) => {
    // Dua fase: tahan wide sampai ~45% shot, lalu reframing ke detail.
    const ph = M.smooth(clamp((t - 0.45) / 0.55));
    return { pos: [0, 3.278 - 0.14 * ph, 9.5 - 0.3 * ph], look: [0, 3.278 - 0.14 * ph, 0], fov: 40 - 1 * ph, roll: 0 };
  },
  dollyWide: (S, f, t) => ({ pos: [0, 3.278, 9.5 - 0.5 * t], look: [0, 3.278, 0], fov: 40, roll: 0 }),
  // FASE 3 — zoom optik murni: hanya fov yang berubah (40 -> 38,5).
  // Posisi/look TETAP: tidak ada parallax, tidak ada reframing — yang
  // membesar hanya gambarnya. Amplitudo dikalibrasi supaya tepi konten
  // tetap terlihat (lihat header).
  zoom: (S, f, t) => ({ pos: [0, 3.278, 9.5], look: [0, 3.278, 0], fov: 40 - 1.5 * t, roll: 0 }),
  // FASE 3 — rack focus: gerakan posisi nyaris nol (settle); efeknya di
  // DoF lewat dofFor() di bawah, bukan di pos/look/fov.
  focus: (S, f, t) => ({ pos: [0, 3.278, 9.5 - 0.05 * t], look: [0, 3.278, 0], fov: 40, roll: 0 }),
};

// Kamera per shot. S.motion?.camera: 'dolly' | 'push' | 'pan' | 'settle'
//   | 'tracking' | 'parallax' | 'reframe' | 'dollyWide' | 'zoom' | 'focus'.
// Tanpa S.motion -> dolly (sama persis dengan camAt Tahap 2).
export function cameraFor(S, f) {
  const name = S.motion?.camera || 'dolly';
  const fn = CAMERAS[name] || CAMERAS.dolly;
  const t = M.smooth(ramp(f, S.a, S.b));
  return { ...fn(S, f, t), flash: 0 };
}

// Rack focus (DoF) per shot — dipakai story.js sebagai dofAt:
//   dofAt = (f) => dofFor(shotAt(f), f).
// Kamera 'focus': cinf 0 -> 10 -> 0 (naik 40% awal shot, turun 40%
// akhir, smootherstep), focus tetap 9,5 (bidang kartu) — latar set
// melunak sementara kartu tetap tajam. Kalibrasi cinf=10 (smoke f0150):
// kontras dot-grid dinding turun 13% (12,57 -> 10,91) — melunak jelas
// tanpa halo di tepi kartu; cinf=5 hanya -5%, terlalu samar. Kartu di
// bidang fokus (CoC=0) tidak pernah blur, zona subtitle aman.
// Kamera lain: { focus: 9, cinf: 0 } (DoF mati — sama persis dengan
// perilaku sebelumnya).
export function dofFor(S, f) {
  if (S.motion?.camera !== 'focus') return { focus: 9, cinf: 0 };
  const t = ramp(f, S.a, S.b);
  const up = M.smooth(clamp(t / 0.4)), down = M.smooth(clamp((t - 0.6) / 0.4));
  return { focus: 9.5, cinf: 10 * (up - down), near: 1 };
}

// Visibilitas footer selama entrance expand (0..1) — PERBAIKAN FASE 3
// atas temuan Fase 1 (footer melintas zona subtitle ~8 frame, maks
// 0,80% piksel zona, f0271-f0275 demo).
// GEOMETRI (type.js): footer desain y 978-996; zona subtitle layar
// 1560-1780 = desain 833-956. Selama expand (skala 0,6 -> 1, pivot
// tengah) footer menyapu zona pada frame a+1..a+5 — dan TIDAK ADA pivot
// yang menghindarinya: jendela desain yang jatuh di zona selama entrance
// selalu lebih lebar (136-204 px) dari pita kosong 833-956 (123 px),
// jadi konten gelap (footer / runway / speedometer) pasti masuk zona
// dari arah mana pun pivotnya (pivot bawah malah lebih buruk: 17,3%
// di f0270 sebelum kompensasi pivot tengah). Karena itu footer
// DISEMBUNYIKAN selama entrance (alpha 0) lalu fade-in 6 frame
// setelahnya — story.js menerapkannya sebagai overpaint warna latar di
// kotak footer (maskFooter di bawah). Pivot tengah dipertahankan (kartu
// membesar dari tengah, sesuai transitions.js); yang berubah hanya
// footer, bukan gerakannya.
export function expandFooterAlpha(S, f) {
  if (S.motion?.transition !== 'expand') return 1;
  if (f < S.a + 12) return 0;
  return clamp((f - (S.a + 12)) / 6);
}

// Overpaint footer di kanvas kartu (sembunyikan sementara selama
// entrance expand). Dipakai story.js di dalam draw aktor expand,
// SETELAH composeScene:
//   const res = drawShot(pen, S2);
//   maskFooter(pen, res, expandFooterAlpha(S, f), bg);
// pen: T.Pen (konteks mentah di pen.g; transform 2x sudah disetel
// Card.draw, jadi koordinat di sini satuan desain 600x1000); res:
// { boxes } dari composeScene; alpha: visibilitas footer 0..1; bg:
// warna latar pita footer — PALETTE.cream untuk komposisi full-bleed,
// PALETTE.paper untuk komposisi 'card'. Tidak melakukan apa-apa bila
// alpha >= 1 atau kotak footer tidak ditemukan. Overpaint memakai warna
// yang SAMA PERSIS dengan latar kanvas di pita itu, jadi tambalannya
// tidak terlihat (grade/JPEG memperlakukan tambalan + sekitarnya sama).
export function maskFooter(pen, res, alpha, bg) {
  if (alpha >= 1) return;
  const fb = (res?.boxes || []).find((b) => b.name === 'footer');
  if (!fb) return;
  const g = pen.g || pen;
  g.save();
  g.globalAlpha = 1 - alpha;
  g.fillStyle = bg;
  g.fillRect(fb.x0 - 4, fb.y0, fb.x1 - fb.x0 + 8, fb.y1 - fb.y0);
  g.restore();
}

// Offset transisi untuk frame f. Dipakai story.js:
//   wipe  -> { wipeProgress } dipakai composeShot sebagai clip-reveal
//            (kartu TIDAK digeser — x selalu 0); wipeProgress 0..1
//            selama 6 frame pertama shot;
//   flash -> { flash } dipakai sebagai C.flash (uniform ink main.js);
//   overlap -> { wipeProgress, prevAlpha } (transitions.js overlapWipe):
//            kartu lama tetap terlihat memudar sementara kartu baru
//            ter-reveal — TANPA layar kosong. story.js merender dua aktor.
//   morph -> { morphProgress } 0..1 selama 12 frame pertama shot;
//   expand -> { expandProgress } 0..1 selama 12 frame pertama shot;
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
  if (tr === 'overlap') {
    const w = overlapWipe(S, f);
    return { type: 'overlap', wipeProgress: w.curClip, prevAlpha: w.prevAlpha };
  }
  if (tr === 'morph') {
    return { type: 'morph', morphProgress: M.smooth(ramp(f, S.a, S.a + 12)) };
  }
  if (tr === 'expand') {
    return { type: 'expand', expandProgress: M.easeOut(ramp(f, S.a, S.a + 12)) };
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
