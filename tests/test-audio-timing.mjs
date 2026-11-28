// Uji unit engine/audio-timing.js (Tahap 3 pass 2, §6) — node saja.
// Bukti: tempo-agnostic (slow vs fast), voice-agnostic (field voice
// diabaikan), deterministik, progres mengikuti beat frasa.
// Pemakaian: npm test   (dari root repo) atau: node tests/test-audio-timing.mjs
import {
  validatePhrases, scheduleFromPhrases, audioProgress, planToShot,
  EXAMPLE_PHRASES_SLOW, EXAMPLE_PHRASES_FAST,
} from '../engine/audio-timing.js';

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.log(`  GAGAL ${name} ${extra}`); }
};

console.log('== validatePhrases ==');
check('slow valid', validatePhrases(EXAMPLE_PHRASES_SLOW).ok);
check('fast valid', validatePhrases(EXAMPLE_PHRASES_FAST).ok);
check('kosong tidak valid', !validatePhrases([]).ok);
check('tumpang tindih ditolak', !validatePhrases([
  { text: 'a', s: 0, e: 1 }, { text: 'b', s: 0.5, e: 1.5 },
]).ok);
check('e <= s ditolak', !validatePhrases([{ text: 'a', s: 1, e: 1 }]).ok);

console.log('== tempo-agnostic: slow vs fast (teks sama) ==');
const slow = scheduleFromPhrases(EXAMPLE_PHRASES_SLOW, { fps: 30 });
const fast = scheduleFromPhrases(EXAMPLE_PHRASES_FAST, { fps: 30 });
check('slow total 60 frame (2,0 dtk)', slow.totalFrames === 60, `dapat ${slow.totalFrames}`);
check('fast total 30 frame (1,0 dtk)', fast.totalFrames === 30, `dapat ${fast.totalFrames}`);
check('slow 2x lebih panjang dari fast', slow.totalFrames === 2 * fast.totalFrames);
check('jumlah beat sama (3)', slow.beats.length === 3 && fast.beats.length === 3);
const slowSteps = slow.events.filter((e) => e.element === 'step').map((e) => e.atFrame);
const fastSteps = fast.events.filter((e) => e.element === 'step').map((e) => e.atFrame);
console.log(`  info  step slow di frame ${slowSteps.join(', ')} | step fast di frame ${fastSteps.join(', ')}`);
check('waktu muncul step mengikuti tempo (beat 1-2 fast < slow)',
  fastSteps[1] < slowSteps[1] && fastSteps[2] < slowSteps[2]);
// Beat 0 selalu di frame 0 di kedua tempo (awal shot) — itu benar,
// bukan kegagalan tempo-agnostic.
check('jeda antar frasa tercatat (gap slow 0,15 dtk)',
  slow.beats[0].gapAfter === 0.15 && slow.beats[1].gapAfter === 0.15);
check('emphasis tercatat di beat terakhir',
  slow.events.some((e) => e.element === 'emphasis') && slow.beats[2].emphasis === true);

console.log('== voice-agnostic: field voice diabaikan ==');
const withVoiceA = scheduleFromPhrases(
  EXAMPLE_PHRASES_SLOW.map((p) => ({ ...p, voice: 'Talya' })), { fps: 30 });
const withVoiceB = scheduleFromPhrases(
  EXAMPLE_PHRASES_SLOW.map((p) => ({ ...p, voice: 'Chris', lang: 'id', speed: 1.5 })), { fps: 30 });
check('jadwal sama untuk voice berbeda',
  JSON.stringify(withVoiceA) === JSON.stringify(slow));
check('jadwal sama bila field voice tidak ada',
  JSON.stringify(withVoiceB) === JSON.stringify(slow));

console.log('== audioProgress: mengikuti beat ==');
const shot = planToShot(slow, 360, { id: 'alur-uang' });
check('planToShot a/b benar', shot.a === 360 && shot.b === 419, `a=${shot.a} b=${shot.b}`);
check('progress 0 di awal shot', audioProgress(shot.audio, 360) === 0);
check('progress 1 di akhir shot', audioProgress(shot.audio, 419) === 1);
const p0 = audioProgress(shot.audio, 360 + 10);
const p1 = audioProgress(shot.audio, 360 + 30);
const p2 = audioProgress(shot.audio, 360 + 50);
console.log(`  info  progress f370=${p0.toFixed(3)} f390=${p1.toFixed(3)} f410=${p2.toFixed(3)}`);
check('progress monoton naik mengikuti beat', p0 < p1 && p1 < p2);
check('progress di tengah beat 1 (~0,33-0,5)', p1 > 0.3 && p1 < 0.6, `dapat ${p1.toFixed(3)}`);
// Bandingkan dengan ramp tetap: progres audio TIDAK linier terhadap frame
// (beat 2 mulai di frame 360+42=402, bukan di 2/3 shot = 400 — jeda 0,15 dtk
// menggeser beat; ramp tetap akan memberi 0,667 di f400, audio memberi < 0,667).
const pAt400 = audioProgress(shot.audio, 400);
check('progres audio != ramp linier (jeda frasa memengaruhi)', Math.abs(pAt400 - (400 - 360) / 60) > 0.005,
  `audio=${pAt400.toFixed(3)} vs linier=${((400 - 360) / 60).toFixed(3)}`);

console.log('== audioProgress: monoton di jeda antar-frasa ==');
// Frasa nyata (Whisper) punya jeda hening antar-frasa; progres TIDAK BOLEH
// melompat ke beat terakhir lalu jatuh kembali (temuan TEST 1, 28 Nov 2026:
// gajah scale hanya muncul di frame jeda f0095-105 lalu hilang lagi;
// progres 0,333 -> 0,667 -> 0,335 dalam 15 frame).
const gapPhrases = [
  { text: 'Satu.', s: 0.0, e: 1.0 },
  { text: 'Dua.', s: 1.5, e: 2.5 },
  { text: 'Tiga.', s: 3.0, e: 4.0 },
];
const gapPlan = scheduleFromPhrases(gapPhrases, { fps: 30 });
const gapShot = planToShot(gapPlan, 0, { id: 'gap' });
let prevP = -1, mono = true, gapVal = null;
for (let f = 0; f < gapPlan.totalFrames; f++) {
  const p = audioProgress(gapShot.audio, f);
  if (p < prevP - 1e-9) mono = false;
  prevP = p;
  if (f === 35) gapVal = p; // di tengah jeda beat 0 -> beat 1
}
check('progress monoton naik di semua frame (termasuk jeda)', mono);
check('progress di jeda = akhir beat sebelumnya (1/3)', gapVal !== null && Math.abs(gapVal - 1 / 3) < 1e-9, `dapat ${gapVal}`);

console.log('== determinisme ==');
const again = scheduleFromPhrases(EXAMPLE_PHRASES_SLOW, { fps: 30 });
check('jadwal sama bila dihitung 2x', JSON.stringify(again) === JSON.stringify(slow));

console.log(`\n${pass} lolos, ${fail} gagal`);
process.exit(fail ? 1 : 0);
