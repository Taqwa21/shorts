// engine/visualizers.js — Visual Library FASE 1-B: Visualizers & Objek.
// "Gimana Sih?" — Kertas Editorial 2D flat, ruang desain 600x1000.
//
// ISI:
//   Visualizer (tanda tangan (g, region, S, p) -> boxes[]):
//     ScaleComparison, ProcessVisualizer, FlowVisualizer,
//     TimelineVisualizer, MetricVisualizer, DiagramComposer, CutawayComposer.
//   Objek prosedural orisinal (gambar sendiri, bukan menjiplak aset):
//     drawPlaneSide, drawElephant, drawSpeedometer.
//   VISUALIZERS — peta nama -> deskripsi singkat.
//
// KONTRAK (mengikat):
//   - g = konteks Canvas 2D mentah (pen.g bila dipanggil dari layout.js).
//   - region = { x, y, w, h } dalam satuan desain. Semua gambar HARUS
//     tetap di dalam region; region yang diberikan pemanggil berada di
//     zona konten (y 360-820) sehingga zona subtitle (y 833-956) aman.
//   - S = shot { id, a, b, frame, progress, theme, mode, metaphor, data, ... }.
//   - p = progress shot 0..1. S.frame dipakai untuk gerakan kontinu
//     (aliran, denyut) — deterministik per frame, tanpa Math.random /
//     Date.now di mana pun di file ini.
//   - Kembalian: array boxes { name, x0, y0, x1, y1 }. Box yang
//     dikembalikan adalah wadah luar (kartu/panel/zona objek); label dan
//     garis di dalamnya TIDAK di-box terpisah supaya validateLayout tidak
//     menandai tumpang tindih dengan wadahnya sendiri.
//   - Warna HANYA dari proxy tema P (themes.js) — palet yang disetujui
//     tidak berubah. Outline charcoal 2-3 px, warna flat, aksen
//     kontekstual (sage = alam/cepat, blueGrey = udara/air, terracotta =
//     energi/penting). Gaya selaras Benih di cast.js (bukan 3D/clay/foto).
//   - Data (angka, label, peristiwa) dibaca dari S.data / S.mode /
//     S.metaphor — visualizer TIDAK menebak fakta. Nilai default di file
//     ini hanya contoh generik yang sudah dikenal umum (mis. 747) dan
//     wajib diganti data terverifikasi per video lewat S.data.
//
// CONTOH PAKAI (dari preset layout.js):
//   import { ScaleComparison } from './visualizers.js';
//   // di dalam preset.layout(g, S, inner):
//   const boxes = ScaleComparison(g, { x: 48, y: 372, w: 504, h: 440 }, S, S.progress);
//   // S.data contoh: { items: [
//   //   { kind: 'plane', label: 'BOEING 747', size: '19 m', value: 19 },
//   //   { kind: 'elephant', label: 'GAJAH', size: '3 m', value: 3 },
//   //   { kind: 'benih', label: 'BENIH', size: '1 m', value: 1 } ] }
//   // scaleMode 'weight' memakai akar pangkat tiga (volume ~ berat).
import { P as PALETTE } from './themes.js';
import { panel, drawLabel, drawBody, drawChip, validateLayout } from './type.js';
import {
  drawAirfoil, drawBarChart, drawTimeline, drawFlow,
  drawSteps, drawQuoteCard, drawExperiment,
} from './diagram.js';
import { BENIH, drawCharacter } from './cast.js';
import { M, ramp, clamp } from './motion.js';

const SANS = '"Source Sans 3", "DejaVu Sans", sans-serif';
const SERIF = '"Lora", "DejaVu Serif", serif';

const clamp01 = (v) => clamp(v, 0, 1);
// Bagian progress p untuk tahap ke-i dari n tahap (0..1).
const stage = (p, i, n) => clamp01(p * n - i);
const frac = (v) => v - Math.floor(v);

// ---------- util gambar (lokal; pola yang sama dipakai diagram.js) ----------
function arrow(g, x0, y0, x1, y1, color, width, head) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const h = head || 9;
  g.save();
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = width || 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - h * Math.cos(a - 0.45), y1 - h * Math.sin(a - 0.45));
  g.lineTo(x1 - h * Math.cos(a + 0.45), y1 - h * Math.sin(a + 0.45));
  g.closePath(); g.fill();
  g.restore();
}
function dashed(g, x0, y0, x1, y1, color, width) {
  g.save();
  g.setLineDash([6, 5]);
  g.strokeStyle = color; g.lineWidth = width || 1.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.restore();
}
function quadPartial(g, x0, y0, cx, cy, x1, y1, t, color, width, dash) {
  if (t <= 0) return;
  g.save();
  if (dash) g.setLineDash([7, 5]);
  g.strokeStyle = color; g.lineWidth = width || 3; g.lineCap = 'round';
  g.beginPath();
  const n = Math.max(2, Math.round(24 * t));
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * t;
    const px = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1;
    const py = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.stroke();
  g.restore();
}
function qPoint(x0, y0, cx, cy, x1, y1, t) {
  const u = clamp01(t);
  return [
    (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1,
    (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1,
  ];
}
function qAngle(x0, y0, cx, cy, x1, y1, t) {
  const u = clamp01(t);
  const dx = 2 * (1 - u) * (cx - x0) + 2 * u * (x1 - cx);
  const dy = 2 * (1 - u) * (cy - y0) + 2 * u * (y1 - cy);
  return Math.atan2(dy, dx);
}
function rrect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ---------- util teks ----------
function fitFont(g, text, maxW, size, min, weight, font) {
  let s = size;
  g.font = `${weight} ${s}px ${font}`;
  while (s > min && g.measureText(text).width > maxW) {
    s -= 1;
    g.font = `${weight} ${s}px ${font}`;
  }
  return s;
}
function wrapText(g, text, maxW, size, weight, font, maxLines) {
  g.font = `${weight} ${size}px ${font}`;
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const wd of words) {
    const t = cur ? cur + ' ' + wd : wd;
    if (g.measureText(t).width <= maxW || !cur) cur = t;
    else { lines.push(cur); cur = wd; }
  }
  if (cur) lines.push(cur);
  if (maxLines && lines.length > maxLines) return lines.slice(0, maxLines);
  return lines;
}
function ellipsize(g, text, maxW, size, weight, font) {
  g.font = `${weight} ${size}px ${font}`;
  const t = String(text);
  if (g.measureText(t).width <= maxW) return t;
  let cut = t;
  while (cut.length > 1 && g.measureText(cut + '...').width > maxW) cut = cut.slice(0, -1);
  return cut + '...';
}
function textCenter(g, text, cx, y, size, weight, font, color) {
  g.save();
  g.font = `${weight} ${size}px ${font}`;
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillText(text, cx, y);
  const w = g.measureText(text).width;
  g.restore();
  return w;
}
// Format ribuan gaya Indonesia: 1200 -> "1.200".
function formatID(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
const box = (name, x0, y0, x1, y1) => ({
  name,
  x0: Math.round(x0 * 10) / 10, y0: Math.round(y0 * 10) / 10,
  x1: Math.round(x1 * 10) / 10, y1: Math.round(y1 * 10) / 10,
});
// Cek layout sendiri — hanya bila S.debug true (supaya render normal
// tidak kebanjiran warning per frame).
function maybeCheck(S, boxes) {
  if (S && S.debug) {
    const c = validateLayout(boxes);
    if (!c.ok) console.warn('[visualizers] ' + (S.id || '?') + ': ' + c.issues.join(' | '));
  }
  return boxes;
}

// ---------- penampang sayap mini (tanpa chip panjang diagram.js) ----------
// Dipakai FlowVisualizer + jendela zoom CutawayComposer, yang kotaknya
// terlalu sempit untuk chip "ALIRAN CEPAT - TEKANAN RENDAH" milik
// drawAirfoil. Label pendek opsional (withLabels).
function drawAirfoilMini(g, b, p, withLabels) {
  const { x, y, w, h } = b;
  const ax = x + 0.16 * w, ay = y + 0.52 * h;
  const bx = x + 0.84 * w, by = y + 0.50 * h;
  const tTop = stage(p, 0, 2);
  quadPartial(g, x + 0.04 * w, y + 0.28 * h, x + 0.5 * w, y + 0.06 * h, x + 0.96 * w, y + 0.28 * h, tTop, PALETTE.sage, 3);
  const tBot = stage(p, 1, 2);
  quadPartial(g, x + 0.04 * w, y + 0.76 * h, x + 0.5 * w, y + 0.94 * h, x + 0.96 * w, y + 0.76 * h, tBot, PALETTE.blueGrey, 3, true);
  g.beginPath();
  g.moveTo(ax, ay);
  g.quadraticCurveTo(x + 0.5 * w, y + 0.28 * h, bx, by);
  g.quadraticCurveTo(x + 0.5 * w, y + 0.62 * h, ax, ay);
  g.closePath();
  g.fillStyle = PALETTE.paper; g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  const tLift = clamp01((p - 0.7) / 0.3);
  if (tLift > 0) {
    const lx = x + 0.80 * w;
    arrow(g, lx, ay - 4, lx, ay - 4 - tLift * 0.30 * h, PALETTE.terracotta, 3, 9);
  }
  if (withLabels) {
    if (tTop > 0.6) textCenter(g, 'ALIRAN CEPAT', x + w / 2, y + 13, 11, 700, SANS, PALETTE.terracottaDark);
    if (tBot > 0.6) textCenter(g, 'ALIRAN LAMBAT', x + w / 2, y + h - 4, 11, 700, SANS, PALETTE.blueGrey);
  }
  return box('airfoil-mini', x, y, x + w, y + h);
}

// Gambar satu objek skala menurut kind-nya (dipakai ScaleComparison +
// DiagramComposer mode 'interaction'). kind tak dikenal -> blok generik.
function drawScaleObject(g, kind, b, p, frame) {
  if (kind === 'plane') return drawPlaneSide(g, b, p);
  if (kind === 'elephant') return drawElephant(g, b, p);
  if (kind === 'benih') {
    return drawCharacter(g, BENIH.spec, {
      x: b.x, y: b.y, w: b.w, h: b.h,
      pose: 'berdiri', expression: 'senang', f: frame || 0, progress: p,
    });
  }
  if (kind === 'gauge') return drawSpeedometer(g, b, 0.7, p);
  panel(g, b.x, b.y, b.w, b.h, 6);
  textCenter(g, String(kind).toUpperCase(), b.x + b.w / 2, b.y + b.h / 2 + 5, 14, 700, SANS, PALETTE.charcoal);
  return box('object-' + kind, b.x, b.y, b.x + b.w, b.y + b.h);
}

// =====================================================================
// OBJEK PROSEDURAL (orisinal, gaya flat editorial)
// =====================================================================

// Pesawat utuh tampak samping (hidung menghadap kanan): badan, sayap,
// ekor tegak + stabilizer, mesin, jendela, garis terracotta.
// Aspek alami ~3,6:1 (panjang : tinggi total termasuk ekor) — dimuat ke
// dalam region tanpa distorsi. p mengatur draw-on: badan -> sayap/ekor
// -> mesin + jendela. Mengembalikan box pesawat yang digambar.
export function drawPlaneSide(g, region, p) {
  const { x, y, w, h } = region;
  const pr = clamp(p == null ? 1 : p, 0, 1);
  const pw = Math.min(w, h * 3.6);
  const ph = pw / 3.6;
  const px = x + (w - pw) / 2;
  const py = y + (h - ph) / 2;
  const cy = py + ph * 0.52; // garis tengah badan
  const tBody = stage(pr, 0, 3);
  const tWing = stage(pr, 1, 3);
  const tDetail = stage(pr, 2, 3);
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'round';
  // --- sayap + ekor (di belakang badan, digambar dulu) ---
  if (tWing > 0) {
    g.save(); g.globalAlpha = clamp01(tWing);
    // Ekor tegak (terracotta = aksen maskapai).
    g.beginPath();
    g.moveTo(px + 0.02 * pw, cy - 0.12 * ph);
    g.lineTo(px + 0.06 * pw, py + 0.03 * ph);
    g.lineTo(px + 0.13 * pw, py + 0.03 * ph);
    g.lineTo(px + 0.17 * pw, cy - 0.12 * ph);
    g.closePath();
    g.fillStyle = PALETTE.terracotta; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.5; g.stroke();
    // Stabilizer horizontal kecil di ekor.
    g.beginPath();
    g.moveTo(px + 0.01 * pw, cy + 0.02 * ph);
    g.lineTo(px + 0.075 * pw, cy + 0.30 * ph);
    g.lineTo(px + 0.13 * pw, cy + 0.30 * ph);
    g.lineTo(px + 0.15 * pw, cy + 0.04 * ph);
    g.closePath();
    g.fillStyle = PALETTE.paper; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    // Sayap utama (menyapu ke bawah-belakang dari badan).
    g.beginPath();
    g.moveTo(px + 0.44 * pw, cy + 0.10 * ph);
    g.lineTo(px + 0.30 * pw, py + 0.88 * ph);
    g.lineTo(px + 0.36 * pw, py + 0.90 * ph);
    g.lineTo(px + 0.55 * pw, cy + 0.12 * ph);
    g.closePath();
    g.fillStyle = PALETTE.paper; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    g.restore();
  }
  // --- badan ---
  if (tBody > 0) {
    g.save(); g.globalAlpha = clamp01(tBody);
    g.beginPath();
    g.moveTo(px + 0.03 * pw, cy - 0.10 * ph);
    g.quadraticCurveTo(px + 0.45 * pw, cy - 0.17 * ph, px + 0.88 * pw, cy - 0.13 * ph);
    g.quadraticCurveTo(px + 0.99 * pw, cy - 0.08 * ph, px + pw, cy + 0.02 * ph);
    g.quadraticCurveTo(px + 0.97 * pw, cy + 0.12 * ph, px + 0.88 * pw, cy + 0.15 * ph);
    g.quadraticCurveTo(px + 0.45 * pw, cy + 0.17 * ph, px + 0.03 * pw, cy + 0.10 * ph);
    g.quadraticCurveTo(px + 0.005 * pw, cy, px + 0.03 * pw, cy - 0.10 * ph);
    g.closePath();
    g.fillStyle = PALETTE.paper; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.5; g.stroke();
    // Garis terracotta di sepanjang badan.
    g.strokeStyle = PALETTE.terracotta; g.lineWidth = 4;
    g.beginPath();
    g.moveTo(px + 0.05 * pw, cy + 0.07 * ph);
    g.quadraticCurveTo(px + 0.5 * pw, cy + 0.13 * ph, px + 0.90 * pw, cy + 0.09 * ph);
    g.stroke();
    g.restore();
  }
  // --- mesin + jendela ---
  if (tDetail > 0) {
    g.save(); g.globalAlpha = clamp01(tDetail);
    // Mesin (nacelle) di bawah sayap.
    g.beginPath();
    g.ellipse(px + 0.40 * pw, cy + 0.48 * ph, 0.055 * pw, 0.09 * ph, 0, 0, Math.PI * 2);
    g.fillStyle = PALETTE.paper; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    g.beginPath();
    g.ellipse(px + 0.45 * pw, cy + 0.48 * ph, 0.013 * pw, 0.055 * ph, 0, 0, Math.PI * 2);
    g.fillStyle = PALETTE.charcoal; g.fill();
    // Jendela kokpit (2).
    g.fillStyle = PALETTE.blueGrey;
    g.beginPath(); g.ellipse(px + 0.905 * pw, cy - 0.09 * ph, 0.016 * pw, 0.028 * ph, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(px + 0.935 * pw, cy - 0.095 * ph, 0.016 * pw, 0.028 * ph, 0, 0, Math.PI * 2); g.fill();
    // Jendela penumpang (7).
    for (let i = 0; i < 7; i++) {
      const wx = px + (0.30 + i * 0.075) * pw;
      g.beginPath();
      g.ellipse(wx, cy - 0.02 * ph, 0.013 * pw, 0.026 * ph, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  g.restore();
  return box('plane', px, py, px + pw, py + ph);
}

// Gajah sederhana tampak samping (kepala + belalai menghadap kanan):
// badan, telinga besar, belalai, 4 kaki, ekor, gading kecil.
// Aspek alami ~1,7:1. p mengatur draw-on: badan+kaki -> kepala+telinga
// -> belalai+ekor. Mengembalikan box gajah yang digambar.
export function drawElephant(g, region, p) {
  const { x, y, w, h } = region;
  const pr = clamp(p == null ? 1 : p, 0, 1);
  const ew = Math.min(w, h * 1.7);
  const eh = ew / 1.7;
  const ex = x + (w - ew) / 2;
  const ey = y + (h - eh) / 2;
  const tBody = stage(pr, 0, 3);
  const tHead = stage(pr, 1, 3);
  const tTrunk = stage(pr, 2, 3);
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'round';
  // --- kaki + badan ---
  if (tBody > 0) {
    g.save(); g.globalAlpha = clamp01(tBody);
    const legW = 0.09 * ew, legTop = ey + 0.55 * eh, legBot = ey + 0.97 * eh;
    g.fillStyle = PALETTE.blueGrey;
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2;
    [0.14, 0.24, 0.62, 0.72].forEach((fx) => {
      rrect(g, ex + fx * ew, legTop, legW, legBot - legTop, 4);
      g.fill(); g.stroke();
    });
    g.beginPath();
    g.ellipse(ex + 0.46 * ew, ey + 0.48 * eh, 0.33 * ew, 0.30 * eh, 0, 0, Math.PI * 2);
    g.fillStyle = PALETTE.blueGrey; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.5; g.stroke();
    g.restore();
  }
  // --- kepala + telinga + mata + gading ---
  if (tHead > 0) {
    g.save(); g.globalAlpha = clamp01(tHead);
    // Telinga besar (di belakang kepala).
    g.beginPath();
    g.ellipse(ex + 0.66 * ew, ey + 0.36 * eh, 0.11 * ew, 0.15 * eh, -0.25, 0, Math.PI * 2);
    g.fillStyle = PALETTE.blueGrey; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    // Kepala.
    g.beginPath();
    g.arc(ex + 0.76 * ew, ey + 0.34 * eh, 0.16 * ew, 0, Math.PI * 2);
    g.fillStyle = PALETTE.blueGrey; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.5; g.stroke();
    // Mata + kilau.
    g.fillStyle = PALETTE.charcoal;
    g.beginPath(); g.arc(ex + 0.80 * ew, ey + 0.30 * eh, 0.018 * ew, 0, Math.PI * 2); g.fill();
    g.fillStyle = PALETTE.paper;
    g.beginPath(); g.arc(ex + 0.805 * ew, ey + 0.295 * eh, 0.006 * ew, 0, Math.PI * 2); g.fill();
    // Gading kecil.
    g.beginPath();
    g.moveTo(ex + 0.85 * ew, ey + 0.47 * eh);
    g.quadraticCurveTo(ex + 0.92 * ew, ey + 0.50 * eh, ex + 0.90 * ew, ey + 0.56 * eh);
    g.lineTo(ex + 0.87 * ew, ey + 0.52 * eh);
    g.closePath();
    g.fillStyle = PALETTE.paper; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5; g.stroke();
    g.restore();
  }
  // --- belalai + ekor ---
  if (tTrunk > 0) {
    g.save(); g.globalAlpha = clamp01(tTrunk);
    // Belalai: garis tebal ber-outline (lapis charcoal lalu blueGrey).
    const tx0 = ex + 0.90 * ew, ty0 = ey + 0.36 * eh;
    const tcx = ex + 0.99 * ew, tcy = ey + 0.55 * eh;
    const tx1 = ex + 0.94 * ew, ty1 = ey + 0.78 * eh;
    g.lineCap = 'round';
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 0.07 * ew + 4;
    g.beginPath(); g.moveTo(tx0, ty0); g.quadraticCurveTo(tcx, tcy, tx1, ty1); g.stroke();
    g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 0.07 * ew;
    g.beginPath(); g.moveTo(tx0, ty0); g.quadraticCurveTo(tcx, tcy, tx1, ty1); g.stroke();
    // Ekor + rumbai.
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(ex + 0.13 * ew, ey + 0.42 * eh); g.lineTo(ex + 0.08 * ew, ey + 0.68 * eh); g.stroke();
    g.fillStyle = PALETTE.charcoal;
    g.beginPath();
    g.moveTo(ex + 0.08 * ew, ey + 0.68 * eh);
    g.lineTo(ex + 0.05 * ew, ey + 0.78 * eh);
    g.lineTo(ex + 0.11 * ew, ey + 0.78 * eh);
    g.closePath(); g.fill();
    g.restore();
  }
  g.restore();
  return box('elephant', ex, ey, ex + ew, ey + eh);
}

// Speedometer / penunjuk kecepatan: busur setengah lingkaran dengan zona
// sage (rendah) -> terracotta (tinggi), tick 0/50/100, jarum mengikuti
// value01 (0..1), angka persen di bawah. p mengatur reveal: dial dulu,
// lalu jarum menyapu dari 0 ke value01. Mengembalikan box gauge.
export function drawSpeedometer(g, region, value01, p) {
  const { x, y, w, h } = region;
  const v = clamp(value01 == null ? 0 : value01, 0, 1);
  const pr = clamp(p == null ? 1 : p, 0, 1);
  const R = Math.max(10, Math.min(w / 2 - 10, h - 46));
  const cx = x + w / 2;
  const cy = y + R + 8;
  const tDial = stage(pr, 0, 2);
  const tNeedle = stage(pr, 1, 2);
  const vShown = v * M.easeOut(tNeedle);
  g.save();
  g.lineCap = 'round';
  if (tDial > 0) {
    g.save(); g.globalAlpha = clamp01(tDial);
    // Cincin dial: outline charcoal -> isi paper -> zona warna.
    g.lineWidth = 18;
    g.strokeStyle = PALETTE.charcoal;
    g.beginPath(); g.arc(cx, cy, R, Math.PI, 2 * Math.PI); g.stroke();
    g.lineWidth = 14;
    g.strokeStyle = PALETTE.paper;
    g.beginPath(); g.arc(cx, cy, R, Math.PI, 2 * Math.PI); g.stroke();
    g.lineWidth = 14;
    g.strokeStyle = PALETTE.sage;
    g.beginPath(); g.arc(cx, cy, R, Math.PI, Math.PI + Math.PI * 0.6); g.stroke();
    g.strokeStyle = PALETTE.terracotta;
    g.beginPath(); g.arc(cx, cy, R, Math.PI + Math.PI * 0.6, 2 * Math.PI); g.stroke();
    // Tick + label 0 / 50 / 100.
    [0, 0.5, 1].forEach((tv, i) => {
      const a = Math.PI + tv * Math.PI;
      const x0 = cx + Math.cos(a) * (R - 10), y0 = cy + Math.sin(a) * (R - 10);
      const x1 = cx + Math.cos(a) * (R - 22), y1 = cy + Math.sin(a) * (R - 22);
      g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      const lx = cx + Math.cos(a) * (R - 34), ly = cy + Math.sin(a) * (R - 34);
      textCenter(g, ['0', '50', '100'][i], lx, ly + 4, 11, 700, SANS, PALETTE.charcoal);
    });
    g.restore();
  }
  // Jarum + poros.
  if (tNeedle > 0) {
    const a = Math.PI + vShown * Math.PI;
    const nx = cx + Math.cos(a) * (R - 26), ny = cy + Math.sin(a) * (R - 26);
    g.save(); g.globalAlpha = clamp01(tNeedle);
    g.strokeStyle = PALETTE.terracotta; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(nx, ny); g.stroke();
    g.fillStyle = PALETTE.charcoal;
    g.beginPath(); g.arc(cx, cy, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = PALETTE.paper;
    g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // Angka persen (nilai generik; label satuan mis. "km/jam" ditambahkan
  // pemanggil di luar gauge).
  if (pr > 0.8) textCenter(g, Math.round(v * 100) + '%', cx, cy + 32, 20, 700, SANS, PALETTE.charcoal);
  g.restore();
  return box('speedometer', cx - R - 9, cy - R - 9, cx + R + 9, cy + 36);
}

// =====================================================================
// VISUALIZER 1-3
// =====================================================================

// 1. ScaleComparison — pembanding ukuran VISUAL yang sesungguhnya.
//    Tata letak: objek terbesar di baris atas selebar region; objek lain
//    di baris bawah pada satu garis dasar, tingginya PROPORSIONAL terhadap
//    objek terbesar (bukan teks semata). S.data:
//      items: [{ kind: 'plane'|'elephant'|'benih'|'gauge'|lain,
//                label, size: '19 m', value: 19 }] (2-3 item; default
//                pesawat 19 m / gajah 3 m / Benih 1 m — TINGGI).
//      measure: label ukuran ('TINGGI' default) — tampil di label.
//      scaleMode: 'linear' (default) | 'weight' — 'weight' memakai akar
//                pangkat tiga dari nilai (dimensi linear ~ volume^(1/3)),
//                cocok untuk perbandingan berat (400 ton vs 6 ton).
//    Objek yang tergambar lebih kecil dari 16 px mendapat panel zoom
//    (diperbesar + label "xN") — kejujuran skala tetap terjaga karena
//    objek aslinya tetap digambar pada ukuran sebenarnya.
export function ScaleComparison(g, region, S, p) {
  const data = (S && S.data) || {};
  const frame = (S && S.frame) || 0;
  // TEST 1 (28 Nov 2026): pertahanan kontrak — pemanggil lama boleh
  // memberi {label, size: <angka>} tanpa kind/value (format scriptgen).
  // Tanpa normalisasi, kind=undefined -> panel "UNDEFINED" + rasio 1x.
  // Normalisasi: kind jatuh ke label (panel generik berlabel, bukan
  // "UNDEFINED"), value jatuh ke size numerik, size tampil string.
  const rawItems = (Array.isArray(data.items) && data.items.length >= 2
    ? data.items.slice(0, 3)
    : [
        { kind: 'plane', label: 'BOEING 747', size: '19 m', value: 19 },
        { kind: 'elephant', label: 'GAJAH', size: '3 m', value: 3 },
        { kind: 'benih', label: 'BENIH', size: '1 m', value: 1 },
      ]);
  const items = rawItems.map((it) => {
    const v = (it.value ?? (typeof it.size === 'number' ? it.size : 1));
    return {
      ...it,
      kind: it.kind || it.label || 'objek',
      value: v,
      size: (typeof it.size === 'string' ? it.size : String(v)),
    };
  });
  const measure = data.measure || 'TINGGI';
  const weightMode = data.scaleMode === 'weight';
  const { x, y, w, h } = region;
  const scaleOf = (v) => (weightMode ? Math.cbrt(Math.max(v, 0.001)) : Math.max(v, 0.001));
  const maxS = Math.max(...items.map((it) => scaleOf(it.value || 1)));
  const labelH = 46;
  // Chip rasio (objek 1 vs objek 2) — hanya bila muat di lebar region.
  let chipH = 0;
  const ratio = scaleOf(items[0].value || 1) / scaleOf(items[1].value || 1);
  const ratioTxt = ratio >= 10 ? String(Math.round(ratio)) : (Math.round(ratio * 10) / 10).toString().replace('.', ',');
  const chipText = items[0].label + ' = ' + ratioTxt + 'x ' + measure + ' ' + items[1].label;
  g.save();
  g.font = `700 13px ${SANS}`;
  const chipFits = g.measureText(chipText).width + 16 <= w;
  g.restore();
  if (chipFits) chipH = 26;
  // Baris atas: objek terbesar (penuh lebar). Tingginya menentukan unit.
  const planeH = Math.min((h - chipH - labelH) * 0.58, w / 3.6);
  const rowA = planeH + 30;
  const rowBY = y + chipH + rowA;
  const baseY = y + h - labelH;
  const unit = planeH / maxS;
  const boxes = [];
  if (chipH) {
    const cb = drawChip(g, chipText, x, y + 16);
    boxes.push(cb);
  }
  // Garis dasar (tanah) baris bawah.
  g.save();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + 4, baseY); g.lineTo(x + w - 4, baseY); g.stroke();
  g.restore();
  // Objek 1 (baris atas).
  const ap0 = stage(p, 0, items.length);
  if (ap0 > 0) {
    drawScaleObject(g, items[0].kind, { x, y: y + chipH, w, h: planeH }, ap0, frame);
    // Fase 1-E: label DIGESER dari +16/+34 ke +32/+50 — mesin
    // (nacelle) drawPlaneSide menjulur ~0,09*ph ke bawah region
    // dan menimpa label "BOEING 747" (smoke demo f0232/f0269).
    // Selisih 20 px dari bawah region memberi jarak aman ~7 px.
    textCenter(g, items[0].label, x + w / 2, y + chipH + planeH + 32, 15, 700, SANS, PALETTE.charcoal);
    textCenter(g, measure + ' ' + items[0].size, x + w / 2, y + chipH + planeH + 32 + 18, 13, 400, SANS, PALETTE.blueGrey);
  }
  boxes.push(box('scale-' + items[0].kind, x, y + chipH, x + w, y + chipH + rowA));
  // Objek 2-3 (baris bawah, garis dasar sama, tinggi proporsional).
  const rest = items.slice(1);
  const zones = rest.length === 1
    ? [{ x: x + w * 0.25, w: w * 0.5 }]
    : [{ x, w: w * 0.52 }, { x: x + w * 0.52, w: w * 0.48 }];
  rest.forEach((it, j) => {
    const i = j + 1;
    const ap = stage(p, i, items.length);
    const zone = zones[j];
    const objH = Math.max(4, unit * scaleOf(it.value || 1));
    const objW = Math.min(zone.w * 0.9, objH * (it.kind === 'plane' ? 3.6 : it.kind === 'elephant' ? 1.7 : 0.8));
    const ocx = zone.x + zone.w / 2;
    const ob = { x: ocx - objW / 2, y: baseY - objH, w: objW, h: objH };
    if (ap > 0) {
      drawScaleObject(g, it.kind, ob, ap, frame);
      // Lingkaran putus-putus penanda objek yang sangat kecil.
      if (objH < 16) {
        g.save();
        g.setLineDash([4, 4]);
        g.strokeStyle = PALETTE.terracotta; g.lineWidth = 1.5;
        g.beginPath(); g.arc(ocx, baseY - objH / 2, objH / 2 + 6, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
      textCenter(g, it.label, ocx, baseY + 18, 14, 700, SANS, PALETTE.charcoal);
      textCenter(g, measure + ' ' + it.size, ocx, baseY + 36, 12, 400, SANS, PALETTE.blueGrey);
    }
    boxes.push(box('scale-' + it.kind, zone.x, rowBY, zone.x + zone.w, baseY + labelH));
    // Panel zoom untuk objek yang terlalu kecil untuk dikenali.
    if (objH < 16) {
      const zoom = Math.max(2, Math.round(48 / objH));
      const zw = 68, zh = 82;
      const zx = zone.x + zone.w - zw - 4;
      const zy = rowBY + 4;
      if (ap > 0.5) {
        g.save(); g.globalAlpha = clamp01((ap - 0.5) * 2);
        panel(g, zx, zy, zw, zh, 6);
        drawScaleObject(g, it.kind, { x: zx + 14, y: zy + 6, w: 40, h: 50 }, 1, frame);
        textCenter(g, 'x' + zoom, zx + zw / 2, zy + zh - 8, 12, 700, SANS, PALETTE.terracottaDark);
        g.restore();
        dashed(g, zx + 10, zy + zh, ocx + 4, baseY - objH - 8, PALETTE.blueGrey, 1.5);
      }
      // Panel zoom TIDAK di-box terpisah: ia berada DI DALAM box zona
      // 'scale-<kind>' item ini, dan kontrak file ini melarang box di
      // dalam wadahnya sendiri (validateLayout menandainya tumpang
      // tindih). Panel tetap digambar; zona item sudah mencakup areanya.
    }
  });
  return maybeCheck(S, boxes);
}

// Ikon kecil untuk satu langkah proses (dipakai ProcessVisualizer).
function drawStepIcon(g, icon, num, cx, cy, size, p) {
  const half = size / 2;
  if (icon === 'plane') {
    drawPlaneSide(g, { x: cx - half, y: cy - size * 0.22, w: size, h: size * 0.44 }, p);
    return;
  }
  if (icon === 'flow' || icon === 'air') {
    quadPartial(g, cx - half, cy - size * 0.22, cx, cy - size * 0.42, cx + half, cy - size * 0.22, p, PALETTE.sage, 3);
    quadPartial(g, cx - half, cy + size * 0.22, cx, cy + size * 0.42, cx + half, cy + size * 0.22, p, PALETTE.blueGrey, 3, true);
    return;
  }
  if (icon === 'airfoil') {
    drawAirfoilMini(g, { x: cx - half, y: cy - half, w: size, h: size }, p, false);
    return;
  }
  if (icon === 'pressure') {
    g.save();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - half, cy); g.lineTo(cx + half, cy); g.stroke();
    g.restore();
    const t = clamp01(p);
    if (t > 0) {
      arrow(g, cx - size * 0.22, cy - 6, cx - size * 0.22, cy - 6 - t * size * 0.30, PALETTE.terracotta, 3, 8);
      arrow(g, cx + size * 0.22, cy + 6, cx + size * 0.22, cy + 6 + t * size * 0.22, PALETTE.blueGrey, 3, 8);
    }
    return;
  }
  if (icon === 'lift') {
    g.beginPath();
    g.moveTo(cx - size * 0.3, cy + size * 0.15);
    g.quadraticCurveTo(cx, cy - size * 0.12, cx + size * 0.3, cy + size * 0.15);
    g.quadraticCurveTo(cx, cy + size * 0.24, cx - size * 0.3, cy + size * 0.15);
    g.closePath();
    g.fillStyle = PALETTE.paper; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    if (p > 0.4) arrow(g, cx, cy + size * 0.08, cx, cy - size * 0.34, PALETTE.terracotta, 3.5, 9);
    return;
  }
  if (icon === 'speed') {
    drawSpeedometer(g, { x: cx - half, y: cy - half, w: size, h: size }, 0.8, p);
    return;
  }
  // Default: lingkaran bernomor.
  g.fillStyle = PALETTE.terracotta;
  g.beginPath(); g.arc(cx, cy, size * 0.26, 0, Math.PI * 2); g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  textCenter(g, String(num), cx, cy + size * 0.09, Math.round(size * 0.28), 700, SANS, '#FFFFFF');
}

// 2. ProcessVisualizer — proses berurutan sebagai adegan.
//    3-4 kartu langkah yang muncul berurutan mengikuti p, dihubungkan
//    panah alur. Tiap langkah: ikon/objek kecil + judul + sub singkat.
//    S.data.steps: [{ icon: 'plane'|'flow'|'airfoil'|'pressure'|'lift'|
//    'speed'|lain, title, sub }]. Satu baris bila region cukup lebar,
//    grid 2x2 bila sempit.
export function ProcessVisualizer(g, region, S, p) {
  const data = (S && S.data) || {};
  const steps = (Array.isArray(data.steps) && data.steps.length >= 2 ? data.steps : [
    { icon: 'plane', title: 'Pesawat melaju', sub: 'Makin cepat di landasan' },
    { icon: 'flow', title: 'Udara membelah', sub: 'Mengalir di atas dan bawah sayap' },
    { icon: 'pressure', title: 'Tekanan berbeda', sub: 'Bawah lebih besar dari atas' },
    { icon: 'lift', title: 'Gaya angkat menang', sub: 'Pesawat terangkat ke langit' },
  ]).slice(0, 4);
  const n = steps.length;
  const { x, y, w, h } = region;
  const singleRow = w >= 360;
  const cols = singleRow ? n : 2;
  const rows = singleRow ? 1 : Math.ceil(n / 2);
  const gap = 12;
  const arrowGap = singleRow ? 20 : 0;
  const cw = (w - gap * (cols - 1) - arrowGap * (cols - 1)) / cols;
  const ch = (h - gap * (rows - 1)) / rows;
  const boxes = [];
  const cell = (i) => {
    const r = Math.floor(i / cols), c = i % cols;
    return { x: x + c * (cw + gap + arrowGap), y: y + r * (ch + gap), w: cw, h: ch };
  };
  steps.forEach((st, i) => {
    const c = cell(i);
    const ap = M.back(stage(p, i, n));
    if (ap <= 0) return;
    g.save();
    g.globalAlpha = clamp01(ap);
    const pop = 0.94 + 0.06 * clamp01(ap);
    g.translate(c.x + c.w / 2, c.y + c.h / 2);
    g.scale(pop, pop);
    g.translate(-(c.x + c.w / 2), -(c.y + c.h / 2));
    panel(g, c.x, c.y, c.w, c.h, 6);
    const iconSize = Math.min(64, c.w * 0.52, c.h * 0.30);
    const contentH = iconSize + 14 + 19 + 40;
    const cy0 = c.y + Math.max(10, (c.h - contentH) / 2);
    drawStepIcon(g, st.icon || 'default', i + 1, c.x + c.w / 2, cy0 + iconSize / 2, iconSize, stage(p, i, n));
    const title = ellipsize(g, String(st.title || ('LANGKAH ' + (i + 1))).toUpperCase(), c.w - 24, 15, 700, SANS);
    drawLabel(g, title, c.x + 12, cy0 + iconSize + 18);
    if (st.sub) drawBody(g, st.sub, c.x + 12, cy0 + iconSize + 42, c.w - 24, 2);
    g.restore();
    boxes.push(box('process-' + (i + 1), c.x, c.y, c.x + c.w, c.y + c.h));
  });
  // Panah antar langkah (muncul setelah kartu berikutnya mulai tampil).
  for (let i = 0; i < n - 1; i++) {
    const a = cell(i), b = cell(i + 1);
    const t = clamp01(stage(p, i + 1, n) * 1.4);
    if (t <= 0) continue;
    if (singleRow || Math.floor(i / cols) === Math.floor((i + 1) / cols)) {
      const ay = a.y + a.h * 0.22;
      const x0 = a.x + a.w + 3, x1 = b.x - 3;
      arrow(g, x0, ay, x0 + (x1 - x0) * t, ay, PALETTE.terracotta, 3, 8);
    } else {
      // Pindah baris: panah siku dari bawah kartu ke atas kartu berikut.
      const x0 = a.x + a.w / 2, y0 = a.y + a.h + 3;
      const x1 = b.x + b.w / 2, y1 = b.y - 3;
      const my = (y0 + y1) / 2;
      g.save();
      g.globalAlpha = clamp01((t - 0.6) / 0.4);
      g.strokeStyle = PALETTE.terracotta; g.fillStyle = PALETTE.terracotta;
      g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, my); g.lineTo(x1, my); g.lineTo(x1, y1 - 10); g.stroke();
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - 6, y1 - 11); g.lineTo(x1 + 6, y1 - 11); g.closePath(); g.fill();
      g.restore();
    }
  }
  return maybeCheck(S, boxes);
}

// 3. FlowVisualizer — aliran (udara/air/energi) sebagai adegan hidup.
//    Jalur aliran + chevron penanda arah yang BERGERAK mengikuti S.frame
//    (bukan garis mati). S.data: { kind: 'air'|'water'|'energy',
//    object: 'airfoil'| 'none' (default 'airfoil' — penampang sayap di
//    tengah aliran) }. Garis tergambar mengikuti p; chevron hanya muncul
//    di bagian garis yang sudah tergambar.
export function FlowVisualizer(g, region, S, p) {
  const data = (S && S.data) || {};
  const kind = data.kind || 'air';
  const frame = (S && S.frame) || 0;
  const { x, y, w, h } = region;
  const fast = kind === 'energy' ? PALETTE.terracotta : PALETTE.sage;
  const slow = kind === 'energy' ? PALETTE.sage : PALETTE.blueGrey;
  const showObject = data.object !== 'none';
  const lines = showObject ? [
    { y0: 0.16, yc: 0.00, y1: 0.16, color: fast, dashed: false, speed: 1.0 },
    { y0: 0.84, yc: 1.00, y1: 0.84, color: slow, dashed: true, speed: 0.8 },
  ] : [
    { y0: 0.16, yc: 0.04, y1: 0.16, color: fast, dashed: false, speed: 1.0 },
    { y0: 0.50, yc: 0.50, y1: 0.50, color: slow, dashed: true, speed: 0.6 },
    { y0: 0.84, yc: 0.96, y1: 0.84, color: slow, dashed: true, speed: 0.8 },
  ];
  lines.forEach((ln, li) => {
    const tLine = stage(p, li, lines.length);
    const x0 = x + 0.03 * w, cx = x + 0.5 * w, x1 = x + 0.97 * w;
    const y0 = y + ln.y0 * h, cy = y + ln.yc * h, y1 = y + ln.y1 * h;
    quadPartial(g, x0, y0, cx, cy, x1, y1, tLine, ln.color, 3, ln.dashed);
    for (let k = 0; k < 3; k++) {
      const u = frac(frame * 0.006 * ln.speed + k / 3 + li * 0.13);
      if (u > Math.max(0, tLine - 0.03)) continue;
      const [mx, my] = qPoint(x0, y0, cx, cy, x1, y1, u);
      const a = qAngle(x0, y0, cx, cy, x1, y1, u);
      g.save();
      g.translate(mx, my); g.rotate(a);
      g.fillStyle = ln.color;
      g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -6); g.lineTo(-6, 6); g.closePath(); g.fill();
      g.restore();
    }
  });
  if (showObject) {
    const ob = { x: x + w * 0.36, y: y + h * 0.30, w: w * 0.28, h: h * 0.40 };
    drawAirfoilMini(g, ob, clamp01(p), false);
    const tLift = clamp01((p - 0.7) / 0.3);
    if (tLift > 0) {
      const lx = x + w * 0.66;
      arrow(g, lx, ob.y + 6, lx, ob.y + 6 - tLift * h * 0.22, PALETTE.terracotta, 3.5, 10);
      if (tLift > 0.7) drawLabel(g, 'GAYA ANGKAT', lx + 10, ob.y + 6 - h * 0.22);
    }
  }
  if (p > 0.5) {
    drawChip(g, kind === 'energy' ? 'ENERGI MENGALIR' : 'ALIRAN CEPAT', x + 6, y + 16);
    drawChip(g, 'ALIRAN LAMBAT', x + 6, y + h - 10);
  }
  return maybeCheck(S, [box('flow', x, y, x + w, y + h)]);
}

// =====================================================================
// VISUALIZER 4-5
// =====================================================================

// 4. TimelineVisualizer — garis waktu dengan 3-5 titik peristiwa yang
//    terungkap berurutan mengikuti p. Horizontal bila region lebar
//    (label selang-seling di atas/bawah garis); vertikal (delegasi ke
//    drawTimeline diagram.js) bila region tinggi. S.data.events:
//    [{ title, desc }]. Default: tonggak penerbangan yang dikenal umum
//    (ganti dengan fakta terverifikasi per video).
export function TimelineVisualizer(g, region, S, p) {
  const data = (S && S.data) || {};
  const events = (Array.isArray(data.events) && data.events.length >= 3 ? data.events : [
    { title: '1903', desc: 'Wright bersaudara terbang pertama' },
    { title: '1970', desc: 'Boeing 747 mulai melayani penumpang' },
    { title: 'Kini', desc: 'Ratusan ton melayang di langit' },
  ]).slice(0, 5);
  const { x, y, w, h } = region;
  if (w < h * 1.2) {
    const eras = events.map((ev) => ({ title: ev.title, desc: ev.desc || '' }));
    return maybeCheck(S, [drawTimeline(g, { x, y, w, h }, eras, p)]);
  }
  const n = events.length;
  const lineY = y + h * 0.5;
  const colW = w / n;
  const boxes = [];
  g.save();
  g.strokeStyle = PALETTE.terracotta; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + 6, lineY); g.lineTo(x + 6 + (w - 12) * clamp01(p), lineY); g.stroke();
  g.restore();
  events.forEach((ev, i) => {
    const cx = x + colW * (i + 0.5);
    const ap = stage(p, i, n);
    if (ap <= 0) return;
    const pop = M.back(ap);
    g.save();
    g.globalAlpha = clamp01(ap);
    g.fillStyle = PALETTE.terracotta;
    g.beginPath(); g.arc(cx, lineY, Math.max(2, 11 * clamp01(pop)), 0, Math.PI * 2); g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    if (ap > 0.6) textCenter(g, String(i + 1), cx, lineY + 4.5, 12, 700, SANS, '#FFFFFF');
    g.restore();
    const above = i % 2 === 0;
    const titleLines = wrapText(g, ev.title, colW - 12, 14, 700, SANS, 2);
    const descLines = ev.desc ? wrapText(g, ev.desc, colW - 12, 12, 400, SANS, 2) : [];
    const titleH = titleLines.length * 17;
    const descH = descLines.length * 15;
    if (above) {
      const titleY = lineY - 24; // baseline baris judul terdekat titik
      titleLines.forEach((ln, li) => textCenter(g, ln, cx, titleY - (titleLines.length - 1 - li) * 17, 14, 700, SANS, PALETTE.charcoal));
      descLines.forEach((ln, li) => textCenter(g, ln, cx, titleY - titleH - 4 - (descLines.length - 1 - li) * 15, 12, 400, SANS, PALETTE.blueGrey));
      boxes.push(box('timeline-' + (i + 1), x + colW * i + 2, titleY - titleH - descH - 8, x + colW * (i + 1) - 2, lineY + 14));
    } else {
      const titleY = lineY + 36;
      titleLines.forEach((ln, li) => textCenter(g, ln, cx, titleY + li * 17, 14, 700, SANS, PALETTE.charcoal));
      descLines.forEach((ln, li) => textCenter(g, ln, cx, titleY + titleH + 4 + li * 15, 12, 400, SANS, PALETTE.blueGrey));
      boxes.push(box('timeline-' + (i + 1), x + colW * i + 2, lineY - 14, x + colW * (i + 1) - 2, titleY + titleH + descH + 8));
    }
  });
  return maybeCheck(S, boxes);
}

// 5. MetricVisualizer — metrik/angka besar yang divisualkan (bukan tabel):
//    angka raksasa yang menghitung naik mengikuti p + satuan + label +
//    strip pembanding (gajah mini + "x N"). S.data:
//      { value: 400 (angka), unit: 'TON', label: 'berat lepas landas
//        Boeing 747', compare: { count: 67, label: 'gajah dewasa',
//        each: '6 ton tiap ekor' } }.
export function MetricVisualizer(g, region, S, p) {
  const data = (S && S.data) || {};
  const value = typeof data.value === 'number' ? data.value : 400;
  const unit = data.unit || 'TON';
  const label = data.label || 'berat lepas landas Boeing 747';
  const compare = data.compare || { count: 67, label: 'gajah dewasa', each: '6 ton tiap ekor' };
  const { x, y, w, h } = region;
  const numH = h * 0.42, labelH = h * 0.20, compH = h * 0.38;
  const shown = Math.round(value * M.easeOut(clamp01(p)));
  const numText = formatID(shown);
  let size = Math.min(104, numH * 0.82);
  size = fitFont(g, numText, w * 0.72, size, 40, 700, SERIF);
  const unitSize = Math.max(18, Math.round(size * 0.38));
  g.save();
  g.font = `700 ${size}px ${SERIF}`;
  const nw = g.measureText(numText).width;
  g.font = `700 ${unitSize}px ${SANS}`;
  const uw = g.measureText(unit).width;
  const total = nw + 10 + uw;
  const tx = x + (w - total) / 2;
  const baseY = y + numH * 0.78;
  g.font = `700 ${size}px ${SERIF}`;
  g.fillStyle = PALETTE.charcoal; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillText(numText, tx, baseY);
  g.font = `700 ${unitSize}px ${SANS}`;
  g.fillStyle = PALETTE.terracottaDark;
  g.fillText(unit, tx + nw + 10, baseY);
  g.restore();
  const labelLines = wrapText(g, label, w - 24, 16, 400, SANS, 2);
  labelLines.forEach((ln, i) => textCenter(g, ln, x + w / 2, y + numH + 22 + i * 20, 16, 400, SANS, PALETTE.charcoal));
  const compY = y + numH + labelH;
  panel(g, x, compY, w, compH - 6, 6);
  const k = 5;
  const iconW = Math.min(40, (w * 0.42) / k);
  const iconH = iconW / 1.7;
  const iconY = compY + (compH - 6 - iconH) / 2;
  for (let i = 0; i < k; i++) {
    drawElephant(g, { x: x + 14 + i * (iconW + 6), y: iconY, w: iconW, h: iconH }, clamp01(p * 1.4 - i * 0.1));
  }
  const tx0 = x + 14 + k * (iconW + 6) + 6;
  const tw = x + w - 12 - tx0;
  textCenter(g, 'x ' + formatID(compare.count), tx0 + tw / 2, compY + compH * 0.42, 30, 700, SANS, PALETTE.terracottaDark);
  textCenter(g, compare.label, tx0 + tw / 2, compY + compH * 0.42 + 22, 14, 700, SANS, PALETTE.charcoal);
  if (compare.each) textCenter(g, compare.each, tx0 + tw / 2, compY + compH * 0.42 + 40, 12, 400, SANS, PALETTE.blueGrey);
  return maybeCheck(S, [
    box('metric-number', x, y, x + w, y + numH),
    box('metric-label', x, y + numH, x + w, y + numH + labelH),
    box('metric-compare', x, compY, x + w, compY + compH - 6),
  ]);
}

// =====================================================================
// VISUALIZER 6 — DiagramComposer (dispatcher)
// =====================================================================

// 6. DiagramComposer — dispatcher mode via S.mode:
//      'diagram'      diagram berlabel generik dari S.data.kind
//                     ('airfoil'|'barchart'|'flow'|'timeline'|'steps'|
//                      'quote'|'experiment'; default 'airfoil').
//      'before-after' dua keadaan berdampingan + panah transformasi.
//      'interaction'  Benih menunjuk/mengamati satu objek.
//      'metaphor'     metafora visual dari S.metaphor
//                     ('timbangan'|'pegas'|'balon'; default 'timbangan').
//    Mode tak dikenal -> fallback 'diagram'.
export function DiagramComposer(g, region, S, p) {
  const mode = (S && S.mode) || 'diagram';
  if (mode === 'before-after') return beforeAfter(g, region, S, p);
  if (mode === 'interaction') return interaction(g, region, S, p);
  if (mode === 'metaphor') return metaphor(g, region, S, p);
  return genericDiagram(g, region, S, p);
}

function genericDiagram(g, region, S, p) {
  const data = (S && S.data) || {};
  const kind = data.kind || 'airfoil';
  const { x, y, w, h } = region;
  const boxes = [];
  let top = y, restH = h;
  if (data.title) {
    const lb = drawLabel(g, String(data.title).toUpperCase(), x, y + 16);
    boxes.push(lb);
    top = y + 26; restH = h - 26;
  }
  const b = { x, y: top, w, h: restH };
  let inner;
  if (kind === 'barchart') {
    inner = drawBarChart(g, b, data.chart || { bars: [
      { label: '1x CEPAT', v: 0.25, color: PALETTE.sage },
      { label: '2x CEPAT', v: 1, color: PALETTE.terracotta },
    ], unverified: true }, p);
  } else if (kind === 'flow') {
    inner = drawFlow(g, b, data.nodes || [
      { title: 'Udara membelah', sub: 'di depan sayap' },
      { title: 'Tekanan berbeda', sub: 'atas rendah, bawah tinggi' },
      { title: 'Gaya angkat', sub: 'pesawat naik' },
    ], p);
  } else if (kind === 'timeline') {
    inner = drawTimeline(g, b, data.events || [
      { title: '1903', desc: 'Terbang pertama' },
      { title: '1970', desc: 'Era 747' },
      { title: 'Kini', desc: '400 ton melayang' },
    ], p);
  } else if (kind === 'steps') {
    inner = drawSteps(g, b.x, b.y, b.w, data.steps || [
      { num: '01', text: 'Sayap membelah udara' },
      { num: '02', text: 'Tekanan atas turun' },
      { num: '03', text: 'Gaya angkat menang' },
    ], p);
  } else if (kind === 'quote') {
    inner = drawQuoteCard(g, b.x, b.y, b.w, data.text || 'Sayap tidak mengangkat pesawat; perbedaan tekanan yang melakukannya.', p);
  } else if (kind === 'experiment') {
    inner = drawExperiment(g, b, data.experiment || {
      left: ['AIR TAWAR', 'TENGGELAM'], right: ['AIR GARAM', 'MENGAPUNG'],
    }, p);
  } else {
    inner = drawAirfoil(g, b, p);
  }
  boxes.push(inner);
  return maybeCheck(S, boxes);
}

// Satu adegan mini di dalam panel before/after.
function miniScene(g, kind, b, p, frame) {
  if (kind === 'gauge-low') return drawSpeedometer(g, b, 0.25, p);
  if (kind === 'gauge-high') return drawSpeedometer(g, b, 0.85, p);
  if (kind === 'bar-low' || kind === 'bar-high') {
    const v = kind === 'bar-high' ? 0.85 : 0.25;
    const bw = Math.min(90, b.w * 0.4);
    const bh = (b.h * 0.72) * v * clamp01(p * 1.2);
    const bx = b.x + (b.w - bw) / 2;
    const by = b.y + b.h * 0.80 - bh;
    g.save();
    g.fillStyle = kind === 'bar-high' ? PALETTE.terracotta : PALETTE.sage;
    rrect(g, bx, by, bw, Math.max(6, bh), 4); g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(b.x + 8, b.y + b.h * 0.80); g.lineTo(b.x + b.w - 8, b.y + b.h * 0.80); g.stroke();
    g.restore();
    return box('miniscene-bar', b.x, b.y, b.x + b.w, b.y + b.h);
  }
  if (kind === 'plane-air') {
    drawPlaneSide(g, b, p);
    if (p > 0.5) {
      quadPartial(g, b.x + 4, b.y + b.h * 0.30, b.x + b.w * 0.5, b.y + b.h * 0.12, b.x + b.w - 4, b.y + b.h * 0.30, clamp01((p - 0.5) * 2), PALETTE.sage, 2.5);
      arrow(g, b.x + b.w * 0.72, b.y + b.h * 0.55, b.x + b.w * 0.72, b.y + b.h * 0.30, PALETTE.terracotta, 3, 8);
    }
    return box('miniscene-plane-air', b.x, b.y, b.x + b.w, b.y + b.h);
  }
  // Default: pesawat di darat ('plane-ground' / 'plane' / lainnya).
  drawPlaneSide(g, b, p);
  if (p > 0.6) {
    g.save();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(b.x + 6, b.y + b.h * 0.86); g.lineTo(b.x + b.w - 6, b.y + b.h * 0.86); g.stroke();
    g.restore();
  }
  return box('miniscene-plane', b.x, b.y, b.x + b.w, b.y + b.h);
}

function beforeAfter(g, region, S, p) {
  const data = (S && S.data) || {};
  const before = data.before || { kind: 'plane-ground', label: 'SEBELUM' };
  const after = data.after || { kind: 'plane-air', label: 'SESUDAH' };
  const tLabel = data.transformLabel || 'LEPAS LANDAS';
  const frame = (S && S.frame) || 0;
  const { x, y, w, h } = region;
  const gap = 64;
  const pw = (w - gap) / 2;
  const left = { x, y, w: pw, h };
  const right = { x: x + pw + gap, y, w: pw, h };
  const boxes = [];
  const sceneH = h - 34;
  [[left, before, 0], [right, after, 2]].forEach(([pn, side, st]) => {
    const ap = stage(p, st, 3);
    if (ap <= 0) return;
    g.save(); g.globalAlpha = clamp01(ap);
    panel(g, pn.x, pn.y, pn.w, pn.h, 6);
    textCenter(g, String(side.label || '').toUpperCase(), pn.x + pn.w / 2, pn.y + 22, 14, 700, SANS, PALETTE.terracottaDark);
    miniScene(g, side.kind || 'plane', { x: pn.x + 10, y: pn.y + 30, w: pn.w - 20, h: sceneH }, ap, frame);
    g.restore();
  });
  boxes.push(box('before', left.x, left.y, left.x + left.w, left.y + left.h));
  boxes.push(box('after', right.x, right.y, right.x + right.w, right.y + right.h));
  const ax0 = left.x + left.w + 6, ax1 = right.x - 6;
  const ay = y + h * 0.42;
  const tA = stage(p, 1, 3);
  if (tA > 0) {
    const ex = ax0 + (ax1 - ax0) * tA;
    arrow(g, ax0, ay, ex, ay, PALETTE.terracotta, 4, 11);
    const labLines = wrapText(g, tLabel, gap + 8, 12, 700, SANS, 3);
    labLines.forEach((ln, i) => textCenter(g, ln, (ax0 + ax1) / 2, ay + 26 + i * 15, 12, 700, SANS, PALETTE.charcoal));
  }
  boxes.push(box('transform', left.x + left.w, y, right.x, y + h));
  return maybeCheck(S, boxes);
}

function interaction(g, region, S, p) {
  const data = (S && S.data) || {};
  const objectKind = data.object || 'plane';
  const expr = data.expression || 'penasaran';
  const frame = (S && S.frame) || 0;
  const { x, y, w, h } = region;
  const benihW = Math.min(w * 0.30, h * 0.8);
  const benihH = benihW / 0.8;
  const bx = x + 8, by = y + h - benihH - 8;
  const objBox = { x: x + w * 0.34, y: y + 8, w: w * 0.62, h: h - 52 };
  const boxes = [];
  // Garis pandang putus-putus dari Benih ke objek — tumbuh mengikuti p.
  const fromX = bx + benihW * 0.85, fromY = by + benihH * 0.35;
  const toX = objBox.x + 6, toY = objBox.y + objBox.h * 0.5;
  const t = clamp01(p);
  if (t > 0) {
    dashed(g, fromX, fromY, fromX + (toX - fromX) * t, fromY + (toY - fromY) * t, PALETTE.blueGrey, 2);
  }
  const bb = drawCharacter(g, BENIH.spec, {
    x: bx, y: by, w: benihW, h: benihH,
    pose: 'menunjuk', expression: expr, view: 'depan', pointDir: 'kanan',
    f: frame, progress: p,
  });
  boxes.push(bb);
  const ob = drawScaleObject(g, objectKind, objBox, p, frame);
  boxes.push(ob);
  if (data.objectLabel) {
    textCenter(g, String(data.objectLabel).toUpperCase(), objBox.x + objBox.w / 2, y + h - 14, 14, 700, SANS, PALETTE.charcoal);
    boxes.push(box('interaction-label', objBox.x, y + h - 30, objBox.x + objBox.w, y + h - 8));
  }
  return maybeCheck(S, boxes);
}

function metaphor(g, region, S, p) {
  const name = (S && S.metaphor) || (S && S.data && S.data.metaphor) || 'timbangan';
  if (name === 'pegas' || name === 'spring') return drawSpringMetaphor(g, region, S, p);
  if (name === 'balon' || name === 'balloon') return drawBalloonMetaphor(g, region, S, p);
  return drawScaleMetaphor(g, region, S, p); // 'timbangan'/'scale'/tak dikenal
}

function drawScaleMetaphor(g, region, S, p) {
  const data = (S && S.data) || {};
  const left = data.left || { label: 'GAYA ANGKAT', value: 400 };
  const right = data.right || { label: 'BERAT', value: 400 };
  const { x, y, w, h } = region;
  const cx = x + w / 2;
  const beamY = y + h * 0.40;
  const baseY = y + h - 46;
  const beamL = w * 0.78;
  const maxV = Math.max(Math.abs(left.value), Math.abs(right.value), 1);
  const tilt = -0.20 * M.easeOut(clamp01(p)) * clamp((left.value - right.value) / maxV, -1, 1);
  g.save();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx, beamY + 4); g.lineTo(cx, baseY); g.stroke();
  g.fillStyle = PALETTE.sage;
  g.beginPath(); g.moveTo(cx - 16, baseY); g.lineTo(cx + 16, baseY); g.lineTo(cx, beamY + 6); g.closePath(); g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  g.save();
  g.translate(cx, beamY); g.rotate(tilt);
  g.fillStyle = PALETTE.paper;
  g.fillRect(-beamL / 2, -5, beamL, 10);
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.strokeRect(-beamL / 2, -5, beamL, 10);
  g.restore();
  const ends = [
    { ex: cx - Math.cos(tilt) * beamL / 2, ey: beamY - Math.sin(tilt) * beamL / 2, side: left },
    { ex: cx + Math.cos(tilt) * beamL / 2, ey: beamY + Math.sin(tilt) * beamL / 2, side: right },
  ];
  ends.forEach(({ ex, ey, side }) => {
    const panY = ey + h * 0.16;
    g.save();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2;
    g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - 18, panY); g.moveTo(ex, ey); g.lineTo(ex + 18, panY); g.stroke();
    g.beginPath(); g.arc(ex, panY, 19, 0, Math.PI); g.closePath();
    g.fillStyle = PALETTE.paper; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    g.restore();
    textCenter(g, String(side.label).toUpperCase(), ex, baseY + 18, 13, 700, SANS, PALETTE.charcoal);
    textCenter(g, formatID(side.value), ex, baseY + 36, 13, 400, SANS, PALETTE.blueGrey);
  });
  g.restore();
  return maybeCheck(S, [box('metaphor-timbangan', x, y, x + w, y + h)]);
}

function drawSpringMetaphor(g, region, S, p) {
  const data = (S && S.data) || {};
  const frame = (S && S.frame) || 0;
  const label = data.label || 'BEBAN';
  const { x, y, w, h } = region;
  const cx = x + w / 2;
  const groundY = y + h - 30;
  const topY = y + 46;
  const breathe = 1 + 0.10 * Math.sin(frame * 0.06);
  const coilH = Math.max(0, (groundY - topY - 44) * breathe * clamp01(p));
  const platY = groundY - coilH;
  g.save();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + 10, groundY); g.lineTo(x + w - 10, groundY); g.stroke();
  if (coilH > 8) {
    g.strokeStyle = PALETTE.terracotta; g.lineWidth = 3.5; g.lineJoin = 'round';
    g.beginPath();
    const coils = 6;
    g.moveTo(cx - 20, groundY);
    for (let i = 0; i <= coils * 2; i++) {
      const yy = groundY - (coilH * i) / (coils * 2);
      const xx = cx + (i % 2 === 0 ? -20 : 20);
      g.lineTo(xx, yy);
    }
    g.stroke();
  }
  g.fillStyle = PALETTE.paper;
  g.fillRect(cx - 34, platY - 8, 68, 10);
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.strokeRect(cx - 34, platY - 8, 68, 10);
  g.fillStyle = PALETTE.sage;
  rrect(g, cx - 26, platY - 46, 52, 38, 4); g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  textCenter(g, String(label).toUpperCase(), cx, platY - 54, 13, 700, SANS, PALETTE.charcoal);
  g.restore();
  return maybeCheck(S, [box('metaphor-pegas', x, y, x + w, y + h)]);
}

function drawBalloonMetaphor(g, region, S, p) {
  const data = (S && S.data) || {};
  const frame = (S && S.frame) || 0;
  const label = data.label || 'HARAPAN';
  const { x, y, w, h } = region;
  const cx = x + w / 2;
  const rise = M.easeOut(clamp01(p));
  const bob = 3 * Math.sin(frame * 0.05);
  const by = y + h * 0.52 - rise * h * 0.18 + bob;
  const cargoY = y + h - 64;
  g.save();
  g.fillStyle = PALETTE.paper;
  for (let i = 0; i < 2; i++) {
    const cxx = x + frac(frame * 0.0012 + i * 0.45) * w;
    const cyy = y + h * (0.16 + i * 0.10);
    g.beginPath();
    g.ellipse(cxx, cyy, 26, 10, 0, 0, Math.PI * 2);
    g.ellipse(cxx + 16, cyy + 3, 18, 8, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  g.save();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx, by + 60);
  g.quadraticCurveTo(cx + 8, (by + cargoY) / 2, cx, cargoY);
  g.stroke();
  g.beginPath(); g.ellipse(cx, by, 44, 54, 0, 0, Math.PI * 2);
  g.fillStyle = PALETTE.terracotta; g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = PALETTE.paper;
  g.beginPath(); g.ellipse(cx - 16, by - 20, 9, 16, -0.4, 0, Math.PI * 2); g.fill();
  g.fillStyle = PALETTE.terracotta;
  g.beginPath(); g.moveTo(cx - 8, by + 52); g.lineTo(cx + 8, by + 52); g.lineTo(cx, by + 62); g.closePath(); g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  g.fillStyle = PALETTE.paper;
  rrect(g, cx - 34, cargoY, 68, 34, 4); g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  textCenter(g, String(label).toUpperCase(), cx, cargoY + 50, 13, 700, SANS, PALETTE.charcoal);
  g.restore();
  return maybeCheck(S, [box('metaphor-balon', x, y, x + w, y + h)]);
}

// =====================================================================
// VISUALIZER 7 — CutawayComposer
// =====================================================================

// 7. CutawayComposer — potongan/cutaway sistem: objek utuh (pesawat
//    tampak samping) + jendela potongan yang memperlihatkan bagian
//    dalamnya (penampang airfoil di kotak zoom), dihubungkan garis
//    putus-putus dari sayap ke panel zoom. S.data:
//      { zoomKind: 'airfoil' (default) | 'gauge',
//        zoomLabel: 'PENAMPANG SAYAP', value01: 0.8 (untuk gauge) }.
export function CutawayComposer(g, region, S, p) {
  const data = (S && S.data) || {};
  const zoomKind = data.zoomKind || 'airfoil';
  const zoomLabel = data.zoomLabel || 'PENAMPANG SAYAP';
  const { x, y, w, h } = region;
  const gap = 16;
  const objW = w * 0.56;
  const zoomW = w - objW - gap;
  const objBox = { x, y, w: objW, h };
  const zoomBox = { x: x + objW + gap, y, w: zoomW, h };
  const boxes = [];
  const tObj = stage(p, 0, 3);
  if (tObj > 0) {
    drawPlaneSide(g, { x: objBox.x, y: objBox.y + 8, w: objBox.w, h: objBox.h * 0.55 }, tObj);
    textCenter(g, 'PESAWAT - TAMPAK SAMPING', objBox.x + objBox.w / 2, objBox.y + objBox.h * 0.55 + 30, 13, 700, SANS, PALETTE.blueGrey);
  }
  const wingX = objBox.x + objBox.w * 0.42;
  const wingY = objBox.y + 8 + objBox.h * 0.55 * 0.55;
  const tLine = ramp(p, 0.33, 0.66);
  if (tLine > 0) {
    dashed(g, wingX, wingY,
      wingX + (zoomBox.x - wingX) * tLine,
      wingY + (zoomBox.y + 26 - wingY) * tLine, PALETTE.terracotta, 2);
  }
  const tZoom = M.back(stage(p, 2, 3));
  if (tZoom > 0) {
    g.save(); g.globalAlpha = clamp01(tZoom);
    panel(g, zoomBox.x, zoomBox.y, zoomBox.w, zoomBox.h, 6);
    textCenter(g, zoomLabel, zoomBox.x + zoomBox.w / 2, zoomBox.y + 22, 13, 700, SANS, PALETTE.terracottaDark);
    if (zoomKind === 'gauge') {
      drawSpeedometer(g, { x: zoomBox.x + 10, y: zoomBox.y + 30, w: zoomBox.w - 20, h: zoomBox.h - 40 }, data.value01 ?? 0.8, 1);
    } else {
      drawAirfoilMini(g, { x: zoomBox.x + 10, y: zoomBox.y + 30, w: zoomBox.w - 20, h: zoomBox.h - 44 }, 1, true);
    }
    g.restore();
  }
  boxes.push(box('cutaway-object', objBox.x, objBox.y, objBox.x + objBox.w, objBox.y + objBox.h));
  boxes.push(box('cutaway-zoom', zoomBox.x, zoomBox.y, zoomBox.x + zoomBox.w, zoomBox.y + zoomBox.h));
  return maybeCheck(S, boxes);
}

// =====================================================================
// KATALOG
// =====================================================================

export const VISUALIZERS = {
  ScaleComparison: 'Pembanding ukuran visual proporsional (mis. pesawat vs gajah vs Benih) + label ukuran + panel zoom untuk objek kecil.',
  ProcessVisualizer: 'Proses berurutan 3-4 langkah sebagai adegan: kartu muncul berurutan, dihubungkan panah alur, tiap langkah ikon + judul + sub.',
  FlowVisualizer: 'Aliran udara/air/energi sebagai adegan hidup: garis aliran + chevron penanda arah yang bergerak mengikuti frame.',
  TimelineVisualizer: 'Garis waktu 3-5 peristiwa yang terungkap berurutan; horizontal (label selang-seling) atau vertikal bila region tinggi.',
  MetricVisualizer: 'Metrik divisualkan: angka raksasa menghitung naik + satuan + label + strip pembanding visual (mis. gajah mini x N).',
  DiagramComposer: "Dispatcher mode S.mode: 'diagram' (diagram berlabel generik), 'before-after', 'interaction' (Benih menunjuk objek), 'metaphor' (timbangan/pegas/balon); mode tak dikenal fallback ke 'diagram'.",
  CutawayComposer: 'Cutaway sistem: objek utuh + jendela zoom yang memperlihatkan bagian dalam (penampang airfoil / gauge), dihubungkan garis putus-putus.',
  drawPlaneSide: 'Objek prosedural: pesawat utuh tampak samping (badan, sayap, ekor, jendela, mesin), gaya flat editorial.',
  drawElephant: 'Objek prosedural: gajah flat tampak samping (badan, telinga besar, belalai, kaki, ekor, gading).',
  drawSpeedometer: 'Objek prosedural: speedometer setengah lingkaran, jarum mengikuti value01 (0..1), angka persen di bawah.',
};
