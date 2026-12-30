# -*- coding: utf-8 -*-
"""Assembles the 38 rendered slide PNGs into a 16:9 PPTX (full-bleed images)."""
import os, glob
from pptx import Presentation
from pptx.util import Inches

HERE = os.path.dirname(os.path.abspath(__file__))
RENDER = os.path.join(HERE, "render")
OUT = "/home/z/my-project/download/DE-CPM-Presentation.pptx"
os.makedirs(os.path.dirname(OUT), exist_ok=True)

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
blank = prs.slide_layouts[6]

pngs = sorted(glob.glob(os.path.join(RENDER, "slide-*.png")))
print("slides found:", len(pngs))
for p in pngs:
    s = prs.slides.add_slide(blank)
    s.shapes.add_picture(p, 0, 0, width=prs.slide_width, height=prs.slide_height)

prs.save(OUT)
print("saved", OUT, "size:", os.path.getsize(OUT))
