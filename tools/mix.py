#!/usr/bin/env python3
"""Mix voice + music stem + SFX stem into one WAV, per SKILL.md §4.7.

Usage:
    python3 tools/mix.py voice.mp3 music.wav sfx.wav [--out mix.wav]

Kontrak (SKILL.md §4.7):
  * Input : voice (MP3/WAV, sumber timing), music.wav dan sfx.wav
            (stem mono 48 kHz 16-bit dari audio.py — BUKAN campuran).
  * Output: mix.wav, mono 48 kHz 16-bit, durasi = durasi voice.
            finish.sh nanti menjalankan loudnorm di atas mix.wav ini
            (mix.wav lama di finish.sh adalah hasil loudnorm, bukan
            input — lihat catatan di akhir file ini / laporan Fase 1).
  * Musik tepat 50% level voice (-6.02 dB), SFX <= 50% level voice
    DAN peak-nya <= 0.7x peak voice.
  * TANPA ducking, TANPA kompresi, TANPA tanh: satu gain linear
    konstan per stem untuk seluruh durasi.
  * Satu-satunya pemrosesan level akhir adalah peak limiter linear:
    jika peak campuran > 0.99, SELURUH campuran dikali satu gain
    yang sama sampai peak = 0.99, sehingga rasio antar stem tidak
    berubah. Lalu fade out linear 0.04 detik di akhir.

Rumus gated RMS (didokumentasikan di sini, dipakai untuk voice,
music, dan sfx dengan cara yang sama, masing-masing memakai gate
sendiri — SFX yang sparse tidak boleh "diencerkan" oleh frame
sunyinya, dan musik tidak boleh diukur dari frame sunyi voice):
  * Bagi sinyal menjadi frame 50 ms (2400 sampel @ 48 kHz,
    frame terakhir yang pendek ikut dihitung apa adanya).
  * peak = max |x|.
  * Ambang gate = peak * 10**(-40/20)  (= peak - 40 dB, atau 1% peak).
    Frame lolos gate jika RMS frame-nya >= ambang.
  * gated RMS = sqrt(mean(x**2)) atas SEMUA sampel pada frame
    yang lolos gate. Jika tidak ada frame yang lolos (tidak mungkin
    bila peak > 0, karena frame yang berisi peak pasti lolos),
    kembalikan RMS keseluruhan.
  * dBFS = 20 * log10(RMS); RMS 0 dilaporkan sebagai -inf.

Gain:
  * gain_music = (0.5 * gated_RMS_voice) / gated_RMS_music
    -> 20*log10(0.5) = -6.02 dB terhadap voice.
  * gain_sfx_rms  = (0.5 * gated_RMS_voice) / gated_RMS_sfx
    gain_sfx_peak = (0.7 * peak_voice) / peak_sfx
    gain_sfx = min(gain_sfx_rms, gain_sfx_peak)
    (jika stem sunyi / RMS 0, gain-nya 0.)
  * Campuran = voice + music*gain_music + sfx*gain_sfx.
  * Jika peak campuran > 0.99: limiter_gain = 0.99 / peak campuran,
    campuran *= limiter_gain (satu gain untuk semua stem).

Panjang: semua stem di-pad dengan nol / di-truncate ke panjang
voice (durasi output = durasi voice). Stem yang lebih panjang dari
voice dipotong; yang lebih pendek di-pad nol di akhir.

Exit code bukan 0 + pesan jelas bila: file input hilang, ffmpeg
gagal decode, durasi voice 0, atau voice sunyi (peak 0).
"""
import argparse
import math
import subprocess
import sys
import wave

import numpy as np

SR = 48000
FRAME = int(0.05 * SR)  # 50 ms = 2400 sampel
GATE_DB = -40.0
MUSIC_RATIO = 0.5       # -6.02 dB
SFX_RMS_RATIO = 0.5     # -6.02 dB
SFX_PEAK_RATIO = 0.7
PEAK_LIMIT = 0.99
FADE_SEC = 0.04


def fail(msg):
    print(f"mix.py: error: {msg}", file=sys.stderr)
    sys.exit(2)


def decode(path):
    """Decode MP3/WAV apa pun ke float32 mono 48 kHz via ffmpeg."""
    try:
        proc = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", path,
             "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
            capture_output=True)
    except FileNotFoundError:
        fail("ffmpeg tidak ditemukan di PATH")
    if proc.returncode != 0:
        detail = proc.stderr.decode("utf-8", "replace").strip()
        fail(f"gagal decode {path!r} dengan ffmpeg"
             + (f": {detail}" if detail else ""))
    data = np.frombuffer(proc.stdout, dtype=np.float32).astype(np.float32)
    return data


def gated_rms(x):
    """Gated RMS sesuai rumus di docstring. Kembalikan (rms, peak)."""
    if len(x) == 0:
        return 0.0, 0.0
    peak = float(np.max(np.abs(x))) if len(x) else 0.0
    if peak == 0.0:
        return 0.0, 0.0
    thresh = peak * 10 ** (GATE_DB / 20.0)
    kept = []
    for i in range(0, len(x), FRAME):
        frame = x[i:i + FRAME]
        if len(frame) == 0:
            continue
        frame_rms = float(np.sqrt(np.mean(frame.astype(np.float64) ** 2)))
        if frame_rms >= thresh:
            kept.append(frame)
    if not kept:
        # Tidak seharusnya terjadi (frame berisi peak pasti lolos),
        # tapi jangan pernah membagi nol.
        return float(np.sqrt(np.mean(x.astype(np.float64) ** 2))), peak
    gated = np.concatenate(kept)
    return float(np.sqrt(np.mean(gated.astype(np.float64) ** 2))), peak


def dbfs(rms):
    return -math.inf if rms <= 0 else 20.0 * math.log10(rms)


def fit_length(x, n):
    """Pad nol / truncate ke n sampel."""
    if len(x) == n:
        return x
    if len(x) > n:
        return x[:n]
    out = np.zeros(n, dtype=np.float32)
    out[:len(x)] = x
    return out


def write_wav(path, x):
    pcm = (np.clip(x, -1.0, 1.0) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="Mix voice + music stem + SFX stem (SKILL.md §4.7): "
                    "musik -6.02 dB dari voice, tanpa ducking/kompresi.")
    ap.add_argument("voice", help="voiceover, mis. voice.mp3")
    ap.add_argument("music", help="stem musik, mis. music.wav")
    ap.add_argument("sfx", help="stem SFX, mis. sfx.wav")
    ap.add_argument("--out", default="mix.wav", help="output WAV (default: mix.wav)")
    args = ap.parse_args(argv)

    import os
    for label, path in (("voice", args.voice), ("music", args.music), ("sfx", args.sfx)):
        if not os.path.isfile(path):
            fail(f"file {label} tidak ditemukan: {path!r}")

    voice = decode(args.voice)
    if len(voice) == 0:
        fail(f"voice berdurasi 0: {args.voice!r}")
    music = decode(args.music)
    sfx = decode(args.sfx)

    voice_rms, voice_peak = gated_rms(voice)
    if voice_peak == 0.0 or voice_rms == 0.0:
        fail(f"voice sunyi (peak 0 / gated RMS 0): {args.voice!r}")

    music = fit_length(music, len(voice))
    sfx = fit_length(sfx, len(voice))
    music_rms, music_peak = gated_rms(music)
    sfx_rms, sfx_peak = gated_rms(sfx)

    gain_m = (MUSIC_RATIO * voice_rms / music_rms) if music_rms > 0 else 0.0
    if sfx_rms > 0 and sfx_peak > 0:
        gain_s = min(SFX_RMS_RATIO * voice_rms / sfx_rms,
                     SFX_PEAK_RATIO * voice_peak / sfx_peak)
    else:
        gain_s = 0.0

    mix = voice + music * np.float32(gain_m) + sfx * np.float32(gain_s)

    mix_peak_before = float(np.max(np.abs(mix))) if len(mix) else 0.0
    limiter_gain = 1.0
    if mix_peak_before > PEAK_LIMIT:
        limiter_gain = PEAK_LIMIT / mix_peak_before
        mix = mix * np.float32(limiter_gain)
    mix_peak = float(np.max(np.abs(mix))) if len(mix) else 0.0

    # Fade out linear 0.04 detik di akhir (seperti audio.py lama).
    fade = int(FADE_SEC * SR)
    if fade > 0 and len(mix) > 0:
        n = min(fade, len(mix))
        mix[-n:] *= np.linspace(1, 0, n, dtype=np.float32)

    write_wav(args.out, mix)

    music_db = dbfs(music_rms * gain_m) - dbfs(voice_rms) if music_rms > 0 else -math.inf
    sfx_db = dbfs(sfx_rms * gain_s) - dbfs(voice_rms) if sfx_rms > 0 else -math.inf
    print(f"voice : gated RMS {voice_rms:.4f} ({dbfs(voice_rms):.2f} dBFS), "
          f"peak {voice_peak:.4f}")
    print(f"music : gated RMS {music_rms:.4f} ({dbfs(music_rms):.2f} dBFS), "
          f"peak {music_peak:.4f}, gain {gain_m:.4f} -> "
          f"rasio vs voice {music_db:.2f} dB (target -6.02 dB)")
    print(f"sfx   : gated RMS {sfx_rms:.4f} ({dbfs(sfx_rms):.2f} dBFS), "
          f"peak {sfx_peak:.4f}, gain {gain_s:.4f} -> "
          f"rasio vs voice {sfx_db:.2f} dB (<= -6.02 dB), "
          f"peak sfx setelah gain {sfx_peak * gain_s:.4f} "
          f"(<= {SFX_PEAK_RATIO * voice_peak:.4f})")
    print(f"mix   : peak sebelum limiter {mix_peak_before:.4f}, "
          f"limiter gain {limiter_gain:.4f}, peak akhir {mix_peak:.4f} "
          f"(batas {PEAK_LIMIT})")
    print(f"durasi: {len(voice) / SR:.3f} detik, out: {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
