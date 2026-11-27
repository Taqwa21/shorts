// Palet terpusat kanal Gimana Sih? — "Kertas Editorial" (Tahap 0).
// SATU-SATUNYA sumber warna yang dipakai jalur editorial. Jangan mendefinisikan
// warna Alt 1 di file lain — import dari sini supaya warna tidak belang.
// Dibuat 27 Nov 2026 (Tahap 0, proposal final PROPOSAL_FINAL.md §2.1, §6).
// Warna lama (dunia Romawi: biru #3f80d4, hijau #6fa04a, merah #b8282b) TIDAK
// diubah di tahap ini — file lama tetap jalan apa adanya di jalur 'soldier'.

// ---------- palet Alt 1 (7 warna) ----------
export const PALETTE = {
  // Background utama — krim hangat, datar. Satu-satunya warna latar Alt 1.
  cream: '#E9E4D8',
  // Panel / kartu / kertas — putih kertas untuk diagram dan kartu langkah.
  paper: '#F5F1E8',
  // Teks + outline — hampir-hitam hangat. Satu-satunya warna teks.
  charcoal: '#30383B',
  // Aksen 1 — terracotta lembut. Untuk kata kunci judul, panah penting, angka langkah.
  terracotta: '#C58F70',
  // Teks aksen — terracotta gelap. Untuk kicker kategori dan label penting.
  terracottaDark: '#A96F52',
  // Aksen 2 — sage. Untuk diagram sains/alam, garis aliran, elemen sekunder.
  sage: '#A8B5A0',
  // Aksen 3 — biru-abu redup. Untuk label diagram, grid, teks sekunder.
  blueGrey: '#71869A',
};

// ---------- aturan pakai (mengikat, dari PROPOSAL_FINAL.md §2.1) ----------
// - Maksimal 3 warna aksen per shot, 1 aksen dominan.
// - Background selalu cream, teks selalu charcoal — identitas dijaga oleh
//   background + teks + outline yang sama, bukan oleh satu warna aksen.
// - Jangan menaikkan saturasi di grade: sat editorial <= 1.0 (lihat GRADE).
// - Variasi per topik hanya menggeser SATU aksen dominan (lihat TOPIC_ACCENTS).
export const RULES = {
  maxAccentsPerShot: 3,
  maxSaturation: 1.0,
};

// Aksen dominan per kategori topik (hanya 1 yang digeser per topik;
// background tetap cream, teks tetap charcoal).
export const TOPIC_ACCENTS = {
  sains: 'sage',        // diagram aliran, eksperimen
  teknologi: 'blueGrey', // skema, sistem, jaringan
  sejarah: 'terracotta', // timeline, peta, rekonstruksi
  ekonomi: 'terracotta', // grafik, alur uang
  psikologi: 'sage',     // karakter, metafora visual
  sehari: 'terracotta',  // objek familiar
};
export const accentFor = (topic) => PALETTE[TOPIC_ACCENTS[topic] || 'terracotta'];

// ---------- zona frame 9:16 (1080x1920), PROPOSAL_FINAL.md §2.7 ----------
// Zona subtitle HARUS kosong — tidak ada teks/diagram/elemen penting di sini.
export const ZONES = {
  header: { y0: 0, y1: 180 },
  title: { y0: 180, y1: 560 },
  content: { y0: 560, y1: 1560 },
  subtitle: { y0: 1560, y1: 1780 }, // KOSONG — untuk subtitle burn-in
  footer: { y0: 1780, y1: 1920 },
};

// ---------- zona cameo maskot Benih (Tahap 2; hanya konstanta di Tahap 0) ----------
// Benih hanya muncul di momen relevan (maks. 3x per video), tidak pernah
// menutupi diagram, judul, atau subtitle. Zona ini di pojok kanan-bawah
// area konten, di atas zona subtitle.
export const MASCOT_CAMEO = {
  maxPerVideo: 3,
  maxHeightFrac: 0.15, // maks. ~15% tinggi frame
  corner: 'bottom-right',
  zone: { x0: 800, y0: 1240, x1: 1040, y1: 1520 }, // 240x280 px (~14,6% tinggi frame)
};

// ---------- preset cahaya editorial (dipakai story.js jalur editorial) ----------
// PERHATIAN: ini export TERPISAH, bukan properti PALETTE — import sebagai
// `import { EDITORIAL_LIGHTS } from './palette.js'`. `PALETTE.EDITORIAL_LIGHTS`
// itu undefined dan membuat applyLight() rusak (fog putih, sat hilang).
// Langit/fog krem, matahari hangat REDUP (sunI 1.2, bukan 2.5-2.9 seperti
// soldier), saturasi 0.9 (TIDAK di atas 1.0 — sistem lama menaikkan saturasi
// 1.08-1.12, itu yang membuat warna lama terasa cerah/kartun).
export const EDITORIAL_LIGHTS = {
  az: 140, el: 46,
  sky: '#F5F1E8', ground: '#D8D2C4', hemi: 1.0,
  sun: '#FFF6E8', sunI: 1.2,
  fog: '#E9E4D8', fogNear: 60, fogFar: 400,
  skyTop: '#EFE9DC', skyHor: '#E9E4D8',
  sat: 0.9, vig: 0.2, shadowExt: 18,
  // Air tidak ada di set editorial, tapi applyLight() selalu membaca
  // ketiga nilai ini — isi dengan warna muted yang konsisten.
  waterDeep: '#71869A', waterShal: '#A8B5A0', glint: '#F5F1E8',
};

// ---------- nilai grade editorial (dipakai main.js jalur editorial) ----------
// sat 0.9 (netral, tidak menaikkan saturasi), vig 0.2, px ink 1.6 (lebih
// tipis dari 2.5 jalur soldier, sesuai tampilan datar Alt 1).
export const EDITORIAL_GRADE = { sat: 0.9, vig: 0.2, px: 1.6 };

// Nilai grade yang dipakai main.js per jalur dunia (dipakai renderFrame).
export const GRADE = {
  soldier: { sat: 1.08, vig: 0.22, px: 2.5 }, // nilai lama — JANGAN diubah
  editorial: EDITORIAL_GRADE,
};
