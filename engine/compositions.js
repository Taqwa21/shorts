// engine/compositions.js — Visual Library: Scene Compositions (Fase 1-A).
//
// Composer BARU yang hidup berdampingan dengan composeShot() di
// engine/layout.js (yang TIDAK diubah). composeShot tetap satu-satunya
// composer lama ("kartu penuh"); file ini memecah template kartu itu
// menjadi 16 komposisi §2.3 master prompt — jawaban atas audit §2
// (satu template kartu dipakai 6/6 shot pilot → video monoton).
//
// CARA PAKAI (story.js / driver):
//   import { composeScene } from './compositions.js';
//   draw: (pen) => composeScene(pen, S2)
//   S.composition = 'fullscreen' | 'split' | 'closeup' | 'wide' |
//     'papercut' | 'floating' | 'kinetic' | 'environmental' |
//     'scale' | 'timeline' | 'before-after' | 'process' |
//     'interaction' | 'metaphor' | 'diagram' | 'cutaway' | 'card'.
//   S.composition 'card' atau kosong → delegasi ke composeShot
//   (backward compat, perilaku lama tidak berubah).
//
// KONTRAK DESAIN (mengikat — lihat layout.js / type.js):
//   - Ruang desain kartu 600x1000; konten berakhir di y 820 (BATAS KERAS);
//     zona subtitle y 833-956 dan footer y 960-1000 TIDAK BOLEH disentuh
//     konten apa pun, di komposisi mana pun.
//   - Warna lewat proxy tema P (themes.js) — BUKAN palette.js statis.
//     Nilai hex palet yang disetujui TIDAK berubah; desain Benih, palet,
//     dan font subtitle TIDAK diubah di file ini.
//   - Semua gambar deterministik per frame (fungsi murni dari
//     S.frame / S.progress) — tidak ada Math.random, tidak ada Date.now.
//   - Setiap komposisi mengembalikan { boxes, issues } dan menulis
//     window.__layout seperti composeShot (driver membacanya).
//   - Aturan boxes: `boxes` hanya berisi wilayah tingkat atas yang TIDAK
//     saling tumpang tindih; semua sub-elemen (label/teks/objek di dalam
//     panel atau adegan) masuk `inner` (divalidasi terpisah, seperti
//     contentPsikologi di layout.js). Latar full-bleed dan bayangan
//     BUKAN elemen layout (seperti cardSheet di layout.js).
//   - Bila S.cameo true, wilayah konten dipersempit ke lebar 384
//     (x 48-432) supaya tidak masuk zona cameo (x 444-578, y 656-811),
//     meniru preset bercameo pilot; Benih ditempatkan terpusat lewat
//     placeCameo() SETELAH adegan digambar.
//
// FIELD S PER KOMPOSISI (di luar field umum S: id, a, b, frame, progress,
// theme, title[], key, category, ep, motion, cameo, audio, steamPhase,
// wipeProgress, underlineProgress):
//   - fullscreen:  (tanpa field khusus) — judul kecil + key + ilustrasi
//     besar (drawPlaneSide) + airflow.
//   - split:       S.panels = [{ label, note, object }, { ... }] (atau
//     S.split = { left, right }); S.splitDir 'vertical' (default) |
//     'horizontal'; S.splitKind 'flow' | 'metric' (opsional — memakai
//     FlowVisualizer / MetricVisualizer untuk satu sisi).
//   - closeup:     S.object ('airfoil' default | 'coffee' | 'house' |
//     'experiment' | 'knot' | 'barchart' | 'timeline' | 'flow' | 'map' |
//     'money' | 'plane' | 'elephant' | 'speedometer' | 'benih' |
//     'cloud' | 'sun'); S.closeupLabel / S.caption.
//   - wide:        S.wideWord (kata raksasa, default kata aksen judul);
//     objek kecil default 'plane'.
//   - papercut:    S.caption (label adegan).
//   - floating:    S.floatItems = [{ object, cx, cy, w, h, phase, rot }]
//     (cx/cy fraksi wilayah konten 0..1).
//   - kinetic:     S.words = [...] (maks. 4); bila kosong, diturunkan
//     dari kata aksen + kata judul.
//   - environmental: S.environment 'runway' (default) | 'sea' | 'sky' |
//     'room' | 'field'; S.caption.
//   - scale / timeline / before-after / process / interaction / metaphor /
//     diagram / cutaway: DIDELEGASIKAN ke engine/visualizers.js —
//     seluruh isi S diteruskan apa adanya ke visualizer (S.events,
//     S.steps, S.items, S.data, ...); DiagramComposer menerima
//     mode lewat S.mode yang diisi dispatcher ('before-after' |
//     'interaction' | 'metaphor' | 'diagram').
//   - Objek prosedural dari visualizers.js memakai tanda tangan file itu
//     sendiri (BUKAN tanda tangan visualizer): drawPlaneSide /
//     drawElephant = (g, region, p); drawSpeedometer =
//     (g, region, value01, p) dengan value01 dari S.speedValue ?? p.
//     (Koreksi 28 Nov 2026: asumsi awal (g, region, S, p) untuk ketiganya
//     SALAH — file visualizers.js yang mendarat memakai tanda tangan di
//     atas; memanggil dengan S sebagai p membuat objek tidak tergambar.)
//
// DEPENDENSI YANG BELUM MENDARAT SAAT FILE INI DITULIS:
//   engine/visualizers.js dan engine/particles.js dibangun agen paralel
//   (kontrak antar-file §5.1 master prompt). Import di bawah ditulis
//   sesuai kontrak itu; verifikasi akhir menunggu kedua file mendarat
//   + smoke render integrasi.
import { P as PALETTE, setTheme } from './themes.js';
import {
  LAYOUT, CAMEO_DESIGN, drawHeader, drawTitle, drawTitleUnderline, drawKey,
  drawBody, drawFooter, drawLabel, drawChip, panel, validateLayout, rr,
  SERIF, SANS,
} from './type.js';
import {
  drawAirfoil, drawBarChart, drawTimeline, drawFlow, drawExperiment,
  drawCoffeeCup, drawHouse, drawMetaphorKnot, drawMapAbstract, drawMoneyFlow,
} from './diagram.js';
import { BENIH, drawCharacter, placeCameo } from './cast.js';
import { M, clamp } from './motion.js';
import { composeShot } from './layout.js';
import {
  ScaleComparison, ProcessVisualizer, FlowVisualizer, TimelineVisualizer,
  MetricVisualizer, DiagramComposer, CutawayComposer,
  drawPlaneSide, drawElephant, drawSpeedometer,
} from './visualizers.js';
import { airflow, dust, rays } from './particles.js';

const X0 = LAYOUT.marginX; // 48
const CW = LAYOUT.contentW; // 504
const CONTENT_Y0 = LAYOUT.content.y0; // 360
const CONTENT_Y1 = LAYOUT.content.y1; // 820 (BATAS KERAS konten)

// ---------- util ----------
// Seed deterministik dari id shot (untuk partikel) — tanpa Math.random.
function seedFrom(S) {
  const s = String(S.id || S.composition || 'scene');
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return (h % 97) + 1;
}
function normTitle(title) {
  const lines = (title && title.length ? title : [{ t: 'Gimana sih' }]);
  return lines.map((ln) => (typeof ln === 'string' ? { t: ln } : ln));
}
// Wilayah konten 360-820. Bila bercameo, dipersempit ke lebar 384
// (x 48-432) supaya tidak masuk zona cameo (x 444-578, y 656-811).
function contentRegion(S) {
  return S.cameo
    ? { x: X0, y: CONTENT_Y0, w: 384, h: CONTENT_Y1 - CONTENT_Y0 }
    : { x: X0, y: CONTENT_Y0, w: CW, h: CONTENT_Y1 - CONTENT_Y0 };
}

// ---------- konteks + shell ----------
// ctx: { g, p (progress 0..1), f (frame), titleLines, boxes, inner, wiping }
function sceneCtx(pen, S) {
  const g = pen.g || pen;
  return {
    g, p: clamp(S.progress ?? 0, 0, 1), f: S.frame ?? 0,
    titleLines: normTitle(S.title), boxes: [], inner: [], wiping: false,
  };
}
// Shell standar: header + judul + (underline) + kalimat kunci.
// Dipakai semua komposisi KECUALI 'fullscreen' (judul kecil, tanpa header).
function drawShell(ctx, S) {
  const { g, titleLines, boxes } = ctx;
  boxes.push(drawHeader(g, { category: S.category || 'SAINS', episode: S.ep || 1 }));
  const titleY = 140 + (3 - titleLines.length) * 31;
  const titleRes = drawTitle(g, titleLines, X0, titleY, CW);
  boxes.push(titleRes.box);
  if (S.motion?.emphasis === 'underline' && titleRes.accent) {
    drawTitleUnderline(g, titleRes.accent, S.underlineProgress ?? 1);
  }
  if (S.key) boxes.push(drawKey(g, S.key, X0, 300, CW).box);
  return titleRes;
}
function drawSceneFooter(ctx, S) {
  ctx.boxes.push(drawFooter(ctx.g, `GIMANA SIH?  •  EP. ${String(S.ep || 1).padStart(2, '0')}`));
}
// Penutup tiap komposisi: mirror composeShot — validate + window.__layout.
// Mengembalikan { boxes, issues, inner } seperti composeShot.
function finishScene(ctx, S, comp) {
  const { g, boxes, inner } = ctx;
  if (ctx.wiping) g.restore();
  const cameoBox = S.cameoBox || null;
  const check = validateLayout(boxes, S.cameo ? { reserveCameo: true } : {});
  const cameoCheck = cameoBox ? {
    insideZone: cameoBox.x0 >= CAMEO_DESIGN.x0 - 0.5 && cameoBox.y0 >= CAMEO_DESIGN.y0 - 0.5
      && cameoBox.x1 <= CAMEO_DESIGN.x1 + 0.5 && cameoBox.y1 <= CAMEO_DESIGN.y1 + 0.5,
    touchesSubtitle: cameoBox.y0 < LAYOUT.subtitle.y1 && cameoBox.y1 > LAYOUT.subtitle.y0,
    box: cameoBox,
  } : null;
  const innerCheck = inner.length ? validateLayout(inner) : { ok: true, issues: [] };
  window.__layout = {
    shot: S.id, composition: comp, preset: S.preset || null, theme: S.theme || 'alt1',
    motion: S.motion || null, audio: S.audio ? { totalFrames: S.audio.totalFrames, beats: S.audio.beats.length } : null,
    boxes, issues: check.issues, cameo: cameoCheck, inner: innerCheck,
  };
  if (check.issues.length) console.warn('[compositions] ' + S.id + ': ' + check.issues.join(' | '));
  if (cameoCheck && (!cameoCheck.insideZone || cameoCheck.touchesSubtitle)) {
    console.warn('[compositions] ' + S.id + ': cameo di luar zona / menyentuh subtitle: ' + JSON.stringify(cameoCheck.box));
  }
  if (innerCheck.issues.length) console.warn('[compositions-inner] ' + S.id + ': ' + innerCheck.issues.join(' | '));
  return { boxes, issues: check.issues, inner: innerCheck };
}

// ---------- gambar kecil prosedural (bukan dari diagram.js) ----------
// Awan flat: gumpalan kertas tanpa outline dalam (bayangan tipis di bawah).
function drawCloud(g, cx, cy, w, h) {
  g.save();
  g.fillStyle = PALETTE.paper;
  const bumps = [[-0.30, 0.10, 0.30], [0.02, -0.16, 0.38], [0.32, 0.10, 0.30]];
  for (const [fx, fy, fr] of bumps) {
    g.beginPath(); g.arc(cx + fx * w, cy + fy * h, fr * w, 0, Math.PI * 2); g.fill();
  }
  g.beginPath(); g.ellipse(cx, cy + h * 0.08, w * 0.5, h * 0.42, 0, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 0.08; g.fillStyle = PALETTE.charcoal;
  g.beginPath(); g.ellipse(cx, cy + h * 0.52, w * 0.42, h * 0.10, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  return { name: 'cloud', x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
}
// Matahari flat: lingkaran terracotta + 8 sinar pendek.
function drawSun(g, cx, cy, r) {
  g.save();
  g.strokeStyle = PALETTE.terracotta; g.lineWidth = 2.5; g.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6));
    g.lineTo(cx + Math.cos(a) * (r + 16), cy + Math.sin(a) * (r + 16));
    g.stroke();
  }
  g.fillStyle = PALETTE.terracotta;
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  g.restore();
  return { name: 'sun', x0: cx - r - 16, y0: cy - r - 16, x1: cx + r + 16, y1: cy + r + 16 };
}
// Satu lapis kertas: bayangan tipis via alpha (tanpa blur) di offset,
// lalu bentuk aslinya + outline. pathFn(g) membangun path (beginPath).
function paperLayer(g, pathFn, fill, dx = 7, dy = 9) {
  g.save();
  g.translate(dx, dy);
  g.globalAlpha = 0.10; g.fillStyle = PALETTE.charcoal;
  pathFn(g); g.fill();
  g.restore();
  g.save();
  g.fillStyle = fill;
  pathFn(g); g.fill();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  g.restore();
}
// Judul kecil fullscreen: serif tebal 34px (bukan 54px judul kartu),
// kata aksen terracotta. Mengembalikan box judul.
function drawSmallTitle(g, lines, x, y) {
  let maxW = 0;
  lines.forEach((ln, i) => {
    const yy = y + i * 42;
    let cx = x;
    const words = String(ln.t).split(' ');
    const accentWords = (ln.accent || '').toLowerCase().split(' ');
    words.forEach((w) => {
      const isAccent = accentWords.includes(w.toLowerCase());
      g.save();
      g.font = `700 34px ${SERIF}`;
      g.fillStyle = isAccent ? PALETTE.terracotta : PALETTE.charcoal;
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillText(w, cx, yy);
      cx += g.measureText(w + ' ').width;
      g.restore();
    });
    maxW = Math.max(maxW, cx - x);
  });
  return { name: 'title-small', x0: x, y0: y - 34, x1: x + maxW, y1: y + (lines.length - 1) * 42 + 4 };
}

// ---------- objek generik ----------
// name -> fungsi gambar diagram.js / cast.js / visualizers.js.
// Semua menerima region { x, y, w, h } dan mengembalikan box = region.
const OBJECT_LABELS = {
  airfoil: 'Penampang sayap: atas melengkung, bawah datar.',
  coffee: 'Uap naik — kafein mulai bekerja.',
  house: 'Rumah + router: sinyal menyebar ke semua perangkat.',
  experiment: 'Telur mengapung di air garam.',
  knot: 'Simpul pikiran yang kusut.',
  barchart: 'Dua kali lebih cepat, empat kali gaya angkat.',
  timeline: 'Perjalanan dari awal sampai akhir.',
  flow: 'Satu langkah mengalir ke langkah berikut.',
  map: 'Peta ilustrasi, bukan skala akurat.',
  money: 'Uang berputar: pembeli ke penjual, kembali lagi.',
  plane: 'Pesawat utuh dari samping.',
  elephant: 'Gajah dewasa: pembanding berat pesawat.',
  speedometer: 'Kecepatan lepas landas.',
  benih: 'Benih dari dekat.',
  cloud: 'Awan di langit.',
  sun: 'Matahari di atas.',
};
function drawObject(g, name, r, S, p, f) {
  switch (name) {
    case 'airfoil': return drawAirfoil(g, r, p);
    case 'coffee': return drawCoffeeCup(g, r, S.steamPhase ?? (f / 30), p);
    case 'house': return drawHouse(g, r, 3, p);
    case 'experiment': return drawExperiment(g, r, S.experiment || {
      left: ['AIR TAWAR', 'TENGGELAM'], right: ['AIR GARAM', 'MENGAPUNG'],
    }, p);
    case 'knot': return drawMetaphorKnot(g, r, p);
    case 'barchart': return drawBarChart(g, r, S.chart || {
      bars: [
        { label: '1x CEPAT', v: 0.25, color: PALETTE.sage },
        { label: '2x CEPAT', v: 1.0, color: PALETTE.terracotta },
      ], unverified: false, arrow: false,
    }, p);
    case 'timeline': return drawTimeline(g, r, S.events || [
      { title: 'Awal', desc: 'semuanya dimulai' },
      { title: 'Tengah', desc: 'hal berubah' },
      { title: 'Akhir', desc: 'hasilnya terlihat' },
    ], p);
    case 'flow': return drawFlow(g, r, S.steps || [
      { title: 'Mulai', sub: 'langkah pertama' },
      { title: 'Proses', sub: 'hal terjadi' },
      { title: 'Hasil', sub: 'akhir cerita' },
    ], p);
    case 'map': return drawMapAbstract(g, r, p);
    case 'money': return drawMoneyFlow(g, r, p);
    case 'plane': return drawPlaneSide(g, r, p);
    case 'elephant': return drawElephant(g, r, p);
    case 'speedometer': return drawSpeedometer(g, r, S.speedValue ?? p, p);
    case 'benih': return drawCharacter(g, BENIH.spec, {
      x: r.x, y: r.y, w: r.w, h: r.h, pose: 'melayang', expression: 'penasaran',
      view: 'depan', f, progress: p,
    });
    case 'cloud': {
      const b = drawCloud(g, r.x + r.w / 2, r.y + r.h / 2, r.w, r.h);
      return { name: 'object-cloud', x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 };
    }
    case 'sun': {
      const b = drawSun(g, r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) / 2 - 16);
      return { name: 'object-sun', x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 };
    }
    default: return drawAirfoil(g, r, p);
  }
}

// ============================================================
// 8 KOMPOSISI SENDIRI (Fase 1-A)
// ============================================================

// ---------- 'fullscreen': ilustrasi full-bleed ----------
// Latar mengisi seluruh 600x1000 (tanpa cardSheet/border), satu pesawat
// besar sebagai pusat, judul kecil di atas, tanpa kotak langkah/kutipan.
// Aliran udara (particles.airflow) memberi nyawa terus-menerus.
export function drawFullscreen(ctx, S) {
  const { g, p, f, titleLines, boxes, inner } = ctx;
  const region = contentRegion(S);
  // Judul kecil di atas (zona judul) + kalimat kunci.
  // Fase 1-E: key DIGESER dari y 300 ke 325 — awan 1 (cy 265,
  // bawah ~309) menutupi baris pertama key (smoke demo f0030
  // putaran 2). Jarak baru: awan->key 16 px, key->pesawat 55 px.
  boxes.push(drawSmallTitle(g, titleLines, X0, 112));
  if (S.key) boxes.push(drawKey(g, S.key, X0, 325, CW).box);
  // Langit: matahari + awan (seni latar, bukan box layout).
  // Fase 1-E: awan DIPINDAH dari y 210/150 — awan pertama menutupi
  // baris ke-3 judul kecil ("terbang?") dan awan kedua menyenggol
  // ekor "bisa" (smoke demo f0000/f0030). Posisi baru: awan 1 di bawah
  // judul (atas ~208, di atas key y 300) dan awan 2 di kanan atas
  // (kiri ~310, di luar jangkauan judul yang berakhir ~x 300).
  drawSun(g, 498, 168, 34);
  drawCloud(g, 130, 265, 130, 46);
  drawCloud(g, 370, 140, 100, 36);
  // Pesawat besar sebagai pusat (60-80% lebar konten).
  const pw = S.cameo ? 380 : 480;
  const planeRegion = { x: region.x + (region.w - pw) / 2, y: 430, w: pw, h: 260 };
  const planeBox = drawPlaneSide(g, planeRegion, p);
  planeBox.name = 'scene-plane';
  boxes.push(planeBox);
  // Aliran udara mengalir melewati pesawat (deterministik dari frame).
  airflow(g, { x: 0, y: 400, w: 600, h: 320 }, f, seedFrom(S));
  drawSceneFooter(ctx, S);
  return { boxes, inner };
}

// ---------- 'split': split-screen comparison ----------
// Dua panel berdampingan (kiri/kanan default, atau atas/bawah) dengan
// pembanding visual nyata + label masing-masing + garis pemisah.
export function drawSplit(ctx, S) {
  const { g, p, f, boxes, inner } = ctx;
  drawShell(ctx, S);
  const region = contentRegion(S);
  const dir = S.splitDir === 'horizontal' ? 'horizontal' : 'vertical';
  const panels = S.panels
    || (S.split ? [S.split.left, S.split.right] : null)
    || [
      { label: 'SEBELUM', note: S.key || 'Sebelum — kondisi awal.', object: 'airfoil' },
      { label: 'SESUDAH', note: 'Sesudah — kondisi berubah.', object: 'plane' },
    ];
  const defObj = dir === 'horizontal' ? ['plane', 'coffee'] : ['airfoil', 'plane'];
  const y = 372, ph = 436, gap = 12;
  const place = [];
  if (dir === 'vertical') {
    const pw = (region.w - gap) / 2;
    place.push({ x: region.x, y, w: pw, h: ph });
    place.push({ x: region.x + pw + gap, y, w: pw, h: ph });
  } else {
    const ph2 = 212;
    place.push({ x: region.x, y, w: region.w, h: ph2 });
    place.push({ x: region.x, y: y + ph2 + gap, w: region.w, h: ph2 });
  }
  place.forEach((pl, i) => {
    const item = panels[i] || {};
    const box = panel(g, pl.x, pl.y, pl.w, pl.h, 6);
    box.name = 'split-panel-' + (i === 0 ? 'a' : 'b');
    boxes.push(box);
    inner.push(drawChip(g, item.label || (i === 0 ? 'SEBELUM' : 'SESUDAH'), pl.x + 12, pl.y + 28));
    const obj = item.object || defObj[i];
    // S.splitKind opsional: satu sisi digambar visualizer khusus.
    if (i === 0 && S.splitKind === 'flow') {
      const sub = FlowVisualizer(g, { x: pl.x + 10, y: pl.y + 44, w: pl.w - 20, h: pl.h - 120 }, S, p) || [];
      inner.push(...sub);
    } else if (i === 1 && S.splitKind === 'metric') {
      const sub = MetricVisualizer(g, { x: pl.x + 10, y: pl.y + 44, w: pl.w - 20, h: pl.h - 120 }, S, p) || [];
      inner.push(...sub);
    } else if (dir === 'vertical') {
      inner.push(drawObject(g, obj, { x: pl.x + 10, y: pl.y + 52, w: pl.w - 20, h: 210 }, S, p, f));
      if (item.note) inner.push(drawBody(g, item.note, pl.x + 14, pl.y + 310, pl.w - 28, 3).box);
    } else {
      inner.push(drawObject(g, obj, { x: pl.x + 12, y: pl.y + 44, w: 170, h: 156 }, S, p, f));
      if (item.note) inner.push(drawBody(g, item.note, pl.x + 200, pl.y + 84, pl.w - 220, 3).box);
    }
  });
  // Garis pemisah (seni, bukan box): vertikal di tengah gap / horizontal.
  g.save();
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2.5; g.lineCap = 'round';
  g.beginPath();
  if (dir === 'vertical') {
    const mx = region.x + region.w / 2;
    g.moveTo(mx, y + 8); g.lineTo(mx, y + ph - 8);
  } else {
    const my = y + 212 + gap / 2;
    g.moveTo(region.x + 8, my); g.lineTo(region.x + region.w - 8, my);
  }
  g.stroke();
  g.restore();
  drawSceneFooter(ctx, S);
  return { boxes, inner };
}

// ---------- 'closeup': close-up object ----------
// Satu objek memenuhi ~79% area konten dengan detail diperbesar +
// 1 label penjelas singkat di bawahnya (bingkai tipis sebagai pembingkai).
export function drawCloseup(ctx, S) {
  const { g, p, f, boxes, inner } = ctx;
  drawShell(ctx, S);
  const region = contentRegion(S);
  const name = S.object || 'airfoil';
  const objRegion = { x: region.x + 10, y: 372, w: region.w - 20, h: 380 };
  const objBox = drawObject(g, name, objRegion, S, p, f);
  objBox.name = 'closeup-' + name;
  boxes.push(objBox);
  // Fase 1-E (demo): aliran udara opsional di atas objek close-up
  // (S.airflow true) — partikel di-clip ke y<833 oleh particles.js.
  if (S.airflow) airflow(g, objRegion, f, seedFrom(S));
  // Bingkai tipis di sekeliling objek (seni, bukan box).
  rr(g, objRegion.x - 6, objRegion.y - 6, objRegion.w + 12, objRegion.h + 12, 8);
  g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2; g.stroke();
  const label = S.closeupLabel || S.caption || OBJECT_LABELS[name] || 'Perhatikan detailnya.';
  inner.push(drawBody(g, label, region.x + 10, 782, region.w - 20, 2).box);
  drawSceneFooter(ctx, S);
  return { boxes, inner };
}

// ---------- 'wide': wide editorial ----------
// Banyak ruang kosong yang disengaja: judul sebagai elemen desain
// (satu kata raksasa di tengah kosong), objek kecil di lanskap bawah
// (cakrawala + pesawat kecil + Benih kecil menonton), sinar matahari.
export function drawWide(ctx, S) {
  const { g, p, f, boxes, inner } = ctx;
  drawShell(ctx, S);
  const region = contentRegion(S);
  boxes.push({ name: 'wide-scene', x0: region.x, y0: region.y, x1: region.x + region.w, y1: region.y + region.h });
  // Kata raksasa sebagai elemen desain (kata aksen judul / S.wideWord).
  const accent = (ctx.titleLines.find((ln) => ln.accent) || {}).accent;
  const word = S.wideWord || (accent ? accent.split(' ')[0] : null)
    || (ctx.titleLines[1] ? ctx.titleLines[1].t.split(' ')[0] : 'TERBANG');
  const shown = String(word).toUpperCase();
  let size = 92;
  g.save();
  g.font = `700 ${size}px ${SANS}`;
  while (size > 44 && g.measureText(shown).width > region.w - 16) {
    size -= 2;
    g.font = `700 ${size}px ${SANS}`;
  }
  const ww = g.measureText(shown).width;
  g.restore();
  const wordBox = {
    name: 'wide-word', x0: region.x + (region.w - ww) / 2, y0: region.y + 190 - size,
    x1: region.x + (region.w + ww) / 2, y1: region.y + 196,
  };
  inner.push(wordBox);
  g.save();
  g.font = `700 ${size}px ${SANS}`;
  g.fillStyle = PALETTE.terracotta;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillText(shown, region.x + region.w / 2, region.y + 190);
  g.restore();
  // Sinar matahari + matahari kecil (seni latar).
  rays(g, { x: region.x + region.w - 180, y: region.y, w: 180, h: 170 }, f, seedFrom(S));
  drawSun(g, region.x + region.w - 64, region.y + 56, 22);
  // Lanskap bawah: cakrawala + pesawat kecil + Benih kecil menonton.
  const horY = region.y + 340;
  g.save();
  g.strokeStyle = PALETTE.blueGrey; g.lineWidth = 2;
  g.beginPath(); g.moveTo(region.x, horY); g.lineTo(region.x + region.w, horY); g.stroke();
  g.restore();
  const planeBox = drawPlaneSide(g, { x: region.x + 40, y: region.y + 290, w: 150, h: 64 }, p);
  planeBox.name = 'wide-plane';
  inner.push(planeBox);
  if (!S.cameo) {
    const benihBox = drawCharacter(g, BENIH.spec, {
      x: region.x + region.w - 110, y: region.y + 300, w: 70, h: 96,
      pose: 'berdiri', expression: 'penasaran', view: 'depan', f, progress: p,
    });
    benihBox.name = 'wide-benih';
    inner.push(benihBox);
  }
  drawSceneFooter(ctx, S);
  return { boxes, inner };
}

// ---------- 'papercut': layered paper-cutout ----------
// 5 lapis kertas bertumpuk dengan offset & bayangan tipis (alpha,
// tanpa blur): alas sage, matahari kertas, dua gunung, strip depan,
// Benih cutout di atas strip.
export function drawPapercut(ctx, S) {
  const { g, p, f, boxes, inner } = ctx;
  drawShell(ctx, S);
  const region = contentRegion(S);
  const L = { x: region.x, y: 372, w: region.w, h: 436 };
  boxes.push({ name: 'papercut-scene', x0: L.x, y0: L.y, x1: L.x + L.w, y1: L.y + L.h });
  // Lapis 1 — alas sage.
  paperLayer(g, (gg) => rr(gg, L.x + 8, L.y + 8, L.w - 16, L.h - 16, 12), PALETTE.sage);
  // Lapis 2 — matahari kertas.
  paperLayer(g, (gg) => { gg.beginPath(); gg.arc(L.x + L.w - 92, L.y + 92, 52, 0, Math.PI * 2); }, PALETTE.paper, 6, 8);
  // Lapis 3 — dua gunung (terracotta besar + blueGrey kecil).
  paperLayer(g, (gg) => {
    gg.beginPath();
    gg.moveTo(L.x + 16, L.y + 340);
    gg.lineTo(L.x + L.w * 0.42, L.y + 170);
    gg.lineTo(L.x + L.w * 0.78, L.y + 340);
    gg.closePath();
  }, PALETTE.terracotta, 6, 8);
  paperLayer(g, (gg) => {
    gg.beginPath();
    gg.moveTo(L.x + L.w * 0.45, L.y + 340);
    gg.lineTo(L.x + L.w * 0.68, L.y + 210);
    gg.lineTo(L.x + L.w - 16, L.y + 340);
    gg.closePath();
  }, PALETTE.blueGrey, 6, 8);
  // Lapis 4 — strip depan (bukit kertas, sudut atas membulat).
  paperLayer(g, (gg) => rr(gg, L.x + 8, L.y + 330, L.w - 16, 106, 40), PALETTE.paper, 7, 9);
  // Lapis 5 — Benih cutout berdiri di atas strip.
  const benihBox = drawCharacter(g, BENIH.spec, {
    x: L.x + L.w * 0.60, y: L.y + 330 - 96, w: 70, h: 96,
    pose: 'berdiri', expression: 'senang', view: 'depan', f, progress: p,
  });
  benihBox.name = 'papercut-benih';
  inner.push(benihBox);
  inner.push(drawLabel(g, S.caption || 'DIPOTONG & DITUMPUK — LAPIS DEMI LAPIS', L.x + 24, L.y + 44));
  drawSceneFooter(ctx, S);
  return { boxes, inner };
}

// ---------- 'floating': floating object ----------
// 2-4 objek melayang dengan posisi/rotasi berbeda + bayangan lembut di
// bawahnya. Gerakan melayang deterministik dari S.frame (M.smooth/sin) —
// tanpa Math.random. Default: pesawat + awan + Benih melayang.
export function drawFloating(ctx, S) {
  const { g, p, f, boxes, inner } = ctx;
  drawShell(ctx, S);
  const region = contentRegion(S);
  boxes.push({ name: 'floating-scene', x0: region.x, y0: region.y, x1: region.x + region.w, y1: region.y + region.h });
  const items = S.floatItems || [
    { object: 'plane', cx: 0.30, cy: 0.30, w: 170, h: 90, phase: 0, rot: 0.05 },
    { object: 'cloud', cx: 0.72, cy: 0.24, w: 120, h: 60, phase: 2, rot: -0.04 },
    { object: 'benih', cx: 0.50, cy: 0.68, w: 110, h: 150, phase: 4, rot: 0.03 },
  ];
  items.slice(0, 4).forEach((it) => {
    const cxPx = region.x + it.cx * region.w;
    const cyPx = region.y + it.cy * region.h;
    const bobY = Math.sin((f + it.phase * 10) * 0.07) * 10;
    const rot = (it.rot || 0) + Math.sin((f + it.phase * 10) * 0.05) * 0.05;
    const x = cxPx - it.w / 2, y = cyPx - it.h / 2 + bobY;
    // Bayangan lembut di bawah (tetap di tempat, mengecil saat objek naik).
    g.save();
    g.globalAlpha = 0.08; g.fillStyle = PALETTE.charcoal;
    g.beginPath();
    g.ellipse(cxPx, region.y + it.cy * region.h + it.h / 2 + 18, it.w * 0.32 * (1 + bobY / 120), 6, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.save();
    g.translate(cxPx, cyPx + bobY);
    g.rotate(rot);
    g.translate(-cxPx, -(cyPx + bobY));
    const b = drawObject(g, it.object, { x, y, w: it.w, h: it.h }, S, p, f);
    g.restore();
    // Box objek masuk `inner` (di dalam scene box) — namanya dari hasil
    // drawObject supaya jejak asal objek tetap tercatat.
    inner.push({ name: 'float-' + b.name.replace('object-', '').replace('character-', '').replace('diagram-', ''), x0: x, y0: y, x1: x + it.w, y1: y + it.h });
  });
  drawSceneFooter(ctx, S);
  return { boxes, inner };
}

// ---------- 'kinetic': kinetic typography ----------
// Kata/angka besar beranimasi per kata mengikuti S.progress: muncul
// berurutan dengan M.back (overshoot) + M.anticip (ancang-ancang),
// skala/posisi berubah; teks pendukung minimal (hanya S.caption).
export function drawKinetic(ctx, S) {
  const { g, p, boxes, inner } = ctx;
  drawShell(ctx, S);
  const region = contentRegion(S);
  boxes.push({ name: 'kinetic-scene', x0: region.x, y0: region.y, x1: region.x + region.w, y1: region.y + region.h });
  let words = (S.words || []).slice(0, 4);
  if (!words.length) {
    const accented = ctx.titleLines.filter((ln) => ln.accent).map((ln) => ln.accent);
    const plain = ctx.titleLines.map((ln) => ln.t).join(' ').split(/\s+/).filter((w) => w.length > 1);
    words = [...new Set([...accented, ...plain])].slice(0, 3);
  }
  if (!words.length) words = ['GIMANA', 'SIH?'];
  const colors = [PALETTE.charcoal, PALETTE.terracotta, PALETTE.blueGrey];
  const n = words.length;
  const slotH = region.h / n;
  words.forEach((word, i) => {
    const shown = String(word).toUpperCase();
    const start = (i / n) * 0.6;
    const t = clamp((p - start) / 0.35, 0, 1);
    if (t <= 0) return; // kata belum muncul
    const sc = Math.max(0.001, M.back(t));
    const alpha = clamp(t * 2, 0, 1);
    const rise = (1 - M.anticip(t)) * 24;
    let size = 84;
    g.save();
    g.font = `700 ${size}px ${SANS}`;
    while (size > 36 && g.measureText(shown).width > region.w - 24) {
      size -= 2;
      g.font = `700 ${size}px ${SANS}`;
    }
    g.restore();
    const cx = region.x + region.w / 2;
    const cy = region.y + slotH * i + slotH / 2;
    g.save();
    g.translate(cx, cy + rise);
    g.scale(sc, sc);
    g.globalAlpha = alpha;
    g.font = `700 ${size}px ${SANS}`;
    g.fillStyle = colors[i % colors.length];
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(shown, 0, 0);
    g.restore();
  });
  if (S.caption) {
    g.save();
    g.font = `700 15px ${SANS}`;
    const w = g.measureText(S.caption).width;
    g.fillStyle = PALETTE.blueGrey;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText(S.caption, region.x + region.w / 2, region.y + region.h - 16);
    g.restore();
    inner.push({
      name: 'kinetic-caption',
      x0: region.x + (region.w - w) / 2, y0: region.y + region.h - 31,
      x1: region.x + (region.w + w) / 2, y1: region.y + region.h - 13,
    });
  }
  drawSceneFooter(ctx, S);
  return { boxes, inner };
}

// ---------- 'environmental': environmental storytelling ----------
// Lingkungan/lokasi sebagai latar bercerita yang digambar prosedural
// (BUKAN dot-grid datar) + 1-2 objek kecil di dalamnya + debu (particles).
export function drawEnvironmental(ctx, S) {
  const { g, p, f, boxes, inner } = ctx;
  drawShell(ctx, S);
  const region = contentRegion(S);
  boxes.push({ name: 'environment-scene', x0: region.x, y0: region.y, x1: region.x + region.w, y1: region.y + region.h });
  const env = S.environment || 'runway';
  const R = region;
  const band = (y, h, color) => { g.save(); g.fillStyle = color; g.fillRect(R.x, y, R.w, h); g.restore(); };
  if (env === 'sea') {
    band(R.y, 200, PALETTE.paper);
    drawSun(g, R.x + R.w - 70, R.y + 60, 30);
    drawCloud(g, R.x + 90, R.y + 70, 130, 48);
    band(R.y + 200, 260, PALETTE.blueGrey);
    g.save();
    g.strokeStyle = PALETTE.paper; g.lineWidth = 2.5; g.lineCap = 'round';
    [640, 700, 770].forEach((yy, i) => {
      g.beginPath();
      for (let k = 0; k <= 12; k++) {
        const xx = R.x + 20 + (k / 12) * (R.w - 40);
        const yv = yy + Math.sin(k * 1.2 + i * 2) * 6;
        if (k === 0) g.moveTo(xx, yv); else g.lineTo(xx, yv);
      }
      g.stroke();
    });
    g.restore();
    const pb = drawPlaneSide(g, { x: R.x + 60, y: R.y + 80, w: 170, h: 70 }, p);
    pb.name = 'env-plane'; inner.push(pb);
    inner.push(drawLabel(g, S.caption || 'LAUT LEPAS', R.x + 16, R.y + 24));
  } else if (env === 'sky') {
    band(R.y, R.h, PALETTE.paper);
    drawSun(g, R.x + R.w - 70, R.y + 60, 30);
    drawCloud(g, R.x + 80, R.y + 80, 140, 50);
    drawCloud(g, R.x + R.w - 120, R.y + 260, 120, 44);
    drawCloud(g, R.x + 110, R.y + 330, 100, 38);
    const pb = drawPlaneSide(g, { x: R.x + 120, y: R.y + 180, w: 220, h: 100 }, p);
    pb.name = 'env-plane'; inner.push(pb);
    rays(g, { x: R.x + R.w - 180, y: R.y, w: 180, h: 170 }, f, seedFrom(S));
    inner.push(drawLabel(g, S.caption || 'LANGIT', R.x + 16, R.y + 24));
  } else if (env === 'room') {
    band(R.y, 320, PALETTE.paper);
    band(R.y + 320, 140, PALETTE.sage);
    // Jendela + matahari di dalam jendela.
    const win = { x: R.x + 40, y: R.y + 40, w: 180, h: 160 };
    g.save();
    g.fillStyle = PALETTE.paper; g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2;
    rr(g, win.x, win.y, win.w, win.h, 6); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(win.x + win.w / 2, win.y); g.lineTo(win.x + win.w / 2, win.y + win.h); g.stroke();
    g.beginPath(); g.moveTo(win.x, win.y + win.h / 2); g.lineTo(win.x + win.w, win.y + win.h / 2); g.stroke();
    g.restore();
    drawSun(g, win.x + win.w - 44, win.y + 44, 20);
    inner.push({ name: 'env-window', x0: win.x, y0: win.y, x1: win.x + win.w, y1: win.y + win.h });
    // Meja + cangkir kopi di atasnya.
    g.save();
    g.fillStyle = PALETTE.paper; g.strokeStyle = PALETTE.charcoal; g.lineWidth = 2;
    g.fillRect(R.x + 230, R.y + 300, 220, 14);
    g.strokeRect(R.x + 230, R.y + 300, 220, 14);
    g.fillRect(R.x + 244, R.y + 314, 10, 60);
    g.fillRect(R.x + 426, R.y + 314, 10, 60);
    g.restore();
    const cb = drawCoffeeCup(g, { x: R.x + 280, y: R.y + 180, w: 120, h: 120 }, S.steamPhase ?? (f / 30), p);
    cb.name = 'env-coffee'; inner.push(cb);
    inner.push(drawLabel(g, S.caption || 'RUANGAN', R.x + 16, R.y + 24));
  } else if (env === 'field') {
    band(R.y, 280, PALETTE.paper);
    drawSun(g, R.x + R.w - 70, R.y + 60, 30);
    drawCloud(g, R.x + 90, R.y + 70, 130, 48);
    band(R.y + 280, 180, PALETTE.sage);
    g.save();
    g.fillStyle = PALETTE.terracotta;
    [[70, 40], [30, 24], [120, 60]].forEach(([fx, fy]) => {
      g.beginPath();
      g.moveTo(R.x + fx, R.y + 280 + fy);
      g.lineTo(R.x + fx + 70, R.y + 280 + fy - 60);
      g.lineTo(R.x + fx + 140, R.y + 280 + fy);
      g.closePath(); g.fill();
      g.strokeStyle = PALETTE.charcoal; g.lineWidth = 1.5; g.stroke();
    });
    g.restore();
    const bb = drawCharacter(g, BENIH.spec, {
      x: R.x + 60, y: R.y + 300, w: 90, h: 124,
      pose: 'berdiri', expression: 'senang', view: 'depan', f, progress: p,
    });
    bb.name = 'env-benih'; inner.push(bb);
    g.save();
    g.fillStyle = PALETTE.terracotta;
    [[300, 700], [360, 740], [420, 700], [180, 760]].forEach(([fx, fy]) => {
      g.beginPath(); g.arc(R.x + fx - 48, fy, 4, 0, Math.PI * 2); g.fill();
    });
    g.restore();
    inner.push(drawLabel(g, S.caption || 'LAPANGAN', R.x + 16, R.y + 24));
  } else {
    // 'runway' (default): langit + landasan pacu + pesawat + speedometer.
    band(R.y, 260, PALETTE.paper);
    drawSun(g, R.x + R.w - 70, R.y + 60, 30);
    drawCloud(g, R.x + 90, R.y + 70, 130, 48);
    band(R.y + 260, 200, PALETTE.sage);
    band(R.y + 330, 50, PALETTE.charcoal);
    g.save();
    g.setLineDash([14, 10]);
    g.strokeStyle = PALETTE.paper; g.lineWidth = 3;
    g.beginPath(); g.moveTo(R.x + 10, R.y + 355); g.lineTo(R.x + R.w - 10, R.y + 355); g.stroke();
    g.restore();
    const pb = drawPlaneSide(g, { x: R.x + 36, y: R.y + 250, w: 190, h: 80 }, p);
    pb.name = 'env-plane'; inner.push(pb);
    const sb = drawSpeedometer(g, { x: R.x + R.w - 132, y: R.y + 356, w: 120, h: 96 }, S.speedValue ?? p, p);
    sb.name = 'env-speedometer'; inner.push(sb);
    inner.push(drawLabel(g, S.caption || 'LANDASAN PACU', R.x + 16, R.y + 24));
  }
  dust(g, region, f, seedFrom(S));
  drawSceneFooter(ctx, S);
  return { boxes, inner };
}

// ============================================================
// KOMPOSISI DELEGASI → engine/visualizers.js (agen paralel)
// ============================================================
// Visualizer dipanggil sebagai fn(g, region, S, p) dengan region
// { x, y, w, h } satuan desain, mengembalikan array boxes (boleh []).
// Seluruh isi S diteruskan; DiagramComposer menerima mode lewat S.mode.
function drawDelegated(ctx, S, fn, mode) {
  drawShell(ctx, S);
  const region = contentRegion(S);
  const S2 = mode ? { ...S, mode } : S;
  const sub = fn(ctx.g, region, S2, ctx.p) || [];
  ctx.boxes.push(...sub);
  drawSceneFooter(ctx, S);
  return { boxes: ctx.boxes, inner: ctx.inner };
}

export const SCENE_DRAW = {
  fullscreen: drawFullscreen,
  split: drawSplit,
  closeup: drawCloseup,
  wide: drawWide,
  papercut: drawPapercut,
  floating: drawFloating,
  kinetic: drawKinetic,
  environmental: drawEnvironmental,
  scale: (ctx, S) => drawDelegated(ctx, S, ScaleComparison),
  timeline: (ctx, S) => drawDelegated(ctx, S, TimelineVisualizer),
  'before-after': (ctx, S) => drawDelegated(ctx, S, DiagramComposer, 'before-after'),
  process: (ctx, S) => drawDelegated(ctx, S, ProcessVisualizer),
  interaction: (ctx, S) => drawDelegated(ctx, S, DiagramComposer, 'interaction'),
  metaphor: (ctx, S) => drawDelegated(ctx, S, DiagramComposer, 'metaphor'),
  diagram: (ctx, S) => drawDelegated(ctx, S, DiagramComposer, 'diagram'),
  cutaway: (ctx, S) => drawDelegated(ctx, S, CutawayComposer),
};

// ---------- dispatcher ----------
// S.composition 'card' atau kosong → composeShot (backward compat).
// Nilai lain → komposisi baru. Mengembalikan { boxes, issues } dan
// menulis window.__layout seperti composeShot.
export function composeScene(pen, S) {
  const comp = S.composition || 'card';
  if (comp === 'card') return composeShot(pen, S);
  const fn = SCENE_DRAW[comp];
  if (!fn) throw new Error('[compositions] komposisi tidak dikenal: ' + comp);
  const g = pen.g || pen;
  setTheme(S.theme || 'alt1');
  // Wipe = REVEAL kiri -> kanan (mirror composeShot): clip selama
  // 6 frame pertama shot; latar full-bleed ikut ter-clip supaya area
  // yang belum ter-reveal menampilkan set, bukan kertas kosong.
  const wp = S.wipeProgress;
  const wiping = wp != null && wp < 1;
  if (wiping) { g.save(); g.beginPath(); g.rect(0, -10, 600 * wp, 1020); g.clip(); }
  const ctx = sceneCtx(pen, S);
  ctx.wiping = wiping;
  // Latar full-bleed kertas (tanpa cardSheet/border — pembeda utama
  // dari template kartu lama): seluruh 600x1000 adalah kertas.
  g.fillStyle = PALETTE.cream;
  g.fillRect(0, 0, 600, 1000);
  fn(ctx, S);
  // Cameo Benih terpusat (setelah adegan — Benih di atas adegan).
  if (S.cameo) {
    // Fase 1-E: cameo fade-in DIMAJUKAN dari (p-0.5)/0.25 ke
    // (p-0.2)/0.3 — Benih utuh dari p=0.5 (dulu p=0.75). Rumus lama
    // membuat Benih hantu (alpha ~0,16) di tengah shot pendek
    // (smoke demo f0090/f0307: Benih nyaris tak terlihat sampai
    // akhir shot). Pilot tidak memakai composeScene, jadi tidak
    // ada regresi ke jalur lama.
    const cp = clamp((ctx.p - 0.2) / 0.3, 0, 1);
    S.cameoBox = placeCameo(g, {
      character: BENIH, pose: S.cameoPose || 'berdiri',
      expression: S.cameoExpression || 'penasaran',
      pointDir: S.cameoPointDir || 'kiri', f: ctx.f, progress: cp,
      hop: !!S.cameoHop, hopFrame: (S.a ?? ctx.f) + 22,
      // Fase 1-E (demo): opsi animasi Benih per shot (nod/wave/react/
      // talkLevel/squash/swayAmp + frame awalnya) — semua opsional.
      ...(S.cameoOpts || {}),
    });
  }
  return finishScene(ctx, S, comp);
}

// ---------- registry ----------
// label: nama tampil; deskripsi: apa yang dilihat penonton;
// kapan: kapan Director memilih komposisi ini.
export const COMPOSITIONS = {
  card: {
    label: 'Kartu Editorial (legacy)',
    deskripsi: 'Template kartu penuh Tahap 3: header + judul + kalimat kunci + panel + footer. Dipakai hanya untuk backward compat.',
    kapan: 'Bila S.composition kosong / \'card\'; maksimal 2 shot per video (§5.3).',
  },
  fullscreen: {
    label: 'Full-screen illustration',
    deskripsi: 'Ilustrasi full-bleed tanpa kartu: latar mengisi seluruh frame, satu pesawat besar sebagai pusat, judul kecil di atas, aliran udara mengalir.',
    kapan: 'Hook / momen wow — saat satu gambar harus memenuhi layar (mis. pesawat 747 utuh pertama kali terlihat).',
  },
  split: {
    label: 'Split-screen comparison',
    deskripsi: 'Dua panel berdampingan (kiri/kanan atau atas/bawah) dengan pembanding visual nyata + label masing-masing + garis pemisah.',
    kapan: 'Membandingkan dua hal berdampingan (sebelum/sesudah, atas/bawah sayap, cepat/lambat).',
  },
  closeup: {
    label: 'Close-up object',
    deskripsi: 'Satu objek memenuhi ~79% area konten dengan detail diperbesar + 1 label penjelas singkat + bingkai tipis.',
    kapan: 'Menjelaskan satu detail penting (penampang sayap, cangkir kopi, gajah) — kamera push ke objek.',
  },
  wide: {
    label: 'Wide editorial',
    deskripsi: 'Komposisi lebar dengan ruang kosong disengaja: satu kata raksasa sebagai elemen desain, objek kecil di lanskap bawah (cakrawala + pesawat + Benih menonton).',
    kapan: 'Penutup / jeda napas — saat satu kata payoff harus bergema di ruang kosong.',
  },
  papercut: {
    label: 'Layered paper-cutout',
    deskripsi: 'Lima lapis kertas bertumpuk (alas, matahari, dua gunung, strip depan, Benih cutout) dengan offset & bayangan tipis alpha.',
    kapan: 'Adegan suasana / transisi lokasi — pemandangan yang terasa dibuat dari kertas.',
  },
  floating: {
    label: 'Floating object',
    deskripsi: '2-4 objek melayang (pesawat, awan, Benih) dengan posisi/rotasi berbeda + bayangan lembut di bawahnya; gerakan melayang mengikuti frame.',
    kapan: 'Momen ringan / ajaib — benda melayang, konsep "ringan" atau "mengambang".',
  },
  kinetic: {
    label: 'Kinetic typography',
    deskripsi: 'Kata/angka besar muncul berurutan mengikuti progress audio (M.back overshoot + M.anticip), warna bergantian, teks pendukung minimal.',
    kapan: 'Angka atau kata kunci yang harus menghantam (400 TON, 4x, MELAYANG) — saat kata itu sendiri adalah visualnya.',
  },
  environmental: {
    label: 'Environmental storytelling',
    deskripsi: 'Lingkungan prosedural sebagai latar bercerita — landasan pacu, laut, langit, ruangan, atau lapangan — + 1-2 objek kecil di dalamnya.',
    kapan: 'Menempatkan cerita di suatu tempat (lepas landas di landasan, kopi di ruangan) — latar yang bercerita, bukan dekorasi.',
  },
  scale: {
    label: 'Scale comparison',
    deskripsi: 'Pembanding ukuran visual yang sesungguhnya (pesawat vs gajah vs Benih) — didelegasikan ke ScaleComparison (visualizers.js).',
    kapan: 'Kuantitas yang harus DIRASAKAN ukurannya, bukan sekadar dibaca angkanya.',
  },
  timeline: {
    label: 'Timeline visualization',
    deskripsi: 'Urutan waktu sebagai adegan — didelegasikan ke TimelineVisualizer (visualizers.js).',
    kapan: 'Cerita yang bergerak lewat waktu (perjalanan, perubahan bertahap, urutan peristiwa).',
  },
  'before-after': {
    label: 'Before-and-after transformation',
    deskripsi: 'Transformasi sebelum/sesudah sebagai satu adegan — didelegasikan ke DiagramComposer mode \'before-after\' (visualizers.js).',
    kapan: 'Satu objek berubah keadaan (telur tenggelam → mengapung, lambat → cepat).',
  },
  process: {
    label: 'Sequential process visualization',
    deskripsi: 'Proses berurutan sebagai adegan — didelegasikan ke ProcessVisualizer (visualizers.js).',
    kapan: 'Langkah-langkah yang harus diikuti berurutan (tahapan, rantai sebab-akibat).',
  },
  interaction: {
    label: 'Character interaction',
    deskripsi: 'Interaksi karakter dengan objek/lingkungan — didelegasikan ke DiagramComposer mode \'interaction\' (visualizers.js).',
    kapan: 'Benih melakukan sesuatu pada objek (menunjuk, memegang, mencoba) — bukan cameo pasif.',
  },
  metaphor: {
    label: 'Visual metaphor',
    deskripsi: 'Metafora visual sebagai adegan — didelegasikan ke DiagramComposer mode \'metaphor\' (visualizers.js).',
    kapan: 'Konsep abstrak yang butuh kiasan visual (simpul pikiran, beban, timbangan).',
  },
  diagram: {
    label: 'Animated diagram',
    deskripsi: 'Diagram beranimasi mengikuti beat audio — didelegasikan ke DiagramComposer mode \'diagram\' (visualizers.js).',
    kapan: 'Menjelaskan mekanisme (aliran udara, tekanan, gaya) dengan diagram yang tergambar bertahap.',
  },
  cutaway: {
    label: 'Cross-section / cutaway',
    deskripsi: 'Potongan sistem yang memperlihatkan bagian dalam — didelegasikan ke CutawayComposer (visualizers.js).',
    kapan: 'Menunjukkan apa yang terjadi DI DALAM sesuatu (potongan rumah+router, potongan sayap).',
  },
};

// Nama 16 komposisi §2.3 master prompt, sesuai urutan di sana.
export function compositionNames() {
  return [
    'fullscreen', 'split', 'closeup', 'wide', 'papercut', 'floating',
    'kinetic', 'environmental', 'scale', 'timeline', 'before-after',
    'process', 'interaction', 'metaphor', 'diagram', 'cutaway',
  ];
}
