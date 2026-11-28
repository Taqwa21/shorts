// heroes3d.js — builder objek hero raksasa per beat video 1.
//
// Setiap builder mengembalikan { group, ticks } — ticks = daftar fungsi
// (lf, f) yang dipanggil ambient3d tiap frame (f = frame GLOBAL, supaya
// cue visual angka memakai timestamp kata dari phrases-final.json —
// lihat story.js CUES). Semua properti memakai MeshToonMaterial +
// gradientMap (toon low-poly), kecuali teks on-screen (CanvasTexture +
// MeshBasicMaterial, userData.ndSkip = true supaya pass ink tidak
// meng-outline sudut transparan pill teks).
//
// Teks on-screen HANYA angka/fakta terverifikasi: "229 JUTA", "112 JUTA"
// (+ "(estimasi)" wajib), "6,24 MILIAR", "Rp659,94 TRILIUN" (BUKAN
// 659,93). Tanpa subtitle dalam bentuk apa pun.
import { CUES } from './story.js';

const hash01 = (seed, i) => {
  const s = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

// --- teks on-screen: pill rounded ramah, canvas texture ---
// lines: [{ t, size (px di canvas), color, bold }]. Canvas 1024 x hPx.
// Mengembalikan mesh plane selebar widthM meter (tinggi proporsional).
export function makeTextPlane(THREE, lines, { widthM = 2.8, hPx = 260, bg = '#FFFBEF', border = '#30383B' } = {}) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = hPx;
  const g = c.getContext('2d');
  const r = 46;
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(6, 6, c.width - 12, c.height - 12, r);
  g.fill();
  g.lineWidth = 7; g.strokeStyle = border;
  g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((ln, i) => {
    g.fillStyle = ln.color || '#30383B';
    g.font = `${ln.bold === false ? '' : 'bold '}${ln.size || 120}px sans-serif`;
    g.fillText(ln.t, c.width / 2, (c.height * (i + 0.5)) / n);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(widthM, (widthM * hPx) / 1024),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  mesh.userData.ndSkip = true; // jangan di-outline pass ink
  mesh.castShadow = false;
  return mesh;
}

// Pop-in halus untuk teks angka: skala 0 -> 1 selama 10 frame dari cue.
function popIn(mesh, f, cue, dur = 10) {
  const s = smooth((f - cue) / dur);
  mesh.scale.setScalar(Math.max(0.001, s));
  mesh.visible = s > 0.01;
}

// --- S1 HOOK: Wi-Fi raksasa mati + teks "229 JUTA" ---
export function buildWifi(THREE, grad) {
  const group = new THREE.Group();
  const mat = (color, extra = {}) => new THREE.MeshToonMaterial({ gradientMap: grad, color, transparent: true, ...extra });
  const wifi = new THREE.Group();
  const arcs = [];
  [[0.55, '#5E8FBF'], [0.85, '#6FA8D8'], [1.15, '#8FC0E8']].forEach(([r, col]) => {
    const a = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 8, 24, Math.PI), mat(col));
    wifi.add(a); arcs.push(a);
  });
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mat('#4E8FBF'));
  wifi.add(dot);
  wifi.position.set(1.3, 3.2, -4);
  group.add(wifi);
  // X merah menimpa Wi-Fi
  const cross = new THREE.Group();
  const barMat = mat('#D94F3D');
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.26, 0.1), barMat);
  const b2 = b1.clone();
  b1.rotation.z = 0.7; b2.rotation.z = -0.7;
  cross.add(b1, b2);
  cross.position.set(1.3, 3.2, -3.9);
  cross.scale.setScalar(0.001);
  group.add(cross);
  // Teks angka
  const num = makeTextPlane(THREE, [{ t: '229 JUTA', size: 150 }], { widthM: 2.8, hPx: 260 });
  num.position.set(0.3, 2.65, -3);
  group.add(num);
  const label = makeTextPlane(THREE, [{ t: 'orang Indonesia putus koneksi', size: 56, bold: false }], { widthM: 2.9, hPx: 130 });
  label.position.set(0.3, 2.05, -3);
  group.add(label);
  const ticks = [
    (lf, f) => {
      popIn(num, f, CUES.s1Text229);
      const ls = smooth((f - (CUES.s1Text229 + 6)) / 10);
      label.scale.setScalar(Math.max(0.001, ls)); label.visible = ls > 0.01;
      // X muncul saat "langsung putus koneksi"
      cross.scale.setScalar(Math.max(0.001, smooth((f - CUES.s1WifiX) / 15)));
      // Busur meredup + berkedip setelah X (Wi-Fi mati), ekor shot tetap hidup
      const dead = smooth((f - (CUES.s1WifiX + 10)) / 25);
      arcs.forEach((a, i) => {
        const flick = 0.55 + 0.45 * Math.sin(f * 0.25 + i * 2.1);
        a.material.opacity = 1 - dead * 0.75 + dead * 0.25 * flick * 0.3;
      });
      dot.material.opacity = 1 - dead * 0.7;
      wifi.rotation.z = 0.03 * Math.sin(f * 0.04);
    },
  ];
  return { group, ticks };
}

// --- layar HP (canvas): mode 'off' (chat gagal) / 'on' (menyala lagi) ---
function phoneScreenTexture(THREE, mode) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 832;
  const g = c.getContext('2d');
  g.fillStyle = mode === 'on' ? '#E8F5E4' : '#22303A';
  g.fillRect(0, 0, 512, 832);
  // header
  g.fillStyle = mode === 'on' ? '#6FA96B' : '#31424F';
  g.fillRect(0, 0, 512, 96);
  g.fillStyle = '#FFFFFF'; g.font = 'bold 44px sans-serif'; g.textAlign = 'left';
  g.fillText(mode === 'on' ? '  WhatsApp' : '  WhatsApp', 16, 62);
  if (mode === 'off') {
    // bubble masuk (abu) + bubble keluar (hijau pudar) + centang abu
    g.fillStyle = '#3A4A56';
    g.beginPath(); g.roundRect(40, 170, 340, 120, 28); g.fill();
    g.fillStyle = '#FFFFFF'; g.font = '40px sans-serif';
    g.fillText('Halo, lagi di mana?', 64, 222);
    g.fillStyle = '#5E7D6B';
    g.beginPath(); g.roundRect(110, 330, 360, 120, 28); g.fill();
    g.fillStyle = '#FFFFFF';
    g.fillText('Lagi di jalan…', 134, 382);
    g.fillStyle = '#8FA0AC'; g.font = 'bold 52px sans-serif';
    g.fillText('✓✓', 380, 510);
    g.fillStyle = '#8FA0AC'; g.font = '36px sans-serif';
    g.fillText('tidak terkirim', 120, 620);
  } else {
    // sinyal kembali: centang hijau besar + bar sinyal
    g.fillStyle = '#4E8F5A';
    g.beginPath(); g.arc(256, 380, 110, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 18; g.lineCap = 'round';
    g.beginPath(); g.moveTo(200, 380); g.lineTo(246, 428); g.lineTo(318, 330); g.stroke();
    g.fillStyle = '#2E5A38'; g.font = 'bold 48px sans-serif'; g.textAlign = 'center';
    g.fillText('Terkirim!', 256, 580);
    g.fillStyle = '#4E8F5A';
    [0, 1, 2, 3].forEach((i) => g.fillRect(196 + i * 32, 660 - (i + 1) * 26, 20, (i + 1) * 26));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- S2 HARI 1: HP raksasa + bubble gagal + "112 JUTA" ---
// --- S6 CTA: HP menyala lagi (mode 'on') — builder sama, mode beda ---
export function buildPhone(THREE, grad, mode = 'off') {
  const group = new THREE.Group();
  const mat = (color, extra = {}) => new THREE.MeshToonMaterial({ gradientMap: grad, color, ...extra });
  const phone = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.8, 0.16), mat('#30383B'));
  body.castShadow = true;
  phone.add(body);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.44, 2.6),
    new THREE.MeshBasicMaterial({ map: phoneScreenTexture(THREE, mode) }),
  );
  screen.position.z = 0.09;
  screen.userData.ndSkip = true;
  phone.add(screen);
  phone.position.set(0.75, 2.6, -2.5);
  group.add(phone);
  const ticks = [];
  if (mode === 'off') {
    // Bubble chat gagal: lingkaran "!" merah di atas layar, membesar jadi transisi
    const fail = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshBasicMaterial({ color: '#D94F3D' }));
    disc.userData.ndSkip = true;
    const bang = makeTextPlane(THREE, [{ t: '!', size: 700, color: '#FFFFFF' }], { widthM: 0.4, hPx: 1024, bg: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)' });
    bang.position.z = 0.02;
    fail.add(disc, bang);
    fail.position.set(1.45, 3.15, -2.35);
    fail.scale.setScalar(0.001);
    group.add(fail);
    const num = makeTextPlane(THREE, [{ t: '112 JUTA', size: 150 }], { widthM: 2.6, hPx: 260 });
    num.position.set(0.3, 3.85, -2.3); // z -2,3: di DEPAN badan HP (-2,42) supaya tidak tertutup
    group.add(num);
    const label = makeTextPlane(THREE, [{ t: 'pengguna WhatsApp / bulan (estimasi)', size: 56, bold: false }], { widthM: 2.4, hPx: 130 });
    label.position.set(0.4, 0.95, -2.5);
    group.add(label);
    ticks.push((lf, f) => {
      // Bubble "!" muncul saat chat dipastikan gagal
      fail.scale.setScalar(Math.max(0.001, smooth((f - CUES.s2ChatFail) / 12)));
      fail.position.y = 3.15 + 0.08 * Math.sin(f * 0.06);
      // Bubble membesar pelan sepanjang shot (transisi ke beat 3)
      const grow = 1 + 0.15 * smooth(lf / 150);
      phone.scale.setScalar(grow);
      popIn(num, f, CUES.s2Text112);
      const ls = smooth((f - (CUES.s2Text112 + 6)) / 10);
      label.scale.setScalar(Math.max(0.001, ls)); label.visible = ls > 0.01;
    });
  } else {
    ticks.push((lf, f) => {
      // Layar menyala: denyut hangat pelan, tanpa pop
      const s = 1 + 0.02 * Math.sin(f * 0.05);
      phone.scale.setScalar(s);
    });
  }
  return { group, ticks };
}

// --- S3 HARI 2: peta raksasa, rute putus ---
export function buildMap(THREE, grad) {
  const group = new THREE.Group();
  const mat = (color, extra = {}) => new THREE.MeshToonMaterial({ gradientMap: grad, color, transparent: true, ...extra });
  // Papan peta: canvas jalan + blok
  const c = document.createElement('canvas');
  c.width = 768; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#EFE6D2'; g.fillRect(0, 0, 768, 512);
  g.fillStyle = '#C9D6A8'; g.fillRect(40, 40, 220, 160); // taman
  g.fillStyle = '#BFD4DE'; g.fillRect(520, 300, 200, 150); // danau
  g.strokeStyle = '#FFFFFF'; g.lineWidth = 26;
  g.beginPath(); g.moveTo(0, 150); g.lineTo(768, 120); g.moveTo(0, 360); g.lineTo(768, 400); g.stroke();
  g.strokeStyle = '#D8CDB4'; g.lineWidth = 14;
  g.beginPath(); g.moveTo(300, 0); g.lineTo(330, 512); g.moveTo(560, 0); g.lineTo(540, 512); g.stroke();
  const mapTex = new THREE.CanvasTexture(c);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 2.4),
    new THREE.MeshBasicMaterial({ map: mapTex }),
  );
  board.userData.ndSkip = true;
  board.position.set(0.3, 2.4, -3);
  group.add(board);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.75, 2.55, 0.08), mat('#8A6B4A'));
  frame.position.set(0.3, 2.4, -3.08);
  group.add(frame);
  // Rute: 12 titik dari kiri-bawah ke kanan-atas; putus setelah titik ke-6
  const dots = [];
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const d = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 8),
      mat(i < 6 ? '#4E8FBF' : '#D94F3D'),
    );
    d.position.set(-1.15 + t * 2.9, 1.65 + t * 1.5, -2.9);
    d.userData.afterBreak = i >= 6;
    group.add(d); dots.push(d);
  }
  // X merah di titik putus
  const cross = new THREE.Group();
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.05), mat('#D94F3D'));
  const b2 = b1.clone();
  b1.rotation.z = 0.7; b2.rotation.z = -0.7;
  cross.add(b1, b2);
  cross.position.set(0.42, 2.47, -2.85);
  cross.scale.setScalar(0.001);
  group.add(cross);
  // Pin lokasi di awal rute
  const pin = new THREE.Group();
  const pinHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mat('#D94F3D'));
  pinHead.position.y = 0.28;
  const pinTip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 8), mat('#D94F3D'));
  pinTip.rotation.x = Math.PI;
  pin.add(pinHead, pinTip);
  pin.position.set(-1.15, 1.65, -2.85);
  group.add(pin);
  const pill = makeTextPlane(THREE, [{ t: 'HARI 2', size: 130 }], { widthM: 1.5, hPx: 220 });
  pill.position.set(0.3, 3.95, -3);
  group.add(pill);
  const offline = makeTextPlane(THREE, [{ t: 'PETA OFFLINE', size: 110, color: '#D94F3D' }], { widthM: 2.2, hPx: 220 });
  offline.position.set(0.3, 1.05, -2.9);
  offline.visible = false;
  group.add(offline);
  const ticks = [
    (lf, f) => {
      // Titik rute berdenyut; setelah putus (f440) titik sesudah putus memudar
      const broken = smooth((f - 440) / 20);
      dots.forEach((d, i) => {
        const pulse = 1 + 0.12 * Math.sin(f * 0.12 + i * 0.9);
        d.scale.setScalar(pulse);
        if (d.userData.afterBreak) d.material.opacity = 1 - broken * 0.85;
      });
      cross.scale.setScalar(Math.max(0.001, smooth((f - 440) / 12)));
      const os = smooth((f - 452) / 10);
      offline.scale.setScalar(Math.max(0.001, os)); offline.visible = os > 0.01;
      pin.rotation.z = 0.12 * Math.sin(f * 0.07) - broken * 0.35; // pin terkulai saat putus
      pin.position.y = 1.65 - broken * 0.1;
    },
  ];
  return { group, ticks };
}

// --- tekstur kode QR (pola deterministik, bukan QR asli yang bisa dipindai) ---
function qrTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#22303A';
  const N = 25, m = 512 / N;
  const finder = (cx, cy) => {
    g.fillRect(cx * m, cy * m, 7 * m, 7 * m);
    g.fillStyle = '#FFFFFF'; g.fillRect((cx + 1) * m, (cy + 1) * m, 5 * m, 5 * m);
    g.fillStyle = '#22303A'; g.fillRect((cx + 2) * m, (cy + 2) * m, 3 * m, 3 * m);
  };
  finder(0, 0); finder(18, 0); finder(0, 18);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const inFinder = (x < 8 && y < 8) || (x >= 17 && y < 8) || (x < 8 && y >= 17);
      if (inFinder) continue;
      if (hash01(x * 3 + 1, y * 7 + 2) > 0.52) g.fillRect(x * m, y * m, m, m);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- S4 HARI 4: mesin QR raksasa offline + dua angka bertahap ---
export function buildQR(THREE, grad) {
  const group = new THREE.Group();
  const mat = (color, extra = {}) => new THREE.MeshToonMaterial({ gradientMap: grad, color, transparent: true, ...extra });
  const machine = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.9, 0.3), mat('#E8E0CE'));
  body.castShadow = true;
  machine.add(body);
  const qr = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ map: qrTexture(THREE) }),
  );
  qr.position.set(0, 0.35, 0.16);
  qr.userData.ndSkip = true;
  machine.add(qr);
  // Garis scan merah bergerak vertikal di atas QR
  const scan = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.05), mat('#D94F3D'));
  scan.position.set(0, 0.9, 0.18);
  machine.add(scan);
  // X merah scan gagal
  const cross = new THREE.Group();
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.05), mat('#D94F3D'));
  const b2 = b1.clone();
  b1.rotation.z = 0.7; b2.rotation.z = -0.7;
  cross.add(b1, b2);
  cross.position.set(0, 0.35, 0.2);
  cross.scale.setScalar(0.001);
  machine.add(cross);
  machine.position.set(0.7, 2.4, -2.5);
  group.add(machine);
  // Pill hari (diganti angka saat cue) — z -2,3: di DEPAN badan mesin
  // (muka depan -2,35) supaya baris bawah pill tidak tertutup mesin.
  const pill = makeTextPlane(THREE, [{ t: 'HARI 4', size: 130 }], { widthM: 1.5, hPx: 220 });
  pill.position.set(0.7, 3.95, -2.3);
  group.add(pill);
  // Angka dua baris (angka besar + label kecil dalam satu pill — label
  // terpisah akan tertutup badan mesin karena z-nya sama).
  const num1 = makeTextPlane(THREE, [
    { t: '6,24 MILIAR', size: 130 },
    { t: 'transaksi QRIS 2024', size: 52, bold: false },
  ], { widthM: 2.6, hPx: 320 });
  num1.position.set(0.3, 3.95, -2.3);
  num1.visible = false;
  group.add(num1);
  const num2 = makeTextPlane(THREE, [
    { t: 'Rp659,94 TRILIUN', size: 108 },
    { t: 'nilai transaksi QRIS 2024', size: 52, bold: false },
  ], { widthM: 2.7, hPx: 320 });
  num2.position.set(0.3, 3.95, -2.3);
  num2.visible = false;
  group.add(num2);
  const ticks = [
    (lf, f) => {
      // Garis scan naik-turun sampai gagal (f610), lalu berhenti + X
      const fail = smooth((f - CUES.s4ScanFail) / 12);
      scan.position.y = fail > 0.5 ? 0.35 : 0.35 + 0.55 * Math.sin(f * 0.09);
      scan.material.opacity = 1 - fail * 0.9;
      cross.scale.setScalar(Math.max(0.001, fail));
      // QR berdenyut redup setelah gagal
      qr.material.color.setScalar(1 - fail * 0.25);
      // Angka 1: pop-in f680, memudar f724-734; angka 2: pop-in f730
      const n1 = smooth((f - CUES.s4NumMiliar) / 10) * (1 - smooth((f - 724) / 10));
      num1.scale.setScalar(Math.max(0.001, n1)); num1.visible = n1 > 0.01;
      const n2 = smooth((f - CUES.s4NumTriliun) / 10);
      num2.scale.setScalar(Math.max(0.001, n2)); num2.visible = n2 > 0.01;
      const ps = 1 - smooth((f - (CUES.s4NumMiliar - 4)) / 8); // pill HARI 4 hilang saat angka 1 masuk
      pill.scale.setScalar(Math.max(0.001, ps)); pill.visible = ps > 0.01;
    },
  ];
  return { group, ticks };
}

// --- S5 HARI 7: pasar tradisional + orang raksasa + kecambah tumbuh ---
export function buildMarket(THREE, grad) {
  const group = new THREE.Group();
  const mat = (color, extra = {}) => new THREE.MeshToonMaterial({ gradientMap: grad, color, transparent: true, ...extra });
  // Lapak: meja + atap garis + dagangan
  const stall = (x, z, awnA, awnB) => {
    const s = new THREE.Group();
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.0), mat('#8A6B4A'));
    counter.position.y = 0.45; counter.castShadow = true;
    s.add(counter);
    const awn = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 1.2), mat(i % 2 ? awnA : awnB));
      strip.position.set(-0.96 + i * 0.48, 0, 0);
      awn.add(strip);
    }
    awn.position.y = 2.1; awn.rotation.x = 0.15;
    s.add(awn);
    // tiang
    [-1.0, 1.0].forEach((dx) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 6), mat('#6B4F35'));
      pole.position.set(dx, 1.05, -0.4);
      s.add(pole);
    });
    // dagangan: buah-buahan bulat
    const fruitCols = ['#D94F3D', '#E8A13A', '#6FA96B'];
    for (let i = 0; i < 8; i++) {
      const fr = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat(fruitCols[i % 3]));
      fr.position.set(-0.8 + (i % 4) * 0.5, 1.02, 0.15 + Math.floor(i / 4) * 0.3);
      s.add(fr);
    }
    s.position.set(x, 0, z);
    group.add(s);
    return s;
  };
  stall(-1.7, -4.6, '#C96A3E', '#F5EFE0');
  stall(1.5, -5.0, '#6FA96B', '#F5EFE0');
  // Orang raksasa (jauh lebih besar dari Benih ~2 m): badan kapsul + kepala
  const person = (x, z, shirt, skin) => {
    const p = new THREE.Group();
    const bodyM = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.5, 6, 12), mat(shirt));
    bodyM.position.y = 1.55; bodyM.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), mat(skin));
    head.position.y = 2.85;
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.8, 8), mat('#4A3F35'));
    legs.position.y = 0.4;
    p.add(bodyM, head, legs);
    p.position.set(x, 0, z);
    group.add(p);
    return p;
  };
  const p1 = person(-1.2, -3.8, '#7A6A9E', '#E8C39A');
  const p2 = person(1.4, -4.2, '#4E7A8F', '#D9A878');
  p1.scale.setScalar(0.85); p2.scale.setScalar(0.85);
  // Koin emas di lapak kanan: tumpukan + 1 koin berputar
  const coins = [];
  for (let i = 0; i < 5; i++) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 14), mat('#E8B93C'));
    coin.position.set(1.1 + (i % 2) * 0.35, 0.95 + Math.floor(i / 2) * 0.07, -4.7);
    group.add(coin); coins.push(coin);
  }
  const spinCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 14), mat('#E8B93C'));
  spinCoin.position.set(1.9, 1.3, -4.7);
  group.add(spinCoin);
  // Kecambah baru di samping Benih (tumbuh f981-1053)
  const seedling = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.5, 6), mat('#5E8F6A'));
  stem.position.y = 0.25;
  const lf1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat('#7A8B74'));
  lf1.scale.set(1, 0.45, 0.15); lf1.position.set(-0.12, 0.55, 0);
  const lf2 = lf1.clone(); lf2.position.x = 0.12;
  seedling.add(stem, lf1, lf2);
  seedling.position.set(0.45, 0, -0.8);
  seedling.scale.setScalar(0.001);
  group.add(seedling);
  const pill = makeTextPlane(THREE, [{ t: 'HARI 7', size: 130 }], { widthM: 1.5, hPx: 220 });
  pill.position.set(0, 4.1, -3);
  group.add(pill);
  const cash = makeTextPlane(THREE, [{ t: 'UANG TUNAI', size: 110, color: '#7A5A1E' }], { widthM: 2.2, hPx: 220 });
  cash.position.set(0.7, 3.15, -3.6); // di atas kepala orang (2,71) + di depan orang supaya tidak tertutup
  cash.visible = false;
  group.add(cash);
  const ticks = [
    (lf, f) => {
      // Orang bergoyang pelan (bukan patung); koin berputar
      p1.rotation.z = 0.03 * Math.sin(f * 0.05);
      p2.rotation.z = 0.03 * Math.sin(f * 0.05 + 1.4);
      p1.position.y = 0.02 * Math.sin(f * 0.08);
      p2.position.y = 0.02 * Math.sin(f * 0.08 + 2.0);
      spinCoin.rotation.y = f * 0.08;
      spinCoin.position.y = 1.3 + 0.12 * Math.sin(f * 0.07);
      coins.forEach((c, i) => { c.rotation.y = f * 0.02 + i; });
      // Kecambah tumbuh saat "Ternyata dunia nggak berhenti…"
      const g = smooth((f - CUES.s5Seedling) / 60);
      seedling.scale.setScalar(Math.max(0.001, g));
      seedling.rotation.z = 0.08 * Math.sin(f * 0.06) * g;
      const cs = smooth((f - CUES.s5CashText) / 10);
      cash.scale.setScalar(Math.max(0.001, cs)); cash.visible = cs > 0.01;
    },
  ];
  return { group, ticks };
}

export const HERO_BUILDERS = {
  1: buildWifi,
  2: (THREE, grad) => buildPhone(THREE, grad, 'off'),
  3: buildMap,
  4: buildQR,
  5: buildMarket,
  6: (THREE, grad) => buildPhone(THREE, grad, 'on'),
};
