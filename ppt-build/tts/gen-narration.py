#!/usr/bin/env python3
"""
DE-CPM demo video — narration + SFX generator.

Reads ppt-build/tts/beats.json (single source of truth), synthesises one MP3 per
beat with edge-tts (Indian English voice), captures WordBoundary events for
caption timing, and synthesises subtle UI transition SFX with numpy.

Outputs:
  ppt-build/video/public/audio/<beat>.mp3
  ppt-build/tts/out/boundaries/<beat>.json
  ppt-build/video/public/sfx/{whoosh,tick,chime}.wav
"""
import asyncio
import json
import os
import sys
import wave

import numpy as np

ROOT = "/home/z/my-project"
BEATS_PATH = os.path.join(ROOT, "ppt-build/tts/beats.json")
AUDIO_DIR = os.path.join(ROOT, "ppt-build/video/public/audio")
BOUND_DIR = os.path.join(ROOT, "ppt-build/tts/out/boundaries")
SFX_DIR = os.path.join(ROOT, "ppt-build/video/public/sfx")

SR = 48000  # SFX sample rate


def synth_sfx():
    os.makedirs(SFX_DIR, exist_ok=True)
    rng = np.random.default_rng(7)

    def save(name, sig):
        sig = np.clip(sig, -1.0, 1.0)
        pcm = (sig * 32767 * 0.9).astype(np.int16)
        path = os.path.join(SFX_DIR, name)
        with wave.open(path, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        print("sfx:", path)

    # whoosh — bandpassed noise sweep, 0.55s
    dur = 0.55
    n = int(SR * dur)
    t = np.linspace(0, dur, n)
    noise = rng.standard_normal(n)
    # crude band-pass via diff smoothing
    smooth = np.convolve(noise, np.ones(18) / 18, mode="same")
    hp = noise - smooth
    env = np.sin(np.pi * (t / dur) ** 1.6) ** 2
    sweep = hp * env
    # rising tone layered quietly for motion feel
    f = 220 + 680 * (t / dur)
    tone = 0.18 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env
    save("whoosh.wav", 0.75 * sweep + tone)

    # tick — soft UI click, 60ms
    dur = 0.06
    n = int(SR * dur)
    t = np.linspace(0, dur, n)
    sig = np.sin(2 * np.pi * 1500 * t) * np.exp(-t * 90)
    sig += 0.4 * np.sin(2 * np.pi * 2600 * t) * np.exp(-t * 130)
    save("tick.wav", 0.6 * sig)

    # chime — two-note approval, 0.9s
    dur = 0.9
    n = int(SR * dur)
    t = np.linspace(0, dur, n)
    note1 = np.sin(2 * np.pi * 880 * t) * np.exp(-t * 6.5)
    note2 = np.sin(2 * np.pi * 1108.7 * t) * np.exp(-(t - 0.16).clip(0) * 6.0) * (t > 0.16)
    sig = 0.55 * note1 + 0.6 * note2
    sig += 0.08 * np.sin(2 * np.pi * 1760 * t) * np.exp(-t * 7)
    save("chime.wav", sig)


async def synth_beat(beat_id, text, voice, rate, sem):
    async with sem:
        comm = edge_tts.Communicate(text, voice, rate=rate, volume="+0%", boundary="WordBoundary")
        words = []
        out = os.path.join(AUDIO_DIR, f"{beat_id}.mp3")
        with open(out, "wb") as f:
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    words.append(
                        {
                            "w": chunk["text"],
                            "t": round(chunk["offset"] / 1e7, 3),
                            "d": round(chunk["duration"] / 1e7, 3),
                        }
                    )
        with open(os.path.join(BOUND_DIR, f"{beat_id}.json"), "w") as f:
            json.dump({"id": beat_id, "words": words}, f)
        return beat_id, len(words)


async def main():
    only = sys.argv[1].split(",") if len(sys.argv) > 1 else None
    with open(BEATS_PATH) as f:
        cfg = json.load(f)
    os.makedirs(AUDIO_DIR, exist_ok=True)
    os.makedirs(BOUND_DIR, exist_ok=True)
    sem = asyncio.Semaphore(4)
    tasks = []
    for b in cfg["beats"]:
        if only and b["id"] not in only:
            continue
        tasks.append(synth_beat(b["id"], b["text"], cfg["voice"], cfg["rate"], sem))
    results = await asyncio.gather(*tasks)
    for beat_id, nwords in results:
        print(f"tts: {beat_id}.mp3 ({nwords} word boundaries)")
    synth_sfx()


if __name__ == "__main__":
    import edge_tts  # noqa: F401 — fail fast if missing

    asyncio.run(main())
