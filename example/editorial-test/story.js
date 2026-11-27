// Story uji Tahap 0 — jalur 'editorial' (Kertas Editorial).
// BUKAN video produksi: hanya 2 shot / 60 frame untuk membuktikan set
// editorial minimal + palet terpusat + motion.js bekerja di render.
// Shot 1: kartu judul. Shot 2: kartu diagram airfoil (penampang sayap).
// CATATAN IMPORT: path './motion.js' dan './palette.js' adalah path
// RUNTIME — setup.sh menyalin engine/*.js dan story.js berdampingan di
// web/, jadi di web/ story.js, motion.js, dan palette.js satu folder.
// Di repo, motion.js/palette.js ada di engine/.
import { M, ramp } from './motion.js';
import { PALETTE, EDITORIAL_LIGHTS } from './palette.js';

export const FPS = 30, TOTAL = 60;
export const WORLD = 'editorial';
export const SHOTS = [
  { id: 'judul', a: 0, b: 29, light: 'editorial' },
  { id: 'diagram', a: 30, b: 59, light: 'editorial' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
export const LIGHTS = { editorial: EDITORIAL_LIGHTS }; // EDITORIAL_LIGHTS adalah export terpisah di palette.js — BUKAN PALETTE.EDITORIAL_LIGHTS (itu undefined; bug ini sempat membuat fog/sat rusak: fog putih + frame grayscale)
export const lightFor = (S) => ({ ...LIGHTS[S.light] });

// Kamera: dolly masuk pelan (M.smooth + ramp dari motion.js), tanpa kick/flash.
export const camAt = (f) => {
  const S = shotAt(f);
  if (S.id === 'judul') {
    const t = M.smooth(ramp(f, 0, 29));
    return { pos: [0, 3.0, 10.0 - 0.5 * t], look: [0, 2.8, 0], fov: 40, roll: 0, flash: 0 };
  }
  const t = M.smooth(ramp(f, 30, 59));
  return { pos: [0, 3.0, 9.0 - 0.4 * t], look: [0, 2.7, 0], fov: 38, roll: 0, flash: 0 };
};
// DOF mati (cinf 0) — tampilan datar Alt 1, dan ini penghemat render terbesar.
export const dofAt = () => ({ focus: 9, cinf: 0 });
export const worldAt = () => ({});

// ---------- gambar kartu (ruang desain 600x1000, lihat Card di main.js) ----------
const rr = (g, x, y, w, h, r) => {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
};
const panel = (g) => {
  g.fillStyle = PALETTE.paper; g.strokeStyle = PALETTE.charcoal; g.lineWidth = 4;
  rr(g, 20, 20, 560, 960, 24); g.fill(); g.stroke();
};
const footer = (g) => {
  g.fillStyle = PALETTE.blueGrey; g.font = 'bold 22px "DejaVu Sans", sans-serif'; g.textAlign = 'left';
  g.fillText('GIMANA SIH?  •  EP. 01', 48, 940);
};
const arrowHead = (g, x, y, dir) => { // panah segitiga di ujung garis horizontal (dir=1 kanan)
  g.beginPath(); g.moveTo(x, y); g.lineTo(x - dir * 22, y - 10); g.lineTo(x - dir * 22, y + 10); g.closePath(); g.fill();
};

const drawJudul = (p) => {
  const g = p.g;
  panel(g);
  g.textAlign = 'left';
  g.fillStyle = PALETTE.terracottaDark; g.font = 'bold 28px "DejaVu Sans", sans-serif';
  g.fillText('SAINS  •  FISIKA', 48, 92);
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2;
  g.beginPath(); g.moveTo(48, 112); g.lineTo(552, 112); g.stroke();
  g.fillStyle = PALETTE.charcoal; g.font = 'bold 62px "DejaVu Serif", serif';
  g.fillText('Gimana sih', 48, 200);
  g.fillText('pesawat bisa', 48, 278);
  g.fillStyle = PALETTE.terracotta;
  g.fillText('terbang?', 48, 356);
  g.strokeStyle = PALETTE.terracotta; g.lineWidth = 5;
  g.beginPath(); g.moveTo(48, 380); g.lineTo(280, 380); g.stroke();
  g.fillStyle = PALETTE.charcoal; g.font = '26px "DejaVu Sans", sans-serif';
  g.fillText('Sayap tidak sekadar menahan', 48, 448);
  g.fillText('pesawat — ia menciptakan', 48, 488);
  g.fillText('perbedaan tekanan udara.', 48, 528);
  const steps = [['01', 'Sayap membelah udara'], ['02', 'Atas lebih cepat'], ['03', 'Pesawat terangkat']];
  steps.forEach(([n, t], i) => {
    const y = 600 + i * 100;
    g.fillStyle = i === 0 ? PALETTE.terracotta : i === 1 ? PALETTE.sage : PALETTE.blueGrey;
    g.beginPath(); g.arc(78, y, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.font = 'bold 26px "DejaVu Sans", sans-serif'; g.textAlign = 'center';
    g.fillText(n, 78, y + 9);
    g.fillStyle = PALETTE.charcoal; g.font = 'bold 28px "DejaVu Sans", sans-serif'; g.textAlign = 'left';
    g.fillText(t, 126, y + 10);
  });
  footer(g);
};

const drawDiagram = (p) => {
  const g = p.g;
  panel(g);
  g.textAlign = 'left';
  g.fillStyle = PALETTE.blueGrey; g.font = 'bold 26px "DejaVu Sans", sans-serif';
  g.fillText('DIAGRAM  —  PENAMPANG SAYAP', 48, 92);
  // chip label atas (lebar 470: teks 24px bold ~430px, jangan sampai mentok tepi)
  g.fillStyle = PALETTE.paper; g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 2;
  rr(g, 48, 128, 470, 48, 10); g.fill(); g.stroke();
  g.fillStyle = PALETTE.charcoal; g.font = 'bold 24px "DejaVu Sans", sans-serif';
  g.fillText('udara cepat = tekanan rendah', 64, 160);
  // aliran atas (solid sage) + panah
  g.strokeStyle = PALETTE.sage; g.lineWidth = 5; g.fillStyle = PALETTE.sage;
  g.beginPath(); g.moveTo(60, 300); g.quadraticCurveTo(300, 250, 520, 300); g.stroke();
  arrowHead(g, 540, 300, 1);
  // airfoil (sage isi, outline charcoal)
  g.beginPath(); g.moveTo(120, 480);
  g.quadraticCurveTo(300, 360, 480, 480); g.lineTo(120, 480); g.closePath();
  g.fillStyle = PALETTE.sage; g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 4; g.stroke();
  // tali busur (putus-putus)
  g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 3; g.setLineDash([12, 10]);
  g.beginPath(); g.moveTo(100, 480); g.lineTo(500, 480); g.stroke(); g.setLineDash([]);
  g.fillStyle = PALETTE.blueGrey; g.font = '24px "DejaVu Sans", sans-serif';
  g.fillText('tali busur', 100, 522);
  // aliran bawah (putus-putus blueGrey) + panah
  g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 5; g.fillStyle = PALETTE.blueGrey;
  g.setLineDash([14, 12]);
  g.beginPath(); g.moveTo(60, 620); g.quadraticCurveTo(300, 660, 520, 620); g.stroke(); g.setLineDash([]);
  arrowHead(g, 540, 620, 1);
  // chip label bawah (lebar 480: teks ~440px)
  g.fillStyle = PALETTE.blueGrey;
  rr(g, 48, 690, 480, 48, 10); g.fill();
  g.fillStyle = '#ffffff'; g.font = 'bold 24px "DejaVu Sans", sans-serif';
  g.fillText('udara lambat = tekanan tinggi', 64, 722);
  // panah gaya angkat (terracotta) + label — jauh dari garis aliran
  g.strokeStyle = PALETTE.terracotta; g.fillStyle = PALETTE.terracotta; g.lineWidth = 6;
  g.beginPath(); g.moveTo(540, 600); g.lineTo(540, 440); g.stroke();
  g.beginPath(); g.moveTo(540, 420); g.lineTo(526, 448); g.lineTo(554, 448); g.closePath(); g.fill();
  g.fillStyle = PALETTE.terracottaDark; g.font = 'bold 26px "DejaVu Sans", sans-serif';
  g.fillText('GAYA', 410, 545); g.fillText('ANGKAT', 410, 580);
  footer(g);
};

export const actorsAt = (f) => {
  const S = shotAt(f);
  const card = (key, draw) => ({ key, draw, x: 0, y: 0.6, z: 0, s: 2.2, blob: false, tint: '#ffffff' });
  return S.id === 'judul' ? [card('judul', drawJudul)] : [card('diagram', drawDiagram)];
};
export const fxAt = () => [];
