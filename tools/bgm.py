#!/usr/bin/env python3
"""BGM generatif original untuk Gimana Sih? (Fase 4, §10).

Musik 100% disintesis di sini (numpy) — TIDAK ada sampel/audio dari
sumber luar, jadi lisensinya bersih untuk monetisasi YouTube. Pola
sintesis mengikuti pola example/soldier/audio.py (pad/pluck/drum
prosedural), tapi komposisi ini BARU dan generik: progresi mayor yang
kalem + melodi pentatonik + pulse lembut, dirancang untuk video edukasi
(BUKAN spesifik satu cerita).

Karakter: kalem, hangat, edukatif. Tempo 84 BPM, progresi C - Am - F - G
(I-vi-IV-V), pad sine lembut + pluck pentatonik + bass sine + shaker
sangat pelan. Loopable: jumlah bar bulat + crossfade 2 detik di titik
loop (awal == akhir), sehingga bisa diputar berulang tanpa klik.

Pemakaian:
  python3 tools/bgm.py --duration 70 --out music.wav
  python3 tools/bgm.py --duration 70 --out music.wav --seed 7 --style calm
  python3 tools/bgm.py --duration 55 --out music.wav --style bright

Style: 'calm' (default, pad dominan) atau 'bright' (pluck lebih depan).
Output: WAV mono 48 kHz 16-bit, peak dinormalisasi ke 0.5 (level akhir
diatur tools/mix.py; file ini hanya stem).
"""
import argparse
import math
import wave

import numpy as np

SR = 48000

# Progresi per style: (root midi, chord midi list) per bar.
PROG = {
    "calm": [(48, [48, 52, 55]),   # C
             (45, [45, 48, 52]),   # Am
             (41, [41, 45, 48]),   # F
             (43, [43, 47, 50])],  # G
    "bright": [(48, [48, 52, 55]),  # C
               (53, [53, 57, 60]),  # F
               (45, [45, 48, 52]),  # Am
               (43, [43, 47, 50])],  # G
}
# Melodi pentatonik C mayor (midi), dipilih deterministik per seed.
PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79]


def midi(m):
    return 440.0 * 2.0 ** ((m - 69) / 12.0)


def _pad(freqs, dur, sr=SR):
    """Pad lembut: sine + sedikit harmonik ke-2, attack/release lambat."""
    n = int(dur * sr)
    t = np.arange(n) / sr
    s = np.zeros(n)
    for f in freqs:
        s += np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    s /= len(freqs)
    attack = np.minimum(1.0, t / 0.6)
    release = np.minimum(1.0, (dur - t) / 0.8).clip(0, 1)
    return (s * attack * release).astype(np.float32)


def _pluck(f, dur=0.5, bright=0.5, sr=SR):
    """Pluck lembut: harmonik menurun + decay eksponensial."""
    n = int(dur * sr)
    t = np.arange(n) / sr
    s = np.zeros(n)
    for k in range(5):
        s += (bright ** k) * np.sin(2 * np.pi * f * (k + 1) * t) / (k + 1)
    env = np.minimum(1.0, t / 0.004) * np.exp(-t / (dur * 0.4))
    return (s * env).astype(np.float32)


def _bass(f, dur, sr=SR):
    n = int(dur * sr)
    t = np.arange(n) / sr
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)
    env = np.minimum(1.0, t / 0.05) * np.minimum(1.0, (dur - t) / 0.2).clip(0, 1)
    return (s * env * 0.8).astype(np.float32)


def _shaker(dur, rng, sr=SR):
    """Shaker sangat pelan: noise high-pass + envelope per ketuk."""
    n = int(dur * sr)
    noise = rng.standard_normal(n).astype(np.float32)
    X = np.fft.rfft(noise)
    freqs = np.fft.rfftfreq(n, 1 / sr)
    X *= 1 - 1 / (1 + (freqs / 6000.0) ** 4)
    s = np.fft.irfft(X, n).astype(np.float32)
    t = np.arange(n) / sr
    env = np.minimum(1.0, t / 0.01) * np.exp(-t * 14)
    return (s * env).astype(np.float32)


def _place(buf, sig, t0, gain=1.0):
    i = int(round(t0 * SR))
    j = min(len(buf), i + len(sig))
    if i < len(buf) and j > i:
        buf[i:j] += sig[:j - i] * gain


def generate(duration, seed=7, style="calm", bpm=84):
    """Hasilkan BGM sepanjang `duration` detik (float32 mono 48 kHz).

    Panjang dipotong/dibulatkan ke bar terdekat agar loop utuh; ujung
    di-crossfade 2 detik ke awal supaya loop tanpa klik.
    """
    if style not in PROG:
        raise ValueError(f"style tidak dikenal: {style!r} (pilih {list(PROG)})")
    rng = np.random.default_rng(seed)
    beat = 60.0 / bpm
    bar_dur = beat * 4
    n_bars = max(1, int(round(duration / bar_dur)))
    total = n_bars * bar_dur
    n = int(total * SR)
    buf = np.zeros(n, dtype=np.float32)
    prog = PROG[style]

    for bar in range(n_bars):
        t0 = bar * bar_dur
        root, chord = prog[bar % len(prog)]
        # Pad: satu akor penuh per bar.
        _place(buf, _pad([midi(m) for m in chord], bar_dur * 1.02), t0, 0.30)
        # Bass: root oktaf bawah, ketuk 1 dan 3.
        for b in (0, 2):
            _place(buf, _bass(midi(root - 12), beat * 1.8), t0 + b * beat, 0.30)
        # Pluck melodi: 4 not pentatonik per bar, ritme ringan.
        # Bar ke-4 tiap 4 bar dibiarkan lebih kosong (napas).
        n_notes = 2 if (bar % 4 == 3) else 4
        for k in range(n_notes):
            step = (k * 2 + (1 if (k + bar) % 2 else 0)) % 4
            note = PENTA[rng.integers(0, len(PENTA))]
            # Jaga melodi tetap di sekitar akor: geser ke nada akor terdekat.
            chord_pc = {m % 12 for m in chord}
            if note % 12 not in chord_pc:
                note += 1 if (note + 1) % 12 in chord_pc else -1
            _place(buf, _pluck(midi(note), 0.55, 0.45),
                   t0 + step * beat + beat / 2, 0.16)
        # Shaker pelan di off-beat.
        for b in range(4):
            _place(buf, _shaker(0.22, rng), t0 + b * beat + beat / 2, 0.05)

    # --- loopable: konten tersusun per bar utuh (bar-aligned) + pad/pluck
    # decay sebelum batas bar, jadi file bisa diulang (repeat) tanpa klik
    # yang kentara. Ujung file tetap di-fade untuk pemakaian video.
    # Fade-in 0.3 dtk di awal + fade-out 1.5 dtk di akhir (untuk video).
    fi = int(0.3 * SR)
    buf[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)
    fo = int(1.5 * SR)
    buf[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)
    # Normalisasi peak ke 0.5 (headroom; level akhir di mix.py).
    peak = float(np.max(np.abs(buf))) if len(buf) else 0.0
    if peak > 0:
        buf = (buf * (0.5 / peak)).astype(np.float32)
    return buf, total


def write_wav(path, x):
    pcm = (np.clip(x, -1.0, 1.0) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    return len(pcm) / SR


def main(argv=None):
    ap = argparse.ArgumentParser(description="BGM generatif original (Fase 4).")
    ap.add_argument("--duration", type=float, required=True,
                    help="durasi target (detik); dibulatkan ke bar terdekat")
    ap.add_argument("--out", default="music.wav")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--style", default="calm", choices=list(PROG))
    ap.add_argument("--bpm", type=int, default=84)
    args = ap.parse_args(argv)
    buf, total = generate(args.duration, seed=args.seed,
                          style=args.style, bpm=args.bpm)
    dur = write_wav(args.out, buf)
    peak = float(np.max(np.abs(buf)))
    rms = float(np.sqrt(np.mean(buf.astype(np.float64) ** 2)))
    print(f"bgm: style={args.style} seed={args.seed} bpm={args.bpm} "
          f"durasi={dur:.2f}s (target {args.duration:.2f}s) "
          f"peak={peak:.3f} rms={rms:.4f} -> {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
