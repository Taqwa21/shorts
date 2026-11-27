// Story uji editorial — "Kertas Editorial" (Tahap 0-3).
// VERSI TAHAP 3: story ini TIPIS — semua komposisi tinggal di engine/layout.js
// (composeShot + PRESETS). Story hanya mendeklarasikan SHOTS (judul, kunci,
// preset, tema) + irama kamera + draw/actorsAt. TOTAL 300 frame (10 shot x 30).
//
// Shot 1-6 = 6 kategori dasar (sama seperti Tahap 1-2, komposisi tidak
// berubah — regresi vs frames-final2 Tahap 2 harus 0 piksel berbeda,
// kecuali shot 5 yang berubah karena perbaikan Bagian 1 di cast.js).
// Shot 7 = teknologi Alt 2 (momen data blueprint). Shot 8 = ekonomi Alt 3
// (modul geometris). Shot 9 = sains varian B (eksperimen). Shot 10 =
// psikologi varian B (metafora tunggal).
import { M, ramp, q } from './motion.js';
import { PALETTE, EDITORIAL_LIGHTS, EDITORIAL_GRADE } from './palette.js';
import { themeLights } from './themes.js';
import { composeShot } from './layout.js';
import { registerProductionFonts } from './fonts.js';

export const smooth = M.smooth;

await registerProductionFonts();

// ---------- LIGHTS / GRADE ----------
// Cahaya + grade mengikuti TEMA tiap shot (bukan satu set tetap).
export const WORLD = 'editorial';
export const LIGHTS = { editorial: EDITORIAL_LIGHTS };
export const lightFor = (S) => themeLights(S.theme || 'alt1');
export const GRADE = EDITORIAL_GRADE;

export const TOTAL = 300;
export const FPS = 30;
const SHOT_LEN = 30;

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
// VERBATIM dari Tahap 2 (dolly masuk pelan per shot z 9.5 -> 9.3, lihat
// pusat kartu y 3.278 = 3.078 + cardY 0.2 — lihat CARD di type.js).
// JANGAN diubah: perubahan sekecil apa pun menggeser semua frame dan
// merusak regresi bit-identik vs frames-final2 Tahap 2.
export function camAt(f) {
  const S = shotAt(f);
  const t = M.smooth(ramp(f, S.a, S.b));
  return { pos: [0, 3.278, 9.5 - 0.2 * t], look: [0, 3.278, 0], fov: 40, roll: 0, flash: 0 };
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
  const progress = M.smooth(ramp(f, S.a + 2, S.b - 2));
  const S2 = { ...S, progress, steamPhase: (f - S.a) / 30, frame: f, cameoBox: null };
  // Key berubah bila progress draw-on berubah (langkah 0.1) — Card hanya
  // menggambar ulang bila key berubah, jadi 1 shot = maks. ~10 gambar ulang.
  // Shot kopi menambah fase uap (tiap 5 frame) agar uap bergerak.
  // Tahap 2: shot berkarakter/cameo (pesawat, psikologi, sehari) menambah
  // bucket animasi tiap 5 frame supaya napas/kedip/lompat Benih + karakter
  // terlihat bergerak (tanpa ini Card tidak digambar ulang dan animasi beku).
  const anim = (S.id === 'pesawat' || S.id === 'psikologi' || S.id === 'sehari')
    ? `-a${Math.floor((f - S.a) / 5)}` : '';
  const key = S.id === 'sehari'
    ? `${S.id}-${q(progress, 1)}-s${Math.floor((f - S.a) / 5)}${anim}`
    : `${S.id}-${q(progress, 1)}${anim}`;
  // Hanya aktor kartu (seperti Tahap 2): aktor 'bg' flat HANYA ada di
  // daftar `actors` (metadata), bukan di sini — drawActors memanggil
  // a.draw() untuk setiap aktor, jadi aktor tanpa draw akan crash.
  return [{
    key,
    draw: (pen) => drawShot(pen, S2),
    x: 0, y: 0.2, z: 0, s: 2.88, blob: false, tint: '#ffffff', // y 0.2: kartu di atas lantai (lihat CARD di type.js)
  }];
}

// ---------- TRANSISI ----------
export function transitionInfo(f) {
  return { type: 'cut' };
}
