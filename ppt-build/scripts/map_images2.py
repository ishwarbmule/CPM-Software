#!/usr/bin/env python3
"""
map_images2.py — Maps every screenshot embedded in the sales deck (light
captures) to the re-captured DARK shot files under ppt-build/shots/.

The deck embeds re-encoded copies, and light-vs-dark luminance differs,
so plain pixel MAE fails. We match on *structure*: gradient-edge maps are
theme-robust for the same screen (same cards, same sidebar, same tables).
An aspect-preserving edge signature + manual overrides keeps it honest.
Output: ppt-build/image-map2.json + a labeled verification sheet.
"""
import io
import json
import glob
import os

import numpy as np
from PIL import Image, ImageFilter
from pptx import Presentation

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJECT = os.path.dirname(ROOT)
DECK = os.path.join(PROJECT, "download", "DE-CPM-Presentation.pptx")
OUT = os.path.join(ROOT, "image-map2.json")
SHEET = os.path.join(ROOT, "map-verify.png")

SHOT_SIZES = {(1440, 900), (390, 844)}

# manual overrides by slide no (1-based): slide -> shot filename
MANUAL = {
    9: "desktop/app-hub.png",  # old capture was a sparse pre-seed hub
}


def edge_sig(im: Image.Image) -> np.ndarray:
    """Aspect-preserving edge signature, theme-robust."""
    w, h = im.size
    scale = 160.0 / max(w, h)
    g = im.convert("L").resize((max(1, int(w * scale)), max(1, int(h * scale))))
    a = np.asarray(g, dtype=np.float32) / 255.0
    gy = np.abs(np.diff(a, axis=0, prepend=a[:1, :]))
    gx = np.abs(np.diff(a, axis=1, prepend=a[:, :1]))
    e = np.clip(gx + gy, 0, 1)
    eimg = Image.fromarray((e * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    v = np.asarray(eimg, dtype=np.float32) / 255.0
    v = v - v.mean()
    s = v.std()
    return v / s if s > 1e-6 else v


def score(a: np.ndarray, b: np.ndarray) -> float:
    if a.shape != b.shape:
        return 9.9
    return float(-np.abs(a - b).mean())  # higher = better


def main() -> None:
    prs = Presentation(DECK)

    embedded = {}  # sha1 -> rec
    for si, slide in enumerate(prs.slides, 1):
        for shape in slide.shapes:
            if shape.shape_type != 13:
                continue
            try:
                img = shape.image
            except Exception:
                continue
            pi = Image.open(io.BytesIO(img.blob))
            if pi.size not in SHOT_SIZES:
                continue
            rec = embedded.setdefault(img.sha1, {"dims": pi.size, "sig": edge_sig(pi), "slides": set(), "blob": img.blob})
            rec["slides"].add(si)

    disk = {}
    for f in glob.glob(os.path.join(ROOT, "shots", "**", "*.png"), recursive=True):
        im = Image.open(f)
        if im.size in SHOT_SIZES:
            disk[f] = edge_sig(im)

    results = []
    for sha1, rec in embedded.items():
        slides = sorted(rec["slides"])
        override = next((v for s, v in MANUAL.items() if s in slides), None)
        cands = [(score(rec["sig"], s), p) for p, s in disk.items() if Image.open(p).size == rec["dims"]]
        cands.sort(reverse=True)
        if override:
            pick, how = override, "manual"
        else:
            pick, how = (os.path.relpath(cands[0][1], PROJECT), "auto") if cands else ("?", "none")
        results.append({
            "sha1": sha1,
            "dims": list(rec["dims"]),
            "slides": slides,
            "file": pick,
            "how": how,
            "top": [(round(sc, 3), os.path.relpath(p, PROJECT)) for sc, p in cands[:3]],
        })
        results.sort(key=lambda r: r["slides"])

    with open(OUT, "w") as fh:
        json.dump(results, fh, indent=1)

    auto_ok = sum(1 for r in results if r["how"] == "auto")
    print(f"embedded: {len(results)}  auto: {auto_ok}  manual: {len(results) - auto_ok}")
    for r in results:
        top = r["top"][0] if r["top"] else (0, "?")
        print(f"s{str(r['slides']):12s} {r['how']:6s} {r['file']}")
        if r["how"] == "auto" and len(r["top"]) > 1:
            print(f"             runner-up: {r['top'][1][1]} ({r['top'][1][0]})")

    # verification sheet: deck image | assigned dark shot
    by_file = {}
    for f in glob.glob(os.path.join(ROOT, "shots", "**", "*.png"), recursive=True):
        by_file[os.path.relpath(f, PROJECT)] = f
    cells = []
    for r in results:
        left = Image.open(io.BytesIO(rec_blob(prs, r["sha1"]))).convert("RGB") if False else None
        cells.append(r)
    build_sheet(prs, results, by_file)


def rec_blob(prs, sha1):
    for slide in prs.slides:
        for shape in slide.shapes:
            if shape.shape_type == 13:
                try:
                    img = shape.image
                except Exception:
                    continue
                if img.sha1 == sha1:
                    return img.blob
    return None


def build_sheet(prs, results, by_file):
    cw = 300
    rows = []
    for r in results:
        blob = rec_blob(prs, r["sha1"])
        if blob is None:
            continue
        li = Image.open(io.BytesIO(blob)).convert("RGB")
        ri = Image.open(by_file[r["file"]]).convert("RGB") if r["file"] in by_file else Image.new("RGB", li.size, (40, 0, 0))
        lw = cw
        lh = int(li.height * cw / li.width)
        rw = cw
        rh = int(ri.height * cw / ri.width)
        hh = max(lh, rh)
        cell = Image.new("RGB", (2 * cw + 8, hh + 18), (30, 30, 30))
        d = __import__("PIL.ImageDraw", fromlist=["ImageDraw"]).Draw(cell)
        cell.paste(li.resize((lw, lh)), (0, 16))
        cell.paste(ri.resize((rw, rh)), (cw + 8, 16))
        d.text((4, 2), f"s{r['slides']} {r['how']}", fill=(120, 220, 255))
        d.text((cw + 12, 2), os.path.basename(r["file"]), fill=(255, 220, 120))
        rows.append(cell)
    if not rows:
        return
    cols = 2
    rows_per_col = (len(rows) + cols - 1) // cols
    W = cols * (2 * cw + 8) + 24
    H = sum(c.height for c in rows[:rows_per_col]) + 20 * rows_per_col
    sheet = Image.new("RGB", (W, H), (12, 12, 12))
    y = 0
    for i, c in enumerate(rows):
        col = i // rows_per_col
        yoff = sum(cc.height + 20 for cc in rows[: i % rows_per_col])
        sheet.paste(c, (col * (2 * cw + 8 + 12) + 6, yoff))
    sheet.save(SHEET)
    print("sheet:", SHEET, sheet.size)


if __name__ == "__main__":
    main()
