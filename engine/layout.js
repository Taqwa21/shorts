// engine/layout.js — sistem komposisi "Kertas Editorial" (Tahap 3).
//
// BUKAN 6 template kaku: satu composer + registry preset per kategori
// topik (matriks PROPOSAL_FINAL.md §3.3, 2 komposisi per kategori) yang
// mengombinasikan tipografi (type.js), diagram (diagram.js), karakter
// (cast.js), motion (motion.js), dan warna/aturan (palette.js + themes.js).
//
// Cara pakai (story.js):
//   SHOTS = [{ id, a, b, preset: 'sains-a', theme: 'alt1', title, key, ... }]
//   actorsAt: draw: (pen) => composeShot(pen, S2)
// composeShot menggambar: lembar kartu (tema) -> header -> judul ->
// kalimat kunci -> preset.layout() -> footer -> validateLayout.
// Preset menerima (g, S) dan mengembalikan { boxes, inner }.
//
// Preset ada 2 macam:
//   - 'custom': fungsi layout khusus (6 shot dasar Tahap 1-2 — kodenya
//     dipindah verbatim ke file ini supaya frame yang tidak berubah
//     tetap bit-identik dengan Tahap 2).
//   - 'stack': disusun dari blok generik lewat stackBlocks() — dipakai
//     shot varian + tema baru (sains-b, psikologi-b, teknologi-alt2,
//     ekonomi-alt3) dan preset cadangan (teknologi-b, sejarah-b,
//     ekonomi-b, sehari-b).
//
// Anti-template (§3.3-3.4): rotationCheck(prev, next) + checklist di
// templates/PLAN.md. Aturan: tidak ada 2 video berurutan dengan komposisi
// yang sama; Alt 2/Alt 3 maks. 1 dari 3 video; dalam satu video tidak ada
// 2 shot berurutan dengan layout identik.
// PENTING: PALETTE di file ini adalah PROXY tema (themes.js), BUKAN
// palet statis palette.js — warna dibaca saat DIPAKAI, jadi mengikuti
// tema aktif per shot (Alt 2/Alt 3). Jangan ganti ke palette.js:
// cardSheet/panel/label di sini HARUS mengikuti tema (bug Tahap 3 awal:
// cardSheet memakai palette.js statis → kartu wifi Alt 2 tetap krem
// sementara judulnya sudah krim — judul jadi tidak terbaca).
import { P as PALETTE } from './themes.js';
import { getTheme, setTheme, themeLights, MONO } from './themes.js';
import {
  LAYOUT, TYPE, SERIF, SANS, measure, drawHeader, drawTitle, drawTitleUnderline, drawKey,
  drawBody, drawFooter, drawLabel, drawChip, panel, validateLayout, CAMEO_DESIGN, CARD,
} from './type.js';
import {
  drawAirfoil, drawBarChart, drawTimeline, drawFlow, drawMoneyFlow,
  drawMapAbstract, drawCoffeeCup, drawHouse, drawExperiment, drawMetaphorKnot,
  drawBlueprintGrid, drawSteps, drawQuoteCard,
} from './diagram.js';
import { BENIH, PENANYA, ILMUWAN, PEDAGANG, drawCharacter, drawThoughtBubble, placeCameo } from './cast.js';
import { M, ramp, q, clamp } from './motion.js';

const X0 = LAYOUT.marginX, X1 = LAYOUT.W - LAYOUT.marginX, CW = LAYOUT.contentW;

// Latar kartu: lembar kertas besar (seperti Tahap 0). BUKAN elemen layout —
// sengaja tidak masuk daftar boxes (batasnya memang melintasi zona subtitle).
// Warna mengikuti tema aktif (Alt 2: panel slate gelap).
function cardSheet(g) {
  g.fillStyle = PALETTE.paper; g.strokeStyle = PALETTE.charcoal; g.lineWidth = 4;
  g.beginPath();
  g.moveTo(20 + 24, 20); g.arcTo(580, 20, 580, 980, 24); g.arcTo(580, 980, 20, 980, 24);
  g.arcTo(20, 980, 20, 20, 24); g.arcTo(20, 20, 580, 20, 24); g.closePath();
  g.fill(); g.stroke();
}

// ---------- composer ----------
// S: shot (id, preset, theme, title, key, category, ep, progress, frame,
// a, b, steamPhase, cameo). Mengembalikan { boxes, issues } (untuk driver).
export function composeShot(pen, S) {
  // Card.draw memberi T.Pen — konteks mentah ada di pen.g (seperti
  // drawShot Tahap 2). Terima juga konteks mentah langsung (unit test).
  const g = pen.g || pen;
  setTheme(S.theme || 'alt1');
  // Wipe = REVEAL kiri -> kanan (Tahap 3 pass 2, §5 — REVISI): clip
  // selama 6 frame pertama shot (S.wipeProgress 0..1 dari
  // shot-motion.js); kartu TIDAK digeser — geser lama membuat tepi
  // bawah kartu menyilang zona subtitle + kartu sempat keluar layar.
  // Batas reveal bukan garis gambar, jadi zona subtitle tetap bersih
  // dari elemen gelap selama wipe. restore() di akhir fungsi (sebelum
  // window.__layout) — jangan tambah return awal setelah titik ini.
  const wp = S.wipeProgress;
  const wiping = wp != null && wp < 1;
  if (wiping) { g.save(); g.beginPath(); g.rect(0, -10, 600 * wp, 1020); g.clip(); }
  cardSheet(g);
  const boxes = [];
  boxes.push(drawHeader(g, { category: S.category, episode: S.ep }));
  const titleY = 140 + (3 - S.title.length) * 31;
  const titleRes = drawTitle(g, S.title, X0, titleY, CW);
  boxes.push(titleRes.box);
  // Penekanan visual (Tahap 3 pass 2, §5): garis bawah kata kunci tumbuh
  // — hanya bila shot meminta emphasis 'underline'. Shot lain tidak
  // berubah (tidak ada pemanggilan, tidak ada box tambahan).
  if (S.motion?.emphasis === 'underline' && titleRes.accent) {
    // Box garis TIDAK masuk `boxes`: garis hidup DI DALAM area box judul
    // (di bawah baseline baris accent, di atas baris berikut) — box judul
    // sudah mencakup areanya. Memasukkannya sebagai box sendiri akan
    // self-flag "tumpang tindih title <-> title-underline" (bug pass 2 awal).
    drawTitleUnderline(g, titleRes.accent, S.underlineProgress ?? 1);
  }
  boxes.push(drawKey(g, S.key, X0, 300, CW).box);
  const inner = [];
  const preset = PRESETS[S.preset];
  if (!preset) throw new Error('[layout] preset tidak dikenal: ' + S.preset);
  const out = preset.layout(g, S, inner);
  boxes.push(...(out.boxes || []));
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
  // Tutup clip wipe (lihat atas fungsi) SEBELUM window.__layout — clip
  // hanya memengaruhi gambar, bukan data layout.
  if (wiping) g.restore();
  // Hasil cek layout per frame — dibaca driver uji (bukan bagian gambar).
  window.__layout = {
    shot: S.id, preset: S.preset, theme: S.theme || 'alt1',
    motion: S.motion || null, audio: S.audio ? { totalFrames: S.audio.totalFrames, beats: S.audio.beats.length } : null,
    boxes, issues: check.issues, cameo: cameoCheck, inner: innerCheck,
  };
  if (check.issues.length) console.warn('[layout] ' + S.id + ': ' + check.issues.join(' | '));
  if (cameoCheck && (!cameoCheck.insideZone || cameoCheck.touchesSubtitle)) {
    console.warn('[layout] ' + S.id + ': cameo di luar zona / menyentuh subtitle: ' + JSON.stringify(cameoCheck.box));
  }
  if (innerCheck.issues.length) console.warn('[layout-inner] ' + S.id + ': ' + innerCheck.issues.join(' | '));
  return { boxes, issues: check.issues, inner: innerCheck };
}

// ---------- blok generik (stack) ----------
// Blok: { h, draw(g, x, y, w, p) -> box|null }. Disusun vertikal dari
// y0 dengan gap — jumlah blok bebas (bukan jumlah tetap).
export function stackBlocks(g, S, blocks, y0 = 372, gap = 16) {
  const boxes = [];
  let y = y0;
  for (const b of blocks) {
    const box = b.draw(g, X0, y, CW, S.progress);
    if (box) boxes.push(box);
    y += b.h + gap;
  }
  return boxes;
}
// Label mono Alt 2 (data/label teknis) — font monospace, warna tinta tema.
export function monoLabel(g, text, x, y, size = 13) {
  g.save();
  g.font = `700 ${size}px ${MONO}`;
  g.fillStyle = PALETTE.charcoal;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const w = g.measureText(text).width;
  g.fillText(text, x, y);
  g.restore();
  return { name: 'mono-label', x0: x, y0: y - size, x1: x + w, y1: y + 3 };
}
// Blok warna Alt 3: angka besar putih + label putih di dalam blok warna.
// color: warna blok (sage/terracotta/blueGrey/ochre — maks. 3 per shot).
export function drawColorBlock(g, x, y, w, h, { num, label, sub, color }) {
  const t = getTheme();
  g.beginPath();
  g.moveTo(x + 8, y); g.arcTo(x + w, y, x + w, y + h, 8); g.arcTo(x + w, y + h, x, y + h, 8);
  g.arcTo(x, y + h, x, y, 8); g.arcTo(x, y, x + w, y, 8); g.closePath();
  g.fillStyle = color; g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = t.blockOutline || 2; g.stroke();
  g.fillStyle = '#FFFFFF';
  g.font = `700 56px ${SANS}`;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillText(num, x + 16, y + 68);
  g.font = `700 16px ${SANS}`;
  g.fillText(label, x + 16, y + 96);
  if (sub) {
    g.font = `400 13px ${SANS}`;
    g.fillText(sub, x + 16, y + h - 16);
  }
  return { name: 'color-block-' + num, x0: x, y0: y, x1: x + w, y1: y + h };
}
// ---------- anti-template (§3.4) ----------
// prev/next: { preset, theme }. Mengembalikan { ok, issues }.
export function rotationCheck(prev, next) {
  const issues = [];
  if (!prev) return { ok: true, issues };
  if (prev.preset === next.preset) issues.push(`komposisi sama dengan video sebelumnya (${next.preset}) — wajib ganti`);
  const vPrev = prev.theme || 'alt1', vNext = next.theme || 'alt1';
  if (vPrev !== 'alt1' && vPrev === vNext) issues.push(`variasi ${vNext} dipakai 2 video berurutan — rotasi dilanggar`);
  return { ok: issues.length === 0, issues };
}

// ---------- preset dasar (dipindah verbatim dari story.js Tahap 1-2) ----------
// KODE DI BAWAH INI TIDAK DIUBAH (hanya dipindah file): koordinat, urutan
// gambar, dan teks sama persis dengan Tahap 2 — supaya shot yang tidak
// berubah tetap bit-identik dengan frames-final2 Tahap 2. Bila suatu hari
// komposisi dasar ini perlu diubah, ubah di sini dan catat di laporan.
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

// ---------- preset varian baru (Tahap 3, disusun dari blok generik) ----------
// Sains B — eksperimen + panel data (§3.3): gelas air garam + telur di
// kiri, panel data kualitatif di kanan (dalam satu panel eksperimen),
// langkah di bawah. Tanpa angka — hasil hanya TENGGELAM / MENGAPUNG.
function contentSainsB(g, S, inner) {
  const boxes = stackBlocks(g, S, [
    {
      h: 300,
      draw: (gg, x, y, w, p) => {
        panel(gg, x, y, w, 300, 6);
        return drawExperiment(gg, { x: x + 12, y: y + 10, w: w - 24, h: 280 }, {
          left: ['AIR TAWAR', 'TENGGELAM'],
          right: ['AIR GARAM', 'MENGAPUNG'],
        }, p);
      },
    },
    {
      h: 114,
      draw: (gg, x, y, w, p) => drawSteps(gg, x, y, w, [
        { num: '01', text: 'Tabur garam ke air' },
        { num: '02', text: 'Air jadi lebih berat' },
        { num: '03', text: 'Telur pun mengapung' },
      ], p),
    },
  ]);
  return { boxes, inner };
}
// Psikologi B — metafora tunggal (§3.3): simpul besar di tengah + label,
// tanpa karakter berhadapan. Langkah di bawah.
function contentPsikologiB(g, S, inner) {
  const boxes = stackBlocks(g, S, [
    {
      h: 300,
      draw: (gg, x, y, w, p) => {
        panel(gg, x, y, w, 300, 6);
        return drawMetaphorKnot(gg, { x: x + 12, y: y + 10, w: w - 24, h: 280 }, p);
      },
    },
    {
      h: 114,
      draw: (gg, x, y, w, p) => drawSteps(gg, x, y, w, [
        { num: '01', text: 'Sadari simpulnya' },
        { num: '02', text: 'Urai satu-satu' },
        { num: '03', text: 'Pikiran jadi lega' },
      ], p),
    },
  ]);
  return { boxes, inner };
}
// Teknologi Alt 2 — "momen data" blueprint (§3.1): panel gelap + grid
// putus-putus + router + perangkat + label mono. TANPA angka yang belum
// terverifikasi: sinyal hanya KUAT/SEDANG (kualitatif), bukan dBm.
function contentTeknologiAlt2(g, S, inner) {
  const boxes = stackBlocks(g, S, [
    {
      h: 300,
      draw: (gg, x, y, w, p) => {
        panel(gg, x, y, w, 300, 6);
        drawBlueprintGrid(gg, { x: x + 6, y: y + 6, w: w - 12, h: 288 });
        // Router (kiri) + busur wifi.
        const rx = x + 92, ry = y + 190;
        gg.fillStyle = PALETTE.blueGrey;
        gg.beginPath(); gg.arc(rx, ry, 8, 0, Math.PI * 2); gg.fill();
        gg.strokeStyle = PALETTE.charcoal; gg.lineWidth = 2; gg.stroke();
        gg.fillStyle = PALETTE.charcoal;
        gg.fillRect(rx - 34, ry + 10, 68, 14);
        gg.strokeStyle = PALETTE.charcoal; gg.lineWidth = 2;
        gg.beginPath(); gg.moveTo(rx - 22, ry + 10); gg.lineTo(rx - 22, ry - 14); gg.stroke();
        gg.beginPath(); gg.moveTo(rx + 22, ry + 10); gg.lineTo(rx + 22, ry - 14); gg.stroke();
        for (let i = 0; i < 3; i++) {
          if (p < 0.3 + i * 0.2) break;
          gg.strokeStyle = PALETTE.blueGrey; gg.lineWidth = 2.5; gg.lineCap = 'round';
          gg.beginPath(); gg.arc(rx, ry - 2, 22 + i * 13, -Math.PI * 0.75, -Math.PI * 0.25); gg.stroke();
        }
        monoLabel(gg, 'ROUTER', rx - 26, ry + 48, 12);
        // Perangkat (kanan): HP / LAPTOP / TV + sinyal kualitatif.
        const devs = [['HP', 'KUAT', 3], ['LAPTOP', 'SEDANG', 2], ['TV', 'KUAT', 3]];
        devs.forEach(([name, sig, bars], i) => {
          const dx = x + 220, dy = y + 52 + i * 78;
          if (p < 0.3 + i * 0.2) return;
          gg.strokeStyle = PALETTE.blueGrey; gg.lineWidth = 1.5;
          gg.setLineDash([5, 4]);
          gg.beginPath(); gg.moveTo(rx + 40, ry - 6); gg.lineTo(dx - 14, dy); gg.stroke();
          gg.setLineDash([]);
          gg.fillStyle = PALETTE.charcoal; // Alt 2: krim di atas panel gelap
          gg.beginPath(); gg.arc(dx, dy, 16, 0, Math.PI * 2); gg.fill();
          gg.strokeStyle = PALETTE.blueGrey; gg.lineWidth = 2; gg.stroke();
          monoLabel(gg, name, dx + 26, dy - 2, 13);
          // Bar sinyal (kualitatif): 1-3 bar terisi.
          for (let b = 0; b < 3; b++) {
            gg.fillStyle = b < bars ? PALETTE.sage : PALETTE.blueGrey;
            gg.globalAlpha = b < bars ? 1 : 0.35;
            gg.fillRect(dx + 26 + b * 10, dy + 10 - b * 4, 7, 8 + b * 4);
          }
          gg.globalAlpha = 1;
          monoLabel(gg, sig, dx + 62, dy + 18, 11);
        });
        monoLabel(gg, 'GELOMBANG RADIO // DATA DUA ARAH', x + 16, y + 26, 12);
        return { name: 'panel-wifi', x0: x, y0: y, x1: x + w, y1: y + 300 };
      },
    },
    {
      h: 114,
      draw: (gg, x, y, w, p) => drawSteps(gg, x, y, w, [
        { num: '01', text: 'Router menyebar sinyal' },
        { num: '02', text: 'Perangkat menangkap gelombang' },
        { num: '03', text: 'Data mengalir dua arah' },
      ], p),
    },
  ]);
  return { boxes, inner };
}
// Ekonomi Alt 3 — modul geometris (§3.2): 3 blok warna (MASUK/KELUAR/SISA)
// + kutipan. Maks. 3 warna blok, 1 dominan; angka di blok hanya nomor
// langkah (1/2/3), bukan nilai uang.
function contentEkonomiAlt3(g, S, inner) {
  const boxes = stackBlocks(g, S, [
    {
      h: 170,
      draw: (gg, x, y, w, p) => {
        const bw = (w - 24) / 3;
        const blocks = [
          { num: '1', label: 'MASUK', sub: 'uang saku', color: PALETTE.sage },
          { num: '2', label: 'KELUAR', sub: 'jajan & main', color: PALETTE.terracotta },
          { num: '3', label: 'SISA', sub: 'ditabung', color: PALETTE.blueGrey },
        ];
        const out = [];
        blocks.forEach((b, i) => {
          if (p < 0.2 + i * 0.25) return;
          out.push(drawColorBlock(gg, x + i * (bw + 12), y, bw, 170, b));
        });
        return { name: 'blocks-uang', x0: x, y0: y, x1: x + w, y1: y + 170 };
      },
    },
    {
      h: 92,
      draw: (gg, x, y, w, p) => drawQuoteCard(gg, x, y, w, 'Sisa bukan yang tertinggal — sisa yang direncanakan.', p),
    },
    {
      h: 40,
      draw: (gg, x, y, w, p) => {
        const chips = ['CATAT', 'BAGI', 'SISAKAN'];
        let cx = x + (w - 3 * 92) / 2;
        chips.forEach((t) => {
          const b = drawChip(gg, t, cx, y + 24);
          cx += 92;
        });
        return { name: 'chips-uang', x0: x, y0: y, x1: x + w, y1: y + 40 };
      },
    },
  ]);
  return { boxes, inner };
}

// ---------- preset cadangan (matriks §3.3 — siap dipakai video berikut) ----------
// Teknologi B — potongan sistem (cutaway): satu router besar berlabel,
// tanpa kotak-panah. Memakai ulang drawHouse sebagai perangkat berlabel.
function contentTeknologiB(g, S, inner) {
  const boxes = stackBlocks(g, S, [
    {
      h: 300,
      draw: (gg, x, y, w, p) => {
        panel(gg, x, y, w, 300, 6);
        drawHouse(gg, { x: x + 12, y: y + 10, w: w - 24, h: 280 }, 3, p);
        drawLabel(gg, 'POTONGAN: RUMAH + ROUTER', x + 16, y + 26);
        return { name: 'panel-cutaway', x0: x, y0: y, x1: x + w, y1: y + 300 };
      },
    },
    {
      h: 114,
      draw: (gg, x, y, w, p) => drawSteps(gg, x, y, w, [
        { num: '01', text: 'Sinyal masuk rumah' },
        { num: '02', text: 'Router menyebar' },
        { num: '03', text: 'Semua perangkat terhubung' },
      ], p),
    },
  ]);
  return { boxes, inner };
}
// Sejarah B — rekonstruksi editorial: peta besar + kartu fakta + strip
// timeline tipis di bawah (bukan timeline vertikal penuh).
function contentSejarahB(g, S, inner) {
  const boxes = [];
  const p = S.progress;
  panel(g, X0, 372, CW, 330, 6);
  drawMapAbstract(g, { x: X0 + 12, y: 384, w: CW - 24, h: 306 }, p);
  boxes.push({ name: 'panel-rekonstruksi', x0: X0, y0: 372, x1: X1, y1: 702 });
  drawLabel(g, 'FAKTA KUNCI', X0 + 16, 736);
  drawBody(g, 'Rempah nusantara dicari sampai ke ujung dunia.', X0 + 16, 760, CW - 32, 2);
  boxes.push({ name: 'kartu-fakta', x0: X0, y0: 716, x1: X1, y1: 820 });
  return { boxes, inner };
}
// Ekonomi B — alur uang besar + grafik kecil pendukung.
function contentEkonomiB(g, S, inner) {
  const boxes = stackBlocks(g, S, [
    {
      h: 300,
      draw: (gg, x, y, w, p) => {
        panel(gg, x, y, w, 300, 6);
        return drawMoneyFlow(gg, { x: x + 12, y: y + 10, w: w - 24, h: 280 }, p);
      },
    },
    {
      h: 114,
      draw: (gg, x, y, w, p) => drawSteps(gg, x, y, w, [
        { num: '01', text: 'Uang masuk' },
        { num: '02', text: 'Uang berputar' },
        { num: '03', text: 'Dampak kembali' },
      ], p),
    },
  ]);
  return { boxes, inner };
}
// Sehari-hari B — adegan berurutan: 3 panel kecil horizontal bernomor
// (bukan 3 kartu warna Alt 3 — §3.3 catatan).
// Tahap 3 pass 2: jumlah langkah BISA bervariasi (S.steps override —
// default 3 seperti Tahap 3 pass 1; shot uji memakai 4 langkah untuk
// membuktikan sistem menangani jumlah elemen berbeda). S.stepsY
// menggeser panel langkah (default 688); 4 langkah = 144 px, jadi
// stepsY 680 berakhir di 824 — masih di atas zona subtitle (833).
function contentSehariB(g, S, inner) {
  const boxes = [];
  const p = S.progress;
  const steps = S.steps || [
    { num: '01', text: 'Kafein diserap tubuh' },
    { num: '02', text: 'Reseptor kantuk tertutup' },
    { num: '03', text: 'Fokus kembali terasa' },
  ];
  const stepsY = S.stepsY || 688;
  const pw = (CW - 24) / 3;
  const scenes = [
    { num: '1', label: 'PAGI', text: 'Bangun, masih ngantuk.' },
    { num: '2', label: 'SIANG', text: 'Kopi pertama diseduh.' },
    { num: '3', label: 'SORE', text: 'Fokus kembali terasa.' },
  ];
  scenes.forEach((sc, i) => {
    const x = X0 + i * (pw + 12);
    if (p < 0.2 + i * 0.25) return;
    panel(g, x, 372, pw, 300, 6);
    drawLabel(g, sc.num + ' • ' + sc.label, x + 12, 404);
    drawCoffeeCup(g, { x: x + 8, y: 420, w: pw - 16, h: 180 }, S.steamPhase, p);
    drawBody(g, sc.text, x + 12, 620, pw - 24, 2);
  });
  boxes.push({ name: 'panels-adegan', x0: X0, y0: 372, x1: X1, y1: 672 });
  boxes.push(drawSteps(g, X0, stepsY, CW, steps, p));
  return { boxes, inner };
}

// ---------- komposisi kustom pilot (Director v1 — SATU fungsi baru) ----------
// contentPilotCustom: SATU fungsi konten baru untuk pilot "Kenapa Pesawat
// Bisa Terbang..." — 4 komposisi yang tidak ada preset-nya, dispatch lewat
// S.custom ('hook' | 'downwash' | 'speed' | 'closing'). Alasan satu fungsi
// (bukan 4): tugas pilot mengizinkan SATU fungsi konten baru di layout.js;
// keempat komposisi pilot berbagi scaffolding panel+langkah yang sama dan
// semuanya tercatat di plan.json (tingkat C, custom: true). Preset lama
// TIDAK diubah. Mengembalikan { boxes, inner } seperti preset stack
// (kotak panel/langkah di `boxes` — divalidasi composeShot; label di
// `inner` — divalidasi terpisah; keduanya tidak boleh tumpang tindih
// di dalam daftarnya masing-masing).
function contentPilotCustom(g, S, inner) {
  const p = S.progress;
  const boxes = [];
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const arrowLocal = (x0, y0, x1, y1, color, wdt, head) => {
    const a = Math.atan2(y1 - y0, x1 - x0);
    const h = head || 9;
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = wdt || 3;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x1 - h * Math.cos(a - 0.45), y1 - h * Math.sin(a - 0.45));
    g.lineTo(x1 - h * Math.cos(a + 0.45), y1 - h * Math.sin(a + 0.45));
    g.closePath(); g.fill();
  };
  const kind = S.custom || 'hook';

  if (kind === 'hook') {
    // Shot 1 — hook kuantitas: Benih menunjuk angka besar 400 TON +
    // perbandingan gajah. Benih karakter UTAMA di panel (bukan cameo).
    boxes.push({ name: 'panel-hook', x0: X0, y0: 372, x1: X1, y1: 632 });
    panel(g, X0, 372, CW, 260, 6);
    const charBox = drawCharacter(g, BENIH.spec, {
      x: 76, y: 400, w: 120, h: 150, pose: 'menunjuk', expression: 'terkejut',
      view: 'depan', pointDir: 'kanan', f: S.frame, progress: p,
    });
    inner.push(charBox);
    // Angka besar "400 TON" (58px tebal) + label + chip.
    g.save();
    g.font = `700 58px ${SANS}`;
    g.fillStyle = PALETTE.charcoal; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText('400 TON', 216, 468);
    g.restore();
    const numW = measure(g, '400 TON', { font: SANS, weight: 700, size: 58, color: 'charcoal' }, 58);
    inner.push({ name: 'label-400ton', x0: 216, y0: 410, x1: 216 + numW, y1: 472 });
    inner.push(drawLabel(g, '\u2248 PULUHAN GAJAH DEWASA', 216, 512));
    inner.push(drawChip(g, 'BOEING 747', 216, 556));
    boxes.push(drawSteps(g, X0, 648, CW, [
      { num: '01', text: 'Bayangkan: 400 ton' },
      { num: '02', text: 'Setara puluhan gajah' },
      { num: '03', text: 'Tapi bisa terbang' },
    ], p));
    return { boxes, inner };
  }

  if (kind === 'downwash') {
    // Shot 4 — defleksi Newton: udara masuk horizontal, sayap membelokkan
    // ke bawah (panah biru-abu), reaksi ke atas (panah terracotta).
    // BUKAN drawAirfoil: itu menjelaskan tekanan (Bernoulli, shot 3).
    boxes.push({ name: 'panel-downwash', x0: X0, y0: 372, x1: X1, y1: 632 });
    panel(g, X0, 372, CW, 260, 6);
    // Aliran masuk (3 panah horizontal, muncul bertahap).
    [462, 492, 522].forEach((yy, i) => {
      if (p < 0.1 + i * 0.12) return;
      arrowLocal(64, yy, 138, yy, PALETTE.blueGrey, 3, 9);
    });
    // Sayap: lengkung atas + bawah datar + garis chord putus-putus.
    g.beginPath();
    g.moveTo(150, 505);
    g.quadraticCurveTo(300, 438, 455, 492);
    g.quadraticCurveTo(300, 512, 150, 505);
    g.closePath();
    g.fillStyle = PALETTE.paper; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    g.save();
    g.setLineDash([6, 5]);
    g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(150, 505); g.lineTo(455, 492); g.stroke();
    g.restore();
    // Downwash: 3 panah dari trailing edge mengarah ke bawah-kanan.
    const downs = [[455, 492, 505, 560], [430, 500, 470, 578], [400, 505, 425, 572]];
    downs.forEach(([x0, y0, x1, y1], i) => {
      if (p < 0.45 + i * 0.12) return;
      arrowLocal(x0, y0, x1, y1, PALETTE.blueGrey, 3, 9);
    });
    // Reaksi: panah terracotta ke atas dari tengah sayap.
    const tUp = clamp01((p - 0.7) / 0.25);
    if (tUp > 0) {
      const y0 = 462, y1 = 462 - tUp * 60;
      arrowLocal(300, y0, 300, y1, PALETTE.terracotta, 4, 11);
    }
    if (tUp > 0.7) inner.push(drawLabel(g, 'REAKSI: SAYAP KE ATAS', 316, 400));
    if (p > 0.6) inner.push(drawLabel(g, 'UDARA DIBELOKKAN KE BAWAH', 300, 612));
    boxes.push(drawSteps(g, X0, 648, CW, [
      { num: '01', text: 'Sayap membelokkan udara' },
      { num: '02', text: 'Udara terdorong ke bawah' },
      { num: '03', text: 'Reaksi mendorong sayap ke atas' },
    ], p));
    return { boxes, inner };
  }

  if (kind === 'speed') {
    // Shot 5 — grafik kuadrat kecepatan (F3 terverifikasi, RELATIF):
    // 1x cepat -> 1x gaya angkat, 2x cepat -> 4x gaya angkat.
    // BUKAN data pengukuran: caption "PERBANDINGAN RELATIF" wajib tampil.
    boxes.push({ name: 'panel-speed', x0: X0, y0: 372, x1: X1, y1: 644 });
    panel(g, X0, 372, CW, 272, 6);
    const chart = { x: X0 + 16, y: 396, w: CW - 32, h: 190 };
    drawBarChart(g, chart, {
      bars: [
        { label: '1x CEPAT', v: 0.25, color: PALETTE.sage },
        { label: '2x CEPAT', v: 1.0, color: PALETTE.terracotta },
      ],
      // TANPA panah tren: panah drawBarChart menyilang label nilai
      // "1x GAYA ANGKAT" di atas batang kecil (temuan smoke test pilot).
      unverified: false, arrow: false,
    }, p);
    // Label nilai di atas tiap batang (mengikuti tinggi batang saat tumbuh).
    // Geometri drawBarChart: labelH 34, capH 0, plotH = h-34-8, plotY = y+6.
    const plotH = chart.h - 34 - 8, plotY = chart.y + 6;
    const gap = 14, bw = (chart.w - gap) / 2;
    [['1x GAYA ANGKAT', 0.25, 0], ['4x GAYA ANGKAT', 1.0, 1]].forEach(([txt, v, i]) => {
      const grow = clamp01(p * 1.4 - i * 0.08);
      if (grow < 0.85) return;
      const bh = Math.max(6, v * plotH * grow);
      const bx = chart.x + i * (bw + gap);
      inner.push(drawLabel(g, txt, bx + 8, plotY + plotH - bh - 8));
    });
    inner.push(drawLabel(g, 'PERBANDINGAN RELATIF', X0 + 16, 636));
    boxes.push(drawSteps(g, X0, 660, CW, [
      { num: '01', text: 'Dua kali lebih cepat' },
      { num: '02', text: 'Empat kali gaya angkat' },
      { num: '03', text: 'Lari sampai 300 km/jam' },
    ], p));
    return { boxes, inner };
  }

  if (kind === 'closing') {
    // Shot 6 — penutup: kutipan payoff + ringkasan 3 langkah + blok
    // "400 TON MELAYANG" + cameo Benih (maks 3/video — ini #3).
    boxes.push(drawQuoteCard(g, X0, 372, CW,
      'Saat gaya angkat mengalahkan berat, 400 ton pun melayang.', p));
    boxes.push(drawSteps(g, X0, 454, 380, [
      { num: '01', text: 'Tekanan mendorong ke atas' },
      { num: '02', text: 'Udara didorong ke bawah' },
      { num: '03', text: 'Cepat, gaya angkat membesar' },
    ], p));
    boxes.push(drawColorBlock(g, X0, 584, 380, 170, {
      num: '400 TON', label: 'MELAYANG', sub: 'gaya angkat > berat',
      color: PALETTE.sage,
    }));
    const cp = clamp((p - 0.6) / 0.2, 0, 1);
    S.cameoBox = placeCameo(g, {
      character: BENIH, pose: 'menunjuk', expression: 'senang',
      pointDir: 'kiri', f: S.frame, progress: cp, hop: true, hopFrame: S.a + 22,
    });
    return { boxes, inner };
  }

  throw new Error('[layout] contentPilotCustom: S.custom tidak dikenal: ' + kind);
}

// ---------- registry preset (matriks §3.3: 2 komposisi per kategori) ----------
export const PRESETS = {
  'sains-a': { category: 'sains', variant: 'A', name: 'Diagram aliran penuh', layout: contentPesawat },
  'sains-b': { category: 'sains', variant: 'B', name: 'Eksperimen + panel data', layout: contentSainsB },
  'teknologi-a': { category: 'teknologi', variant: 'A', name: 'Skema kotak-panah', layout: contentTeknologi },
  'teknologi-b': { category: 'teknologi', variant: 'B', name: 'Potongan sistem (cutaway)', layout: contentTeknologiB },
  'sejarah-a': { category: 'sejarah', variant: 'A', name: 'Timeline vertikal + peta', layout: contentSejarah },
  'sejarah-b': { category: 'sejarah', variant: 'B', name: 'Rekonstruksi + strip timeline', layout: contentSejarahB },
  'ekonomi-a': { category: 'ekonomi', variant: 'A', name: 'Grafik batang + alur uang', layout: contentEkonomi },
  'ekonomi-b': { category: 'ekonomi', variant: 'B', name: 'Alur uang besar', layout: contentEkonomiB },
  'psikologi-a': { category: 'psikologi', variant: 'A', name: 'Dua karakter + balon pikiran', layout: contentPsikologi },
  'psikologi-b': { category: 'psikologi', variant: 'B', name: 'Metafora tunggal', layout: contentPsikologiB },
  'sehari-a': { category: 'sehari', variant: 'A', name: 'Objek familiar besar', layout: contentSehari },
  'sehari-b': { category: 'sehari', variant: 'B', name: 'Adegan berurutan', layout: contentSehariB },
  // Tema (bukan kategori baru — preset tema meminjam komposisi kategori):
  'teknologi-alt2': { category: 'teknologi', variant: 'Alt 2', name: 'Momen data blueprint', layout: contentTeknologiAlt2 },
  'ekonomi-alt3': { category: 'ekonomi', variant: 'Alt 3', name: 'Modul geometris 3 blok', layout: contentEkonomiAlt3 },
  // Pilot "Kenapa Pesawat Bisa Terbang..." (Director v1, tingkat C):
  // 4 komposisi kustom dari SATU fungsi contentPilotCustom (dispatch S.custom).
  'pesawat-hook': { category: 'sains', variant: 'C-pilot', name: 'Hook kuantitas + karakter', layout: contentPilotCustom },
  'sains-downwash': { category: 'sains', variant: 'C-pilot', name: 'Defleksi udara Newton', layout: contentPilotCustom },
  'sains-speed': { category: 'sains', variant: 'C-pilot', name: 'Grafik kuadrat kecepatan', layout: contentPilotCustom },
  'sains-closing': { category: 'sains', variant: 'C-pilot', name: 'Kutipan + ringkasan + cameo', layout: contentPilotCustom },
};
