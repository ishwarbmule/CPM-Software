#!/usr/bin/env python3
"""
mix_free.py — final audio mix + mux for DE-CPM reels.

Inputs per video:
  remotion/out/<Comp>.mp4         rendered (silent) video
  shorts/<id>/voice/voice.wav     edge-tts assembled narration
  media/library/music/<mood>.wav  procedural bed (auto by video mood)
  shorts/<id>/sfx-plan.json       optional cue sheet {cues:[{at_s,clip,gain_db,optional}]}

Chain: voice -> deesser-light; music -> sidechaincompress(voice) hard duck;
sfx clips -> adelay at cue times; mix bus -> loudnorm I=-16 TP=-1.5 -> mux.

Usage:
  python3 tools/mix_free.py --comp Decpm1Books --id decpm-01-paise-ki-4-kitaabein \
      --mood confident [--no-sfx]
"""
import argparse
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 44100

# per-video music mood (VIDEO-PLAN.md)
MOOD = {
    "decpm-01": "tension",
    "decpm-02": "confident",
    "decpm-03": "serious",
    "decpm-04": "investigative",
    "decpm-05": "investigative",
    "decpm-06": "confident",
    "decpm-07": "serious",
    "decpm-08": "confident",
    "decpm-09": "serious",
    "decpm-10": "uplift",
}


def run(cmd, quiet=True):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if r.returncode != 0:
        sys.exit(f"command failed: {' '.join(cmd[:6])}...\n{(r.stderr or r.stdout)[-1600:]}")
    return r.stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--comp", required=True, help="Remotion composition id, e.g. Decpm1Books")
    ap.add_argument("--id", required=True, help="video project id, e.g. decpm-01-...")
    ap.add_argument("--mood", default=None)
    ap.add_argument("--no-sfx", action="store_true")
    ap.add_argument("--out-name", default=None)
    args = ap.parse_args()

    vid = args.id.split("-")[0] + "-" + args.id.split("-")[1]
    mood = args.mood or MOOD.get(vid, "confident")

    video = os.path.join(ROOT, "remotion", "out", f"{args.comp}.mp4")
    proj = os.path.join(ROOT, "shorts", args.id)
    voice = os.path.join(proj, "voice", "voice.wav")
    bed = os.path.join(ROOT, "media", "library", "music", f"{mood}-120.wav")
    sfx_plan = os.path.join(proj, "sfx-plan.json")
    out_dir = os.path.join(proj, "output")
    os.makedirs(out_dir, exist_ok=True)
    out_name = args.out_name or f"{args.id}.mp4"
    out = os.path.join(out_dir, out_name)

    for p in (video, voice, bed):
        if not os.path.exists(p):
            sys.exit(f"missing input: {p}")

    inputs = ["-i", video, "-i", voice, "-i", bed]
    idx_sfx0 = 3
    n_sfx = 0
    cues = []
    if not args.no_sfx and os.path.exists(sfx_plan):
        plan = json.load(open(sfx_plan, encoding="utf-8"))
        for c in plan.get("cues", []):
            if c.get("optional") and os.environ.get("STRICT_SFX") != "1":
                continue
            clip = os.path.join(ROOT, "media", "library", "sfx", "clips", c["clip"] + ".wav")
            if os.path.exists(clip):
                inputs += ["-i", clip]
                cues.append((n_sfx + idx_sfx0, c))
                n_sfx += 1

    # build filter graph
    parts = []
    # voice: light de-ess + presence; split for (a) ducking key (b) mix bus
    parts.append("[1:a]highpass=f=70,lowpass=f=11000,acompressor=threshold=-18dB:ratio=2.4:attack=8:release=140,volume=1.6,asplit=2[vkey][vmix]")
    # music: bed level then duck under voice
    parts.append(f"[2:a]aresample={SR},volume=0.34,afade=t=in:st=0:d=1.5,afade=t=out:st=115:d=4[bed]")
    parts.append("[bed][vkey]sidechaincompress=threshold=0.06:ratio=12:attack=60:release=520:makeup=1[duck]")
    for i, (inp_idx, cue) in enumerate(cues):
        at_ms = int(cue["at_s"] * 1000)
        g = cue.get("gain_db", 0)
        parts.append(f"[{inp_idx}:a]aresample={SR},adelay={at_ms}|{at_ms},volume={10 ** (g / 20):.3f}[s{i}]")
    mix_in = "[vmix][duck]" + "".join(f"[s{i}]" for i in range(len(cues)))
    parts.append(f"{mix_in}amix=inputs={2 + len(cues)}:duration=first:normalize=0[pre]")
    parts.append("[pre]aresample=48000,alimiter=limit=0.891:level=false[aout]")
    fc = ";".join(parts)

    cmd = ["ffmpeg", "-v", "error", "-y", *inputs,
           "-filter_complex", fc,
           "-map", "0:v", "-map", "[aout]",
           "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
           "-t", "120", "-movflags", "+faststart", out]
    run(cmd)
    # copy final to output/
    final_dir = os.path.join(ROOT, "output")
    os.makedirs(final_dir, exist_ok=True)
    final = os.path.join(final_dir, out_name)
    subprocess.run(["cp", out, final])
    print(f"final: {out}\nfinal: {final}")


if __name__ == "__main__":
    main()
