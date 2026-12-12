#!/usr/bin/env python3
"""
make_beats.py — build per-video project folders from tools/content_all.py.

For each video emits:
  shorts/<id>/vo.json      simple source list (segments + lines)
  shorts/<id>/script.md    hook + beat table
  shorts/<id>/post.md      LinkedIn caption
  shorts/<id>/beats.json   machine contract (format, vo[] estimated, segments)
  remotion/src/shots/decpmN/vo.gen.ts   VO map for the composition (estimated)

Usage: python3 tools/make_beats.py            (all)
       python3 tools/make_beats.py decpm-01-paise-ki-4-kitaabein   (one)
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from content_all import VIDEOS  # noqa: E402

W, H, FPS, DUR = 1080, 1920, 30, 120


def uweight(word: str) -> float:
    """Syllabic-ish weight: Devanagari/Latin scalar count (speech time proxy)."""
    core = "".join(ch for ch in word if ch.isalnum())
    return max(1.5, len(core) + 1.2)


def est_words(text: str, start: float, end: float):
    words = [w for w in text.split() if w]
    ws = [uweight(w) for w in words]
    total = sum(ws)
    span = max(0.4, end - start)
    out, t = [], start
    for w, wt in zip(words, ws):
        d = (wt / total) * span
        out.append({"w": w, "start": round(t, 3), "end": round(t + d, 3)})
        t += d
    return out


def slug_n(idx: int) -> str:
    return f"decpm{idx}"


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else None
    for idx, v in enumerate(VIDEOS, start=1):
        if only and v["id"] != only:
            continue
        proj = os.path.join(ROOT, "shorts", v["id"])
        os.makedirs(proj, exist_ok=True)
        shot_dir = os.path.join(ROOT, "remotion", "src", "shots", slug_n(idx))
        os.makedirs(shot_dir, exist_ok=True)

        segs = v["segments"]
        seg_names = [s["name"] for s in segs]
        # beat -> segment alias (a beat may refine a broader segment)
        alias = {"problem": "stakes"}

        # group lines under their resolved segment, preserving order
        lines_by_seg: dict[str, list] = {}
        last_seg = seg_names[0]
        for beat, text in v["vo"]:
            name = beat if beat in seg_names else alias.get(beat, last_seg)
            if name not in lines_by_seg:
                lines_by_seg[name] = []
            lines_by_seg[name].append(text)
            last_seg = name

        vo, timeline_notes = [], []
        for seg in segs:
            texts = lines_by_seg.get(seg["name"], [])
            n = len(texts)
            if n == 0:
                continue
            s0, s1 = seg["start"], seg["end"]
            slot = (s1 - s0) / n
            for i, text in enumerate(texts):
                start = s0 + i * slot
                end = min(s1, start + slot - 0.35)
                vo.append({
                    "beat": seg["name"],
                    "text": text,
                    "start": round(start, 2),
                    "end": round(end, 2),
                    "words": est_words(text, start, end),
                })
                timeline_notes.append(f"| {start:5.1f}–{end:5.1f} | {seg['name']:8s} | {text} |")

        beats = {
            "id": v["id"],
            "title": v["title"],
            "composition": v["comp"],
            "format": {"width": W, "height": H, "fps": FPS, "durationSec": DUR},
            "voiceStatus": "estimate",
            "voicePlan": "edge-tts:hi-IN-MadhurNeural:rate+15%",
            "segments": segs,
            "vo": vo,
        }
        with open(os.path.join(proj, "beats.json"), "w", encoding="utf-8") as f:
            json.dump(beats, f, ensure_ascii=False, indent=2)

        with open(os.path.join(proj, "vo.json"), "w", encoding="utf-8") as f:
            json.dump({"id": v["id"], "title": v["title"], "segments": segs,
                       "vo": [{"beat": b, "text": t} for b, t in v["vo"]]},
                      f, ensure_ascii=False, indent=2)

        with open(os.path.join(proj, "post.md"), "w", encoding="utf-8") as f:
            f.write(v["post"].strip() + "\n")

        script = f"""# {v['title']} — {v['id']}

**Hook:** {v['hook']}
**Composition:** `{v['comp']}` · 1080x1920 @30fps · 120s · Hindi VO (hi-IN-MadhurNeural)

## Beat sheet

| time | beat | VO |
|---|---|---|
{chr(10).join(timeline_notes)}

## Facts used (all from the real product)
- 47 working sections · 9 role apps · 2 firm modes (GST/Non-GST) · 3 languages (EN/HI/MR)
- Projects: Skyline Tower ₹182 Cr · NH-48 ₹96 Cr · Metro U-4 ₹58 Cr · Ganesh Plaza Mall · Shivaji Nagar School
- Pain points: hazri ghost attendance · JCB-04 fuel deviation · gate short weights · month-end ₹2 Cr+ shock
"""
        with open(os.path.join(proj, "script.md"), "w", encoding="utf-8") as f:
            f.write(script)

        emit_vo_gen(shot_dir, vo)
        print(f"ok {v['id']}  lines={len(vo)}  -> {proj}")


def emit_vo_gen(shot_dir: str, vo: list):
    def esc(s: str) -> str:
        return s.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")

    lines = []
    for l in vo:
        words = ", ".join(
            "{ w: `%s`, start: %s, end: %s }" % (esc(w["w"]), w["start"], w["end"])
            for w in l["words"]
        )
        lines.append(
            "  { text: `%s`, start: %s, end: %s, words: [%s] }"
            % (esc(l["text"]), l["start"], l["end"], words)
        )
    body = (
        "// AUTO-GENERATED by tools/gen_voice_hindi.py — do not hand-edit.\n"
        "import type { VoLine } from '../../lib/decpm';\n\n"
        "export const VO: VoLine[] = [\n" + ",\n".join(lines) + ",\n];\n"
    )
    with open(os.path.join(shot_dir, "vo.gen.ts"), "w", encoding="utf-8") as f:
        f.write(body)


if __name__ == "__main__":
    main()
