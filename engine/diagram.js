// engine/diagram.js — sistem diagram FLEKSIBEL "Kertas Editorial" (Tahap 1).
//
// BUKAN satu template: tiap komponen menerima data + kotak batas (bounds)
// dan menggambar di dalam kotak itu saja. Komposisi per topik (matriks
// PROPOSAL_FINAL.md §3) dipilih story.js: sains = diagram tengah,
// teknologi = split (flow kiri + ilustrasi kanan), sejarah = timeline,
// ekonomi = grafik besar, psikologi = karakter + balon pikiran,
// sehari-hari = objek hero. Semua warna dari engine/palette.js.
//
// Progress (0..1) dipakai untuk draw-on: garis mengalir / batang tumbuh /
// era muncul bertahap. Story mengkuantisasi progress ke langkah 0.1
// (Card.draw hanya menggambar ulang bila key berubah — lihat main.js),
// jadi satu shot draw-on = maks. ~10 gambar ulang kartu.
// Semua fungsi mengembalikan box = bounds yang dipakai (untuk validateLayout).
// Tahap 3: warna lewat tema (themes.js) — `PALETTE` di file ini adalah
// proxy `P`: Alt 1 = PALETTE persis, Alt 2/3 = warna tema. Semua pemakaian
// di bawah dievaluasi saat digambar, jadi setTheme() per shot berlaku.
import { P as PALETTE } from './themes.js';
import { TYPE, drawChip, drawLabel, drawStepRow, panel, rr, setFont, wrapLines } from './type.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
// Bagian dari progress p untuk tahap ke-i dari n tahap.
const stage = (p, i, n) => clamp01((p * n - i));

// ---------- util ----------
function arrow(g, x0, y0, x1, y1, color, width, head) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const h = head || 9;
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = width || 3;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - h * Math.cos(a - 0.45), y1 - h * Math.sin(a - 0.45));
  g.lineTo(x1 - h * Math.cos(a + 0.45), y1 - h * Math.sin(a + 0.45));
  g.closePath(); g.fill();
}
function dashed(g, x0, y0, x1, y1, color, width) {
  g.save();
  g.setLineDash([6, 5]);
  g.strokeStyle = color; g.lineWidth = width || 1.5;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.restore();
}
// Kurva kuadratik digambar sebagian (t = 0..1) — untuk draw-on aliran.
function quadPartial(g, x0, y0, cx, cy, x1, y1, t, color, width, dash) {
  if (t <= 0) return;
  g.save();
  if (dash) g.setLineDash([7, 5]);
  g.strokeStyle = color; g.lineWidth = width || 3; g.lineCap = 'round';
  g.beginPath();
  const n = Math.max(2, Math.round(24 * t));
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * t;
    const x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1;
    const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  g.restore();
}
function quadEnd(x0, y0, cx, cy, x1, y1, t) {
  const u = clamp01(t);
  return [
    (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1,
    (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1,
  ];
}
function quadAngle(x0, y0, cx, cy, x1, y1, t) {
  const u = clamp01(t);
  const dx = 2 * (1 - u) * (cx - x0) + 2 * u * (x1 - cx);
  const dy = 2 * (1 - u) * (cy - y0) + 2 * u * (y1 - cy);
  return Math.atan2(dy, dx);
}

// ---------- (a) diagram airfoil ----------
// bounds: kotak diagram. progress: 0..1 — aliran atas dulu, lalu bawah,
// lalu panah gaya angkat. Label tekanan di chip (seperti mockup pesawat).
export function drawAirfoil(g, b, p) {
  const { x, y, w, h } = b;
  const ax = x + 0.19 * w, ay = y + 0.52 * h; // leading edge
  const bx = x + 0.81 * w, by = y + 0.50 * h; // trailing edge
  // Aliran atas (cepat) — garis sage penuh.
  const tTop = stage(p, 0, 2);
  quadPartial(g, x + 0.06 * w, y + 0.30 * h, x + 0.5 * w, y + 0.08 * h, x + 0.94 * w, y + 0.30 * h, tTop, PALETTE.sage, 3);
  if (tTop > 0.9) {
    const [ex, ey] = quadEnd(x + 0.06 * w, y + 0.30 * h, x + 0.5 * w, y + 0.08 * h, x + 0.94 * w, y + 0.30 * h, 1);
    const a = quadAngle(x + 0.06 * w, y + 0.30 * h, x + 0.5 * w, y + 0.08 * h, x + 0.94 * w, y + 0.30 * h, 1);
    g.save(); g.translate(ex, ey); g.rotate(a);
    g.fillStyle = PALETTE.sage;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-11, -5); g.lineTo(-11, 5); g.closePath(); g.fill();
    g.restore();
  }
  // Aliran bawah (lambat) — garis putus-putus blueGrey.
  const tBot = stage(p, 1, 2);
  quadPartial(g, x + 0.06 * w, y + 0.74 * h, x + 0.5 * w, y + 0.90 * h, x + 0.94 * w, y + 0.74 * h, tBot, PALETTE.blueGrey, 3, true);
  // Sayap (airfoil): lengkung atas + bawah datar.
  g.beginPath();
  g.moveTo(ax, ay);
  g.quadraticCurveTo(x + 0.5 * w, y + 0.30 * h, bx, by);
  g.quadraticCurveTo(x + 0.5 * w, y + 0.60 * h, ax, ay);
  g.closePath();
  g.fillStyle = PALETTE.paper; g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  // Garis sayap (chord) putus-putus + label.
  dashed(g, ax, ay, bx, by, PALETTE.blueGrey, 1.5);
  drawLabel(g, 'GARIS SAYAP', x + 0.55 * w, y + 0.66 * h);
  // Chip tekanan (muncul setelah aliran masing-masing tergambar).
  if (tTop > 0.5) drawChip(g, 'ALIRAN CEPAT — TEKANAN RENDAH', x + 0.05 * w, y + 0.06 * h);
  if (tBot > 0.5) drawChip(g, 'ALIRAN LAMBAT — TEKANAN TINGGI', x + 0.05 * w, y + 0.97 * h);
  // Panah gaya angkat (terakhir, terracotta) + label.
  const tLift = clamp01((p - 0.75) / 0.25);
  if (tLift > 0) {
    const lx = x + 0.82 * w;
    const y0 = ay - 4, y1 = ay - 4 - tLift * 0.34 * h;
    arrow(g, lx, y0, lx, y1, PALETTE.terracotta, 4, 11);
    if (tLift > 0.7) {
      g.save();
      g.font = '700 13px "Source Sans 3", "DejaVu Sans", sans-serif';
      g.fillStyle = PALETTE.terracottaDark; g.textAlign = 'right';
      g.fillText('GAYA ANGKAT', x + 0.99 * w, y1 - 6);
      g.restore();
    }
  }
  return { name: 'diagram-airfoil', x0: x, y0: y, x1: x + w, y1: y + h };
}

// ---------- (b) grafik batang ----------
// data: { bars: [{ label, v (0..1), color? }], unverified: true/false,
//         arrow: true/false }. TIDAK ADA angka palsu: tinggi batang hanya
//         perbandingan kualitatif (label, bukan nilai). Bila unverified,
//         cap "grafik ilustrasi, bukan data nyata" WAJIB tampil.
export function drawBarChart(g, b, data, p) {
  const { x, y, w, h } = b;
  const bars = data.bars;
  const labelH = 34, capH = data.unverified ? 22 : 0;
  const plotH = h - labelH - capH - 8;
  const plotY = y + 6;
  const gap = 14;
  const bw = (w - gap * (bars.length - 1)) / bars.length;
  // Sumbu.
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x, plotY); g.lineTo(x, plotY + plotH); g.lineTo(x + w, plotY + plotH); g.stroke();
  bars.forEach((bar, i) => {
    const bx = x + i * (bw + gap);
    const bh = Math.max(6, bar.v * plotH * clamp01(p * 1.4 - i * 0.08));
    g.fillStyle = bar.color || PALETTE.terracotta;
    rr(g, bx, plotY + plotH - bh, bw, bh, 3);
    g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1; g.stroke();
    // Label kualitatif di bawah batang (maks. 2 baris).
    g.save();
    g.font = '700 13px "Source Sans 3", "DejaVu Sans", sans-serif';
    g.fillStyle = PALETTE.charcoal; g.textAlign = 'center';
    const words = String(bar.label).split(' ');
    let line = '', ly = plotY + plotH + 16;
    for (const wd of words) {
      const t = line ? line + ' ' + wd : wd;
      if (g.measureText(t).width > bw + 10 && line) { g.fillText(line, bx + bw / 2, ly); ly += 15; line = wd; }
      else line = t;
    }
    if (line) g.fillText(line, bx + bw / 2, ly);
    g.restore();
  });
  // Panah tren (bila diminta) — dari bawah-kiri ke atas-kanan.
  if (data.arrow && p > 0.6) {
    const t = clamp01((p - 0.6) / 0.4);
    const x0 = x + 6, y0 = plotY + plotH - 10;
    const x1 = x + w - 10, y1 = plotY + 14;
    arrow(g, x0, y0, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, PALETTE.terracotta, 3, 10);
  }
  if (data.unverified) {
    g.save();
    g.font = '700 12px "Source Sans 3", "DejaVu Sans", sans-serif';
    g.fillStyle = PALETTE.blueGrey; g.textAlign = 'center';
    g.fillText('grafik ilustrasi, bukan data nyata', x + w / 2, y + h - 4);
    g.restore();
  }
  return { name: 'diagram-barchart', x0: x, y0: y, x1: x + w, y1: y + h };
}

// ---------- (c) timeline vertikal ----------
// eras: [{ title, desc }] — era KUALITATIF, tanpa tahun kecuali terverifikasi
// (bila ada tahun, masukkan ke title sebagai teks biasa — jangan ditebak).
export function drawTimeline(g, b, eras, p) {
  const { x, y, w, h } = b;
  const lineX = x + 18;
  const rowH = h / eras.length;
  // Garis vertikal (tumbuh dengan progress).
  const lineH = (h - 16) * clamp01(p);
  g.strokeStyle = PALETTE.terracotta; g.lineWidth = 3;
  g.beginPath(); g.moveTo(lineX, y + 8); g.lineTo(lineX, y + 8 + lineH); g.stroke();
  eras.forEach((era, i) => {
    const cy = y + rowH * i + rowH / 2;
    if (p < (i + 0.5) / eras.length) return; // era belum muncul
    // Lingkaran nomor.
    g.fillStyle = PALETTE.terracotta;
    g.beginPath(); g.arc(lineX, cy - 8, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#FFFFFF';
    g.font = '700 13px "Source Sans 3", "DejaVu Sans", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(i + 1), lineX, cy - 7);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    // Judul + deskripsi.
    g.fillStyle = PALETTE.charcoal;
    g.font = '700 16px "Source Sans 3", "DejaVu Sans", sans-serif';
    g.fillText(era.title, x + 44, cy - 6);
    g.font = '400 14px "Source Sans 3", "DejaVu Sans", sans-serif';
    const words = String(era.desc).split(' ');
    let line = '', ly = cy + 14;
    for (const wd of words) {
      const t = line ? line + ' ' + wd : wd;
      if (g.measureText(t).width > w - 48 && line) { g.fillText(line, x + 44, ly); ly += 17; line = wd; }
      else line = t;
    }
    if (line) g.fillText(line, x + 44, ly);
  });
  return { name: 'diagram-timeline', x0: x, y0: y, x1: x + w, y1: y + h };
}

// ---------- (d) flow node-panah ----------
// nodes: [{ title, sub }] — vertikal, kotak panel + panah antar node.
export function drawFlow(g, b, nodes, p) {
  const { x, y, w, h } = b;
  const n = nodes.length;
  const nodeH = 56, gap = 30;
  const totalH = n * nodeH + (n - 1) * gap;
  const y0 = y + (h - totalH) / 2;
  nodes.forEach((node, i) => {
    const ny = y0 + i * (nodeH + gap);
    if (p < (i + 0.6) / (n + 0.4)) return; // node belum muncul
    panel(g, x, ny, w, nodeH, 5);
    g.fillStyle = PALETTE.charcoal;
    g.font = '700 16px "Source Sans 3", "DejaVu Sans", sans-serif';
    g.fillText(node.title, x + 14, ny + 23);
    if (node.sub) {
      g.fillStyle = PALETTE.blueGrey;
      g.font = '400 13px "Source Sans 3", "DejaVu Sans", sans-serif';
      g.fillText(node.sub, x + 14, ny + 43);
    }
    if (i < n - 1) {
      const ay0 = ny + nodeH + 4, ay1 = ny + nodeH + gap - 4;
      const at = clamp01((p * (n + 0.4) - (i + 1)) / 0.6);
      if (at > 0) arrow(g, x + w / 2, ay0, x + w / 2, ay0 + (ay1 - ay0) * at, PALETTE.terracotta, 3, 9);
    }
  });
  return { name: 'diagram-flow', x0: x, y0: y, x1: x + w, y1: y + h };
}

// ---------- alur uang (lingkaran pembeli ⇄ penjual) ----------
export function drawMoneyFlow(g, b, p) {
  const { x, y, w, h } = b;
  const cx = x + w / 2, cy = y + h / 2;
  const R = Math.min(w, h) / 2 - 34;
  // Koin tengah.
  const coinR = 30 * clamp01(p * 3);
  if (coinR > 2) {
    g.fillStyle = PALETTE.terracotta;
    g.beginPath(); g.arc(cx, cy, coinR, 0, Math.PI * 2); g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    if (coinR > 20) {
      g.fillStyle = '#FFFFFF';
      g.font = '700 20px "Source Sans 3", "DejaVu Sans", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Rp', cx, cy + 1);
      g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    }
  }
  // 4 panah melingkar (muncul berurutan).
  const angles = [-90, 0, 90, 180];
  angles.forEach((deg, i) => {
    const t = clamp01((p * 4 - i) / 0.7);
    if (t <= 0) return;
    const a0 = (deg * Math.PI) / 180, a1 = ((deg + 62 * t) * Math.PI) / 180;
    g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, cy, R, a0, a1);
    g.stroke();
    const ex = cx + R * Math.cos(a1), ey = cy + R * Math.sin(a1);
    const ta = a1 + Math.PI / 2;
    g.fillStyle = PALETTE.blueGrey;
    g.beginPath();
    g.moveTo(ex, ey);
    g.lineTo(ex - 10 * Math.cos(ta - 0.45), ey - 10 * Math.sin(ta - 0.45));
    g.lineTo(ex - 10 * Math.cos(ta + 0.45), ey - 10 * Math.sin(ta + 0.45));
    g.closePath(); g.fill();
  });
  // Label di kiri/kanan lingkaran — rata ke arah luar supaya tidak
  // tertutup koin (label yang di-tengah di titik cx±(R+8) tertutup koin).
  g.fillStyle = PALETTE.charcoal;
  g.font = '700 14px "Source Sans 3", "DejaVu Sans", sans-serif';
  g.textAlign = 'right';
  g.fillText('PEMBELI', cx - R - 10, cy + 5);
  g.textAlign = 'left';
  g.fillText('PENJUAL', cx + R + 10, cy + 5);
  g.textAlign = 'left';
  return { name: 'diagram-moneyflow', x0: x, y0: y, x1: x + w, y1: y + h };
}

// ---------- peta abstrak (ilustrasi, bukan skala akurat) ----------
export function drawMapAbstract(g, b, p) {
  const { x, y, w, h } = b;
  // Pulau-pulau abstrak (bentuk organik, bukan peta nyata).
  const islands = [
    { cx: 0.24, cy: 0.30, rx: 0.17, ry: 0.13, c: PALETTE.sage },
    { cx: 0.62, cy: 0.24, rx: 0.13, ry: 0.10, c: PALETTE.terracotta },
    { cx: 0.44, cy: 0.62, rx: 0.20, ry: 0.14, c: PALETTE.blueGrey },
    { cx: 0.80, cy: 0.68, rx: 0.11, ry: 0.09, c: PALETTE.sage },
  ];
  islands.forEach((is, i) => {
    if (p < (i + 1) / (islands.length + 1)) return;
    g.fillStyle = is.c;
    g.beginPath();
    g.ellipse(x + is.cx * w, y + is.cy * h, is.rx * w, is.ry * h, 0.3, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5; g.stroke();
  });
  // Rute titik-titik antar pulau.
  const pts = [[0.24, 0.30], [0.44, 0.62], [0.62, 0.24], [0.80, 0.68]];
  const n = Math.floor(p * (pts.length - 1));
  for (let i = 0; i < n; i++) {
    dashed(g, x + pts[i][0] * w, y + pts[i][1] * h, x + pts[i + 1][0] * w, y + pts[i + 1][1] * h, PALETTE.charcoal, 1.5);
  }
  pts.forEach(([px, py], i) => {
    if (p < i / pts.length) return;
    g.fillStyle = PALETTE.terracotta;
    g.beginPath(); g.arc(x + px * w, y + py * h, 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5; g.stroke();
  });
  g.save();
  g.font = '700 12px "Source Sans 3", "DejaVu Sans", sans-serif';
  g.fillStyle = PALETTE.blueGrey; g.textAlign = 'center';
  g.fillText('peta ilustrasi, bukan skala akurat', x + w / 2, y + h - 2);
  g.restore();
  return { name: 'diagram-map', x0: x, y0: y, x1: x + w, y1: y + h };
}

// ---------- objek hero: cangkir kopi ----------
// steamPhase: 0..1 — uap bergelombang (digeser per frame shot).
export function drawCoffeeCup(g, b, steamPhase, p) {
  const { x, y, w, h } = b;
  const cx = x + w / 2, cy = y + h * 0.56;
  const cw = w * 0.52, chh = h * 0.42;
  // Uap (3 garis sinus, fase = steamPhase).
  if (p > 0.4) {
    g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 2.5; g.lineCap = 'round';
    for (let s = -1; s <= 1; s++) {
      g.beginPath();
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const px = cx + s * 26 + Math.sin(t * Math.PI * 2 + steamPhase * Math.PI * 2 + s) * 7;
        const py = cy - chh / 2 - 12 - t * h * 0.22;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }
  }
  // Badan cangkir.
  g.beginPath();
  g.moveTo(cx - cw / 2, cy - chh / 2);
  g.lineTo(cx + cw / 2, cy - chh / 2);
  g.lineTo(cx + cw / 2 - 14, cy + chh / 2);
  g.lineTo(cx - cw / 2 + 14, cy + chh / 2);
  g.closePath();
  g.fillStyle = PALETTE.paper; g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.5; g.stroke();
  // Permukaan kopi.
  g.fillStyle = PALETTE.terracotta;
  g.beginPath(); g.ellipse(cx, cy - chh / 2 + 4, cw / 2 - 4, 9, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5; g.stroke();
  // Gagang.
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.5;
  g.beginPath(); g.arc(cx + cw / 2 + 6, cy, 20, -Math.PI / 2, Math.PI / 2); g.stroke();
  // Piring.
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2;
  g.beginPath(); g.ellipse(cx, cy + chh / 2 + 12, cw / 2 + 26, 10, 0, 0, Math.PI * 2); g.stroke();
  // Biji kopi.
  g.fillStyle = PALETTE.terracottaDark;
  [[-0.30, 0.36], [0.32, 0.40]].forEach(([fx, fy]) => {
    g.beginPath(); g.ellipse(x + (0.5 + fx) * w, y + (0.5 + fy) * h, 13, 9, 0.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5; g.stroke();
  });
  return { name: 'diagram-coffee', x0: x, y0: y, x1: x + w, y1: y + h };
}

// ---------- ilustrasi rumah + router ----------
// wifiArcs: 0..3 — jumlah busur wifi yang tampil (draw-on).
export function drawHouse(g, b, wifiArcs, p) {
  const { x, y, w, h } = b;
  const cx = x + w / 2, base = y + h - 14;
  // Rumah.
  g.fillStyle = PALETTE.paper;
  g.beginPath();
  g.moveTo(cx - w * 0.30, base); g.lineTo(cx - w * 0.30, y + h * 0.42);
  g.lineTo(cx + w * 0.30, y + h * 0.42); g.lineTo(cx + w * 0.30, base);
  g.closePath(); g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  // Atap terracotta.
  g.fillStyle = PALETTE.terracotta;
  g.beginPath();
  g.moveTo(cx - w * 0.36, y + h * 0.44); g.lineTo(cx, y + h * 0.14); g.lineTo(cx + w * 0.36, y + h * 0.44);
  g.closePath(); g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  // Pintu + jendela.
  g.fillStyle = PALETTE.blueGrey;
  g.fillRect(cx - 13, base - 34, 26, 34);
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5; g.strokeRect(cx - 13, base - 34, 26, 34);
  g.fillStyle = PALETTE.paper;
  g.fillRect(cx - w * 0.22, y + h * 0.52, 22, 18);
  g.fillRect(cx + w * 0.22 - 22, y + h * 0.52, 22, 18);
  g.strokeStyle = PALETTE.charcoal; g.strokeRect(cx - w * 0.22, y + h * 0.52, 22, 18);
  g.strokeRect(cx + w * 0.22 - 22, y + h * 0.52, 22, 18);
  // Router kecil di depan rumah + busur wifi.
  const rx = cx, ry = base - 6;
  g.fillStyle = PALETTE.charcoal;
  rr(g, rx - 26, ry - 12, 52, 12, 3); g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2;
  g.beginPath(); g.moveTo(rx - 18, ry - 12); g.lineTo(rx - 18, ry - 26); g.stroke();
  g.beginPath(); g.moveTo(rx + 18, ry - 12); g.lineTo(rx + 18, ry - 26); g.stroke();
  g.fillStyle = PALETTE.terracotta;
  g.beginPath(); g.arc(rx, ry - 6, 3, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < wifiArcs; i++) {
    if (p < 0.3 + i * 0.2) break;
    g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 2.5; g.lineCap = 'round';
    g.beginPath(); g.arc(rx, ry - 8, 20 + i * 12, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke();
  }
  return { name: 'diagram-house', x0: x, y0: y, x1: x + w, y1: y + h };
}

// ---------- panel langkah 01/02/03 ----------
// items: [{ num: '01', text }]. Panel kertas + baris langkah (type.js).
export function drawSteps(g, x, y, w, items, p) {
  const rowH = 30;
  const pad = 12;
  const ph = pad * 2 + items.length * rowH;
  panel(g, x, y, w, ph, 6);
  items.forEach((it, i) => {
    if (p < (i + 1) / (items.length + 1)) return;
    drawStepRow(g, it.num, it.text, x + 14, y + pad + 16 + i * rowH, w - 28);
  });
  return { name: 'steps', x0: x, y0: y, x1: x + w, y1: y + ph, height: ph };
}

// ---------- kartu kutipan ----------
// Panel menyesuaikan tinggi dengan jumlah baris (maks. 3): ph = 14 +
// lines*20 + 12. Tanda “ hanya di baris pertama, ” hanya di baris terakhir.
export function drawQuoteCard(g, x, y, w, text, p) {
  const spec = TYPE.quote;
  const lines = wrapLines(g, text, w - 40, spec, 3);
  const ph = 14 + lines.length * spec.lh + 12;
  panel(g, x, y, w, ph, 6);
  if (p > 0.5) {
    setFont(g, spec);
    lines.forEach((ln, i) => {
      const t = (i === 0 ? '\u201C' : '') + ln + (i === lines.length - 1 ? '\u201D' : '');
      g.fillText(t, x + 20, y + 14 + spec.size + i * spec.lh);
    });
    g.fillStyle = PALETTE.terracotta;
    g.fillRect(x + 10, y + 12, 3, ph - 24);
  }
  return { name: 'quote-card', x0: x, y0: y, x1: x + w, y1: y + ph, height: ph };
}

// ---------- grid blueprint (Alt 2) ----------
// Garis putus-putus samar di dalam panel — nuansa blueprint. Dipakai
// layout.js untuk shot Alt 2 (bukan komponen Alt 1).
export function drawBlueprintGrid(g, b) {
  const { x, y, w, h } = b;
  g.save();
  g.globalAlpha = 0.5;
  for (let gx = x + 28; gx < x + w - 4; gx += 28) dashed(g, gx, y + 6, gx, y + h - 6, PALETTE.blueGrey, 1);
  for (let gy = y + 28; gy < y + h - 4; gy += 28) dashed(g, x + 6, gy, x + w - 6, gy, PALETTE.blueGrey, 1);
  g.restore();
  return { name: 'blueprint-grid', x0: x, y0: y, x1: x + w, y1: y + h };
}

// ---------- eksperimen: telur mengapung di air garam (sains B) ----------
// data: { left: [label, hasil], right: [label, hasil] } — hasil KUALITATIF
// saja (TENGGELAM / MENGAPUNG), tanpa angka. Kiri: gelas berisi air garam
// + telur mengapung; kanan: 2 baris data perbandingan.
export function drawExperiment(g, b, data, p) {
  const { x, y, w, h } = b;
  const gx = x + 10, gw = w * 0.52, gy = y + 26, gh = h - 52;
  // Gelas (kaca): panel kertas + garis air.
  if (p > 0.1) {
    rr(g, gx, gy, gw, gh, 8);
    g.fillStyle = PALETTE.paper; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    // Air garam (biru-abu, 70% tinggi gelas).
    const wl = gy + gh * 0.30;
    g.save();
    g.beginPath(); g.rect(gx + 3, wl, gw - 6, gy + gh - wl - 3); g.clip();
    g.fillStyle = PALETTE.blueGrey; g.globalAlpha = 0.55;
    g.fillRect(gx, wl, gw, gh);
    g.restore();
    g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 2;
    g.beginPath(); g.moveTo(gx + 3, wl); g.lineTo(gx + gw - 3, wl); g.stroke();
    // Garam di dasar (titik-titik terracotta).
    g.fillStyle = PALETTE.terracotta;
    for (let i = 0; i < 7; i++) {
      g.beginPath(); g.arc(gx + 12 + i * ((gw - 24) / 6), gy + gh - 8 - (i % 2) * 4, 2.5, 0, Math.PI * 2); g.fill();
    }
    // Telur mengapung di permukaan air.
    if (p > 0.4) {
      const ex = gx + gw / 2, ey = wl - 2;
      g.fillStyle = PALETTE.paper;
      g.beginPath(); g.ellipse(ex, ey, 22, 28, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    }
    drawLabel(g, 'AIR GARAM', gx + 8, gy + gh + 18);
    drawLabel(g, 'TELUR', gx + gw - 52, gy + 16);
  }
  // Panel data kanan: 2 baris perbandingan kualitatif.
  const dx = x + gw + 26, dw = w - gw - 36;
  const rows = [data.left, data.right];
  rows.forEach((row, i) => {
    const ry = y + 34 + i * 78;
    if (p < 0.5 + i * 0.25) return;
    panel(g, dx, ry, dw, 62, 5);
    g.fillStyle = i === 0 ? PALETTE.blueGrey : PALETTE.terracotta;
    g.beginPath(); g.arc(dx + 16, ry + 20, 6, 0, Math.PI * 2); g.fill();
    setFont(g, TYPE.label, 13);
    g.fillText(row[0], dx + 30, ry + 24);
    setFont(g, { ...TYPE.label, color: i === 0 ? 'blueGrey' : 'terracottaDark' }, 14);
    g.fillText(row[1], dx + 30, ry + 46);
  });
  drawLabel(g, 'HASIL', dx, y + 18);
  return { name: 'diagram-experiment', x0: x, y0: y, x1: x + w, y1: y + h };
}

// ---------- metafora tunggal: simpul pikiran (psikologi B) ----------
// Satu metafora besar di tengah: 3 lengkung bersilangan (simpul) + tanda
// tanya di tengah + label penjelas. Tanpa karakter berhadapan (§3.3 B).
export function drawMetaphorKnot(g, b, p) {
  const { x, y, w, h } = b;
  const cx = x + w / 2, cy = y + h / 2 - 8;
  const R = Math.min(w, h) * 0.30;
  const loops = [
    { rot: 0, c: PALETTE.sage },
    { rot: Math.PI / 3, c: PALETTE.terracotta },
    { rot: -Math.PI / 3, c: PALETTE.blueGrey },
  ];
  loops.forEach((lp, i) => {
    if (p < 0.15 + i * 0.22) return;
    g.save();
    g.translate(cx, cy); g.rotate(lp.rot);
    g.strokeStyle = lp.c; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.ellipse(0, 0, R, R * 0.55, 0, 0, Math.PI * 2); g.stroke();
    g.restore();
  });
  // Lingkaran tengah + tanda tanya.
  if (p > 0.75) {
    g.fillStyle = PALETTE.paper;
    g.beginPath(); g.arc(cx, cy, 26, 0, Math.PI * 2); g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    setFont(g, { ...TYPE.title, size: 30 }, 30);
    g.fillStyle = PALETTE.charcoal; g.textAlign = 'center';
    g.fillText('?', cx, cy + 10);
    g.textAlign = 'left';
    drawLabel(g, 'PIKIRAN KUSUT', cx - 52, y + h - 14);
  }
  return { name: 'diagram-metaphor-knot', x0: x, y0: y, x1: x + w, y1: y + h };
}
