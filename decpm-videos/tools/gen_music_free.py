#!/usr/bin/env python3
"""
gen_music_free.py — procedural, license-free background music beds (numpy synth).

No API keys needed. Six moods tuned for DE-CPM reels: tension, confident, serious,
investigative, calm, uplift. Each bed is a 4-bar chord loop with soft pad, sub bass,
gentle pluck arpeggio and light percussion — designed to sit QUIETLY under Hindi VO
(ducked to ~-22 dB in the mix). Output: 44.1kHz mono WAV in media/library/music/.

Usage:
  python3 tools/gen_music_free.py --mood confident --seconds 120 --out media/library/music/confident-120.wav
  python3 tools/gen_music_free.py --all            # one bed per mood at 120s
"""
import argparse
import os
import wave

import numpy as np

SR = 44100

# note name -> frequency
NOTE_IDX = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6,
            "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}


def freq(note: str, octave: int = 4) -> float:
    n = NOTE_IDX[note] + 12 * (octave - 4) - 9  # A4 = 440
    return 440.0 * 2 ** (n / 12)


MOODS = {
    #            bpm  progression (chords as root triad)              pluck  kick  hat  padlvl
    "tension":      {"bpm": 84,  "prog": [("A", "min"), ("F", "maj"), ("D", "min"), ("E", "min")], "pluck": 0.10, "kick": 0.0,  "hat": 0.0,  "pad": 0.30, "bass": 0.24},
    "confident":    {"bpm": 92,  "prog": [("C", "maj"), ("G", "maj"), ("A", "min"), ("F", "maj")], "pluck": 0.16, "kick": 0.18, "hat": 0.07, "pad": 0.26, "bass": 0.26},
    "serious":      {"bpm": 80,  "prog": [("D", "min"), ("B", "maj"), ("F", "maj"), ("C", "maj")], "pluck": 0.12, "kick": 0.12, "hat": 0.0,  "pad": 0.28, "bass": 0.25},
    "investigative":{"bpm": 88,  "prog": [("D", "min"), ("D", "min"), ("A#", "maj"), ("C", "maj")], "pluck": 0.13, "kick": 0.10, "hat": 0.05, "pad": 0.26, "bass": 0.26},
    "calm":         {"bpm": 72,  "prog": [("F", "maj"), ("C", "maj"), ("G", "maj"), ("A", "min")], "pluck": 0.14, "kick": 0.0,  "hat": 0.0,  "pad": 0.32, "bass": 0.20},
    "uplift":       {"bpm": 96,  "prog": [("C", "maj"), ("F", "maj"), ("G", "maj"), ("C", "maj")], "pluck": 0.18, "kick": 0.16, "hat": 0.08, "pad": 0.28, "bass": 0.24},
}

TRIADS = {"maj": (0, 4, 7), "min": (0, 3, 7)}


def env_ar(n: int, a: float, r: float) -> np.ndarray:
    e = np.ones(n)
    na = max(1, int(a * SR))
    nr = max(1, int(r * SR))
    e[:na] *= np.linspace(0, 1, na)
    e[-nr:] *= np.linspace(1, 0, nr)
    return e


def lowpass(x: np.ndarray, cutoff: float) -> np.ndarray:
    """One-pole IIR lowpass — good enough for a bed."""
    dt = 1.0 / SR
    rc = 1.0 / (2 * 3.14159 * cutoff)
    a = dt / (rc + dt)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):  # too slow in python loop for long arrays
        break
    # vectorized via lfilter-style using cumulative approach
    from scipy.signal import lfilter
    b = [a]
    aa = [-(1 - a)]
    y = lfilter(b, aa, x)
    return y


def pad_note(f: float, dur: float, detune=0.6) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for mul, amp in [(1, 1.0), (2, 0.35), (3, 0.14), (4, 0.06)]:
        for d in (-detune, 0.0, detune):
            x += amp * np.sin(2 * np.pi * (f * mul + d) * t)
    x /= 3 * 1.55
    return x * env_ar(n, dur * 0.35, dur * 0.30)


def bass_note(f: float, dur: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 2 * t)
    return x * env_ar(n, 0.02, dur * 0.25) / 1.25


def pluck_note(f: float, dur: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    decay = np.exp(-t * 6.0)
    x = (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2 * t)) * decay
    return x * env_ar(n, 0.004, 0.02)


def kick(dur: float = 0.30) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 120 * np.exp(-t * 18) + 42
    x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    return x * np.exp(-t * 14)


def hat(dur: float = 0.06) -> np.ndarray:
    n = int(dur * SR)
    x = np.random.default_rng(7).standard_normal(n)
    x = np.diff(x, prepend=0)  # crude highpass
    return x * np.exp(-np.arange(n) / SR * 60) * 0.5


def render(mood: str, seconds: float, out_path: str):
    cfg = MOODS[mood]
    bpm = cfg["bpm"]
    beat = 60.0 / bpm
    bar = beat * 4
    total = int(seconds * SR)
    mix = np.zeros(total + SR * 2)

    rng = np.random.default_rng(hash(mood) % 1000)
    n_bars = int(np.ceil(seconds / bar)) + 1
    for b in range(n_bars):
        t0 = int(b * bar * SR)
        if t0 >= total:
            break
        root, kind = cfg["prog"][b % len(cfg["prog"])]
        tri = TRIADS[kind]
        # pad chord (root octave 3 + triad octave 4)
        chord = pad_note(freq(root, 3), bar)
        for i in tri:
            chord = chord + pad_note(freq_root := freq(root, 4) * 2 ** (i / 12), bar)
        chord *= cfg["pad"] / 2.2
        _add(mix, t0, chord)
        # bass root eighths
        for e in range(4):
            bt = t0 + int(e * beat * SR)
            if e % 2 == 0 or b % 2 == 0:
                _add(mix, bt, bass_note(freq(root, 2), beat * 0.9) * cfg["bass"])
        # pluck arpeggio on 8ths with rests
        arp = tri + (12,)
        for e in range(8):
            if rng.random() < 0.35:
                continue
            pt = t0 + int(e * beat / 2 * SR)
            note_i = arp[(e + b) % len(arp)]
            f = freq(root, 4) * 2 ** (note_i / 12)
            _add(mix, pt, pluck_note(f, beat * 0.6) * cfg["pluck"] * (0.7 + 0.3 * rng.random()))
        # drums
        if cfg["kick"] > 0:
            _add(mix, t0, kick() * cfg["kick"])
            _add(mix, t0 + int(2 * beat * SR), kick() * cfg["kick"] * 0.8)
        if cfg["hat"] > 0:
            for e in range(8):
                _add(mix, t0 + int(e * beat / 2 * SR), hat() * cfg["hat"])

    mix = mix[:total]
    # intro/outro fades (leave 1s tails)
    fade = int(2.0 * SR)
    mix[:fade] *= np.linspace(0, 1, fade)
    mix[-int(3.0 * SR):] *= np.linspace(1, 0, int(3.0 * SR))
    mix = lowpass(mix, 5200.0)
    peak = np.max(np.abs(mix))
    if peak > 0:
        mix *= 0.72 / peak
    pcm = (mix * 32767).astype(np.int16)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with wave.open(out_path, "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"music: {mood} {seconds}s -> {out_path}")


def _add(mix: np.ndarray, at: int, x: np.ndarray):
    i0 = max(0, at)
    i1 = min(len(mix), i0 + len(x))
    if i1 > i0:
        mix[i0:i1] += x[: i1 - i0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mood")
    ap.add_argument("--seconds", type=float, default=120)
    ap.add_argument("--out")
    ap.add_argument("--all", action="store_true")
    args = ap.parse_args()
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    if args.all:
        for mood in MOODS:
            render(mood, args.seconds,
                   os.path.join(root, "media", "library", "music", f"{mood}-{int(args.seconds)}.wav"))
    else:
        out = args.out or os.path.join(root, "media", "library", "music",
                                       f"{args.mood}-{int(args.seconds)}.wav")
        render(args.mood, args.seconds, out)


if __name__ == "__main__":
    main()
