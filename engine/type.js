// engine/type.js — sistem tipografi "Kertas Editorial" (Tahap 1).
//
// Sumber aturan: PROPOSAL_FINAL.md §2.2 (skala tipografi), §2.7 (zona frame
// 9:16), §3 (matriks komposisi per topik). Font produksi: Lora (serif) +
// Source Sans 3 (sans) — lihat engine/fonts.js (SIL OFL 1.1, subset latin).
// Semua warna dari engine/palette.js — TIDAK ada warna baru di file ini.
//
// Ruang desain kartu: 600x1000 (sama seperti story uji Tahap 0). Kartu
// dipasang dengan skala 2.88 dan kamera z 9.5 (lihat CARD di bawah) sehingga
// kartu mengisi lebar frame 1080px dan tinggi ~93,7% frame:
//   layar_x = desain_x * 1.799        (margin kiri ~0)
//   layar_y = 60.5 + desain_y * 1.799 (margin atas/bawah ~60px)
// Zona layar (PROPOSAL_FINAL.md §2.7) dipetakan ke ruang desain:
//   header   0-180    -> desain   0-66
//   judul    180-560  -> desain  66-278
//   konten   560-1560 -> desain 278-833
//   subtitle 1560-1780 -> desain 833-956   *** HARUS KOSONG ***
//   footer   1780-1920 -> desain 956-1000
//
// Aturan keterbacaan HP (Tahap 1): ukuran layar minimum per level ada di
// TYPE.min (diukur dalam satuan desain, layar = desain x 1.8); teks hanya
// charcoal di atas cream/paper — tidak pernah teks terang di atas terang;
// kicker/label penting memakai terracottaDark (bukan terracotta terang).
import { ZONES, MASCOT_CAMEO } from './palette.js';
// Tahap 3: warna lewat tema (themes.js) — `PALETTE` di file ini adalah
// proxy `P`: bila tema aktif Alt 1, nilainya PALETTE persis (shot Alt 1
// tidak berubah); bila Alt 2/3, nilainya warna tema. TYPE.color di bawah
// memakai NAMA PERAN ('charcoal', 'blueGrey', ...) — BUKAN hex — supaya
// setFont() bisa menyelesaikannya lewat tema saat digambar.
import { P as PALETTE, getTheme } from './themes.js';
import { FONTS, registerProductionFonts } from './fonts.js';

export { registerProductionFonts };

// Stack font: font produksi dulu, DejaVu (sudah ada di sistem) sebagai
// fallback bila font produksi gagal dimuat. Soldier tidak memakai stack
// ini — soldier tetap DejaVu Serif/Sans/Arial Black seperti sebelumnya.
export const SERIF = `"${FONTS.serif}", "DejaVu Serif", serif`;
export const SANS = `"${FONTS.sans}", "DejaVu Sans", sans-serif`;

// ---------- skala tipografi (satuan desain; layar = desain x ~1.8) ----------
// title 54 desain = ~97 px layar (acuan proposal §2.2: judul 80-96 px;
// 54 dipilih karena Lora lebih ramping dari DejaVu yang dipakai mockup —
// dicek visual di render Tahap 1, auto-fit mengecilkan bila tidak muat).
// key 19 = ~34 px; label 15 = ~27 px; body 17 = ~31 px; footer 12 = ~22 px.
export const TYPE = {
  title:   { font: SERIF, weight: 700, size: 54, min: 40, lh: 62, color: 'charcoal' },
  kicker:  { font: SANS,  weight: 700, size: 15, min: 13, lh: 18, color: 'terracottaDark' },
  brand:   { font: SANS,  weight: 700, size: 20, min: 17, lh: 24, color: 'terracottaDark' },
  key:     { font: SANS,  weight: 400, size: 19, min: 16, lh: 25, color: 'charcoal' },
  label:   { font: SANS,  weight: 700, size: 15, min: 13, lh: 19, color: 'charcoal' },
  body:    { font: SANS,  weight: 400, size: 17, min: 15, lh: 23, color: 'charcoal' },
  stepNum: { font: SANS,  weight: 700, size: 16, min: 14, lh: 19, color: '#FFFFFF' },
  stepText:{ font: SANS,  weight: 700, size: 15, min: 13, lh: 19, color: 'charcoal' },
  quote:   { font: SANS,  weight: 400, size: 15, min: 13, lh: 20, color: 'charcoal' },
  footer:  { font: SANS,  weight: 700, size: 12, min: 11, lh: 15, color: 'blueGrey' },
  meta:    { font: SANS,  weight: 700, size: 13, min: 12, lh: 16, color: 'blueGrey' },
};

// ---------- pemetaan kartu -> layar (untuk cek zona + laporan) ----------
export const CARD = { scale: 2.88, camZ: 9.5, camY: 3.278, cardY: 0.2, pxPerUnit: 1.799, topMarginPx: 60.5 };
// camY 3.278 = pusat kartu dengan cardY 0.2: geometri Card (main.js)
// menggeser bidang 2.25 m ke atas sebesar CM/2 - CM*0.025, jadi dengan
// s=2.88, y=0.2, kartu membentang di dunia y 0.038..6.518 (pusat 3.278).
// cardY 0.2 (BUKAN 0): lantai set editorial ada di dunia y=0 dan menutupi
// kartu di bawah y=0 — dengan y=0, ujung bawah kartu (desain 1000) ada di
// dunia -0.162 sehingga footer (desain 982) terpotong lantai. Dengan
// cardY 0.2, ujung bawah kartu ada di dunia +0.038 (aman) dan kamera ikut
// naik 0.2, jadi pemetaan desain->layar TIDAK berubah.
export const LAYOUT = {
  W: 600, H: 1000,
  marginX: 48, contentW: 504,
  header: { y0: 0, y1: 66 },      // brand + kicker + garis
  title: { y0: 66, y1: 278 },     // judul pertanyaan (maks. 3 baris)
  key: { y0: 278, y1: 360 },      // kalimat kunci (maks. 2 baris)
  // Konten berakhir di 820 (bukan 833): margin aman untuk dolly kamera
  // z 9.5 -> 9.3 — di ujung dolly, desain 828 sudah masuk zona subtitle
  // layar 1560-1780, jadi konten tidak boleh melewati 820.
  content: { y0: 360, y1: 820 },  // diagram / langkah / kutipan
  subtitle: { y0: 833, y1: 956 }, // HARUS KOSONG (layar 1560-1780)
  // Footer mulai 960 (bukan 956): margin aman dolly yang sama.
  footer: { y0: 960, y1: 1000 },  // footer episode
};
// Zona subtitle dalam piksel layar (untuk cek otomatis di frame render).
export const SUBTITLE_ZONE_PX = { x0: 0, y0: 1560, x1: 1080, y1: 1780 };
export const toScreenY = (dy) => CARD.topMarginPx + dy * CARD.pxPerUnit;
export const toScreenX = (dx) => dx * CARD.pxPerUnit;
// Zona cameo maskot (Tahap 2) dalam satuan desain — dipakai validateLayout
// bila reserveCameo: true. Tahap 1 belum ada maskot, jadi shot tidak
// memesan zona ini; mekanismenya dibuktikan oleh skrip uji (bukan oleh shot).
export const CAMEO_DESIGN = {
  x0: MASCOT_CAMEO.zone.x0 / CARD.pxPerUnit,
  y0: (MASCOT_CAMEO.zone.y0 - CARD.topMarginPx) / CARD.pxPerUnit,
  x1: MASCOT_CAMEO.zone.x1 / CARD.pxPerUnit,
  y1: (MASCOT_CAMEO.zone.y1 - CARD.topMarginPx) / CARD.pxPerUnit,
};

// ---------- util gambar ----------
export function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
// Panel kertas (paper) dengan outline charcoal tipis — panel standar Alt 1.
export function panel(g, x, y, w, h, r = 4) {
  rr(g, x, y, w, h, r);
  g.fillStyle = PALETTE.paper; g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.2; g.stroke();
  return { name: 'panel', x0: x, y0: y, x1: x + w, y1: y + h };
}
export function setFont(g, spec, size) {
  const s = size != null ? size : spec.size;
  g.font = `${spec.weight} ${s}px ${spec.font}`;
  // spec.color adalah NAMA PERAN ('charcoal', ...) — diselesaikan lewat
  // tema aktif; bila sudah berupa hex literal (mis. '#FFFFFF'), proxy
  // mengembalikan undefined dan dipakai apa adanya.
  g.fillStyle = PALETTE[spec.color] || spec.color;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
}
export function measure(g, text, spec, size) {
  setFont(g, spec, size);
  return g.measureText(text).width;
}
// Kecilkan ukuran sampai teks muat di maxW (tidak di bawah spec.min).
// Mengembalikan ukuran yang dipakai; bila tetap tidak muat di min, teks
// tetap digambar di min (dan validateLayout/test akan menandainya).
export function fitSize(g, text, maxW, spec) {
  let size = spec.size;
  while (size > spec.min && measure(g, text, spec, size) > maxW) size -= 1;
  return size;
}
// Bungkus teks ke beberapa baris (pecah di spasi, jangan potong kata).
// maxLines membatasi jumlah baris (baris terakhir dipotong dengan '...').
export function wrapLines(g, text, maxW, spec, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (measure(g, t, spec) <= maxW || !cur) cur = t;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (maxLines && lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[kept.length - 1];
    while (last.length > 1 && measure(g, last + '...', spec) > maxW) last = last.slice(0, -1);
    kept[kept.length - 1] = last + '...';
    return kept;
  }
  return lines;
}
// Gambar teks terbungkus di (x, y=baseline baris pertama). Mengembalikan
// { lines, height, box } — box dipakai validateLayout.
export function drawWrapped(g, text, x, y, maxW, spec, maxLines, name) {
  const lines = wrapLines(g, text, maxW, spec, maxLines);
  setFont(g, spec);
  lines.forEach((ln, i) => g.fillText(ln, x, y + i * spec.lh));
  const w = Math.max(...lines.map((ln) => measure(g, ln, spec)), 0);
  return {
    lines, height: lines.length * spec.lh,
    box: { name: name || 'text', x0: x, y0: y - spec.size, x1: x + w, y1: y + (lines.length - 1) * spec.lh },
  };
}

// ---------- header ----------
// Baris merek (GIMANA SIH? + nomor episode) dan kicker kategori + garis.
export function drawHeader(g, { category, episode }) {
  const x0 = LAYOUT.marginX, x1 = LAYOUT.W - LAYOUT.marginX;
  const spec = TYPE.brand;
  setFont(g, spec);
  g.fillText('GIMANA SIH?', x0, 40);
  const ep = 'EP. ' + String(episode).padStart(2, '0');
  const epW = measure(g, ep, spec);
  setFont(g, { ...spec, color: PALETTE.blueGrey });
  g.fillText(ep, x1 - epW, 40);
  drawKicker(g, category.toUpperCase(), x0, 66);
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x0, 78); g.lineTo(x1, 78); g.stroke();
  return { name: 'header', x0, y0: 16, x1, y1: 78 };
}
// Kicker kategori: huruf kapital tebal terracottaDark + garis kecil di kiri.
export function drawKicker(g, text, x, y) {
  const spec = TYPE.kicker;
  g.fillStyle = PALETTE.terracottaDark;
  g.fillRect(x, y - 11, 14, 3);
  setFont(g, spec);
  g.fillText(text, x + 20, y);
  return { name: 'kicker', x0: x, y0: y - 12, x1: x + 20 + measure(g, text, spec), y1: y + 3 };
}

// ---------- judul ----------
// Judul pertanyaan per baris: lines = [{ t, accent }] — `accent` (opsional)
// adalah kata/frasa dalam t yang digambar terracotta (kata kunci judul).
// Auto-fit: ukuran mengecil sampai baris terpanjang muat (min TYPE.title.min).
export function drawTitle(g, lines, x, y, maxW) {
  // Tahap 3: tema boleh mengganti spesifikasi judul (Alt 2: sans bold
  // caps; Alt 3: sans bold geometris). Alt 1: TYPE.title apa adanya.
  const t = getTheme();
  const spec = t.titleSpec ? { ...TYPE.title, ...t.titleSpec } : TYPE.title;
  const caps = !!(t.titleSpec && t.titleSpec.caps);
  const shown = caps ? lines.map((ln) => ({ ...ln, t: ln.t.toUpperCase() })) : lines;
  let size = spec.size;
  const widths = shown.map((ln) => measure(g, ln.t, spec, size));
  while (size > spec.min && Math.max(...widths) > maxW) {
    size -= 1;
    for (let i = 0; i < shown.length; i++) widths[i] = measure(g, shown[i].t, spec, size);
  }
  let accentBox = null; // geometri kata kunci baris accent pertama (underline)
  shown.forEach((ln, i) => {
    const yy = y + i * spec.lh;
    if (!ln.accent) { setFont(g, spec, size); g.fillText(ln.t, x, yy); return; }
    // Gambar kata per kata; kata yang sama dengan `accent` (atau mengandungnya)
    // memakai terracotta, sisanya charcoal. Perbandingan tidak peka huruf
    // besar/kecil — judul Alt 2 di-caps, tapi accent spec tetap huruf kecil.
    let cx = x;
    const words = ln.t.split(' ');
    const accentWords = ln.accent.toLowerCase().split(' ');
    let accX0 = null, accX1 = null;
    words.forEach((w, wi) => {
      const isAccent = accentWords.includes(w.toLowerCase());
      setFont(g, { ...spec, color: isAccent ? PALETTE.terracotta : PALETTE.charcoal }, size);
      g.fillText(w, cx, yy);
      if (isAccent) {
        if (accX0 === null) accX0 = cx;
        accX1 = cx + measure(g, w, spec, size);
      }
      cx += measure(g, w + ' ', spec, size);
    });
    // Geometri kata kunci — dipakai drawTitleUnderline (Tahap 3 pass 2).
    // Hanya baris accent PERTAMA yang dicatat (1 kata kunci per shot, §4.4).
    if (accX0 !== null && !accentBox) accentBox = { x: accX0, y: yy, w: accX1 - accX0, word: ln.accent };
  });
  const w = Math.max(...widths);
  return {
    size, lines: shown.length, height: shown.length * spec.lh,
    box: { name: 'title', x0: x, y0: y - size, x1: x + w, y1: y + (shown.length - 1) * spec.lh },
    accent: accentBox,
  };
}

// Garis bawah kata kunci yang TUMBUH (Tahap 3 pass 2, §5 — penekanan
// visual maks. 1 kata kunci per shot). progress 0..1 (dari
// shot-motion.js underlineProgress). Mengembalikan box kecil (untuk
// debug/tes) atau null bila progress <= 0.05 (belum mulai tumbuh).
// composeShot TIDAK memasukkan box ini ke `boxes` — garis hidup di
// dalam area box judul, dan box judul sudah mencakup areanya.
export function drawTitleUnderline(g, accent, progress) {
  if (!accent || progress <= 0.05) return null;
  const w = accent.w * progress;
  g.save();
  g.strokeStyle = PALETTE.terracotta;
  g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(accent.x, accent.y + 8); g.lineTo(accent.x + w, accent.y + 8); g.stroke();
  g.restore();
  return { name: 'title-underline', x0: accent.x, y0: accent.y + 4, x1: accent.x + w, y1: accent.y + 11 };
}
// Kalimat kunci (satu-dua baris, sans biasa).
export function drawKey(g, text, x, y, maxW) {
  return drawWrapped(g, text, x, y, maxW, TYPE.key, 2, 'key');
}
// Label diagram / judul panel kecil.
export function drawLabel(g, text, x, y) {
  const spec = TYPE.label;
  setFont(g, spec);
  g.fillText(text, x, y);
  return { name: 'label', x0: x, y0: y - spec.size, x1: x + measure(g, text, spec), y1: y + 3 };
}
// Body kecil (keterangan di dalam panel).
export function drawBody(g, text, x, y, maxW, maxLines) {
  return drawWrapped(g, text, x, y, maxW, TYPE.body, maxLines || 3, 'body');
}
// Kutipan kunci: bar terracotta + teks miring (sans biasa, tanpa italic
// karena Source Sans 3 latin tidak membawa gaya miring — bar yang menandai).
export function drawQuote(g, text, x, y, w) {
  const spec = TYPE.quote;
  const inner = w - 18;
  const lines = wrapLines(g, text, inner, spec, 3);
  g.fillStyle = PALETTE.terracotta;
  g.fillRect(x, y - spec.size, 3, lines.length * spec.lh - 4);
  setFont(g, spec);
  lines.forEach((ln, i) => {
    const t = (i === 0 ? '\u201C' : '') + ln + (i === lines.length - 1 ? '\u201D' : '');
    g.fillText(t, x + 10, y + i * spec.lh);
  });
  return {
    lines: lines.length, height: lines.length * spec.lh,
    box: { name: 'quote', x0: x, y0: y - spec.size, x1: x + w, y1: y + (lines.length - 1) * spec.lh },
  };
}
// Footer episode (tengah bawah, di zona footer — di luar zona subtitle).
// Baseline 992 (bukan 982): panel kartu berakhir di desain 980, jadi
// teks di 982 menempel di garis tepi panel; di 992 teks jelas DI BAWAH
// panel (glyph 983-995), masih di dalam kartu (1000) dan zona footer.
export function drawFooter(g, text) {
  const spec = TYPE.footer;
  const w = measure(g, text, spec);
  setFont(g, spec);
  g.fillText(text, (LAYOUT.W - w) / 2, 992);
  return { name: 'footer', x0: (LAYOUT.W - w) / 2, y0: 978, x1: (LAYOUT.W + w) / 2, y1: 996 };
}
// Baris langkah bernomor: lingkaran terracotta + nomor putih + teks tebal.
export function drawStepRow(g, num, text, x, y, w) {
  const spec = TYPE.stepText;
  const r = 11;
  g.fillStyle = PALETTE.terracotta;
  g.beginPath(); g.arc(x + r, y - 6, r, 0, Math.PI * 2); g.fill();
  setFont(g, TYPE.stepNum);
  const nw = measure(g, num, TYPE.stepNum);
  g.fillText(num, x + r - nw / 2, y - 1);
  const lines = wrapLines(g, text, w - 2 * r - 10, spec, 2);
  setFont(g, spec);
  lines.forEach((ln, i) => g.fillText(ln, x + 2 * r + 8, y + i * spec.lh));
  const tw = Math.max(...lines.map((ln) => measure(g, ln, spec)), 0);
  return {
    lines: lines.length, height: Math.max(2 * r, lines.length * spec.lh),
    box: { name: 'step-' + num, x0: x, y0: y - 17, x1: x + 2 * r + 8 + tw, y1: y + (lines.length - 1) * spec.lh + 4 },
  };
}
// Chip kecil (label kategori di atas diagram, mis. "ILUSTRASI").
export function drawChip(g, text, x, y) {
  const spec = TYPE.meta;
  const w = measure(g, text, spec) + 16;
  rr(g, x, y - 13, w, 18, 9);
  g.fillStyle = PALETTE.paper; g.fill();
  g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 1; g.stroke();
  setFont(g, spec);
  g.fillText(text, x + 8, y);
  return { name: 'chip', x0: x, y0: y - 13, x1: x + w, y1: y + 5 };
}

// ---------- cek tabrakan ----------
// boxes: [{ name, x0, y0, x1, y1 }]. Mengembalikan { ok, issues: [string] }.
// Aturan: (1) semua box di dalam kartu 600x1000; (2) TIDAK ADA box yang
// menyentuh zona subtitle (desain 833-956); (3) tidak ada dua box yang
// tumpang tindih (kecuali pasangan yang didaftarkan di allowOverlap);
// (4) bila reserveCameo, tidak ada box di zona cameo maskot (Tahap 2).
export function validateLayout(boxes, opts) {
  const o = opts || {};
  const issues = [];
  const sub = LAYOUT.subtitle;
  for (const b of boxes) {
    if (b.x0 < -0.5 || b.y0 < -0.5 || b.x1 > LAYOUT.W + 0.5 || b.y1 > LAYOUT.H + 0.5) {
      issues.push(`${b.name}: keluar kartu (${round(b.x0)},${round(b.y0)})-(${round(b.x1)},${round(b.y1)})`);
    }
    if (b.y0 < sub.y1 && b.y1 > sub.y0) {
      issues.push(`${b.name}: MASUK zona subtitle (y ${round(b.y0)}-${round(b.y1)} vs zona ${sub.y0}-${sub.y1})`);
    }
  }
  if (o.reserveCameo) {
    const c = CAMEO_DESIGN;
    for (const b of boxes) {
      if (b.x0 < c.x1 && b.x1 > c.x0 && b.y0 < c.y1 && b.y1 > c.y0) {
        issues.push(`${b.name}: masuk zona cameo maskot (Tahap 2)`);
      }
    }
  }
  const allowed = new Set((o.allowOverlap || []).map((p) => p.slice().sort().join('|')));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0) {
        const key = [a.name, b.name].sort().join('|');
        if (!allowed.has(key)) issues.push(`tumpang tindih: ${a.name} <-> ${b.name}`);
      }
    }
  }
  return { ok: issues.length === 0, issues };
}
function round(v) { return Math.round(v * 10) / 10; }
