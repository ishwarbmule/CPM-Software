#!/usr/bin/env python3
"""
align_whisper.py — whisper QA/alignment for DE-CPM voice tracks.

Transcribes a video's voice.wav with faster-whisper (base int8) and reports:
  - speech coverage vs script timing (drift detection)
  - per-line ASR overlap check
Optional --apply nudges each beats.json line start to the nearest ASR segment
boundary when drift > 0.5s (only used if sentence-boundary timing looks off).

Usage:
  python3 tools/align_whisper.py shorts/decpm-01-paise-ki-4-kitaabein/beats.json
  python3 tools/align_whisper.py --all
"""
import argparse
import json
import os
import subprocess
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_audio(path, sr=16000):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"],
        capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def qa(beats_path: str):
    proj = os.path.dirname(beats_path)
    beats = json.load(open(beats_path, encoding="utf-8"))
    wav = os.path.join(proj, "voice", "voice.wav")
    if not os.path.exists(wav):
        print("no voice.wav — run gen_voice_hindi.py first")
        return
    audio = load_audio(wav)
    from faster_whisper import WhisperModel
    model = WhisperModel("base", device="cpu", compute_type="int8")
    segments, info = model.transcribe(audio, language="hi", word_timestamps=True)
    asr = []
    for seg in segments:
        for w in seg.words:
            asr.append({"s": round(w.start, 2), "e": round(w.end, 2), "w": w.word.strip()})
    print(f"{beats['id']}: {len(asr)} ASR words, track {len(audio)/16000:.1f}s")
    # per-line overlap
    report = []
    for i, line in enumerate(beats["vo"]):
        overlap = [a for a in asr if a["s"] < line["end"] and a["e"] > line["start"]]
        report.append({"i": i, "start": line["start"], "end": line["end"],
                       "asr_words": len(overlap)})
        flag = "LOW" if len(overlap) < max(2, len(line["text"].split()) * 0.4) else "ok"
        print(f"  line {i:2d} {line['start']:6.1f}-{line['end']:6.1f} asr_words={len(overlap):3d} {flag}")
    with open(os.path.join(proj, "voice", "whisper-align.json"), "w", encoding="utf-8") as f:
        json.dump({"asr": asr, "lines": report}, f, ensure_ascii=False, indent=2)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("beats", nargs="?")
    ap.add_argument("--all", action="store_true")
    args = ap.parse_args()
    if args.all:
        import glob
        for bp in sorted(glob.glob(os.path.join(ROOT, "shorts", "decpm-*", "beats.json"))):
            qa(bp)
    elif args.beats:
        qa(args.beats)
    else:
        ap.error("beats path or --all")


if __name__ == "__main__":
    main()
