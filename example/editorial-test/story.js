// Story uji editorial — "Kertas Editorial" (Tahap 0-3).
// VERSI TAHAP 3 PASS 2: 14 shot / 450 frame.
// Shot 1-10 VERBATIM dari Tahap 3 pass 1 (jangan ubah — regresi
// bit-identik vs frames-t3). Shot 11-14 BARU (pass 2, §5-§6):
//   11 cutaway (teknologi-b, kamera push + wipe) — preset cadangan 1
//   12 rekonstruksi (sejarah-b, kamera pan + flash + underline tumbuh)
//   13 alur-uang (ekonomi-b, AUDIO-DRIVEN — durasi + progres dari
//      jadwal frasa dummy, bukan 30 frame tetap)
//   14 kopi-sore (sehari-b, 4 langkah — variasi jumlah elemen)
// Semua komposisi tinggal di engine/layout.js (composeShot + PRESETS);
// story hanya mendeklarasikan SHOTS + irama kamera + draw/actorsAt.
import { M, ramp, q } from './motion.js';
import { PALETTE, EDITORIAL_LIGHTS, EDITORIAL_GRADE } from './palette.js';
import { themeLights } from './themes.js';
import { composeShot } from './layout.js';
import { registerProductionFonts } from './fonts.js';
import { scheduleFromPhrases, audioProgress, planToShot, EXAMPLE_PHRASES_SLOW } from './audio-timing.js';
import { cameraFor, transitionOffset, underlineProgress, describeMotion } from './shot-motion.js';

export const smooth = M.smooth;

await registerProductionFonts();

// ---------- LIGHTS / GRADE ----------
// Cahaya + grade mengikuti TEMA tiap shot (bukan satu set tetap).
export const WORLD = 'editorial';
export const LIGHTS = { editorial: EDITORIAL_LIGHTS };
export const lightFor = (S) => themeLights(S.theme || 'alt1');
export const GRADE = EDITORIAL_GRADE;

export const TOTAL = 450;
export const FPS = 30;
const SHOT_LEN = 30;

// Rencana audio shot 13 (Tahap 3 pass 2, §6): 3 frasa dummy tempo
// LAMBAT, total 2,0 detik -> 60 frame (bukan 30 frame tetap). Durasi
// shot + kemunculan elemen diturunkan dari frasa — ganti voice tidak
// mengubah sistem, hanya timingnya (lihat engine/audio-timing.js).
const AUDIO_PLAN = scheduleFromPhrases(EXAMPLE_PHRASES_SLOW, { fps: FPS });
const AUDIO_SHOT = planToShot(AUDIO_PLAN, 360, {
  id: 'alur-uang', preset: 'ekonomi-b', theme: 'alt1',
  category: 'EKONOMI • ALUR', ep: 13,
  title: [{ t: 'Gimana sih' }, { t: 'uang', accent: 'uang' }, { t: 'berputar?' }],
  key: 'Uang tidak diam — ia masuk, berputar, lalu kembali sebagai tabungan.',
  motion: { camera: 'dolly', transition: 'cut' },
});

export const SHOTS = [
  // Shot 1-6: VERBATIM dari Tahap 2 (judul/kunci/kategori/ep sama persis —
  // yang ditambah hanya `preset` + `theme`). Jangan parafrase: teks judul
  // dan kunci adalah bagian dari regresi bit-identik.
  {
    id: 'pesawat', a: 0, b: 29, light: 'editorial', preset: 'sains-a', theme: 'alt1',
    category: 'SAINS • FISIKA', ep: 1,
    title: [{ t: 'Gimana sih' }, { t: 'pesawat bisa' }, { t: 'terbang?', accent: 'terbang?' }],
    key: 'Sayap tidak sekadar menahan pesawat — ia menciptakan perbedaan tekanan udara.',
    cameo: true,
  },
  {
    id: 'teknologi', a: 30, b: 59, light: 'editorial', preset: 'teknologi-a', theme: 'alt1',
    category: 'TEKNOLOGI • INTERNET', ep: 2,
    title: [{ t: 'Gimana sih' }, { t: 'internet', accent: 'internet' }, { t: 'sampai ke rumah?' }],
    key: 'Data tidak terbang begitu saja — ia menempuh jalan panjang lewat kabel dan udara.',
    cameo: false,
  },
  {
    id: 'sejarah', a: 60, b: 89, light: 'editorial', preset: 'sejarah-a', theme: 'alt1',
    category: 'SEJARAH • PERDAGANGAN', ep: 3,
    title: [{ t: 'Gimana sih' }, { t: 'kerajaan dulu', accent: 'kerajaan' }, { t: 'berdagang?' }],
    key: 'Jauh sebelum ada pelabuhan modern, kapal sudah menghubungkan pulau-pulau.',
    cameo: false,
  },
  {
    id: 'ekonomi', a: 90, b: 119, light: 'editorial', preset: 'ekonomi-a', theme: 'alt1',
    category: 'EKONOMI • UANG', ep: 4,
    title: [{ t: 'Gimana sih' }, { t: 'uang bisa', accent: 'uang' }, { t: 'beredar?' }],
    key: 'Uang tidak diam di satu tempat — ia berpindah dari tangan ke tangan.',
    cameo: false,
  },
  {
    id: 'psikologi', a: 120, b: 149, light: 'editorial', preset: 'psikologi-a', theme: 'alt1',
    category: 'PSIKOLOGI • KEPUTUSAN', ep: 5,
    title: [{ t: 'Gimana sih' }, { t: 'otak kita', accent: 'otak' }, { t: 'memutuskan?' }],
    key: 'Keputusan jarang murni logika — perasaan ikut duduk di meja yang sama.',
    cameo: false,
  },
  {
    id: 'sehari', a: 150, b: 179, light: 'editorial', preset: 'sehari-a', theme: 'alt1',
    category: 'SEHARI-HARI • KOPI', ep: 6,
    title: [{ t: 'Gimana sih' }, { t: 'kopi bikin', accent: 'kopi' }, { t: 'melek?' }],
    key: 'Kopi tidak memberi energi baru — ia menutup pintu rasa kantuk.',
    cameo: true,
  },
  {
    id: 'wifi', a: 180, b: 209, preset: 'teknologi-alt2', theme: 'alt2',
    category: 'TEKNOLOGI • WIFI', ep: 7,
    title: [{ t: 'Gimana sih' }, { t: 'wifi', accent: 'wifi' }, { t: 'bekerja?' }],
    key: 'Tanpa kabel, data melompat lewat gelombang radio di udara.',
    cameo: false,
  },
  {
    id: 'uang-jajan', a: 210, b: 239, preset: 'ekonomi-alt3', theme: 'alt3',
    category: 'EKONOMI • UANG', ep: 8,
    title: [{ t: 'Gimana sih' }, { t: 'uang jajan', accent: 'uang' }, { t: 'bertahan seminggu?' }],
    key: 'Bukan soal besar kecilnya — soal membaginya sejak awal.',
    cameo: false,
  },
  {
    id: 'telur', a: 240, b: 269, preset: 'sains-b', theme: 'alt1',
    category: 'SAINS • EKSPERIMEN', ep: 9,
    title: [{ t: 'Gimana sih' }, { t: 'telur bisa' }, { t: 'mengapung?', accent: 'mengapung?' }],
    key: 'Air garam lebih berat dari air tawar — telur yang tenggelam jadi terangkat.',
    cameo: false,
  },
  {
    id: 'simpul', a: 270, b: 299, preset: 'psikologi-b', theme: 'alt1',
    category: 'PSIKOLOGI • PIKIRAN', ep: 10,
    title: [{ t: 'Gimana sih' }, { t: 'pikiran kusut', accent: 'kusut' }, { t: 'diurai?' }],
    key: 'Pikiran yang kusut tidak dilawan — diurai satu simpul demi satu simpul.',
    cameo: false,
  },
  // Shot 11-14 — BARU Tahap 3 pass 2 (§5-§6). Shot 11-12 merender preset
  // cadangan (teknologi-b, sejarah-b) dengan signature motion berbeda;
  // shot 13 audio-driven (durasi dari frasa, 60 frame); shot 14
  // sehari-b dengan 4 langkah (variasi jumlah elemen, §7).
  {
    id: 'cutaway', a: 300, b: 329, preset: 'teknologi-b', theme: 'alt1',
    category: 'TEKNOLOGI • CUTAWAY', ep: 11,
    title: [{ t: 'Gimana sih' }, { t: 'sinyal', accent: 'sinyal' }, { t: 'sampai ke mana-mana?' }],
    key: 'Sinyal masuk rumah, router menyebarnya ke semua perangkat.',
    motion: { camera: 'push', transition: 'wipe' },
    cameo: false,
  },
  {
    id: 'rekonstruksi', a: 330, b: 359, preset: 'sejarah-b', theme: 'alt1',
    category: 'SEJARAH • REMPAH', ep: 12,
    title: [{ t: 'Gimana sih' }, { t: 'rempah', accent: 'rempah' }, { t: 'sampai ke Eropa?' }],
    key: 'Rempah nusantara dicari sampai ke ujung dunia — dan dunia datang mencarinya.',
    motion: { camera: 'pan', transition: 'flash', emphasis: 'underline' },
    cameo: false,
  },
  AUDIO_SHOT,
  {
    id: 'kopi-sore', a: 420, b: 449, preset: 'sehari-b', theme: 'alt1',
    category: 'SEHARI-HARI • KOPI', ep: 14,
    title: [{ t: 'Gimana sih' }, { t: 'kopi', accent: 'kopi' }, { t: 'ditemani sore?' }],
    key: 'Seharian ditemani kopi — dari bangun sampai sore.',
    steps: [
      { num: '01', text: 'Kafein diserap tubuh' },
      { num: '02', text: 'Reseptor kantuk tertutup' },
      { num: '03', text: 'Fokus kembali terasa' },
      { num: '04', text: 'Sore pun tetap terjaga' },
    ],
    stepsY: 680,
    motion: { camera: 'dolly', transition: 'wipe' },
    cameo: false,
  },
];

function shotAt(f) {
  for (const s of SHOTS) if (f >= s.a && f <= s.b) return s;
  return SHOTS[SHOTS.length - 1];
}
export { shotAt };
// Kontrak main.js: dofAt (DOF mati di editorial — cinf 0), worldAt (tidak
// ada state dunia di editorial), fxAt (tidak ada efek partikel editorial).
export const dofAt = () => ({ focus: 9, cinf: 0 });
export const worldAt = () => ({});
export const fxAt = () => [];
// ---------- KAMERA (editorial) ----------
// Shot 1-10: rumus VERBATIM Tahap 2 (dolly masuk pelan per shot z 9.5 ->
// 9.3, lihat pusat kartu y 3.278 = 3.078 + cardY 0.2 — lihat CARD di
// type.js). JANGAN diubah: perubahan sekecil apa pun menggeser semua
// frame dan merusak regresi bit-identik vs frames-t3 Tahap 3 pass 1.
// Shot 11+: signature kamera sendiri (Tahap 3 pass 2, §5) lewat
// engine/shot-motion.js — hanya bila S.motion.camera bukan 'dolly'.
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
  if (tr.flash) C.flash = tr.flash; // flash putih 4 frame (lompatan waktu)
  return C;
}

// ---------- AKTOR ----------
const CARDS = SHOTS.map((s) => ({ t: 'card', id: 'card-' + s.id, a: s.a, b: s.b, shot: s }));
export const actors = [{ id: 'bg', type: 'flat', a: 0, b: TOTAL - 1 }, ...CARDS];

const drawShot = (pen, S2) => composeShot(pen, S2);

// Kuantisasi + key VERBATIM dari Tahap 2 (supaya shot tak berubah tetap
// bit-identik): progress = smooth(ramp(f, S.a+2, S.b-2)); steamPhase =
// (f - S.a)/30; key = id + q(progress,1) + bucket animasi 5 frame untuk
// shot berkarakter/cameo (pesawat, psikologi, sehari — di Tahap 3 sama:
// pesawat + sehari bercameo, psikologi berkarakter).
export function actorsAt(f) {
  const S = shotAt(f);
  // Progres draw-on: shot audio-driven mengikuti jadwal frasa
  // (engine/audio-timing.js — beat frasa, bukan ramp tetap); shot lain
  // memakai rumus VERBATIM Tahap 2 di bawah.
  const progress = S.audio ? audioProgress(S.audio, f) : M.smooth(ramp(f, S.a + 2, S.b - 2));
  // Hook uji SAJA (Tahap 3 pass 2, §7): window.__themeOverride memaksa
  // tema shot — bukti modul tema plug-in tanpa mengubah komponen inti
  // (type/diagram/cast tidak disentuh). Default: tidak aktif.
  const theme = (typeof window !== 'undefined' && window.__themeOverride) || S.theme;
  // Transisi wipe (Tahap 3 pass 2, §5 — REVISI): BUKAN geser kartu lagi —
  // wipeProgress 0..1 dikirim ke composeShot sebagai clip-reveal
  // (layout.js). Kartu tetap terpusat (x = 0 selalu); geser lama membuat
  // tepi bawah kartu menyilang zona subtitle. tr dihitung di sini supaya
  // key ikut berubah selama wipe (kartu harus digambar ulang tiap frame
  // reveal — tanpa bucket wipe, key tidak berubah dan reveal beku).
  const tr = transitionOffset(S, f);
  const S2 = {
    ...S, theme, progress, steamPhase: (f - S.a) / 30, frame: f, cameoBox: null,
    underlineProgress: S.motion?.emphasis === 'underline' ? underlineProgress(S, f) : undefined,
    wipeProgress: tr.wipeProgress,
  };
  // Key berubah bila progress draw-on berubah (langkah 0.1) — Card hanya
  // menggambar ulang bila key berubah, jadi 1 shot = maks. ~10 gambar ulang.
  // Shot kopi menambah fase uap (tiap 5 frame) agar uap bergerak.
  // Tahap 2: shot berkarakter/cameo (pesawat, psikologi, sehari) menambah
  // bucket animasi tiap 5 frame supaya napas/kedip/lompat Benih + karakter
  // terlihat bergerak (tanpa ini Card tidak digambar ulang dan animasi beku).
  // Tahap 3 pass 2: tema MASUK ke key — gambar kartu bergantung pada tema
  // (warna), jadi cache key yang sama dengan tema berbeda adalah bug
  // (kartu Alt 1 ter-cache dipakai ulang untuk render Alt 2).
  // CATATAN (temuan pass 2): key TIDAK memengaruhi ISI gambar, tapi
  // memengaruhi KAPAN kartu digambar ulang — dan piksel frame ternyata
  // bergantung pada riwayat redraw di sesi yang sama (garis chord
  // putus-putus airfoil ter-raster 1-2 px berbeda; 0,414% di f29 bila
  // urutan render beda, 0% bila urutan sama — lihat check-pixels-p2.py).
  // Karena itu regresi piksel HANYA valid bila urutan render sama.
  const themeKey = S2.theme || 'alt1';
  const anim = (S.id === 'pesawat' || S.id === 'psikologi' || S.id === 'sehari')
    ? `-a${Math.floor((f - S.a) / 5)}` : '';
  // Bucket wipe (0..6) hanya selama 6 frame reveal — setelah itu key
  // kembali normal dan kartu digambar ulang penuh tanpa clip.
  const wipeB = (S.motion?.transition === 'wipe' && f <= S.a + 6)
    ? `-w${Math.floor((tr.wipeProgress ?? 0) * 6)}` : '';
  const key = S.id === 'sehari'
    ? `${S.id}-${themeKey}-${q(progress, 1)}-s${Math.floor((f - S.a) / 5)}${anim}${wipeB}`
    : `${S.id}-${themeKey}-${q(progress, 1)}${anim}${wipeB}`;
  // Hanya aktor kartu (seperti Tahap 2): aktor 'bg' flat HANYA ada di
  // daftar `actors` (metadata), bukan di sini — drawActors memanggil
  // a.draw() untuk setiap aktor, jadi aktor tanpa draw akan crash.
  // Kartu TIDAK digeser oleh transisi apa pun (x = 0); wipe adalah clip
  // di dalam gambar kartu (lihat S2.wipeProgress di atas).
  return [{
    key,
    draw: (pen) => drawShot(pen, S2),
    x: 0, y: 0.2, z: 0, s: 2.88, blob: false, tint: '#ffffff', // y 0.2: kartu di atas lantai (lihat CARD di type.js)
  }];
}

// ---------- TRANSISI ----------
// Jenis transisi per shot (kontrak dokumentasi — main.js TIDAK memakai
// ini; transisi diterapkan lewat camAt (flash) + actorsAt (wipe x)).
// cut = lompat tempat/waktu; wipe = kelanjutan penjelasan;
// flash = lompatan waktu (kilat putih 4 frame).
export function transitionInfo(f) {
  const S = shotAt(f);
  return { type: S.motion?.transition || 'cut', signature: describeMotion(S) };
}
