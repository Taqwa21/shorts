// story.js — 20 shot STATIS POC 1 (Benih 3D final).
// Tiap shot = 1 frame (frame f=0). Render STATIS: ambient dalam keadaan
// DIAM — mata terbuka (tanpa blink), tanpa bob/tilt/sway/drift. Alasan:
// POC 1 menilai BENTUK + PROPORSI + EKSPRESI + POSE Benih, bukan gerakan;
// 1 frame per shot membuat perbandingan antar-varian bersih (tidak ada
// fase animasi yang membedakan dua shot). Gerakan kontinu baru diuji di
// POC 2 (satu shot beranimasi ~5 dtk).
//
// Shot yang dibutuhkan (total 20):
//   (a) perbandingan proporsi: 3 varian bodyH (2.0/1.6/1.4) x depan x
//       senang x berdiri = 3 shot (id prop-h*)
//   (b) matriks varian rekomendasi (1.4): view (depan, 3/4, samping) x
//       ekspresi (senang, penasaran, berpikir, terkejut, menjelaskan)
//       = 15 shot, pose berdiri (id m14-*)
//   (c) pose: 1.4 x depan x senang x (menunjuk, melayang) = 2 shot
//       (id pose14-*). Pembanding "berdiri" untuk lembar poses.jpg adalah
//       shot m14-depan-senang-berdiri (konfigurasi identik).
//
// Kamera: Benih utuh di tengah frame; pita subtitle y 1440-1610 DIBIARKAN
// BERSIH (pola story.js Step 0 — bidik y ≈ 1,55 m; kamera dijauhkan ke
// z = 9,5 supaya kaki Benih (y = 0) tetap di atas y = 1440: kaki jatuh
// di layar y ≈ 1390, puncak Benih bodyH 2.0 di y ≈ 740).

export const TOTAL = 1; // 1 frame statis per shot

// Daftar shot LITERAL (id tertulis eksplisit — dibaca juga oleh qc-poc1.py
// via regex; jangan bangun id dari template literal di sini).
export const SHOTS = [
  // (a) perbandingan proporsi
  { id: 'prop-h20-depan-senang-berdiri', bodyH: 2.0, view: 'depan', expression: 'senang', pose: 'berdiri' },
  { id: 'prop-h16-depan-senang-berdiri', bodyH: 1.6, view: 'depan', expression: 'senang', pose: 'berdiri' },
  { id: 'prop-h14-depan-senang-berdiri', bodyH: 1.4, view: 'depan', expression: 'senang', pose: 'berdiri' },
  // (b) matriks varian rekomendasi (bodyH 1.4), pose berdiri
  { id: 'm14-depan-senang-berdiri', bodyH: 1.4, view: 'depan', expression: 'senang', pose: 'berdiri' },
  { id: 'm14-depan-penasaran-berdiri', bodyH: 1.4, view: 'depan', expression: 'penasaran', pose: 'berdiri' },
  { id: 'm14-depan-berpikir-berdiri', bodyH: 1.4, view: 'depan', expression: 'berpikir', pose: 'berdiri' },
  { id: 'm14-depan-terkejut-berdiri', bodyH: 1.4, view: 'depan', expression: 'terkejut', pose: 'berdiri' },
  { id: 'm14-depan-menjelaskan-berdiri', bodyH: 1.4, view: 'depan', expression: 'menjelaskan', pose: 'berdiri' },
  { id: 'm14-34-senang-berdiri', bodyH: 1.4, view: 'tiga-perempat', expression: 'senang', pose: 'berdiri' },
  { id: 'm14-34-penasaran-berdiri', bodyH: 1.4, view: 'tiga-perempat', expression: 'penasaran', pose: 'berdiri' },
  { id: 'm14-34-berpikir-berdiri', bodyH: 1.4, view: 'tiga-perempat', expression: 'berpikir', pose: 'berdiri' },
  { id: 'm14-34-terkejut-berdiri', bodyH: 1.4, view: 'tiga-perempat', expression: 'terkejut', pose: 'berdiri' },
  { id: 'm14-34-menjelaskan-berdiri', bodyH: 1.4, view: 'tiga-perempat', expression: 'menjelaskan', pose: 'berdiri' },
  { id: 'm14-samping-senang-berdiri', bodyH: 1.4, view: 'samping', expression: 'senang', pose: 'berdiri' },
  { id: 'm14-samping-penasaran-berdiri', bodyH: 1.4, view: 'samping', expression: 'penasaran', pose: 'berdiri' },
  { id: 'm14-samping-berpikir-berdiri', bodyH: 1.4, view: 'samping', expression: 'berpikir', pose: 'berdiri' },
  { id: 'm14-samping-terkejut-berdiri', bodyH: 1.4, view: 'samping', expression: 'terkejut', pose: 'berdiri' },
  { id: 'm14-samping-menjelaskan-berdiri', bodyH: 1.4, view: 'samping', expression: 'menjelaskan', pose: 'berdiri' },
  // (c) pose (bodyH 1.4, depan, senang)
  { id: 'pose14-depan-senang-menunjuk', bodyH: 1.4, view: 'depan', expression: 'senang', pose: 'menunjuk' },
  { id: 'pose14-depan-senang-melayang', bodyH: 1.4, view: 'depan', expression: 'senang', pose: 'melayang' },
];

export function shotById(id) {
  return SHOTS.find((s) => s.id === id) || null;
}

// Kamera tetap untuk SEMUA shot (perbandingan antar-shot bersih).
export function camAt() {
  return {
    pos: [0, 2.4, 9.5],
    look: [0, 1.55, 0], // bidik y ≈ 1,55 m
    fov: 40,
    roll: 0,
  };
}

// Pencahayaan tetap (langit biru lembut kontekstual; matahari hangat
// dari kanan-atas — sama seperti Step 0).
export function lightFor() {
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
