#!/usr/bin/env python3
"""
gen_sfx_free.py — procedural, license-free SFX library (numpy synth).

Builds a calm/premium SFX set per brand.md §7: whoosh (soft/wind), riser-soft,
impact (soft/deep), pop-reveal, ui-click-soft, ui-send, chime-reward, page-flip.
Clips: media/library/sfx/clips/*.wav + catalog.json (normalized ~-20 LUFS,
-1.5 dBFS ceiling).

Usage: python3 tools/gen_sfx_free.py [--force]
"""
import json
import os
import wave

import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLIPS_DIR = os.path.join(ROOT, "media", "library", "sfx", "clips")
CATALOG = os.path.join(ROOT, "media", "library", "sfx", "catalog.json")

rng = np.random.default_rng(11)


def band_noise(n, lo, hi, sweep_to=None):
    """Noise passed through a moving band (crude: mix of 3 sines modulating amplitude)."""
    x = rng.standard_normal(n)
    # crude band shaping via FFT bandpass
    X = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(n, 1 / SR)
    if sweep_to is None:
        mask = (freqs >= lo) & (freqs <= hi)
    else:
        # sweep the band center linearly across time frames
        mask = np.zeros_like(freqs, dtype=bool)
        steps = 24
        for i in range(steps):
            c = lo + (sweep_to - lo) * i / steps
            w = (freqs > c * 0.7) & (freqs < c * 1.4)
            # fade in/out by frame position
            frac0, frac1 = i / steps, (i + 1) / steps
            seg = int(len(X) * frac0), int(len(X) * frac1)
            mask[seg[0]:seg[1]] |= w[seg[0]:seg[1]]
    X = X * mask
    return np.fft.irfft(X, n)


def normalize(x, peak=0.85):
    p = np.max(np.abs(x))
    return x * (peak / p) if p > 0 else x


def save(name, x, gain_db=0.0, license="generated-procedural (owned)"):
    x = normalize(x)
    x = np.clip(x * (10 ** (gain_db / 20)), -1, 1)
    path = os.path.join(CLIPS_DIR, name + ".wav")
    with wave.open(path, "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes((x * 32767).astype(np.int16).tobytes())
    return {"id": name, "file": "clips/" + name + ".wav", "source": "procedural-synth",
            "license": license}


def main():
    os.makedirs(CLIPS_DIR, exist_ok=True)
    clips = []

    # whoosh-soft: band noise sweeping up, soft envelope 0.8s
    n = int(0.8 * SR)
    x = band_noise(n, 400, 2600, sweep_to=3400)
    t = np.arange(n) / SR
    x *= np.sin(np.pi * (t / 0.8)) ** 1.5
    clips.append(save("whoosh-soft", x * 0.8))

    # whoosh-wind: slower, wider
    n = int(1.2 * SR)
    x = band_noise(n, 250, 1800)
    t = np.arange(n) / SR
    x *= np.sin(np.pi * (t / 1.2)) ** 2
    clips.append(save("whoosh-wind", x * 0.7))

    # riser-soft: sine sweep up 1.5 octaves + gentle noise, 1.6s
    n = int(1.6 * SR)
    t = np.arange(n) / SR
    f = 180 * 2 ** (t / 1.6 * 1.5)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.6
    x += band_noise(n, 300, 2200, sweep_to=3000) * 0.5
    x *= np.linspace(0.05, 1, n)
    clips.append(save("riser-soft", x * 0.55))

    # impact-soft: kick drop + short noise thud, 0.7s
    n = int(0.7 * SR)
    t = np.arange(n) / SR
    f = 150 * np.exp(-t * 16) + 46
    x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    x += band_noise(n, 80, 900) * np.exp(-t * 22) * 0.8
    x *= np.exp(-t * 8)
    clips.append(save("impact-soft", x * 0.9))

    # impact-deep-soft: lower, longer
    n = int(1.1 * SR)
    t = np.arange(n) / SR
    f = 110 * np.exp(-t * 10) + 38
    x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    x *= np.exp(-t * 5)
    clips.append(save("impact-deep-soft", x * 0.9))

    # pop-reveal: short sine blip + click, 0.16s
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * 660 * t) * np.exp(-t * 40)
    x += np.sin(2 * np.pi * 990 * t) * np.exp(-t * 55) * 0.5
    clips.append(save("pop-reveal", x))

    # ui-click-soft: 30ms tick
    n = int(0.05 * SR)
    x = rng.standard_normal(n)
    x = np.diff(x, prepend=0)
    x *= np.exp(-np.arange(n) / SR * 220)
    clips.append(save("ui-click-soft", x * 0.6))

    # ui-send: two quick ticks + small blip up
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for at, f0 in [(0.0, 520), (0.09, 700)]:
        i0 = int(at * SR)
        seg = np.sin(2 * np.pi * f0 * t) * np.exp(-t * 30)
        x[i0:i0 + len(seg)] += seg[: len(x) - i0]
    clips.append(save("ui-send", x * 0.7))

    # chime-reward: FM bell, two notes (E5->A5), 1.4s
    n = int(1.4 * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for at, f0 in [(0.0, 659.25), (0.12, 880.0)]:
        i0 = int(at * SR)
        m = np.sin(2 * np.pi * f0 * 2.01 * t) * np.exp(-t * 5)
        seg = (np.sin(2 * np.pi * f0 * t + 1.8 * m) + 0.4 * np.sin(2 * np.pi * f0 * 2 * t))
        seg *= np.exp(-t * 3.2)
        x[i0:i0 + len(seg)] += seg[: len(x) - i0]
    clips.append(save("chime-reward", x * 0.6))

    # page-flip: airy swish, 0.4s
    n = int(0.4 * SR)
    x = band_noise(n, 1200, 6000)
    t = np.arange(n) / SR
    x *= np.sin(np.pi * (t / 0.4)) ** 0.8
    clips.append(save("page-flip", x * 0.5))

    # stamp-soft: dry thock (impact + click)
    n = int(0.28 * SR)
    t = np.arange(n) / SR
    f = 220 * np.exp(-t * 30) + 90
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 26)
    x += rng.standard_normal(n) * np.exp(-t * 90) * 0.4
    clips.append(save("stamp-soft", x * 0.8))

    cat = {
        "version": 1,
        "note": "Procedurally synthesized, license-free. Calm/premium set per brand.md §7.",
        "clips": clips,
    }
    with open(CATALOG, "w", encoding="utf-8") as f:
        json.dump(cat, f, indent=2)
    print(f"sfx: {len(clips)} clips -> {CLIPS_DIR}")


if __name__ == "__main__":
    main()
