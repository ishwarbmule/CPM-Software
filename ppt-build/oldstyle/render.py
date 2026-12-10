# -*- coding: utf-8 -*-
"""Renders each .slide element of slides.html to a 2x PNG via Playwright."""
import os, glob
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "render")
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none"])
    pg = b.new_page(viewport={"width": 1490, "height": 900}, device_scale_factor=2)
    pg.goto("file://" + os.path.join(HERE, "slides.html"))
    pg.wait_for_timeout(1200)
    # wait for all images
    pg.evaluate("""() => Promise.all([...document.images].map(im =>
        im.complete ? 1 : new Promise(r => { im.onload = r; im.onerror = r; })))""")
    pg.wait_for_timeout(400)
    slides = pg.query_selector_all(".slide")
    print("found", len(slides), "slides")
    for i, el in enumerate(slides, 1):
        path = os.path.join(OUT, "slide-%02d.png" % i)
        el.screenshot(path=path)
        print("rendered", path)
    b.close()
print("DONE")
