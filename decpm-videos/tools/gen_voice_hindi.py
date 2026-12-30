#!/usr/bin/env python3
"""
gen_voice_hindi.py — edge-tts (free, Microsoft) Hindi voice track for DE-CPM reels.

Reads a video's beats.json (vo[] lines with estimated start/end), synthesizes each line
with edge-tts, collects SentenceBoundary events (exact phrase timing), time-fits overflow
lines with a gentle atempo (capped), assembles one global voice.wav, writes REAL line +
word timings back into beats.json, and re-emits the composition's vo.gen.ts.

Word timing model: sentence spans are ground truth from edge-tts; words inside a sentence
are distributed by syllabic weight (Devanagari scalar count). For QA, faster-whisper
(base int8) transcribes the assembled track and the report is written to
voice/whisper-qa.json (duration check + per-line ASR sanity — non-blocking).

Usage:
  python3 tools/gen_voice_hindi.py --beats shorts/decpm-01-paise-ki-4-kitaabein/beats.json
  python3 tools/gen_voice_hindi.py --all
  python3 tools/gen_voice_hindi.py --beats ... --voice hi-IN-SwaraNeural
"""
import argparse
import asyncio
import hashlib
import json
import os
import subprocess
import sys

import edge_tts
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_VOICE = "hi-IN-MadhurNeural"
DEFAULT_RATE = "+15%"
MAX_ATEMPO = 1.3
SR = 44100


def run(cmd, check=True):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if check and r.returncode != 0:
        sys.exit(f"command failed: {' '.join(cmd)}\n{r.stdout[-2000:]}")
    return r.stdout


def probe_duration(path: str) -> float:
    out = run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
               "-of", "default=noprint_wrappers=1:nokey=1", path])
    return float(out.strip())


def devo_weight(word: str) -> float:
    core = "".join(ch for ch in word if ch.isalnum())
    return max(1.5, len(core) + 1.2)


def split_words(text: str):
    return [w for w in text.split() if w]


async def synth_line(text: str, voice: str, rate: str, out_path: str):
    """Synthesize one line; returns (duration, sentences) where sentences are
    [(text, start_s, dur_s)] in clip-local seconds."""
    tmp_mp3 = out_path + ".raw.mp3"
    sentences = []
    comm = edge_tts.Communicate(text, voice, rate=rate)
    with open(tmp_mp3, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] in ("SentenceBoundary", "WordBoundary"):
                sentences.append({
                    "text": chunk["text"],
                    "start": chunk["offset"] / 1e7,
                    "dur": chunk["duration"] / 1e7,
                })
    dur = probe_duration(tmp_mp3)
    # trim trailing silence (>0.15s tail) for tight assembly
    run(["ffmpeg", "-v", "error", "-y", "-i", tmp_mp3,
         "-af", f"silenceremove=stop_periods=-1:stop_duration=0.15:stop_threshold=-45dB",
         "-ar", str(SR), "-ac", "1", out_path])
    dur_trim = probe_duration(out_path)
    os.remove(tmp_mp3)
    return dur_trim, sentences, dur


def build_words(sentences, line_start, atempo, span_end):
    """Distribute words inside sentence spans; scale by atempo; place globally."""
    words = []
    for sent in sentences:
        sw = split_words(sent["text"])
        if not sw:
            continue
        ws = [devo_weight(w) for w in sw]
        total = sum(ws)
        t = sent["start"]
        for w, wt in zip(sw, ws):
            d = (wt / total) * sent["dur"]
            g0 = line_start + t / atempo
            g1 = line_start + (t + d) / atempo
            if g1 <= span_end + 0.25:
                words.append({"w": w, "start": round(g0, 3), "end": round(g1, 3)})
            t += d
    return words


def assemble(voice_dir: str, placements, total_dur: float) -> str:
    """placements: [(clip_path, atempo, global_start)] -> one 44.1k mono voice.wav."""
    base = np.zeros(int(total_dur * SR) + SR // 2, dtype=np.float32)
    for clip, atempo, gstart in placements:
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", clip, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
            capture_output=True).stdout
        audio = np.frombuffer(raw, dtype=np.float32).copy()
        if abs(atempo - 1.0) > 0.01:
            tmp = clip + ".fit.wav"
            run(["ffmpeg", "-v", "error", "-y", "-i", clip,
                 "-filter:a", f"atempo={atempo:.4f}", "-ar", str(SR), "-ac", "1", tmp])
            raw = subprocess.run(
                ["ffmpeg", "-v", "error", "-i", tmp, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
                capture_output=True).stdout
            audio = np.frombuffer(raw, dtype=np.float32).copy()
            os.remove(tmp)
        # gentle head trim (~60ms) + fade in/out to avoid clicks
        head = int(0.04 * SR)
        audio = audio[head:]
        n = min(len(audio), 300)
        audio[:n] *= np.linspace(0, 1, n)
        n2 = min(len(audio), 600)
        audio[-n2:] *= np.linspace(1, 0, n2)
        i0 = int(gstart * SR)
        i1 = min(len(base), i0 + len(audio))
        if i1 > i0:
            base[i0:i1] += audio[: i1 - i0]
    peak = float(np.max(np.abs(base))) if len(base) else 0.0
    if peak > 0.95:
        base *= 0.95 / peak
    out = os.path.join(voice_dir, "voice.wav")
    import wave
    pcm = (base * 32767).astype(np.int16)
    with wave.open(out, "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    return out


def whisper_qa(voice_wav: str, vo, out_json: str, dur_sec: float):
    try:
        import faster_whisper  # noqa: F401
    except ImportError:
        return None
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", voice_wav, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
        capture_output=True).stdout
    audio = np.frombuffer(raw, dtype=np.float32)
    from faster_whisper import WhisperModel
    model = WhisperModel("base", device="cpu", compute_type="int8")
    segments, info = model.transcribe(audio, language="hi", word_timestamps=False)
    asr_lines = []
    t_all = 0.0
    for seg in segments:
        asr_lines.append({"start": round(seg.start, 2), "end": round(seg.end, 2),
                          "text": seg.text.strip()})
        t_all = max(t_all, seg.end)
    # sanity: does ASR cover roughly the same speech time?
    speech_est = sum(l["end"] - l["start"] for l in vo)
    report = {
        "speech_time_script": round(speech_est, 1),
        "asr_last_end": round(t_all, 1),
        "track_duration": round(dur_sec, 1),
        "asr_segments": asr_lines,
        "note": "QA only — captions come from edge-tts sentence spans, not ASR.",
    }
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    return report


def emit_vo_gen(shot_dir: str, vo):
    def esc(s):
        return s.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")

    lines = []
    for l in vo:
        words = ", ".join(
            "{ w: `%s`, start: %s, end: %s }" % (esc(w["w"]), w["start"], w["end"])
            for w in l.get("words", [])
        )
        lines.append("  { text: `%s`, start: %s, end: %s, words: [%s] }"
                     % (esc(l["text"]), l["start"], l["end"], words))
    body = (
        "// AUTO-GENERATED by tools/gen_voice_hindi.py — do not hand-edit.\n"
        "import type { VoLine } from '../../lib/decpm';\n\n"
        "export const VO: VoLine[] = [\n" + ",\n".join(lines) + ",\n];\n"
    )
    with open(os.path.join(shot_dir, "vo.gen.ts"), "w", encoding="utf-8") as f:
        f.write(body)


def process(beats_path: str, voice: str, rate: str, skip_qa: bool = False):
    proj = os.path.dirname(beats_path)
    beats = json.load(open(beats_path, encoding="utf-8"))
    comp = beats["composition"]
    m = __import__("re").search(r"decpm(\d+)", comp.lower())
    shot_dir = os.path.join(ROOT, "remotion", "src", "shots", f"decpm{m.group(1)}")
    voice_dir = os.path.join(proj, "voice")
    lines_dir = os.path.join(voice_dir, "lines")
    os.makedirs(lines_dir, exist_ok=True)

    total = beats["format"]["durationSec"]
    placements, updated_vo, warns = [], [], []
    meta = {"voice": voice, "rate": rate, "lines": []}

    async def gen_all():
        for i, line in enumerate(beats["vo"]):
            text = line["text"]
            h = hashlib.sha1(f"{voice}|{rate}|{text}".encode()).hexdigest()[:12]
            clip = os.path.join(lines_dir, f"line-{i:02d}-{h}.wav")
            cache_meta = clip + ".meta.json"
            if os.path.exists(clip) and os.path.exists(cache_meta):
                d = json.load(open(cache_meta, encoding="utf-8"))
                dur, sentences = d["dur"], d["sentences"]
            else:
                dur, sentences, raw_dur = await synth_line(text, voice, rate, clip)
                json.dump({"dur": dur, "sentences": sentences, "raw": raw_dur},
                          open(cache_meta, "w", encoding="utf-8"), ensure_ascii=False)
            span = line["end"] - line["start"]
            atempo = 1.0
            if dur > span and span > 0.5:
                atempo = min(MAX_ATEMPO, dur / span)
                if dur / atempo > span:
                    warns.append(f"line {i} overflows window even at atempo "
                                 f"{atempo:.2f}: {dur:.1f}s vs {span:.1f}s")
            placements.append((clip, atempo, line["start"]))
            words = build_words(sentences, line["start"], atempo, line["end"])
            last_end = max((w["end"] for w in words), default=line["start"] + dur / atempo)
            updated_vo.append({**line, "start": line["start"], "end": round(max(line["end"], last_end), 2),
                               "words": words})
            meta["lines"].append({"i": i, "clip": os.path.basename(clip), "dur": round(dur, 2),
                                  "atempo": round(atempo, 3),
                                  "fit_end": round(line["start"] + dur / atempo, 2),
                                  "window": [line["start"], line["end"]]})

    asyncio.run(gen_all())

    # global layout: ensure no overlap (shift if a fitted line bleeds into the next start)
    placements.sort(key=lambda p: p[2])
    fixed = []
    prev_end = 0.0
    for clip, atempo, gstart in placements:
        gs = max(gstart, prev_end + 0.05)
        fixed.append((clip, atempo, gs))
        prev_end = gs + probe_duration(clip) / atempo
    # propagate shifts back into vo
    for i, (clip, atempo, gs) in enumerate(fixed):
        updated_vo[i]["start"] = round(gs, 2)
        for w in updated_vo[i]["words"]:
            w["start"] = round(w["start"] + (gs - placements[i][2]), 3)
            w["end"] = round(w["end"] + (gs - placements[i][2]), 3)

    wav = assemble(voice_dir, fixed, total)
    dur_final = probe_duration(wav)
    meta["track_duration"] = round(dur_final, 2)
    meta["overflows"] = warns
    with open(os.path.join(voice_dir, "gen-meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)

    # write real timings back into beats.json
    beats["vo"] = updated_vo
    beats["voiceStatus"] = f"edge-tts:{voice}:{rate}"
    json.dump(beats, open(beats_path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    emit_vo_gen(shot_dir, updated_vo)
    print(f"voice.wav {dur_final:.1f}s -> {wav}")
    for w in warns:
        print("WARN", w)

    if not skip_qa:
        rep = whisper_qa(wav, updated_vo, os.path.join(voice_dir, "whisper-qa.json"), dur_final)
        if rep:
            print(f"whisper QA: asr_last_end={rep['asr_last_end']}s track={rep['track_duration']}s")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--beats")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--voice", default=DEFAULT_VOICE)
    ap.add_argument("--rate", default=DEFAULT_RATE)
    ap.add_argument("--skip-qa", action="store_true")
    args = ap.parse_args()
    if args.all:
        import glob
        for bp in sorted(glob.glob(os.path.join(ROOT, "shorts", "decpm-*", "beats.json"))):
            print("==", bp)
            process(bp, args.voice, args.rate, args.skip_qa)
    elif args.beats:
        process(args.beats, args.voice, args.rate, args.skip_qa)
    else:
        ap.error("--beats or --all required")


if __name__ == "__main__":
    main()
