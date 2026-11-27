// engine/themes.js — tema visual Gimana Sih? (Tahap 3).
//
// Alt 1 "Kertas Editorial" = identitas utama kanal (warna dari palette.js).
// Alt 2 "Papan Biru Malam" + Alt 3 "Modul Geometris" = VARIASI plug-in
// (PROPOSAL_FINAL.md §3.1-3.2): palet + set 3D + tipografi per tema,
// dipakai lewat antarmuka yang sama dengan Alt 1. JANGAN ubah palette.js
// untuk variasi — tema Alt 2/3 hidup di file ini saja.
//
// Cara pakai:
//   - type.js / diagram.js / cast.js memakai `P` (proxy di bawah) sebagai
//     pengganti PALETTE: `P.charcoal`, `P.paper`, dst. `P` dievaluasi saat
//     DIPAKAI (bukan saat import), jadi `setTheme()` per shot langsung
//     berlaku. Bila tema aktif Alt 1, `P` mengembalikan PALETTE persis —
//     shot Alt 1 yang tidak berubah tetap bit-identik.
//   - story.js / main.js memanggil `setTheme(S.theme || 'alt1')` di awal
//     tiap shot (main.js) dan `themeLights()` untuk cahaya/fog.
//   - Warna identitas yang TIDAK BOLEH berubah per tema (mis. badan Benih,
//     warna kulit kepala karakter) tetap memakai PALETTE asli dari
//     palette.js — lihat cast.js (import ALT1).
//
// Aturan pakai (PROPOSAL_FINAL.md §3.1-3.2, §3.4):
//   - Alt 2 maks. 1 dari 3 video berurutan; dalam satu video maks. 1-2 shot
//     sebagai "momen data". Alt 3 maks. 1 dari 3 video; dalam satu video
//     Alt 3, min. 1 shot memakai komposisi berbeda dari 3-kartu.
//   - Angka di Alt 2/3 tunduk pada aturan yang sama (§2.6): harus
//     terverifikasi, dilarang angka contoh mentah (angka "9,8 kN" /
//     "250 km/jam" di mockup Alt 2 lama TIDAK BOLEH dipakai).
import { PALETTE, EDITORIAL_LIGHTS, EDITORIAL_GRADE } from './palette.js';
import { FONTS } from './fonts.js';

const SERIF = `"${FONTS.serif}", "DejaVu Serif", serif`;
const SANS = `"${FONTS.sans}", "DejaVu Sans", sans-serif`;
export const MONO = '"DejaVu Sans Mono", monospace';

// lights: turunan EDITORIAL_LIGHTS dengan fog/langit mengikuti tema.
// (Kartu MeshBasicMaterial tidak kena cahaya; fog + langit yang berubah.)
export const THEMES = {
  alt1: {
    name: 'alt1', label: 'Kertas Editorial',
    colors: { ...PALETTE },
    set: { floor: PALETTE.cream, wall: PALETTE.paper, accent: PALETTE.sage, accentOpacity: 0.28, grid: 'rgba(113,134,154,0.12)' },
    lights: EDITORIAL_LIGHTS,
    grade: EDITORIAL_GRADE,
    titleSpec: null, // serif Lora default (TYPE.title di type.js)
    labelMono: false,
  },
  alt2: {
    name: 'alt2', label: 'Papan Biru Malam',
    // Palet §3.1: Slate Gelap #2E3A3F (bg), Slate Panel #263238,
    // Krim Terang #E9E4D8 (teks), Krim Pudar #D8D2C4, Sage #A8B5A0,
    // Biru-abu Terang #8FA6B8, Soft Terracotta #C58F70 (satu-satunya hangat).
    // Dipetakan ke 7 kunci PALETTE supaya semua fungsi gambar lama jalan:
    // cream->bg, paper->panel, charcoal->teks/outline, terracottaDark->kicker.
    colors: {
      cream: '#2E3A3F',
      paper: '#263238',
      charcoal: '#E9E4D8',
      terracotta: '#C58F70',
      terracottaDark: '#A8B5A0', // kicker sage — sesuai mockup Alt 2
      sage: '#A8B5A0',
      blueGrey: '#8FA6B8',
    },
    set: { floor: '#2E3A3F', wall: '#263238', accent: '#8FA6B8', accentOpacity: 0.16, grid: 'rgba(143,166,184,0.20)' },
    lights: {
      ...EDITORIAL_LIGHTS,
      sky: '#263238', ground: '#1E2A2E', hemi: 0.9,
      sun: '#FFF6E8', sunI: 0.9,
      fog: '#2E3A3F', fogNear: 60, fogFar: 400,
      skyTop: '#263238', skyHor: '#2E3A3F',
      vig: 0.25,
    },
    grade: EDITORIAL_GRADE,
    // §3.1: judul sans geometris bold caps; label/data mono.
    titleSpec: { font: SANS, weight: 700, size: 50, min: 40, lh: 58, caps: true },
    labelMono: true,
  },
  alt3: {
    name: 'alt3', label: 'Modul Geometris',
    // Palet §3.2: Off-White #F2EEE3 (bg), Krim #E9E4D8, Charcoal #30383B,
    // Sage #A8B5A0, Soft Terracotta #C58F70, Muted Blue-Grey #71869A,
    // Ochre Muted #C9A86A (aksen keempat, dipakai hemat — BUKAN kunci PALETTE,
    // diakses langsung sebagai theme.ochre).
    colors: {
      cream: '#F2EEE3',
      paper: '#F5F1E8',
      charcoal: '#30383B',
      terracotta: '#C58F70',
      terracottaDark: '#A96F52',
      sage: '#A8B5A0',
      blueGrey: '#71869A',
    },
    ochre: '#C9A86A',
    set: { floor: '#F2EEE3', wall: '#F5F1E8', accent: '#C9A86A', accentOpacity: 0.22, grid: 'rgba(113,134,154,0.10)' },
    lights: {
      ...EDITORIAL_LIGHTS,
      fog: '#F2EEE3', skyTop: '#F5F1E8', skyHor: '#F2EEE3',
      sky: '#F5F1E8', ground: '#E9E4D8',
    },
    grade: EDITORIAL_GRADE,
    // §3.2: judul sans bold geometris 92-96 px layar (~52 desain).
    titleSpec: { font: SANS, weight: 700, size: 52, min: 40, lh: 60, caps: false },
    labelMono: false,
    blockOutline: 3, // desain px (~5,4 px layar) — proposal: outline tebal 5-6 px
  },
};

let current = THEMES.alt1;
export function setTheme(t) {
  current = typeof t === 'string' ? (THEMES[t] || THEMES.alt1) : (t || THEMES.alt1);
  return current;
}
export function getTheme() { return current; }
export function themeLights(name) { return (THEMES[name] || THEMES.alt1).lights; }

// Akses warna bertema — pengganti PALETTE di type.js/diagram.js/cast.js.
// Kunci yang tidak ada di tema jatuh kembali ke PALETTE Alt 1.
export const P = new Proxy({}, {
  get: (_, k) => (k in current.colors ? current.colors[k] : PALETTE[k]),
});
