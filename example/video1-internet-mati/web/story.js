// story.js — VIDEO 3D PERTAMA PENUH "Gimana Sih Kalau Internet Mati Selama 7 Hari?"
// 6 beat, TOTAL 1251 frame @30fps (41,69 dtk).
//
// TIMING = RE-TIME DARI phrases-final.json (agen AUDIO, 28 Nov 2026:
// 23 frasa, 6 shot, word timestamp Whisper + teks naskah, format sama
// seperti POC 3) + audio-analysis.md. Cut = awal frasa pertama shot
// berikut (dibulatkan ke frame); jeda antar-beat 0,5-0,7 dtk masuk ke
// ekor shot yang keluar — tidak ada frasa yang terpotong tengah.
//
// KOREKSI BATAS S4 -> S5 (catatan koordinator + audio-analysis.md #12):
// kata tersambung di 26,02 dtk, TAPI silencedetect mengukur jeda dramatis
// 0,59 dtk di 26,01-26,60 sebelum "hari ketujuh" (onset "Tapi" sangat
// lunak). Shot 5 efektif mulai 26,60 dtk = f798, BUKAN 26,02 (f781).
// Frame f781-797 = ekor S4 (jeda dramatis, angka triliun tetap tampil,
// Benih menahan pose berpikir).
//
// CUE ANGKA (word timestamp — penekanan TIDAK datang dari volume VO:
// energi antar beat hampir rata -22,9 s.d. -21,2 dB; angka HARUS
// ditonjolkan visual): "229 juta" f74-113; "112 juta" f260-289;
// "6,2 miliar" f680-708; "Rp660 triliun" f730-760. Intonasi TTS relatif
// datar (F0 median 94-101 Hz) — emosi beat diperkuat lewat ekspresi /
// gerak Benih, bukan VO. Semua cue visual angka memakai frame GLOBAL
// (lihat CUES di bawah) supaya heroes3d.js tidak menghitung ulang.
//
// Bila timing berubah (phrases-final.json baru): ubah HANYA tabel SHOTS
// + CUES di file ini. Kode lain (main/heroes) membaca dari sini.
//
// View Benih: depan + tiga-perempat SAJA (keputusan POC 2 B1 — samping
// DILARANG). Ekspresi yang tersedia di engine: senang, penasaran,
// berpikir, terkejut, menjelaskan (TIDAK ADA 'khawatir'/'bingung' —
// dipetakan ke 'berpikir' atau 'terkejut', lihat expressionAt).
// Pita subtitle y 1440-1610 DIBIARKAN BERSIH: kaki Benih jatuh di layar
// y ~1436 (look y 1,30, kamera z ~7,2); teks/hero semua di y dunia >= 1,2 m.
// TANPA subtitle dalam bentuk apa pun (workflow baru: subtitle oleh Ageel).
// TANPA VO/audio di aplikasi (VO hanya referensi timing).

export const TOTAL = 1251;
export const SHOT_ID = 'video1-internet-mati';

// --- TABEL TIMING TERPUSAT (sumber tunggal; re-time dari phrases-final.json) ---
export const SHOTS = [
  { id: 1, a: 0, b: 186, role: 'HOOK', name: 'HOOK', benih: true },
  { id: 2, a: 187, b: 363, role: 'HARI 1', name: 'HARI 1', benih: true },
  { id: 3, a: 364, b: 538, role: 'HARI 2', name: 'HARI 2', benih: true },
  { id: 4, a: 539, b: 797, role: 'HARI 4', name: 'HARI 4', benih: true },
  { id: 5, a: 798, b: 1053, role: 'HARI 7', name: 'HARI 7', benih: true },
  { id: 6, a: 1054, b: 1250, role: 'CTA', name: 'CTA', benih: true },
];

// --- CUE VISUAL (frame GLOBAL; dari word timestamp audio-analysis.md) ---
export const CUES = {
  s1Text229: 74,    // "229" diucapkan f74-103 — pop-in teks "229 JUTA" f74-84
  s1WifiX: 110,     // X merah menimpa Wi-Fi f110-125 ("langsung putus koneksi")
  s2ChatFail: 234,  // "!" merah bubble — setelah "chat nggak terkirim." berakhir f234
  s2Text112: 260,   // "112" diucapkan f260-272 — pop-in teks "112 JUTA" f260-270
  s4ScanFail: 610,  // X merah scan — setelah "pembayaran digital macet." berakhir f596
  s4NumMiliar: 680, // "6,2" diucapkan f680-701 — pop-in "6,24 MILIAR" f680-690
  s4NumTriliun: 730,// "660" diucapkan f730-749 — ganti headline "Rp659,94 TRILIUN" f730-740
  s5CashText: 885,  // "UANG TUNAI" pop-in — frasa "balik pakai uang tunai" 28,84-30,14 dtk
  s5Seedling: 981,  // kecambah tumbuh f981-1053 — frasa "Ternyata dunia nggak berhenti…" 32,70-34,62 dtk
  s6LookAt: 1193,   // Benih menatap kamera — pertanyaan CTA "apa hal pertama…" 39,78-41,36 dtk
};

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

// --- ekspresi Benih per frame (emosi beat diperkuat lewat animasi:
// intonasi TTS datar, F0 median 94-101 Hz) ---
export function expressionAt(f) {
  const s = shotAt(f).id;
  const lf = localF(f);
  if (s === 1) return lf < 100 ? 'penasaran' : 'berpikir'; // layu saat "putus koneksi"
  if (s === 2) return 'berpikir'; // bingung — chat tak terkirim (tak ada 'bingung' di engine)
  if (s === 3) return 'berpikir'; // lunglai — peta gagal
  if (s === 4) return lf < 100 ? 'terkejut' : 'berpikir'; // "macet" -> angka besar
  if (s === 5) return 'senang'; // twist: dunia tak berhenti
  return 'senang'; // CTA tegak
}

// --- view Benih per shot (depan + 3/4 saja) ---
export function viewAt(f) {
  return 'depan';
}

// --- penempatan Benih per shot: [x, y, z], view, skala ---
// Shot cameo (2/3/4) memakai skala 0,6-0,65 pola POC 3 (Benih skala 1,0
// di z 7,2 terpotong tepi kiri bila ditaruh di x -1,0); shot hero (1/5/6)
// skala 1,0.
export function benihAt(f) {
  const s = shotAt(f).id;
  const lf = localF(f);
  if (s === 1) return { pos: [0, 0, 0], view: 'depan', scale: 1.0 };
  if (s === 2) return { pos: [-0.8, 0, 0.3], view: 'depan', scale: 0.6 };
  if (s === 3) { // berjalan pelan ke kanan lalu lunglai
    const x = -0.7 + 0.35 * smooth(lf / 120);
    return { pos: [x, 0, 0.2], view: 'depan', scale: 0.65 };
  }
  if (s === 4) return { pos: [-0.75, 0, 0.3], view: 'depan', scale: 0.6 }; // -0,85 -> -0,75 (QC Fase 2: lengan kiri terpotong tepi kiri di f690/f740, lihat run-findings.md)
  if (s === 5) return { pos: [-0.6, 0, 0.4], view: 'depan', scale: 1.0 };
  return { pos: [0, 0, 0], view: 'depan', scale: 1.0 };
}

// --- gestur Benih per frame (engine/gestures.js applyGesture; story
// MEMILIH gestur, modul tidak memaksa menunjuk di tiap shot) ---
// target = posisi WORLD hero shot itu.
export function gestureAt(f) {
  const s = shotAt(f).id;
  const lf = localF(f);
  if (s === 1) return { type: 'look-at', side: 'R', target: [1.3, 3.2, -4] }; // mendongak ke Wi-Fi
  if (s === 2) return { type: 'point', side: 'R', target: [0.75, 2.7, -2.5] }; // layar HP
  if (s === 3) return { type: 'point', side: 'R', target: [0.5, 2.4, -3] }; // titik putus rute
  if (s === 4) { // awal ke layar scan, akhir (f724+) ke angka triliun
    return f < 724
      ? { type: 'point', side: 'R', target: [0.7, 2.6, -2.5] }
      : { type: 'point', side: 'R', target: [0.3, 3.95, -2.3] };
  }
  if (s === 5) return { type: 'open-palm', side: 'R', target: [1.2, 2.6, -4] }; // menyambut pasar
  // CTA: open-palm ke HP menyala, lalu look-at kamera saat pertanyaan CTA
  if (f < CUES.s6LookAt) return { type: 'open-palm', side: 'R', target: [0.75, 2.8, -2.5] };
  return { type: 'look-at', side: 'R', target: [0, 1.8, 3] };
}

// --- angguk kecil: rotasi.x grup Benih, ditambahkan SETELAH applyGesture ---
export function nodAt(f) {
  const s = shotAt(f).id;
  if (s !== 6 || f < CUES.s6LookAt) return 0;
  const env = smooth((f - CUES.s6LookAt) / 10);
  return 0.04 * Math.sin(f * 0.3) * env;
}

// --- kamera per shot: drift multi-frekuensi, tidak pernah statis ---
// Amplitudo per sumbu memakai frekuensi berbeda supaya kecepatan tidak
// nol bersamaan (pelajaran Step 0 A6). look y 1,30-1,35 supaya kaki
// Benih jatuh di layar y ~1436 (tepat di atas pita subtitle 1440).
export function camAt(f) {
  const s = shotAt(f).id;
  const lf = localF(f);
  const d = (ax, ay, az, fx, fy, fz, px, py, pz) => [
    ax * Math.sin(lf * fx + px) + 0.04 * Math.sin(lf * 0.19 + 1.1),
    ay * Math.sin(lf * fy + py) + 0.03 * Math.sin(lf * 0.13 + 2.2),
    az * Math.sin(lf * fz + pz),
  ];
  switch (s) {
    case 1: { // HOOK: dolly pelan mendekat (z 7,6 -> 7,2)
      const p = d(0.20, 0.08, 0, 0.09, 0.05, 0.04, 0, 0.5, 2.0);
      return { pos: [p[0], 2.30 + p[1], 7.6 - 0.4 * smooth(lf / 170)], look: [0.1, 1.30, 0], fov: 40, roll: 0 };
    }
    case 2: { // HARI 1: HP kanan, Benih kiri (cameo skala 0,6)
      const p = d(0.14, 0.06, 0.18, 0.08, 0.06, 0.045, 1.0, 0.3, 0.7);
      return { pos: [-0.3 + p[0], 2.20 + p[1], 7.2 + p[2]], look: [-0.15, 1.35, 0], fov: 40, roll: 0 };
    }
    case 3: { // HARI 2: peta tengah-kanan
      // Perbaikan Fase 2 (QC frugal: camera_probe full mean 0,182 < 0,2):
      // region probe [0,0,200,200] hampir murni gradien langit — langit
      // hanya bergerak lewat ROTASI arah pandang (sky mengikuti posisi
      // kamera), jadi amplitudo drift y (pitch) + roll dinaikkan dan
      // frekuensi y 0,06 -> 0,10. Benih/hero nyaris tidak bergeser
      // (lookAt tetap) dan kaki Benih aman (paralaks saja).
      const p = d(0.30, 0.16, 0.30, 0.08, 0.10, 0.045, 2.0, 0.9, 1.4);
      return { pos: [p[0], 2.30 + p[1], 7.4 + p[2]], look: [0.1, 1.40, 0], fov: 40, roll: 0.8 * Math.sin(lf * 0.07 + 0.5) };
    }
    case 4: { // HARI 4: mesin QR kanan
      const p = d(0.14, 0.06, 0.18, 0.08, 0.06, 0.045, 0.4, 1.2, 0.2);
      return { pos: [-0.2 + p[0], 2.20 + p[1], 7.2 + p[2]], look: [0.1, 1.35, 0], fov: 40, roll: 0 };
    }
    case 5: { // HARI 7: framing lebih longgar (orang raksasa muat)
      const p = d(0.16, 0.07, 0.20, 0.07, 0.05, 0.04, 0.8, 0.2, 1.9);
      return { pos: [p[0], 2.35 + p[1], 7.5 + p[2]], look: [0, 1.35, 0], fov: 40, roll: 0 };
    }
    default: { // CTA: settle dekat, Benih besar
      // Perbaikan Fase 2 (QC frugal: awan S6 beku f1054-1232): drift
      // kamera dinaikkan seperti S3 — langit + tepi awan ikut tersapu
      // paralaks bahkan saat drift awan sendiri di titik balik
      // (jendela f1200-1239 tetap 0,29 tanpa ini). z settle dipertahankan.
      const p = d(0.30, 0.16, 0, 0.08, 0.10, 0.04, 0.2, 1.1, 0.9);
      return { pos: [p[0], 2.30 + p[1], 7.2 - 0.2 * smooth(lf / 180)], look: [0, 1.30, 0], fov: 40, roll: 0.8 * Math.sin(lf * 0.07 + 0.5) };
    }
  }
}

// --- pencahayaan + langit per shot (warna bebas kontekstual) ---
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
    case 2: return { ...base, skyTop: '#8FC0E8', skyHor: '#E8F4FA', az: 20, el: 60 };
    case 3: return { ...base, skyTop: '#7FA8D8', skyHor: '#E4EEF7', az: 30, el: 55 };
    case 4: return { ...base, skyTop: '#8FB8DE', skyHor: '#EDF3F7', sunDisc: '#FFF3C4', sunSize: 0.03, az: 25, el: 55 };
    case 5: return { // pasar sore hangat
      ...base, sky: '#F7E3C2', ground: '#8A7B5A', sun: '#FFC27A', sunI: 1.8, hemi: 0.9,
      fog: '#F2D9AE', skyTop: '#D98A4E', skyHor: '#F7D9A8',
      sunDisc: '#FFE9B8', sunSize: 0.025, az: -50, el: 30, shadowExt: 30,
    };
    default: return base; // CTA siang cerah
  }
}
