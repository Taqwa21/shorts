// engine/audio-timing.js — jadwal visual dari timing audio (Tahap 3 pass 2, §6).
//
// ARSITEKTUR AUDIO-DRIVEN + VOICE-AGNOSTIC (bukan analisis audio baru):
//   tools/timing.py --lang id
//     -> work/phrases.json  { duration, frames30, source, segments,
//                              phrases: [{ text, s, e }] }
//     -> modul ini (scheduleFromPhrases)
//     -> rencana shot (durasi + urutan kemunculan elemen, dalam frame)
//     -> story.js / layout.js (progress + key mengikuti rencana, bukan
//        durasi template tetap)
//
// ATURAN (mengikat):
//   - Audio aktual = sumber kebenaran timing. Semua waktu diturunkan
//     dari s/e frasa yang sebenarnya — TIDAK ADA asumsi kecepatan bicara
//     (tidak ada kata-per-menit, tidak ada durasi shot tetap).
//   - TIDAK ADA nama/identitas voice di modul ini. Bila phrases.json
//     membawa field `voice` (atau apa pun tentang siapa yang bicara),
//     field itu DIABAIKAN — jadwal yang sama dihasilkan untuk voice apa
//     pun dengan timing yang sama (dibuktikan unit test).
//   - Satu frasa = satu beat. Elemen visual muncul mengikuti beat:
//     judul di awal beat pertama, kalimat kunci sedikit setelahnya,
//     tiap beat menggerakkan satu tahap diagram + satu langkah.
//     Jeda antar frasa (gap) dipakai sebagai titik pergantian beat —
//     bukan sebagai waktu kosong yang dibuang.
//   - Modul ini MURNI (tanpa DOM, tanpa window): bisa diimpor story.js
//     di browser dan diuji langsung dengan node.
//   - Modul ini TIDAK menganalisis audio dan TIDAK memakai whisper.
//     Whisper multilingual end-to-end TETAP BELUM terverifikasi —
//     status itu risiko, bukan lolos (lihat SKILL-ID.md).
//
// Skema phrases.json (tools/timing.py, baris ~199):
//   { duration, frames30, source, segments, phrases }
//   phrases[i] = { text, s, e } — s/e dalam detik (float, 3 desimal),
//   diurutkan naik, tidak tumpang tindih. Opsional per frasa:
//   `emphasis: true` — frasa penekanan (momen aha / kata kunci).

export const FPS_DEFAULT = 30;

// ---------- validasi ----------
export function validatePhrases(phrases) {
  const issues = [];
  if (!Array.isArray(phrases) || phrases.length === 0) {
    return { ok: false, issues: ['phrases kosong / bukan array'] };
  }
  let prevEnd = -Infinity;
  phrases.forEach((p, i) => {
    if (typeof p.text !== 'string' || !p.text.trim()) issues.push(`frasa ${i}: teks kosong`);
    if (typeof p.s !== 'number' || typeof p.e !== 'number' || !(p.e > p.s)) {
      issues.push(`frasa ${i}: waktu tidak valid (s=${p.s}, e=${p.e})`);
    }
    if (typeof p.s === 'number' && p.s < prevEnd - 1e-9) {
      issues.push(`frasa ${i}: tumpang tindih / tidak berurutan (s=${p.s} < akhir sebelumnya ${prevEnd})`);
    }
    if (typeof p.e === 'number') prevEnd = Math.max(prevEnd, p.e);
  });
  return { ok: issues.length === 0, issues };
}

// ---------- jadwal ----------
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); }; // smoothstep (tanpa dependensi motion.js)

// phrases: [{ text, s, e, emphasis? }] (detik).
// opts: { fps (default 30), leadIn (detik sebelum frasa pertama,
//   default 0.15 — hook judul sudah tampil di frame 0),
//   minBeatFrames (default 6 — beat yang terlalu pendek tetap
//   mendapat jatah frame minimum supaya elemen sempat terlihat) }.
// Mengembalikan rencana shot (frame lokal shot, mulai 0):
//   { fps, totalSeconds, totalFrames, startFrame: 0, beats, events }
// beats[i] = { index, text, start, end, startFrame, endFrame, gapAfter }
// events = [{ at, atFrame, element, detail }] — "apa muncul kapan":
//   title (awal beat 0), key (15% durasi beat 0), stage i (awal beat i),
//   step i+1 (awal beat i), emphasis (frasa bertanda emphasis, bila ada).
export function scheduleFromPhrases(phrases, opts = {}) {
  const { fps = FPS_DEFAULT, leadIn = 0.15, minBeatFrames = 6 } = opts;
  const v = validatePhrases(phrases);
  if (!v.ok) throw new Error('[audio-timing] phrases tidak valid: ' + v.issues.join(' | '));
  const totalSeconds = phrases[phrases.length - 1].e;
  const beats = phrases.map((p, i) => {
    const startFrame = Math.max(0, Math.round((p.s - leadIn) * fps));
    const endFrame = Math.round(p.e * fps);
    return {
      index: i, text: p.text, start: p.s, end: p.e,
      startFrame, endFrame: Math.max(endFrame, startFrame + minBeatFrames),
      gapAfter: i + 1 < phrases.length ? +(phrases[i + 1].s - p.e).toFixed(3) : 0,
      emphasis: !!p.emphasis,
    };
  });
  // Rapikan: beat berikutnya tidak boleh mulai sebelum beat sebelumnya
  // selesai (pembulatan frame bisa membuat tumpang tindih 1 frame).
  for (let i = 1; i < beats.length; i++) {
    if (beats[i].startFrame < beats[i - 1].endFrame) beats[i].startFrame = beats[i - 1].endFrame;
  }
  const totalFrames = beats[beats.length - 1].endFrame;
  const events = [];
  beats.forEach((b) => {
    if (b.index === 0) {
      events.push({ at: b.start, atFrame: b.startFrame, element: 'title', detail: 'judul + hook tampil' });
      const keyAt = b.start + 0.15 * (b.end - b.start);
      events.push({ at: +keyAt.toFixed(3), atFrame: Math.round(keyAt * fps), element: 'key', detail: 'kalimat kunci' });
    }
    events.push({ at: b.start, atFrame: b.startFrame, element: 'stage', detail: `tahap diagram ${b.index + 1}` });
    events.push({ at: b.start, atFrame: b.startFrame, element: 'step', detail: `langkah ${b.index + 1}` });
    if (b.emphasis) {
      const ea = b.end - 0.1 * (b.end - b.start);
      events.push({ at: +ea.toFixed(3), atFrame: Math.round(ea * fps), element: 'emphasis', detail: 'momen penekanan (aha)' });
    }
  });
  events.sort((a, b) => a.atFrame - b.atFrame);
  return { fps, totalSeconds, totalFrames, startFrame: 0, beats, events };
}

// Progres draw-on 0..1 untuk frame absolut `frame`, mengikuti beat frasa
// (bukan ramp linier tetap): di dalam satu beat, progres bergerak halus
// dari beat.index/N ke (beat.index+1)/N. Di luar rencana: 0 / 1.
// plan.startFrame = frame awal shot di story (diisi planToShot).
export function audioProgress(plan, frame) {
  const f = frame - (plan.startFrame || 0);
  if (f <= 0) return 0;
  // Frame terakhir shot (totalFrames-1) = progres 1 — draw-on selesai
  // sebelum shot berakhir (seperti ramp Tahap 2 yang mencapai 1 di b-2).
  if (f >= plan.totalFrames - 1) return 1;
  const n = plan.beats.length;
  const beat = plan.beats.find((b) => f >= b.startFrame && f < b.endFrame);
  if (!beat) {
    // Jeda antar-frasa (gap): TAHAN progres di akhir beat sebelumnya.
    // Fallback lama (beat terakhir) membuat progres MELOMPAT ke (n-1)/n
    // lalu JATUH kembali saat beat berikut mulai — draw-on mundur dan
    // elemen berkedip di tiap jeda (temuan TEST 1, 28 Nov 2026: gajah
    // scale hanya muncul di frame jeda f0095-105 lalu hilang lagi;
    // progres 0,333 -> 0,667 -> 0,335 dalam 15 frame).
    const prev = [...plan.beats].reverse().find((b) => f >= b.endFrame);
    if (!prev) return 0; // sebelum beat pertama
    return clamp01((prev.index + 1) / n);
  }
  const within = clamp01((f - beat.startFrame) / Math.max(1, beat.endFrame - beat.startFrame));
  return clamp01((beat.index + smooth(within)) / n);
}

// Ubah rencana menjadi entri SHOTS story.js: { a, b, audio, ...spec }.
// startFrame = frame awal shot di story. Rencana di-COPY (asli tidak diubah).
export function planToShot(plan, startFrame, spec) {
  const p = JSON.parse(JSON.stringify(plan));
  p.startFrame = startFrame;
  return { ...spec, a: startFrame, b: startFrame + p.totalFrames - 1, audio: p, totalFrames: p.totalFrames };
}

// ---------- data contoh (DUMMY — bukan audio nyata) ----------
// Teks SAMA, tempo BERBEDA — bukti tempo-agnostic: jadwal yang dihasilkan
// mengikuti durasi aktual tiap frasa, bukan asumsi kecepatan bicara.
// Dipakai story uji (shot audio-driven memakai SLOW) + unit test.
// JANGAN pakai data ini sebagai klaim analisis VO — whisper end-to-end
// tetap belum terverifikasi.
export const EXAMPLE_PHRASES_SLOW = [
  { text: 'Uang masuk dari saku.', s: 0.0, e: 0.7 },
  { text: 'Lalu berputar ke warung.', s: 0.85, e: 1.45 },
  { text: 'Dan kembali jadi tabungan.', s: 1.6, e: 2.0, emphasis: true },
];
export const EXAMPLE_PHRASES_FAST = [
  { text: 'Uang masuk dari saku.', s: 0.0, e: 0.35 },
  { text: 'Lalu berputar ke warung.', s: 0.42, e: 0.72 },
  { text: 'Dan kembali jadi tabungan.', s: 0.8, e: 1.0, emphasis: true },
];
