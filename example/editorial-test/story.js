// Story uji Tahap 1 — 6 komposisi PRODUKSI "Kertas Editorial".
// TAHAP 2: shot psikologi memakai sistem karakter cast.js (dua karakter
// berhadapan + balon pikiran, menggantikan placeholder drawCharacterMinimal
// dari diagram.js — fungsi placeholder tetap ada di diagram.js, tidak
// dipakai lagi story ini); cameo Benih di 2 shot (pesawat + sehari-hari,
// total 2 dari maks. 3 per video). Shot bercameo: panel langkah/kutipan
// dipersempit supaya zona cameo (MASCOT_CAMEO) kosong — dicek oleh
// validateLayout reserveCameo. Kartu shot berkarakter/cameo digambar
// ulang tiap 5 frame (key animasi) supaya napas/kedip/lompat terlihat.
import { M, ramp, q, clamp } from './motion.js';
import { PALETTE, EDITORIAL_LIGHTS } from './palette.js';
import { registerProductionFonts } from './fonts.js';
import { LAYOUT, TYPE, measure, drawHeader, drawTitle, drawKey, drawBody, drawFooter, drawLabel, panel, validateLayout, CAMEO_DESIGN } from './type.js';
import {
  drawAirfoil, drawBarChart, drawTimeline, drawFlow, drawMoneyFlow,
  drawMapAbstract, drawCoffeeCup, drawHouse,
  drawSteps, drawQuoteCard,
} from './diagram.js';
import { BENIH, PENANYA, ILMUWAN, drawCharacter, drawThoughtBubble, placeCameo } from './cast.js';

await registerProductionFonts();

export const FPS = 30, TOTAL = 180;
export const WORLD = 'editorial';
export const SHOTS = [
  { id: 'pesawat', a: 0, b: 29, light: 'editorial', ep: 1, category: 'SAINS • FISIKA', cameo: true,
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
  { id: 'sehari', a: 150, b: 179, light: 'editorial', ep: 6, category: 'SEHARI-HARI • KOPI', cameo: true,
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
  const inner = [];
  boxes.push(...drawContent(g, S, inner));
  boxes.push(drawFooter(g, `GIMANA SIH?  •  EP. ${String(S.ep).padStart(2, '0')}`));
  // Box cameo TIDAK masuk `boxes`: ia memang berada di dalam zona cameo,
  // jadi reserveCameo akan menandainya sendiri (self-flag). Sebagai gantinya:
  // (1) validateLayout reserveCameo membuktikan tidak ada konten LAIN yang
  // masuk zona; (2) box cameo dicek terpisah — harus di dalam CAMEO_DESIGN
  // dan tidak menyentuh zona subtitle (lihat cameoCheck di bawah).
  const cameoBox = S.cameoBox || null;
  const check = validateLayout(boxes, S.cameo ? { reserveCameo: true } : {});
  const cameoCheck = cameoBox ? {
    insideZone: cameoBox.x0 >= CAMEO_DESIGN.x0 - 0.5 && cameoBox.y0 >= CAMEO_DESIGN.y0 - 0.5
      && cameoBox.x1 <= CAMEO_DESIGN.x1 + 0.5 && cameoBox.y1 <= CAMEO_DESIGN.y1 + 0.5,
    touchesSubtitle: cameoBox.y0 < LAYOUT.subtitle.y1 && cameoBox.y1 > LAYOUT.subtitle.y0,
    box: cameoBox,
  } : null;
  const innerCheck = inner.length ? validateLayout(inner) : { ok: true, issues: [] };
  // Hasil cek layout per frame — dibaca driver uji (bukan bagian gambar).
  window.__layout = { shot: S.id, boxes, issues: check.issues, cameo: cameoCheck, inner: innerCheck };
  if (check.issues.length) console.warn('[layout] ' + S.id + ': ' + check.issues.join(' | '));
  if (cameoCheck && (!cameoCheck.insideZone || cameoCheck.touchesSubtitle)) {
    console.warn('[layout] ' + S.id + ': cameo di luar zona / menyentuh subtitle: ' + JSON.stringify(cameoCheck.box));
  }
  if (innerCheck.issues.length) console.warn('[layout-inner] ' + S.id + ': ' + innerCheck.issues.join(' | '));
}

// ---------- konten per shot ----------
function contentPesawat(g, S) {
  const p = S.progress;
  const boxes = [];
  panel(g, X0, 372, CW, 228, 6);
  drawAirfoil(g, { x: X0 + 16, y: 382, w: CW - 32, h: 208 }, p);
  boxes.push({ name: 'panel-diagram', x0: X0, y0: 372, x1: X1, y1: 600 });
  // Shot bercameo (Tahap 2): langkah + kutipan dipersempit ke 380 supaya
  // zona cameo kanan-bawah (x 444-578, y 656-811) kosong untuk Benih.
  boxes.push(drawSteps(g, X0, 612, 380, [
    { num: '01', text: 'Sayap membelah udara' },
    { num: '02', text: 'Atas lebih cepat' },
    { num: '03', text: 'Pesawat terangkat' },
  ], p));
  boxes.push(drawQuoteCard(g, X0, 738, 380, 'Tekanan rendah di atas, tinggi di bawah — pesawat pun terangkat.', p));
  // Cameo Benih — momen "aha": muncul saat panah gaya angkat tergambar,
  // menunjuk ke arah airfoil (kiri-atas), lompat kecil saat aha.
  const cp = clamp((p - 0.6) / 0.2, 0, 1);
  S.cameoBox = placeCameo(g, {
    character: BENIH, pose: 'menunjuk', expression: 'terkejut',
    pointDir: 'kiri', f: S.frame, progress: cp, hop: true, hopFrame: S.a + 22,
  });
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
function contentPsikologi(g, S, inner) {
  const p = S.progress;
  const boxes = [];
  panel(g, X0, 372, CW, 260, 6);
  // Tahap 2 — dua karakter cast.js berhadapan (komposisi A psikologi,
  // PROPOSAL_FINAL.md §3.3): Penanya (rasa/penasaran) vs Ilmuwan
  // (logika/berpikir, kacamata). Balon pikiran berisi metafora visual
  // (timbangan) — bukan teks. Label emosi di bawah masing-masing.
  const bub = drawThoughtBubble(g, { x: 210, y: 384, w: 180, h: 78 }, p, (gg, ib) => {
    // Timbangan kecil: tiang + balok + 2 piring.
    const cx = ib.x + ib.w / 2, topY = ib.y + 8, botY = ib.y + ib.h - 10;
    gg.strokeStyle = PALETTE.charcoal; gg.lineWidth = 2.5; gg.lineCap = 'round';
    gg.beginPath(); gg.moveTo(cx, topY); gg.lineTo(cx, botY); gg.stroke();
    gg.beginPath(); gg.moveTo(cx - 34, topY + 8); gg.lineTo(cx + 34, topY + 8); gg.stroke();
    gg.strokeStyle = PALETTE.terracotta; gg.lineWidth = 2;
    gg.beginPath(); gg.moveTo(cx - 34, topY + 8); gg.lineTo(cx - 44, topY + 26); gg.stroke();
    gg.beginPath(); gg.moveTo(cx - 34, topY + 8); gg.lineTo(cx - 24, topY + 26); gg.stroke();
    gg.beginPath(); gg.moveTo(cx + 34, topY + 8); gg.lineTo(cx + 44, topY + 26); gg.stroke();
    gg.beginPath(); gg.moveTo(cx + 34, topY + 8); gg.lineTo(cx + 24, topY + 26); gg.stroke();
    gg.fillStyle = PALETTE.sage;
    gg.beginPath(); gg.arc(cx - 34, topY + 28, 9, 0, Math.PI); gg.fill();
    gg.strokeStyle = PALETTE.charcoal; gg.lineWidth = 1.5; gg.stroke();
    gg.fillStyle = PALETTE.blueGrey;
    gg.beginPath(); gg.arc(cx + 34, topY + 28, 9, 0, Math.PI); gg.fill();
    gg.strokeStyle = PALETTE.charcoal; gg.stroke();
    gg.beginPath(); gg.moveTo(cx - 14, botY); gg.lineTo(cx + 14, botY); gg.stroke();
  }, 'tengah');
  inner.push({ name: 'thought-bubble', x0: bub.x0, y0: bub.y0, x1: bub.x1, y1: bub.y1 });
  const charA = drawCharacter(g, PENANYA.spec, {
    x: 84, y: 462, w: 120, h: 148, pose: 'berdiri', expression: 'penasaran',
    view: 'depan', f: S.frame, progress: p,
  });
  inner.push(charA);
  const charB = drawCharacter(g, ILMUWAN.spec, {
    x: 396, y: 462, w: 120, h: 148, pose: 'berdiri', expression: 'berpikir',
    view: 'depan', f: S.frame, progress: p, flip: true,
  });
  inner.push(charB);
  // Label emosi (tengah di bawah kaki masing-masing). Muncul bersama
  // karakter (p > 0.2) — tanpa ini, di awal shot label sudah terlihat
  // sementara karakternya belum muncul.
  const labelBox = (text, ccx) => {
    const wdt = measure(g, text, TYPE.label);
    drawLabel(g, text, ccx - wdt / 2, 626);
    return { name: 'label-' + text.toLowerCase(), x0: ccx - wdt / 2, y0: 611, x1: ccx + wdt / 2, y1: 629 };
  };
  if (p > 0.2) {
    inner.push(labelBox('PENASARAN', 144));
    inner.push(labelBox('LOGIKA', 456));
  }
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
  // Shot bercameo (Tahap 2): langkah dipersempit ke 380 supaya zona
  // cameo kanan-bawah kosong. Benih mengintip dari balik tepi panel,
  // di bawah panel kopi — penasaran melihat uap kopi.
  boxes.push(drawSteps(g, X0, 648, 380, [
    { num: '01', text: 'Kafein diserap tubuh' },
    { num: '02', text: 'Reseptor kantuk tertutup' },
    { num: '03', text: 'Fokus kembali terasa' },
  ], p));
  const cp = clamp((p - 0.5) / 0.25, 0, 1);
  S.cameoBox = placeCameo(g, {
    character: BENIH, pose: 'mengintip', expression: 'penasaran',
    f: S.frame, progress: cp,
  });
  return boxes;
}

const CONTENT = {
  pesawat: contentPesawat, teknologi: contentTeknologi, sejarah: contentSejarah,
  ekonomi: contentEkonomi, psikologi: contentPsikologi, sehari: contentSehari,
};

export const actorsAt = (f) => {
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
  return [{
    key,
    draw: (pen) => drawShot(pen, S2, CONTENT[S.id]),
    x: 0, y: 0.2, z: 0, s: 2.88, blob: false, tint: '#ffffff', // y 0.2: kartu di atas lantai (lihat CARD di type.js)
  }];
};
export const fxAt = () => [];
