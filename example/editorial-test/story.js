// Story uji Tahap 1 — 6 komposisi PRODUKSI "Kertas Editorial".
// Menggantikan story uji Tahap 0 (2 shot): shot 1 (pesawat) mencakup judul
// + diagram Tahap 0 dalam SATU kartu sesuai mockup final Alt 1 — bukan lagi
// dua kartu terpisah. Tiap shot = satu komposisi mockup final:
//   1 pesawat (sains): diagram tengah + 3 langkah + kutipan
//   2 teknologi (split): flow kiri + ilustrasi rumah kanan + 3 langkah
//   3 sejarah (timeline): timeline kiri + peta abstrak + kartu fakta
//   4 ekonomi (grafik besar): bar chart + alur uang + kutipan + chip pemicu
//   5 psikologi (karakter + balon): karakter minimal + balon pikiran + langkah
//   6 sehari-hari (objek hero): cangkir kopi besar + label + 3 langkah
// Semua shot memakai type.js + diagram.js + palette.js, WORLD='editorial'.
// Font produksi (Lora + Source Sans 3) dimuat sebelum frame pertama
// (top-level await — hanya jalur editorial; story soldier tidak mengimpor
// file ini). Bila font gagal, fallback DejaVu (lihat engine/fonts.js).
// CATATAN IMPORT: path './...' adalah path RUNTIME — setup.sh menyalin
// engine/*.js dan story.js berdampingan di web/.
import { M, ramp, q } from './motion.js';
import { PALETTE, EDITORIAL_LIGHTS } from './palette.js';
import { registerProductionFonts } from './fonts.js';
import { LAYOUT, drawHeader, drawTitle, drawKey, drawBody, drawFooter, drawLabel, panel, validateLayout } from './type.js';
import {
  drawAirfoil, drawBarChart, drawTimeline, drawFlow, drawMoneyFlow,
  drawMapAbstract, drawCharacterMinimal, drawCoffeeCup, drawHouse,
  drawSteps, drawQuoteCard,
} from './diagram.js';

await registerProductionFonts();

export const FPS = 30, TOTAL = 180;
export const WORLD = 'editorial';
export const SHOTS = [
  { id: 'pesawat', a: 0, b: 29, light: 'editorial', ep: 1, category: 'SAINS • FISIKA',
    title: [{ t: 'Gimana sih' }, { t: 'pesawat bisa' }, { t: 'terbang?', accent: 'terbang?' }],
    key: 'Sayap tidak sekadar menahan pesawat — ia menciptakan perbedaan tekanan udara.' },
  { id: 'teknologi', a: 30, b: 59, light: 'editorial', ep: 2, category: 'TEKNOLOGI • INTERNET',
    title: [{ t: 'Gimana sih' }, { t: 'internet', accent: 'internet' }, { t: 'sampai ke rumah?' }],
    key: 'Data tidak terbang begitu saja — ia menempuh jalan panjang lewat kabel dan udara.' },
  { id: 'sejarah', a: 60, b: 89, light: 'editorial', ep: 3, category: 'SEJARAH • PERDAGANGAN',
    title: [{ t: 'Gimana sih' }, { t: 'kerajaan dulu', accent: 'kerajaan' }, { t: 'berdagang?' }],
    key: 'Jauh sebelum ada pelabuhan modern, kapal sudah menghubungkan pulau-pulau.' },
  { id: 'ekonomi', a: 90, b: 119, light: 'editorial', ep: 4, category: 'EKONOMI • UANG',
    title: [{ t: 'Gimana sih' }, { t: 'uang bisa', accent: 'uang' }, { t: 'beredar?' }],
    key: 'Uang tidak diam di satu tempat — ia berpindah dari tangan ke tangan.' },
  { id: 'psikologi', a: 120, b: 149, light: 'editorial', ep: 5, category: 'PSIKOLOGI • KEPUTUSAN',
    title: [{ t: 'Gimana sih' }, { t: 'otak kita', accent: 'otak' }, { t: 'memutuskan?' }],
    key: 'Keputusan jarang murni logika — perasaan ikut duduk di meja yang sama.' },
  { id: 'sehari', a: 150, b: 179, light: 'editorial', ep: 6, category: 'SEHARI-HARI • KOPI',
    title: [{ t: 'Gimana sih' }, { t: 'kopi bikin', accent: 'kopi' }, { t: 'melek?' }],
    key: 'Kopi tidak memberi energi baru — ia menutup pintu rasa kantuk.' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
export const LIGHTS = { editorial: EDITORIAL_LIGHTS };
export const lightFor = (S) => ({ ...LIGHTS[S.light] });

// Kamera: dolly masuk pelan per shot (z 9.5 -> 9.3), lihat pusat kartu
// (y 3.278 = 3.078 + cardY 0.2 — lihat CARD di type.js: kartu diangkat
// 0.2 supaya ujung bawahnya tidak terpotong lantai y=0). Tanpa kick/flash.
export const camAt = (f) => {
  const S = shotAt(f);
  const t = M.smooth(ramp(f, S.a, S.b));
  return { pos: [0, 3.278, 9.5 - 0.2 * t], look: [0, 3.278, 0], fov: 40, roll: 0, flash: 0 };
};
export const dofAt = () => ({ focus: 9, cinf: 0 });
export const worldAt = () => ({});

// ---------- gambar kartu (ruang desain 600x1000) ----------
const X0 = LAYOUT.marginX, X1 = LAYOUT.W - LAYOUT.marginX, CW = LAYOUT.contentW;

// Latar kartu: lembar kertas besar (seperti Tahap 0). BUKAN elemen layout —
// sengaja tidak masuk daftar boxes (batasnya memang melintasi zona subtitle).
function cardSheet(g) {
  g.fillStyle = PALETTE.paper; g.strokeStyle = PALETTE.charcoal; g.lineWidth = 4;
  g.beginPath();
  g.moveTo(20 + 24, 20); g.arcTo(580, 20, 580, 980, 24); g.arcTo(580, 980, 20, 980, 24);
  g.arcTo(20, 980, 20, 20, 24); g.arcTo(20, 20, 580, 20, 24); g.closePath();
  g.fill(); g.stroke();
}

function drawShot(p, S, drawContent) {
  const g = p.g;
  cardSheet(g);
  const boxes = [];
  boxes.push(drawHeader(g, { category: S.category, episode: S.ep }));
  const titleY = 140 + (3 - S.title.length) * 31;
  boxes.push(drawTitle(g, S.title, X0, titleY, CW).box);
  boxes.push(drawKey(g, S.key, X0, 300, CW).box);
  boxes.push(...drawContent(g, S));
  boxes.push(drawFooter(g, `GIMANA SIH?  •  EP. ${String(S.ep).padStart(2, '0')}`));
  const check = validateLayout(boxes);
  // Hasil cek layout per frame — dibaca driver uji (bukan bagian gambar).
  window.__layout = { shot: S.id, boxes, issues: check.issues };
  if (check.issues.length) console.warn('[layout] ' + S.id + ': ' + check.issues.join(' | '));
}

// ---------- konten per shot ----------
function contentPesawat(g, S) {
  const p = S.progress;
  const boxes = [];
  panel(g, X0, 372, CW, 228, 6);
  drawAirfoil(g, { x: X0 + 16, y: 382, w: CW - 32, h: 208 }, p);
  boxes.push({ name: 'panel-diagram', x0: X0, y0: 372, x1: X1, y1: 600 });
  boxes.push(drawSteps(g, X0, 612, CW, [
    { num: '01', text: 'Sayap membelah udara' },
    { num: '02', text: 'Atas lebih cepat' },
    { num: '03', text: 'Pesawat terangkat' },
  ], p));
  boxes.push(drawQuoteCard(g, X0, 738, CW, 'Tekanan rendah di atas, tinggi di bawah — pesawat pun terangkat.', p));
  return boxes;
}
function contentTeknologi(g, S) {
  const p = S.progress;
  const boxes = [];
  panel(g, X0, 372, 240, 300, 6);
  drawFlow(g, { x: X0 + 12, y: 384, w: 216, h: 276 }, [
    { title: 'Server', sub: 'data tersimpan jauh' },
    { title: 'Kabel bawah laut', sub: 'menyeberang samudra' },
    { title: 'Router rumah', sub: 'sinyal sampai ke kamu' },
  ], p);
  boxes.push({ name: 'panel-flow', x0: X0, y0: 372, x1: X0 + 240, y1: 672 });
  panel(g, 312, 372, 240, 300, 6);
  drawHouse(g, { x: 324, y: 384, w: 216, h: 276 }, 3, p);
  boxes.push({ name: 'panel-rumah', x0: 312, y0: 372, x1: 552, y1: 672 });
  boxes.push(drawSteps(g, X0, 688, CW, [
    { num: '01', text: 'Permintaan dikirim' },
    { num: '02', text: 'Data menempuh kabel' },
    { num: '03', text: 'Router membagikan sinyal' },
  ], p));
  return boxes;
}
function contentSejarah(g, S) {
  const p = S.progress;
  const boxes = [];
  panel(g, X0, 372, 280, 448, 6);
  drawTimeline(g, { x: X0 + 12, y: 384, w: 256, h: 424 }, [
    { title: 'Perahu layar', desc: 'angin jadi mesin pertama' },
    { title: 'Jalur rempah', desc: 'kapal ikut arah musim' },
    { title: 'Pelabuhan ramai', desc: 'barang tukar tambah' },
    { title: 'Catatan tertulis', desc: 'perjalanan jadi cerita' },
  ], p);
  boxes.push({ name: 'panel-timeline', x0: X0, y0: 372, x1: X0 + 280, y1: 820 });
  panel(g, 344, 372, 208, 260, 6);
  drawMapAbstract(g, { x: 356, y: 384, w: 184, h: 236 }, p);
  boxes.push({ name: 'panel-peta', x0: 344, y0: 372, x1: 552, y1: 632 });
  panel(g, 344, 648, 208, 172, 6);
  drawLabel(g, 'FAKTA KUNCI', 360, 682);
  // drawBody (17px, maks. 3 baris) — drawKey (19px, maks. 2 baris)
  // memotong teks ini jadi "dicari sampai ke...".
  drawBody(g, 'Rempah nusantara dicari sampai ke ujung dunia.', 360, 706, 176, 3);
  boxes.push({ name: 'kartu-fakta', x0: 344, y0: 648, x1: 552, y1: 820 });
  return boxes;
}
function contentEkonomi(g, S) {
  const p = S.progress;
  const boxes = [];
  panel(g, X0, 372, CW, 250, 6);
  drawBarChart(g, { x: X0 + 16, y: 384, w: CW - 32, h: 226 }, {
    bars: [
      { label: 'Warung', v: 0.35, color: PALETTE.terracotta },
      { label: 'Pasar', v: 0.5, color: PALETTE.terracotta },
      { label: 'Toko', v: 0.65, color: PALETTE.terracotta },
      { label: 'Bank', v: 0.8, color: PALETTE.sage },
      { label: 'Kembali', v: 0.95, color: PALETTE.terracotta },
    ],
    unverified: true, arrow: true,
  }, p);
  boxes.push({ name: 'panel-grafik', x0: X0, y0: 372, x1: X1, y1: 622 });
  panel(g, X0, 638, 240, 182, 6);
  drawMoneyFlow(g, { x: X0 + 12, y: 646, w: 216, h: 166 }, p);
  boxes.push({ name: 'panel-alur-uang', x0: X0, y0: 638, x1: X0 + 240, y1: 820 });
  // Dipersingkat supaya muat 2 baris di kartu 240 (versi lama 3 baris
  // dan meluber keluar panel).
  boxes.push(drawQuoteCard(g, 312, 638, 240, 'Rupiah yang dibelanjakan menggerakkan orang lain.', p));
  drawLabel(g, 'PEMICU:', 312, 724);
  ['BELANJA', 'MENABUNG', 'BERBAGI'].forEach((t, i) => {
    g.save();
    g.font = '700 13px "Source Sans 3", "DejaVu Sans", sans-serif';
    const w = g.measureText(t).width + 16;
    g.fillStyle = PALETTE.paper;
    g.beginPath();
    g.moveTo(312 + 9, 742 + i * 28); g.arcTo(312 + w, 742 + i * 28, 312 + w, 760 + i * 28, 9);
    g.arcTo(312 + w, 760 + i * 28, 312, 760 + i * 28, 9); g.arcTo(312, 760 + i * 28, 312, 742 + i * 28, 9);
    g.arcTo(312, 742 + i * 28, 312 + w, 742 + i * 28, 9); g.closePath();
    g.fill(); g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 1; g.stroke();
    g.fillStyle = PALETTE.charcoal;
    g.fillText(t, 320, 755 + i * 28);
    g.restore();
  });
  boxes.push({ name: 'chip-pemicu', x0: 312, y0: 706, x1: 552, y1: 820 });
  return boxes;
}
function contentPsikologi(g, S) {
  const p = S.progress;
  const boxes = [];
  panel(g, X0, 372, CW, 260, 6);
  drawCharacterMinimal(g, { x: X0 + 16, y: 384, w: CW - 32, h: 236 }, [
    'otak cari pola', 'hati ikut bicara', 'keputusan jadi',
  ], p);
  boxes.push({ name: 'panel-karakter', x0: X0, y0: 372, x1: X1, y1: 632 });
  boxes.push(drawSteps(g, X0, 648, CW, [
    { num: '01', text: 'Lihat pilihan yang ada' },
    { num: '02', text: 'Timbang rasa dan logika' },
    { num: '03', text: 'Putuskan, lalu jalani' },
  ], p));
  return boxes;
}
function contentSehari(g, S) {
  const p = S.progress;
  const boxes = [];
  panel(g, X0, 372, CW, 260, 6);
  drawCoffeeCup(g, { x: X0 + 16, y: 384, w: CW - 32, h: 236 }, S.steamPhase, p);
  drawLabel(g, '01 KAFEIN', 76, 480);
  drawLabel(g, '02 UAP', 430, 420);
  drawLabel(g, '03 FOKUS', 430, 560);
  boxes.push({ name: 'panel-kopi', x0: X0, y0: 372, x1: X1, y1: 632 });
  boxes.push(drawSteps(g, X0, 648, CW, [
    { num: '01', text: 'Kafein diserap tubuh' },
    { num: '02', text: 'Reseptor kantuk tertutup' },
    { num: '03', text: 'Fokus kembali terasa' },
  ], p));
  return boxes;
}

const CONTENT = {
  pesawat: contentPesawat, teknologi: contentTeknologi, sejarah: contentSejarah,
  ekonomi: contentEkonomi, psikologi: contentPsikologi, sehari: contentSehari,
};

export const actorsAt = (f) => {
  const S = shotAt(f);
  const progress = M.smooth(ramp(f, S.a + 2, S.b - 2));
  const S2 = { ...S, progress, steamPhase: (f - S.a) / 30 };
  // Key berubah bila progress draw-on berubah (langkah 0.1) — Card hanya
  // menggambar ulang bila key berubah, jadi 1 shot = maks. ~10 gambar ulang.
  // Shot kopi menambah fase uap (tiap 5 frame) agar uap bergerak.
  const key = S.id === 'sehari'
    ? `${S.id}-${q(progress, 1)}-s${Math.floor((f - S.a) / 5)}`
    : `${S.id}-${q(progress, 1)}`;
  return [{
    key,
    draw: (pen) => drawShot(pen, S2, CONTENT[S.id]),
    x: 0, y: 0.2, z: 0, s: 2.88, blob: false, tint: '#ffffff', // y 0.2: kartu di atas lantai (lihat CARD di type.js)
  }];
};
export const fxAt = () => [];
