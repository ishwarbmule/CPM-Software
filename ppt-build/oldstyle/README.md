# DE-CPM Presentation — 38-slide light-theme deck rebuild

Rebuilds the original 38-slide sales deck (reference scans in
`../reference/old-deck-screenshots/`) with the exact same design, copy and
Manrope typography — but with **real dark-mode screenshots** of the live
software embedded in every browser frame and phone mockup (the original
renders shipped with broken-image placeholders).

## Pipeline

1. `gen_slides.py` — builds `slides.html`: 38 slides at 1490x830, pure
   HTML/CSS (design tokens sampled from the reference scans:
   page `#F7F9FC`, ink `#0A1B33`, brand blue `#1E40AF`, sky `#38BDF8`,
   gradient underline `#2563EB -> #38BDF8`, amber SIGNAL callouts,
   mac-chrome browser frames, navy phone bezels). Copy is verbatim from
   the original slides.
2. `render.py` — Playwright screenshots every `.slide` element at
   deviceScaleFactor=2 into `render/slide-NN.png` (2980x1660 each).
3. `build_pptx.py` — assembles `download/DE-CPM-Presentation.pptx`
   (38 full-bleed slides, 13.333x7.5 in).
4. PDF: `soffice --headless --convert-to pdf DE-CPM-Presentation.pptx`
   -> `download/DE-CPM-Presentation.pdf`.

## Assets

- `shots/desktop/`, `shots/mobile/` — copies of the dark captures from
  `../shots/` used by the deck (login hub, project hub, admin panel tabs,
  dashboard, 40+ operations sections, analyst/auditor desktops, and the
  engineer/operator/manager/vendor mobile apps).
- `photos/` — watermark-free construction photography (image-search
  sourced): crane-sky, crane-city, pour-site, pour-screed, desk-compliance,
  engineer-app, laptop-desk.
- Fonts: Manrope woff2 in `../assets/fonts/` (self-hosted, no network at
  render time).

## Notable data screenshots

- `pnl.png` — real Project-wise P&L (Skyline Tower: revenue ₹6.20 Cr,
  net profit ₹2.60 Cr, margin 41.9%).
- `m-operator-shift-running.png` — operator shift with running timer,
  PAUSE/STOP controls (captured live, then the shift was stopped with a
  diesel log to restore demo state).
