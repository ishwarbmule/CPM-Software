# DE-CPM — 10 LinkedIn Reels/Shorts Production Plan

**Product:** DE-CPM — One system for the site, the ledger and the file.
(Construction Project Management SaaS · 47 working sections · 9 role apps · 2 firm modes GST/Non-GST · 3 languages EN/HI/MR)

**Goal:** 10 faceless vertical reels (1080x1920, 120s each, 30fps) in Hindi voiceover with
motion animation, background music and captions — published on LinkedIn to reach Indian
construction decision-makers.

## Target audience / groups (LinkedIn)

| # | Segment | Pain we hook |
|---|---------|--------------|
| 1 | Builders & developers (₹50 Cr+ projects) | Paper ledgers, month-end surprises |
| 2 | Contractors & Class-1 A/B firms | Cash leaks: hazri, diesel, gate |
| 3 | PMC / site engineers | Re-entry of the same data 4 times |
| 4 | Construction CFOs / accountants | GST, TDS, RA bills, audit trail |
| 5 | Groups: "Construction Project Management India", "Builders Association", "Real Estate Developers India", "Civil Engineers India" | — |

**Distribution plan:** 2 reels/week, each with a Hinglish LinkedIn caption (see each
`post.md`), hashtags targeting the segments above. Hook in first 3 seconds (frame 0 is
the thumbnail), payoff in the last 15 seconds, loopable.

## Engine & pipeline (all free/local, no paid APIs)

- **Remotion** (skill engine) — code-animated frames, TSX compositions. The installed
  `hyperframes` (HeyGen HTML-to-video, in `tools-node/`) is available as an alternative
  HTML renderer, but production runs on the skill's proven Remotion pipeline.
- **ffmpeg / ffprobe** — mux, loudness, atempo.
- **edge-tts** — Hindi voice (`hi-IN-MadhurNeural` male, `hi-IN-SwaraNeural` female),
  with SentenceBoundary events for exact phrase timing.
- **faster-whisper** — ASR QA gate on the assembled voice track (duration + garble check).
- **numpy/scipy** — procedural music bed + SFX synthesis (owned, license-free).

## The 10 videos

| # | id | Hook (first 3s) | Chapter | Modules shown (real) | Mood |
|---|----|-----------------|---------|----------------------|------|
| 01 | decpm-01-paise-ki-4-kitaabein | 4 paper books eating money | Pain hook | Hazri register, diesel khata, gate register, month-end ledger → One system promise; 47 sections / 9 apps / 2 modes / 3 languages; 6-step flow | tension→confident |
| 02 | decpm-02-entry-ek-baar | Same entry typed 4 times | Core workflow | Daily Workbook, Task Broadcast + completion photos, auto-post to ledger, Daybook, P&L | confident |
| 03 | decpm-03-ghost-mazdoor | 38 names on hazri, 29 men on site | Labor leak | Labor & Mistri Hazri, Approvals Queue, Payroll-ready outputs | serious |
| 04 | decpm-04-jcb-diesel-raaz | JCB-04: 22L diesel, 4 hrs work | Fuel leak | Machinery Logbook, fuel deviation flags, alerts, reports | investigative |
| 05 | decpm-05-gate-par-kata | Slip says 28T, gate says 26.8T | Material leak | Gate & Weighbridge (gross/tare/net), Material Receipt & Issue, GRN, day-end shortage | investigative |
| 06 | decpm-06-po-se-payment | Vendor bills ka dher | Procurement chain | Vendor Master → Rate Contracts → PO → GRN 3-way match → Vendor Invoices → Payment (TDS, aging) | confident |
| 07 | decpm-07-ra-bill-gst | 25 tarikh panic | Billing/finance | RA Bills, retention, receivables aging, File Tracker, GST Filing GSTR-1/3B/9, ITC, Tax Calendar | serious→calm |
| 08 | decpm-08-boss-ka-one-pager | Boss: "P&L dikhao" | Management MIS | Project P&L (ex-GST, cost heads, WIP/EMD), Executive MIS, Excel/PDF/PPT export | confident |
| 09 | decpm-09-9-apps-ek-control | Owner ka phone = control room | Roles & security | 9 role apps, Team Accounts, Vendor Access, Security/Audit log (hashed, 12h sessions), Approvals | authoritative |
| 10 | decpm-10-poora-tour | "Software chahiye? 2 min poora tour" | Full tour + CTA | Login → Project Hub (Skyline ₹182 Cr, NH-48 ₹96 Cr, Metro U-4 ₹58 Cr, Ganesh Plaza Mall, Shivaji Nagar School) → daily ops → procurement → billing → MIS; 47/9/2/3 stats | uplift, CTA |

## 120s beat budget template

- 0–6s: HOOK (frame 0 = thumbnail, payoff visual already composed)
- 6–20s: STAKES (why this costs money)
- 20–55s: PROBLEM/CHAIN step-by-step (the module walk)
- 55–85s: SYSTEM RESPONSE (DE-CPM does X — 3 reveals)
- 85–108s: PROOF + numbers (screenshots/stat chips)
- 108–120s: CLOSE (wordmark + one-line promise, loop-friendly)

## Directory layout

```
decpm-videos/            ← this workspace (repo root for the video factory)
  shorts/decpm-01…10/    ← per-video: vo.json, script.md, beats.json, post.md, output/
  remotion/              ← TSX compositions + decpm lib
    src/shots/decpm1…10/ ← one composition per video
  tools/                 ← voice/music/sfx/mix pipeline (python)
  tools-node/            ← hyperframes install (alternative HTML renderer)
  media/library/         ← sfx clips + music beds (shared)
  output/                ← FINAL LinkedIn-ready MP4s (gitignored)
```
