// engine/cast.js — sistem karakter fleksibel "Kertas Editorial" (Tahap 2-3).
//
// Sistem karakter ORISINAL Gimana Sih? — dibangun dari nol untuk kanal ini,
// BUKAN reskin soldier. Yang dipakai dari engine lama hanya pola teknis:
// painter Canvas2D deterministik (pola Pen/diagram.js), motion.js (idle,
// blinkAt, M.smooth/easeOut), dan kartu 600x1000 (type.js). TIDAK ADA
// painter/pose/kostum dari engine/roman.js di file ini.
// Tahap 3: soldier + roman.js dipisah sepenuhnya dari pipeline produksi
// (lihat main.js + example/soldier/) — file ini tidak pernah mengimpornya.
//
// Tahap 3 — warna: `PALETTE` di file ini adalah proxy tema (themes.js):
// outline, mata, mulut, dan warna permukaan mengikuti tema aktif
// (Alt 2: outline krim di atas slate). Warna IDENTITAS (badan Benih,
// kulit kepala, rambut) memakai ALT1 supaya maskot/karakter konsisten
// di semua tema.
//
// Fase 1-D — animation controller (audit §4/§5.1, master prompt §3.1):
// ekspresi baru 'bingung' + 'khawatir'; gerakan via opts drawCharacter:
// nod / wave / react / talkLevel / squash / swayAmp; controller murni
// benihAnim(f, opts) -> { bob, tilt, headTilt, blink, mouthOpen,
// squashX, squashY }. DESAIN VISUAL BENIH TIDAK BERUBAH — BENIH_COLORS,
// bentuk tetes, daun, mata, pipi semuanya tetap; yang ditambah hanya
// EKSPRESI & GERAKAN, semua deterministik per frame (tanpa random).
//
// Semua fungsi menggambar di ruang desain kartu 600x1000 (sama seperti
// diagram.js): menerima `g` (CanvasRenderingContext2D yang sudah
// ditransformasi Card) + bounds + progress, dan mengembalikan box
// { name, x0, y0, x1, y1 } untuk validateLayout. Semua animasi
// deterministik per frame (fungsi dari f, tanpa random).
//
// Nama kerja maskot: "Benih" (PROPOSAL_FINAL.md §5 — nama final BELUM
// dikunci pemilik). Bila nama final berubah, yang diganti hanya
// BENIH.name di bawah (satu tempat).
//
// Palet: hanya warna palette.js, KECUALI daun Benih #7A8B74 — warna itu
// bagian dari palet maskot di proposal §5.1 (badan #A8B5A0, daun #7A8B74,
// aksen #C58F70, perut #F5F1E8, outline #30383B) dan dipakai hanya
// sebagai warna isi objek (diizinkan §2.1). Outline karakter: charcoal
// 2-2,5 px desain (≈ 4-5 px layar), BUKAN outline plum #241726 lama.
// Proporsi Benih: tunas 0,5 • badan 2 unit • kaki 0,25 unit (§5.3).
import { PALETTE as ALT1, MASCOT_CAMEO } from './palette.js';
import { P as PALETTE } from './themes.js';
import { CARD, LAYOUT, panel, rr } from './type.js';
import { M, clamp, idle, blinkAt } from './motion.js';

// ---------- palet maskot Benih (proposal §5.1) ----------
// ALT1 (identitas tetap): badan/pipi/perut maskot TIDAK berubah per tema.
export const BENIH_COLORS = {
  body: ALT1.sage,        // #A8B5A0 — badan
  belly: ALT1.paper,      // #F5F1E8 — perut
  leaf: '#7A8B74',           // daun + batang tunas (palet maskot §5.1)
  accent: ALT1.terracotta, // #C58F70 — kuncup + pipi
  outline: ALT1.charcoal,  // #30383B — outline
};

// 1 unit dunia kartu = 2,25 m = 1000 px desain, jadi 1 unit dunia
// = 1000 / 2,25 ≈ 444 px desain (lihat main.js: CM = 2.25).
// idle() motion.js mengembalikan bob dalam unit dunia — dikali ini
// supaya napas karakter terbaca di ruang desain.
const WORLD_TO_DESIGN = 1000 / 2.25;

export const EXPRESSIONS = ['senang', 'penasaran', 'berpikir', 'terkejut', 'menjelaskan', 'sedih', 'bingung', 'khawatir'];
export const POSES = ['berdiri', 'menunjuk', 'melayang', 'mengintip'];
export const VIEWS = ['depan', 'samping', 'tiga-perempat'];

// ---------- factory ----------
// spec: {
//   kind: 'benih' | 'penanya' | 'ilmuwan' | 'pedagang' | string bebas,
//   name: nama tampil (untuk label/sheet),
//   body: 'tetes' | 'bulat' | 'oval',        // bentuk badan
//   bodyColor: warna badan (dari PALETTE),
//   belly: true/false, bellyColor,           // perut krem (Benih)
//   sprout: true/false,                      // tunas daun (Benih)
//   hair: 'none' | 'pendek' | 'topi',        // rambut / topi (manusia)
//   accessory: 'none' | 'kacamata',
//   prop: 'none' | 'buku' | 'koin',
//   seed: angka untuk fase animasi (beda karakter = beda fase),
// }
const DEFAULT_SPEC = {
  kind: 'penanya', name: 'Karakter',
  body: 'bulat', bodyColor: PALETTE.sage,
  belly: false, bellyColor: PALETTE.paper,
  sprout: false, hair: 'pendek', accessory: 'none', prop: 'none',
  seed: 1,
};
export function makeCharacter(spec) {
  const s = { ...DEFAULT_SPEC, ...spec };
  return {
    spec: s,
    draw(g, opts) { return drawCharacter(g, s, opts); },
    cameo(g, opts) { return placeCameo(g, { character: s, ...opts }); },
  };
}

// ---------- preset (semua dari factory yang sama) ----------
// Benih — maskot utama. Badan tetes sage, tunas daun, perut krem.
export const BENIH = makeCharacter({
  kind: 'benih', name: 'Benih',
  body: 'tetes', bodyColor: BENIH_COLORS.body,
  belly: true, bellyColor: BENIH_COLORS.belly,
  sprout: true, hair: 'none', accessory: 'none', prop: 'none',
  seed: 3,
});
// Penanya — karakter topik "yang bertanya": badan bulat sage, rambut pendek.
export const PENANYA = makeCharacter({
  kind: 'penanya', name: 'Penanya',
  body: 'bulat', bodyColor: ALT1.sage,
  belly: false, sprout: false, hair: 'pendek', accessory: 'none', prop: 'none',
  seed: 5,
});
// Ilmuwan — varian topik: badan oval biru-abu, kacamata, pembawa logika.
export const ILMUWAN = makeCharacter({
  kind: 'ilmuwan', name: 'Ilmuwan',
  body: 'oval', bodyColor: ALT1.blueGrey,
  belly: false, sprout: false, hair: 'pendek', accessory: 'kacamata', prop: 'none',
  seed: 8,
});
// Pedagang — varian topik: badan bulat terracotta, topi, pegang koin.
// (Dipakai character sheet; belum dipakai story uji.)
export const PEDAGANG = makeCharacter({
  kind: 'pedagang', name: 'Pedagang',
  body: 'bulat', bodyColor: ALT1.terracotta,
  belly: false, sprout: false, hair: 'topi', accessory: 'none', prop: 'koin',
  seed: 11,
});

// ---------- util gambar ----------
function ell(g, cx, cy, rx, ry, fill, stroke, lw) {
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 2; g.stroke(); }
}
// Anggota badan: garis tebal dengan rim charcoal (pola Pen.line).
function limb(g, x0, y0, x1, y1, color, w) {
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = w + 3;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.strokeStyle = color; g.lineWidth = w;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.restore();
}
// Bintang kilau 4 titik (untuk ekspresi terkejut / momen aha).
function sparkle(g, cx, cy, r, color) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.28;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath(); g.fill();
}

// ---------- bentuk badan ----------
// Benih: tetes — ujung atas meruncing lembut, bawah membulat.
function teardropPath(g, cx, topY, w, botY) {
  const r = w / 2;
  const midY = topY + (botY - topY) * 0.55;
  g.beginPath();
  g.moveTo(cx, topY);
  g.bezierCurveTo(cx + r * 0.95, topY + (botY - topY) * 0.28, cx + r, midY,
    cx + r * 0.92, midY + (botY - midY) * 0.45);
  g.bezierCurveTo(cx + r * 0.8, botY - r * 0.25, cx + r * 0.45, botY, cx, botY);
  g.bezierCurveTo(cx - r * 0.45, botY, cx - r * 0.8, botY - r * 0.25,
    cx - r * 0.92, midY + (botY - midY) * 0.45);
  g.bezierCurveTo(cx - r, midY, cx - r * 0.95, topY + (botY - topY) * 0.28, cx, topY);
  g.closePath();
}
// Benih PROFIL samping (Tahap 3) — tetes menghadap kanan: sisi depan
// (kanan) membulat penuh, sisi belakang (kiri) lebih datar, ujung atas
// condong ke depan. Bukan tampak depan yang dipersempit: bentuknya
// asimetris, wajah di tepi depan, satu kaki di depan yang lain.
function teardropProfilePath(g, cx, topY, w, botY) {
  const r = w / 2;
  const midY = topY + (botY - topY) * 0.55;
  g.beginPath();
  g.moveTo(cx + r * 0.18, topY);
  // Sisi depan (kanan): membulat keluar.
  g.bezierCurveTo(cx + r * 0.95, topY + (botY - topY) * 0.30, cx + r * 1.02, midY,
    cx + r * 0.92, midY + (botY - midY) * 0.45);
  g.bezierCurveTo(cx + r * 0.78, botY - r * 0.25, cx + r * 0.42, botY, cx + r * 0.05, botY);
  // Bawah ke sisi belakang.
  g.bezierCurveTo(cx - r * 0.35, botY, cx - r * 0.72, botY - r * 0.25,
    cx - r * 0.80, midY + (botY - midY) * 0.45);
  // Sisi belakang (kiri): lebih datar, naik ke ujung.
  g.bezierCurveTo(cx - r * 0.85, midY, cx - r * 0.55, topY + (botY - topY) * 0.28, cx + r * 0.18, topY);
  g.closePath();
}
// Manusia: bahu membulat, badan melebar sedikit ke bawah.
// Tahap 3: lebih ramping dan natural (bw 0.44 -> 0.37, sw 0.36 -> 0.31)
// — trapesium Tahap 2 terlalu lebar/kotak di render psikologi.
function bodyPath(g, cx, topY, w, botY) {
  const sw = w * 0.31, bw = w * 0.37;
  const midY = topY + (botY - topY) * 0.5;
  g.beginPath();
  g.moveTo(cx - sw, topY);
  g.quadraticCurveTo(cx - bw, midY, cx - bw, botY - 6);
  g.quadraticCurveTo(cx - bw, botY, cx - bw + 6, botY);
  g.lineTo(cx + bw - 6, botY);
  g.quadraticCurveTo(cx + bw, botY, cx + bw, botY - 6);
  g.quadraticCurveTo(cx + bw, midY, cx + sw, topY);
  g.quadraticCurveTo(cx, topY - 8, cx - sw, topY);
  g.closePath();
}

// ---------- wajah ----------
// face: { cx, cy, eyeDX, eyeR, mouthY, skin } — skin = warna kelopak
// (badan Benih / kertas untuk kepala manusia).
// Ekspresi dibedakan lewat MATA + MULUT + ALIS — bukan label.
// talkLevel (0..1, opsional): amplitudo VO — bila diberikan, mulut
// ekspresi 'menjelaskan' membuka-menutup mengikuti nilai ini; bila null,
// perilaku talk lama (oval penuh) tetap.
function drawFace(g, face, expr, blink, swayDeg, talkLevel) {
  const { cx, cy, eyeDX, eyeR, mouthY, skin } = face;
  const u = eyeR / 0.15; // satuan wajah (eyeR normal = 0.15u)
  // Profil (eyeDX 0): SATU mata saja — dua entri di posisi yang sama
  // akan menumpuk dan terlihat seperti satu mata yang aneh.
  const eyes = eyeDX === 0
    ? [{ x: cx, side: 0 }]
    : [{ x: cx - eyeDX, side: -1 }, { x: cx + eyeDX, side: 1 }];
  const open = blink >= 1 ? 0 : 1; // blink 1 = mata tertutup penuh
  for (const e of eyes) {
    const er = eyeR * (expr === 'terkejut' ? 1.3 : expr === 'penasaran' ? 1.15 : expr === 'khawatir' ? 1.1 : 1);
    if (expr === 'senang') {
      // Mata senang = busur tertutup (∩), tanpa bola mata.
      g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.2; g.lineCap = 'round';
      g.beginPath(); g.arc(e.x, cy + er * 0.2, er * 0.85, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      continue;
    }
    if (open === 0) {
      g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(e.x - er * 0.8, cy); g.lineTo(e.x + er * 0.8, cy); g.stroke();
      continue;
    }
    // Bola mata putih + outline. Berpikir: mata sedikit lebih tinggi
    // (terbuka lebar, bukan setengah tertutup — itu yang terbaca mengantuk).
    const erY = er * (expr === 'berpikir' ? 1.12 : 1);
    ell(g, e.x, cy, er, erY, '#FFFFFF', PALETTE.charcoal, 1.5);
    // Pupil — posisi dibedakan per ekspresi. Berpikir: pupil jelas
    // TERANGKAT ke atas (Tahap 3 — sebelumnya hanya naik 0,35 sehingga
    // mata terbaca sayu/mengantuk, apalagi di balik kacamata Ilmuwan).
    let px = e.x, py = cy;
    if (expr === 'berpikir') { px = e.x - eyeR * 0.15; py = cy - eyeR * 0.55; }
    if (expr === 'penasaran') { py = cy - eyeR * 0.25; }
    if (expr === 'sedih') { py = cy + eyeR * 0.25; }
    if (expr === 'bingung') { px = e.x + eyeR * 0.45; } // melirik ke samping
    const pr = eyeR * (expr === 'terkejut' ? 0.42 : 0.48);
    ell(g, px, py, pr, pr, PALETTE.charcoal, null);
    ell(g, px - pr * 0.3, py - pr * 0.35, pr * 0.28, pr * 0.28, '#FFFFFF', null);
    // Kelopak menutup sebagian (blink 0.5 = setengah).
    if (blink > 0) {
      g.save();
      g.beginPath(); g.arc(e.x, cy, er, 0, Math.PI * 2); g.clip();
      g.fillStyle = skin;
      g.fillRect(e.x - er, cy - er, er * 2, er * 2 * blink);
      g.restore();
      g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5;
      g.beginPath(); g.arc(e.x, cy, er, 0, Math.PI * 2); g.stroke();
    }
  }
  // Alis — per ekspresi (asimetris untuk penasaran/berpikir).
  // Profil (satu mata): hanya alis mata yang ada.
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.lineCap = 'round';
  const browY = cy - eyeR * 1.7;
  const brow = (e, lift, tilt) => {
    g.beginPath();
    g.moveTo(e.x - eyeR * 0.8, browY - lift + tilt);
    g.lineTo(e.x + eyeR * 0.8, browY - lift - tilt);
    g.stroke();
  };
  const brow2 = (e, lift, tilt) => { if (e) brow(e, lift, tilt); };
  if (expr === 'penasaran') { brow(eyes[0], eyeR * 0.55, 2); brow2(eyes[1], 0, 0); }
  else if (expr === 'berpikir') { brow(eyes[0], eyeR * 0.75, 2); brow2(eyes[1], eyeR * 0.35, -1); }
  else if (expr === 'terkejut') { brow(eyes[0], eyeR * 0.7, 0); brow2(eyes[1], eyeR * 0.7, 0); }
  else if (expr === 'sedih') { brow(eyes[0], -eyeR * 0.1, -2.5); brow2(eyes[1], -eyeR * 0.1, 2.5); }
  // Fase 1-D — bingung: alis asimetris (satu terangkat miring, satu turun).
  else if (expr === 'bingung') { brow(eyes[0], eyeR * 0.5, 2.5); brow2(eyes[1], -eyeR * 0.1, -2.5); }
  // Fase 1-D — khawatir: alis terangkat di tengah (ujung dalam naik),
  // kebalikan 'sedih' yang ujung dalamnya turun.
  else if (expr === 'khawatir') { brow(eyes[0], eyeR * 0.5, 2.5); brow2(eyes[1], eyeR * 0.5, -2.5); }
  else if (expr === 'menjelaskan') { brow(eyes[0], eyeR * 0.25, 0); brow2(eyes[1], eyeR * 0.25, 0); }
  // Mulut — per ekspresi.
  g.strokeStyle = PALETTE.charcoal; g.fillStyle = PALETTE.charcoal;
  if (expr === 'senang') {
    // Senyum lebar terbuka + lidah terracotta.
    g.beginPath();
    g.arc(cx, mouthY - eyeR * 0.3, eyeR * 0.95, 0.15 * Math.PI, 0.85 * Math.PI);
    g.closePath(); g.fill();
    g.fillStyle = PALETTE.terracotta;
    g.beginPath();
    g.arc(cx, mouthY + eyeR * 0.35, eyeR * 0.45, 0, Math.PI);
    g.closePath(); g.fill();
  } else if (expr === 'penasaran' || expr === 'terkejut') {
    // Mulut 'o' — terkejut lebih besar.
    const mr = eyeR * (expr === 'terkejut' ? 0.62 : 0.42);
    ell(g, cx, mouthY, mr * 0.8, mr, PALETTE.charcoal, null);
  } else if (expr === 'berpikir') {
    g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - eyeR * 0.5, mouthY); g.lineTo(cx + eyeR * 0.5, mouthY); g.stroke();
  } else if (expr === 'bingung') {
    // Fase 1-D — mulut kecil miring: ragu, belum memutuskan.
    // (Beda dari 'berpikir' yang garisnya lurus dan datar.)
    g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - eyeR * 0.45, mouthY + 2); g.lineTo(cx + eyeR * 0.45, mouthY - 2); g.stroke();
  } else if (expr === 'khawatir') {
    // Fase 1-D — mulut 'o' kecil cemas (lebih kecil dari 'penasaran').
    ell(g, cx, mouthY, eyeR * 0.3, eyeR * 0.36, PALETTE.charcoal, null);
  } else if (expr === 'menjelaskan') {
    // Mulut terbuka bicara (oval) + lidah. talkLevel (0..1, dari
    // amplitudo VO): mulut membuka-menutup mengikuti nilai ini —
    // 0 = hampir tertutup, 1 = oval penuh seperti perilaku lama.
    const open = talkLevel == null ? 1 : 0.25 + 0.75 * talkLevel;
    ell(g, cx, mouthY, eyeR * 0.55, eyeR * 0.7 * open, PALETTE.charcoal, null);
    ell(g, cx, mouthY + eyeR * 0.3 * open, eyeR * 0.3, eyeR * 0.28 * open, PALETTE.terracotta, null);
  } else if (expr === 'sedih') {
    g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.arc(cx, mouthY + eyeR * 0.7, eyeR * 0.7, Math.PI * 1.2, Math.PI * 1.8); g.stroke();
  } else {
    // Default: senyum kecil.
    g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.arc(cx, mouthY - eyeR * 0.4, eyeR * 0.7, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  }
  // Pipi (blush terracotta) — samar untuk sedih, kuat untuk senang.
  g.save();
  g.globalAlpha = expr === 'sedih' ? 0.3 : expr === 'senang' ? 0.85 : 0.55;
  g.fillStyle = PALETTE.terracotta;
  ell(g, cx - eyeDX * 1.65, mouthY - eyeR * 0.3, eyeR * 0.42, eyeR * 0.3, PALETTE.terracotta, null);
  ell(g, cx + eyeDX * 1.65, mouthY - eyeR * 0.3, eyeR * 0.42, eyeR * 0.3, PALETTE.terracotta, null);
  g.restore();
  // Kilau momen aha (terkejut): bintang kecil di sisi kepala.
  if (expr === 'terkejut') sparkle(g, cx + eyeDX * 2.1, cy - eyeR * 2.3, eyeR * 0.55, PALETTE.terracotta);
  return { cx, cy };
}

// ---------- tunas Benih ----------
// Batang + 2 daun + kuncup terracotta. Perbaikan dari character sheet v2:
// tunas JELAS bukan topi — batang tipis terlihat + daun miring ke luar.
// swayDeg: goyangan (idle headTilt + berpikir/sedih menunduk).
function drawSprout(g, cx, topY, u, swayDeg, droop) {
  const lean = (swayDeg || 0) * (Math.PI / 180);
  const drop = (droop || 0) * (Math.PI / 180);
  const a = lean + drop;
  const stemTopX = cx + Math.sin(a) * 0.42 * u;
  const stemTopY = topY - Math.cos(a) * 0.42 * u;
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = BENIH_COLORS.leaf; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(cx, topY + 2); g.lineTo(stemTopX, stemTopY); g.stroke();
  // Dua daun di ujung batang, miring ke luar (bukan satu topi).
  g.translate(stemTopX, stemTopY);
  g.rotate(a);
  g.fillStyle = BENIH_COLORS.leaf;
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.2;
  g.beginPath(); g.ellipse(-0.13 * u, -0.1 * u, 0.16 * u, 0.08 * u, -0.6, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(0.13 * u, -0.1 * u, 0.16 * u, 0.08 * u, 0.6, 0, Math.PI * 2); g.fill(); g.stroke();
  g.restore();
  // Kuncup terracotta di pangkal batang.
  ell(g, cx, topY - 1, 0.05 * u, 0.05 * u, PALETTE.terracotta, PALETTE.charcoal, 1);
}

// ---------- animation controller (Fase 1-D) ----------
// Anggukan: satu siklus 36 frame (~1,2 dtk @30fps), amplitudo ±0,08 rad.
// Negatif dulu (kepala menunduk) lalu kembali — dibaca sebagai angguk.
function nodAngleRad(f, f0 = 0) {
  const ph = (((f - f0) % 36) + 36) % 36 / 36;
  return -0.08 * Math.sin(ph * Math.PI * 2);
}
// Kurva reaksi (squash & stretch): rt 0..1 selama ~20 frame.
// 0..0,3 anticipation — mengecil (squash); 0,3..1 melenting pakai
// M.back (overshoot) lalu kembali ke 0. Nilai: -1 (squash penuh)
// sampai ~+0,2 (mengembang), 0 = netral.
function reactStretch(rt) {
  if (rt <= 0 || rt >= 1) return 0;
  if (rt < 0.3) return -M.smooth(rt / 0.3);
  const b = M.back((rt - 0.3) / 0.7) - 1; // -1 -> overshoot +0,1 -> 0
  return b < 0 ? b : b * 2.5; // perkuat fase mengembang
}
// Controller animasi murni Benih — fungsi deterministik dari frame f.
// opts: { seed, talkLevel (0..1), squash (0..1), react (bool),
//         reactFrame (f awal reaksi), nod (bool), nodFrame (f awal angguk) }
// Mengembalikan { bob, tilt, headTilt, blink, mouthOpen, squashX, squashY }:
// bob/tilt/headTilt dari idle() (headTilt sudah termasuk anggukan, derajat),
// blink dari blinkAt(), mouthOpen = talkLevel (0 bila tidak bicara),
// squashX/squashY = faktor skala gabungan squash + react (1 = netral).
// Tanpa opts baru, nilainya IDENTIK dengan idle/blink lama.
export function benihAnim(f, opts = {}) {
  const seed = opts.seed == null ? 1 : opts.seed;
  const id = idle(f, seed);
  const nodRad = opts.nod ? nodAngleRad(f, opts.nodFrame || 0) : 0;
  const talkLevel = opts.talkLevel == null ? null : clamp(opts.talkLevel, 0, 1);
  const squash = opts.squash == null ? 0 : clamp(opts.squash, 0, 1);
  const stretch = opts.react
    ? reactStretch(clamp((f - (opts.reactFrame || 0)) / 20, 0, 1))
    : 0;
  return {
    bob: id.bob,
    tilt: id.tilt,
    headTilt: id.headTilt + (nodRad * 180) / Math.PI,
    blink: blinkAt(f, seed),
    mouthOpen: talkLevel == null ? 0 : talkLevel,
    squashX: (1 + 0.18 * squash) * (1 - 0.12 * stretch),
    squashY: (1 - 0.15 * squash) * (1 + 0.18 * stretch),
  };
}

// ---------- gambar karakter ----------
// opts: { x, y, w, h, pose, expression, view, f, progress, flip,
//         pointDir ('kanan'|'kiri'), hop (bool), hopFrame (f awal lompat),
//         hopH (tinggi lompat, desain px),
//         // Fase 1-D (animation controller) — semua opsional:
//         nod (bool, +nodFrame f awal angguk), wave (bool, hanya pose
//         'berdiri': lengan kanan terangkat melambai),
//         react (bool, +reactFrame f awal reaksi: squash & stretch cepat),
//         talkLevel (0..1, amplitudo VO; hanya ekspresi 'menjelaskan'),
//         squash (0..1, squash & stretch umum, titik tumpu di kaki),
//         swayAmp (derajat goyangan tunas tambahan) }
// Mengembalikan box desain { name, x0, y0, x1, y1 }.
// TIDAK PERNAH menggambar di zona subtitle: bila bounds menyentuh zona
// subtitle, gambar di-clip di atas zona itu + console.warn (jaring pengaman;
// penempatan yang benar dijaga story.js + validateLayout).
// PENGECUALIAN: opts.allowSubtitleZone=true — HANYA untuk lembar referensi
// (character sheet, bukan frame video). Story video TIDAK BOLEH memakai ini.
export function drawCharacter(g, spec, o = {}) {
  const s = { ...DEFAULT_SPEC, ...spec };
  const x = o.x || 0, y = o.y || 0, w = o.w || 120, h = o.h || 150;
  const pose = o.pose || 'berdiri';
  const expr = o.expression || 'senang';
  const view = o.view || 'depan';
  const f = o.f || 0;
  const progress = o.progress == null ? 1 : o.progress;
  const flip = !!o.flip;
  const pointDir = o.pointDir || 'kanan';
  const name = 'character-' + s.kind;

  // Grid proporsi (proposal §5.3): tunas 0,5 • badan 2 • kaki 0,25.
  const u = h / 2.75;
  const cx = x + w / 2;
  const isBenih = s.kind === 'benih' || s.body === 'tetes';
  const topY = y + 0.5 * u;      // puncak badan
  const botY = y + 2.5 * u;      // bawah badan (kaki di bawahnya)
  const feetY = y + 2.5 * u;

  // --- animasi (deterministik, dari motion.js + benihAnim) ---
  // Tanpa opsi baru, benihAnim mengembalikan nilai idle/blink lama yang
  // identik — perilaku lama tidak berubah.
  const anim = benihAnim(f, {
    seed: s.seed,
    talkLevel: o.talkLevel,
    squash: o.squash,
    react: o.react,
    reactFrame: o.reactFrame,
    nod: o.nod,
    nodFrame: o.nodFrame,
  });
  const bobY = anim.bob * WORLD_TO_DESIGN * (pose === 'melayang' ? 2.5 : 1);
  const blink = anim.blink;
  // Miring halus (napas) + miring khas view 3/4 (badan sedikit memutar).
  // Nod Benih: badan = kepala, jadi anggukan diputar di transform utama.
  // (Manusia: nod diputar di kepala saja, di drawHumanBody.)
  const nodRad = o.nod ? nodAngleRad(f, o.nodFrame || 0) : 0;
  const tiltRad = anim.tilt * 0.008 + (view === 'tiga-perempat' ? 0.07 : 0) + (isBenih ? nodRad : 0);
  // Goyangan tunas/rambut: napas + swayAmp + secondary motion dari
  // squash/react — daun mengikuti gerakan tubuh.
  let swayDeg = anim.headTilt * 0.5
    + (o.swayAmp || 0) * Math.sin(f * 0.13 + s.seed * 2)
    + (anim.squashY - 1) * 30;
  // Melambai: ayunan tangan kanan (deterministik dari f).
  const waveSwingX = o.wave ? Math.sin(f * 0.45) * 0.12 * u : 0;
  const waveSwingY = o.wave ? Math.sin(f * 0.45 + 1.2) * 0.04 * u : 0;
  // Muncul bertahap (draw-on): skala masuk + alpha di kuartal pertama.
  const ap = clamp(progress * 4, 0, 1);
  const appearScale = 0.85 + 0.15 * M.back(ap);
  // Lompat kecil momen aha (hop): tiap 45 frame, naik-turun 12 frame.
  let hopY = 0;
  if (o.hop && f >= (o.hopFrame || 0)) {
    const cyc = (f - (o.hopFrame || 0)) % 45;
    const t = clamp(cyc / 12, 0, 1);
    if (t < 1) hopY = -(o.hopH || 10) * (t < 0.5 ? M.smooth(t * 2) : M.smooth((1 - t) * 2));
  }
  // Secondary motion: daun tertinggal/bergoyang saat melompat.
  if (hopY !== 0) swayDeg += -hopY * 0.3;

  const box = { name, x0: x, y0: y, x1: x + w, y1: y + h };
  // Jaring pengaman zona subtitle (lihat komentar fungsi).
  const hitsSubtitle = box.y0 < LAYOUT.subtitle.y1 && box.y1 > LAYOUT.subtitle.y0;
  g.save();
  if (hitsSubtitle && !o.allowSubtitleZone) {
    console.warn(`[cast] ${name}: bounds menyentuh zona subtitle — gambar di-clip`);
    g.beginPath(); g.rect(0, 0, 600, LAYOUT.subtitle.y0); g.clip();
  }
  g.save();
  g.globalAlpha = ap;
  // Transform: napas (bob) + miring halus + skala muncul, di pusat badan.
  g.translate(cx, (topY + botY) / 2 + bobY + hopY);
  g.rotate(tiltRad);
  g.scale(appearScale * (flip ? -1 : 1), appearScale);
  g.translate(-cx, -(topY + botY) / 2);
  // Squash & stretch (o.squash / o.react): skala di sekitar titik tumpu
  // bawah (kaki), bukan pusat badan — badan memendek/melebar dari bawah.
  if (anim.squashX !== 1 || anim.squashY !== 1) {
    g.translate(cx, feetY);
    g.scale(anim.squashX, anim.squashY);
    g.translate(-cx, -feetY);
  }
  // Pose mengintip: karakter TIDAK digeser — tepi kertas (digambar setelah
  // karakter, di bawah) menutupi badan di bawah dagu, jadi hanya kepala +
  // tunas yang mengintip di atas tepi. Lengan disembunyikan di pose ini
  // (yang terlihat hanya dua tangan mencengkeram tepi).

  const bodyCtx = {
    cx, topY, botY, feetY, w, u, pose, expr, blink, swayDeg, view, pointDir,
    talkLevel: o.talkLevel == null ? null : clamp(o.talkLevel, 0, 1),
    nodAngle: isBenih ? 0 : nodRad, // Benih: nod sudah di transform utama
    wave: !!o.wave, waveSwingX, waveSwingY,
  };
  if (isBenih) drawBenihBody(g, s, bodyCtx);
  else drawHumanBody(g, s, bodyCtx);

  g.restore(); // transform karakter
  // Tepi kertas pose mengintip (digambar SETELAH karakter, tanpa transform
  // napas supaya tepinya stabil). Tepi di 0.60h: tepat di bawah dagu
  // (mulut di ~0.55h), jadi kepala + tunas tetap terlihat di atasnya.
  // Tepi memudar bersama karakter (alpha = ap) — tanpa ini, di awal shot
  // terlihat kotak kosong sebelum Benih muncul.
  if (pose === 'mengintip' && ap > 0) {
    g.save();
    g.globalAlpha = ap;
    const edgeY = y + h * 0.60;
    rr(g, x - 4, edgeY, w + 8, h - (edgeY - y) + 6, 6);
    g.fillStyle = PALETTE.paper; g.fill();
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
    // Dua tangan kecil mencengkeram tepi.
    ell(g, cx - w * 0.22, edgeY + 2, 5, 4, s.bodyColor, PALETTE.charcoal, 1.5);
    ell(g, cx + w * 0.22, edgeY + 2, 5, 4, s.bodyColor, PALETTE.charcoal, 1.5);
    g.restore(); // alpha tepi
  }
  g.restore(); // clip pengaman subtitle
  return box;
}

// ---------- badan Benih ----------
function drawBenihBody(g, s, c) {
  const { cx, topY, botY, feetY, w, u, pose, expr, blink, swayDeg, view, pointDir } = c;
  const bodyW = view === 'samping' ? w * 0.92 : w;
  // Bayangan lembut saat melayang.
  if (pose === 'melayang') {
    g.save(); g.globalAlpha = 0.08; g.fillStyle = PALETTE.charcoal;
    g.beginPath(); g.ellipse(cx, feetY + 0.22 * u, w * 0.32, 0.06 * u, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // Kaki (dua elips charcoal) — melayang: kaki terangkat ke bawah badan.
  const feetLift = pose === 'melayang' ? 0.14 * u : 0;
  if (view !== 'samping') {
    ell(g, cx - w * 0.2, feetY + 0.1 * u - feetLift, 0.11 * u, 0.06 * u, PALETTE.charcoal, null);
    ell(g, cx + w * 0.2, feetY + 0.1 * u - feetLift, 0.11 * u, 0.06 * u, PALETTE.charcoal, null);
  } else {
    ell(g, cx - w * 0.05, feetY + 0.1 * u - feetLift, 0.12 * u, 0.06 * u, PALETTE.charcoal, null);
    ell(g, cx + w * 0.18, feetY + 0.06 * u - feetLift, 0.1 * u, 0.05 * u, PALETTE.charcoal, null);
  }
  // Badan tetes — profil samping memakai bentuk asimetris (Tahap 3),
  // bukan tampak depan yang dipersempit.
  if (view === 'samping') teardropProfilePath(g, cx, topY, bodyW, botY);
  else teardropPath(g, cx, topY, bodyW, botY);
  g.fillStyle = s.bodyColor; g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.5; g.stroke();
  // Perut krem — profil: geser ke depan mengikuti badan.
  if (s.belly) ell(g, cx + (view === 'samping' ? w * 0.08 : 0), botY - 0.55 * u, w * 0.3, 0.38 * u, s.bellyColor, PALETTE.charcoal, 1.5);
  // Tunas (menunduk bila sedih/berpikir). Profil: tunas condong ke depan
  // (arah hadap) dari ujung atas yang juga condong.
  const droop = expr === 'sedih' ? 38 : expr === 'berpikir' ? 14 : expr === 'khawatir' ? 10 : 0;
  if (view === 'samping') drawSprout(g, cx + w * 0.10, topY, u, swayDeg + 14, droop);
  else drawSprout(g, cx, topY, u, swayDeg, droop);
  // Lengan — per pose. Mengintip: lengan disembunyikan (hanya tangan
  // di tepi yang digambar setelah karakter).
  const armY = topY + 1.0 * u;
  const armLen = 0.42 * u;
  if (pose === 'menunjuk') {
    const dir = pointDir === 'kiri' ? -1 : 1;
    // Lengan menunjuk diagonal ke ATAS (ke arah diagram), bukan horizontal.
    limb(g, cx + dir * bodyW * 0.42, armY, cx + dir * (bodyW * 0.42 + armLen * 1.5), armY - 0.55 * u, s.bodyColor, 5);
    ell(g, cx + dir * (bodyW * 0.42 + armLen * 1.5), armY - 0.55 * u, 4.5, 4.5, s.bodyColor, PALETTE.charcoal, 1.5);
    limb(g, cx - dir * bodyW * 0.42, armY, cx - dir * (bodyW * 0.42 + armLen * 0.6), armY + armLen * 0.7, s.bodyColor, 5);
  } else if (pose === 'melayang') {
    limb(g, cx - bodyW * 0.42, armY, cx - bodyW * 0.42 - armLen * 0.9, armY - armLen * 0.8, s.bodyColor, 5);
    limb(g, cx + bodyW * 0.42, armY, cx + bodyW * 0.42 + armLen * 0.9, armY - armLen * 0.8, s.bodyColor, 5);
  } else if (pose === 'mengintip') {
    // Lengan disembunyikan — hanya tangan di tepi (digambar drawCharacter).
  } else if (view === 'samping') {
    if (c.wave) {
      // Melambai (Fase 1-D): satu lengan terangkat + berayun.
      const wx = cx + bodyW * 0.3 + armLen * 0.7 + c.waveSwingX;
      const wy = armY - 0.9 * u + c.waveSwingY;
      limb(g, cx + bodyW * 0.3, armY, wx, wy, s.bodyColor, 5);
      ell(g, wx, wy, 4.5, 4.5, s.bodyColor, PALETTE.charcoal, 1.5);
    } else {
      limb(g, cx + bodyW * 0.3, armY, cx + bodyW * 0.3 + armLen * 0.7, armY + armLen * 0.55, s.bodyColor, 5);
    }
  } else if (c.wave) {
    // Melambai (Fase 1-D): lengan kiri biasa, lengan kanan terangkat
    // dan berayun mengikuti c.waveSwingX/Y (dari f). Hanya pose berdiri.
    limb(g, cx - bodyW * 0.44, armY, cx - bodyW * 0.44 - armLen * 0.55, armY + armLen * 0.75, s.bodyColor, 5);
    const wx = cx + bodyW * 0.44 + c.waveSwingX;
    const wy = armY - 1.05 * u + c.waveSwingY;
    limb(g, cx + bodyW * 0.44, armY, wx, wy, s.bodyColor, 5);
    ell(g, wx, wy, 4.5, 4.5, s.bodyColor, PALETTE.charcoal, 1.5);
  } else {
    limb(g, cx - bodyW * 0.44, armY, cx - bodyW * 0.44 - armLen * 0.55, armY + armLen * 0.75, s.bodyColor, 5);
    limb(g, cx + bodyW * 0.44, armY, cx + bodyW * 0.44 + armLen * 0.55, armY + armLen * 0.75, s.bodyColor, 5);
  }
  // Wajah — posisi berbeda per view.
  if (view === 'samping') {
    // Profil (Tahap 3): SATU mata besar di sisi depan + hidung menonjol
    // di tepi badan + mulut dekat tepi — jelas bukan tampak depan.
    // (Tahap 2 mengklaim profil tapi sheet yang dirender masih tampak
    // depan: badan simetris + dua mata + dua lengan. Kali ini bentuk
    // badan, tunas, lengan, dan kaki ikut berubah — lihat di atas.)
    drawFace(g, {
      cx: cx + bodyW * 0.20, cy: topY + 0.62 * u,
      eyeDX: 0, eyeR: 0.19 * u, mouthY: topY + 1.05 * u, skin: s.bodyColor,
    }, expr, blink, swayDeg, c.talkLevel);
    // Hidung: tonjolan kecil di tepi depan badan (di-clip supaya garisnya
    // tidak masuk ke dalam badan).
    g.save();
    g.beginPath(); g.rect(cx + bodyW * 0.38, topY + 0.55 * u, bodyW * 0.4, 0.55 * u); g.clip();
    ell(g, cx + bodyW * 0.44, topY + 0.82 * u, 0.07 * u, 0.06 * u, s.bodyColor, PALETTE.charcoal, 1.5);
    g.restore();
  } else {
    const shift = view === 'tiga-perempat' ? bodyW * 0.06 : 0;
    drawFace(g, {
      cx: cx + shift, cy: topY + 0.62 * u,
      eyeDX: 0.27 * u, eyeR: 0.15 * u, mouthY: topY + 1.02 * u, skin: s.bodyColor,
    }, expr, blink, swayDeg, c.talkLevel);
  }
}

// ---------- badan manusia (penanya / ilmuwan / pedagang) ----------
function drawHumanBody(g, s, c) {
  const { cx, topY, botY, feetY, w, u, pose, expr, blink, swayDeg, view, pointDir } = c;
  // Kepala: lingkaran kertas + rambut/topi. Badan: bahu membulat.
  const headR = 0.44 * u;
  const headCY = topY + 0.18 * u;
  const shoulderY = headCY + headR * 0.95;
  const bodyBotY = botY;
  const bodyW = s.body === 'oval' ? w * 0.86 : w;
  // Bayangan lembut saat melayang.
  if (pose === 'melayang') {
    g.save(); g.globalAlpha = 0.08; g.fillStyle = PALETTE.charcoal;
    g.beginPath(); g.ellipse(cx, feetY + 0.22 * u, w * 0.32, 0.06 * u, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // Kaki.
  const feetLift = pose === 'melayang' ? 0.14 * u : 0;
  if (view !== 'samping') {
    ell(g, cx - w * 0.18, feetY + 0.1 * u - feetLift, 0.11 * u, 0.06 * u, PALETTE.charcoal, null);
    ell(g, cx + w * 0.18, feetY + 0.1 * u - feetLift, 0.11 * u, 0.06 * u, PALETTE.charcoal, null);
  } else {
    ell(g, cx, feetY + 0.1 * u - feetLift, 0.12 * u, 0.06 * u, PALETTE.charcoal, null);
  }
  // Badan.
  bodyPath(g, cx, shoulderY, bodyW, bodyBotY);
  g.fillStyle = s.bodyColor; g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.2; g.stroke();
  // Lengan — per pose (bahu di sisi badan). Titik tempel 0.34 (Tahap 3:
  // badan dipersempit — 0.42 lama membuat lengan melayang di luar badan).
  const armY = shoulderY + 0.35 * u;
  const armLen = 0.45 * u;
  const armColor = s.bodyColor;
  const handAt = (hx, hy) => ell(g, hx, hy, 4.5, 4.5, ALT1.paper, PALETTE.charcoal, 1.5);
  // Tahap 3 — ekspresi berpikir: tangan kanan ditekuk ke dagu (isyarat
  // "sedang berpikir" yang terbaca, bukan mengantuk). Hanya pose berdiri,
  // tampak depan/3-4 — lengan kanan biasa diganti tangan-di-dagu.
  const chinHand = expr === 'berpikir' && pose === 'berdiri' && view !== 'samping';
  if (pose === 'menunjuk') {
    const dir = pointDir === 'kiri' ? -1 : 1;
    // Lengan menunjuk diagonal ke ATAS (ke arah diagram), bukan horizontal.
    limb(g, cx + dir * bodyW * 0.34, armY, cx + dir * (bodyW * 0.34 + armLen * 1.5), armY - 0.5 * u, armColor, 5);
    handAt(cx + dir * (bodyW * 0.34 + armLen * 1.5), armY - 0.5 * u);
    limb(g, cx - dir * bodyW * 0.34, armY, cx - dir * (bodyW * 0.34 + armLen * 0.5), armY + armLen * 0.7, armColor, 5);
  } else if (pose === 'melayang') {
    limb(g, cx - bodyW * 0.34, armY, cx - bodyW * 0.34 - armLen * 0.9, armY - armLen * 0.8, armColor, 5);
    limb(g, cx + bodyW * 0.34, armY, cx + bodyW * 0.34 + armLen * 0.9, armY - armLen * 0.8, armColor, 5);
  } else if (pose === 'mengintip') {
    // Lengan disembunyikan — hanya tangan di tepi (digambar drawCharacter).
  } else if (view === 'samping') {
    if (c.wave) {
      // Melambai (Fase 1-D): satu lengan terangkat + berayun.
      const wx = cx + bodyW * 0.3 + armLen * 0.6 + c.waveSwingX;
      const wy = armY - 0.9 * u + c.waveSwingY;
      limb(g, cx + bodyW * 0.3, armY, wx, wy, armColor, 5);
      handAt(wx, wy);
    } else {
      limb(g, cx + bodyW * 0.3, armY, cx + bodyW * 0.3 + armLen * 0.6, armY + armLen * 0.55, armColor, 5);
    }
  } else if (c.wave && !chinHand) {
    // Melambai (Fase 1-D): lengan kiri biasa, lengan kanan terangkat
    // dan berayun. Hanya pose berdiri (bukan saat tangan-di-dagu).
    limb(g, cx - bodyW * 0.34, armY, cx - bodyW * 0.34 - armLen * 0.5, armY + armLen * 0.75, armColor, 5);
    const wx = cx + bodyW * 0.34 + armLen * 0.5 + c.waveSwingX;
    const wy = armY - 1.0 * u + c.waveSwingY;
    limb(g, cx + bodyW * 0.34, armY, wx, wy, armColor, 5);
    handAt(wx, wy);
  } else {
    limb(g, cx - bodyW * 0.34, armY, cx - bodyW * 0.34 - armLen * 0.5, armY + armLen * 0.75, armColor, 5);
    if (!chinHand) limb(g, cx + bodyW * 0.34, armY, cx + bodyW * 0.34 + armLen * 0.5, armY + armLen * 0.75, armColor, 5);
  }
  if (chinHand) {
    const elbowX = cx + bodyW * 0.52, elbowY = armY + 0.35 * u;
    const chinX = cx + headR * 0.35, chinY = headCY + headR * 0.55;
    limb(g, cx + bodyW * 0.34, armY, elbowX, elbowY, armColor, 5);
    limb(g, elbowX, elbowY, chinX, chinY, armColor, 5);
    handAt(chinX, chinY);
  }
  // Prop di tangan bawah (hanya pose berdiri/menunjuk).
  if (s.prop !== 'none' && (pose === 'berdiri' || pose === 'menunjuk')) {
    const px = cx - bodyW * 0.34 - armLen * 0.5, py = armY + armLen * 0.75;
    if (s.prop === 'buku') {
      rr(g, px - 9, py - 13, 18, 26, 2);
      g.fillStyle = ALT1.paper; g.fill();
      g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = PALETTE.terracotta; g.fillRect(px + 5, py - 13, 3, 10);
    } else if (s.prop === 'koin') {
      ell(g, px, py - 6, 9, 9, PALETTE.terracotta, PALETTE.charcoal, 1.5);
      ell(g, px, py - 6, 4.5, 4.5, null, PALETTE.charcoal, 1);
    }
  }
  // Kepala + rambut/topi. Kulit kepala = ALT1.paper (identitas, tidak
  // berubah per tema); rambut = ALT1.charcoal (di Alt 2, rambut krim di
  // atas kepala krim akan hilang — jadi rambut tetap gelap).
  // Angguk (Fase 1-D): kepala saja yang berputar di sekitar pusatnya
  // (badan Benih = kepala, jadi nod Benih diputar di transform utama
  // drawCharacter; di sini hanya manusia).
  g.save();
  if (c.nodAngle) {
    g.translate(cx, headCY); g.rotate(c.nodAngle); g.translate(-cx, -headCY);
  }
  ell(g, cx, headCY, headR, headR, ALT1.paper, PALETTE.charcoal, 2.2);
  if (s.hair === 'pendek') {
    // Profil: rambut menyapu ke belakang (kiri) — bukan topi simetris.
    const a0 = view === 'samping' ? Math.PI * 0.85 : Math.PI * 1.02;
    const a1 = Math.PI * 1.98;
    g.fillStyle = ALT1.charcoal;
    g.beginPath(); g.arc(cx, headCY - 0.06 * u, headR, a0, a1); g.closePath(); g.fill();
  } else if (s.hair === 'topi') {
    // Topi datar: kubah + pinggir.
    g.fillStyle = ALT1.charcoal;
    g.beginPath(); g.arc(cx, headCY - 0.1 * u, headR * 0.95, Math.PI, 0); g.closePath(); g.fill();
    g.fillStyle = PALETTE.terracotta;
    g.fillRect(cx - headR, headCY - 0.18 * u, headR * 2, 3);
    g.fillStyle = ALT1.charcoal;
    g.beginPath(); g.ellipse(cx + headR * 0.7, headCY - 0.05 * u, headR * 0.5, 0.08 * u, 0, 0, Math.PI * 2); g.fill();
  }
  // Wajah di kepala.
  if (view === 'samping') {
    drawFace(g, {
      cx: cx + headR * 0.18, cy: headCY,
      eyeDX: 0, eyeR: 0.16 * u, mouthY: headCY + 0.38 * u, skin: ALT1.paper,
    }, expr, blink, swayDeg, c.talkLevel);
    // Hidung profil: tonjolan kecil di tepi kanan kepala.
    g.save();
    g.beginPath(); g.rect(cx + headR * 0.7, headCY - 0.3 * u, headR * 0.6, 0.7 * u); g.clip();
    ell(g, cx + headR * 0.92, headCY + 0.1 * u, 0.09 * u, 0.08 * u, ALT1.paper, PALETTE.charcoal, 1.5);
    g.restore();
  } else {
    const shift = view === 'tiga-perempat' ? headR * 0.12 : 0;
    drawFace(g, {
      cx: cx + shift, cy: headCY,
      eyeDX: 0.19 * u, eyeR: 0.13 * u, mouthY: headCY + 0.36 * u, skin: ALT1.paper,
    }, expr, blink, swayDeg, c.talkLevel);
  }
  // Kacamata (di atas wajah).
  if (s.accessory === 'kacamata') {
    const gy = headCY, gx = 0.19 * u, gr = 0.17 * u;
    g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5;
    g.beginPath(); g.arc(cx - gx, gy, gr, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(cx + gx, gy, gr, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(cx - gx + gr * 0.9, gy - 2); g.lineTo(cx + gx - gr * 0.9, gy - 2); g.stroke();
    g.beginPath(); g.moveTo(cx - gx - gr, gy); g.lineTo(cx - headR * 0.95, gy - 2); g.stroke();
    g.beginPath(); g.moveTo(cx + gx + gr, gy); g.lineTo(cx + headR * 0.95, gy - 2); g.stroke();
  }
  g.restore(); // putaran kepala (nod)
}

// ---------- balon pikiran ----------
// Panel kertas membulat + 3 lingkaran ekor ke arah `tail`
// ('kiri' | 'tengah' | 'kanan'). Isi digambar pemanggil via `content`
// (fungsi yang menerima inner bounds) — balon sendiri tidak berisi teks.
export function drawThoughtBubble(g, b, p, content, tail) {
  const { x, y, w, h } = b;
  if (p < 0.3) return { name: 'thought-bubble', x0: x, y0: y, x1: x + w, y1: y + h, inner: null };
  panel(g, x, y, w, h, 10);
  const tailX = tail === 'kiri' ? x + w * 0.2 : tail === 'kanan' ? x + w * 0.8 : x + w * 0.5;
  [[0, 0, 7], [1, 10, 5.5], [2, 20, 4]].forEach(([i, dy, r]) => {
    if (p < 0.3 + i * 0.15) return;
    ell(g, tailX + (i % 2 ? 6 : -6), y + h + 4 + dy, r, r, PALETTE.paper, PALETTE.charcoal, 1.5);
  });
  const inner = { x: x + 12, y: y + 10, w: w - 24, h: h - 20 };
  if (content) content(g, inner, p);
  return { name: 'thought-bubble', x0: x, y0: y, x1: x + w, y1: y + h + 34, inner };
}

// ---------- cameo Benih ----------
// Menempatkan karakter di zona MASCOT_CAMEO (palette.js) — pojok
// kanan-bawah area konten, maks ~15% tinggi frame, di atas zona subtitle.
// Mengembalikan box desain (untuk validateLayout). Zona TIDAK PERNAH
// menyentuh subtitle (dijaga: bila zona melewati batas subtitle, tinggi
// dipangkas + console.warn). Box yang dikembalikan SELALU di dalam zona.
export function placeCameo(g, o = {}) {
  const character = o.character || BENIH;
  const z = o.zone || MASCOT_CAMEO.zone; // piksel layar
  const dx0 = z.x0 / CARD.pxPerUnit;
  const dy0 = (z.y0 - CARD.topMarginPx) / CARD.pxPerUnit;
  const dx1 = z.x1 / CARD.pxPerUnit;
  let dy1 = (z.y1 - CARD.topMarginPx) / CARD.pxPerUnit;
  if (dy1 > LAYOUT.subtitle.y0 - 4) {
    console.warn('[cast] placeCameo: zona melewati batas subtitle — dipangkas');
    dy1 = LAYOUT.subtitle.y0 - 4;
  }
  const bh = dy1 - dy0;
  const bw = bh * 0.72;
  const bx = (dx0 + dx1) / 2 - bw / 2;
  const box = drawCharacter(g, character.spec, {
    x: bx, y: dy0, w: bw, h: bh,
    pose: o.pose || 'berdiri',
    expression: o.expression || 'penasaran',
    view: o.view || 'depan',
    f: o.f || 0,
    progress: o.progress == null ? 1 : o.progress,
    flip: !!o.flip,
    pointDir: o.pointDir || 'kanan',
    hop: !!o.hop,
    hopFrame: o.hopFrame || 0,
    hopH: o.hopH || 10,
    // Fase 1-E (demo): teruskan opsi animasi Fase 1-D ke drawCharacter.
    // Semua opsional; bila tidak diisi, nilainya sama dengan default
    // drawCharacter (perilaku lama tidak berubah).
    nod: !!o.nod,
    nodFrame: o.nodFrame || 0,
    wave: !!o.wave,
    react: !!o.react,
    reactFrame: o.reactFrame || 0,
    talkLevel: o.talkLevel,
    squash: o.squash,
    swayAmp: o.swayAmp,
  });
  box.name = o.name || 'cameo-benih';
  return box;
}
