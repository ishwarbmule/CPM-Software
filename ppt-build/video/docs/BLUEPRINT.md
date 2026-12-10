# DE-CPM — 10-Minute Product Demo & Workflow Walkthrough
## Video Architecture, Scene Script & Audio Pipeline

**Deliverable:** `download/DE-CPM-Demo-Walkthrough.mp4` (1920x1080, 30 fps, exactly 600.00 s / 18,000 frames)
**Sidecars:** `download/DE-CPM-Demo-Walkthrough.srt` (closed captions), `download/DE-CPM-Demo-Chapters.txt` (YouTube chapter markers)
**Source:** `ppt-build/video/` (Remotion 4 React + TypeScript), audio pipeline in `ppt-build/tts/`

---

## 1. Architecture

```
ppt-build/tts/beats.json ................ single source of truth: 29 narration beats,
                                          exact text, voice (en-IN-NeerjaNeural, rate +12%),
                                          8 chapter targets (50/50/75/110/80/75/90/70 s = 600 s)
        │
        ▼  python3 gen-narration.py  (edge-tts, WordBoundary events)
ppt-build/video/public/audio/*.mp3 ..... 29 narration clips
ppt-build/tts/out/boundaries/*.json .... per-word timings (for captions)
ppt-build/video/public/sfx/*.wav ....... whoosh / tick / chime (numpy-synthesised UI SFX)
        │
        ▼  bun scripts/build-timeline.mjs  (ffprobe durations + word boundaries)
ppt-build/video/src/data/timeline.json .. 18,000-frame timeline: chapter offsets,
                                          beat offsets, caption windows, exact 600.00 s
download/DE-CPM-Demo-Walkthrough.srt ... captions with restored punctuation
download/DE-CPM-Demo-Chapters.txt ...... 0:00 / 0:50 / 1:40 / 2:55 / 4:45 / 6:05 / 7:20 / 8:50
        │
        ▼  Remotion (bunx remotion render)
src/Root.tsx ............................ Composition "Main" (18,000 f) + Ch1..Ch8 chunks
src/scenes/Ch1..Ch8.tsx ................. 8 chapter scenes, 29 beats
src/components/ ......................... BrowserShot (zoom-pan camera), Phone frames,
                                          FlowNode/FlowArrow diagrams, 3-Way-Match diagram,
                                          StatusPipeline, FocusBrackets, Callouts,
                                          ProgressBar with 8 chapter segments,
                                          word-synced Captions, ChapterIntro lower-thirds
        │
        ▼  scripts/render-all.sh (per-chapter chunks, crf 30, concurrency 2)
out/Ch1..Ch8.mp4 → ffmpeg concat → download/DE-CPM-Demo-Walkthrough.mp4
```

**Grounding rule:** every workflow shown is a real screen from `cpm.domainexpansion.in`,
captured in dark mode with seeded demo data (`ppt-build/shots/`), mapped to the actual
codebase: `navGroupsFor()` in `src/components/app/shell.tsx` (all 47+ sections),
`sectionsForRole()` (role walls), the material journey
`PENDING → APPROVED → SENT_TO_VENDOR → ACCEPTED_BY_VENDOR → IN_TRANSIT → DELIVERED_PENDING_REVIEW → posted to ledger`
(`prisma/schema.prisma`), the GST/Non-GST nav split, and EN/हिंदी/मराठी dictionaries
(`src/lib/i18n/dict-sections.ts`).

**Demo data note:** the figures spoken in the narration (Skyline Tower ₹182 Cr, NH-48 ₹96 Cr,
Metro U-4 ₹58 Cr, the JCB-04 fuel-variance flag, the March shortfall story) come from the
live demo projects seeded on the production demo (`DE-GST-001…005`, `PVT-2020-006`) — the same
data visible in the screenshots. No invented features are claimed anywhere in the video.

---

## 2. Exact timeline (chapter starts match the required budget)

| Chapter | Start | Dur | Beats (start → dur) |
|---|---|---|---|
| 1 The Problem — Four Registers, Four Truths | 0:00 | 50 s | 1a 0:00·14.1s → 1b 14.1·16.9s → 1c 31.0·19.0s |
| 2 How It Works — End-to-End Flow & Project Hub | 0:50 | 50 s | 2a 0:00·23.2s → 2b 23.2·26.8s |
| 3 Admin Panel — The Owner's Control Room | 1:40 | 75 s | 3a 0:00·18.0s → 3b 18.0·19.5s → 3c 37.5·20.5s → 3d 58.0·17.0s |
| 4 Daily Site Operations — Retiring the Site Diary | 2:55 | 110 s | 4a 0:00·20.2s → 4b 20.2·19.1s → 4c 39.4·17.6s → 4d 57.0·21.4s → 4e 78.4·12.7s → 4f 91.0·19.0s |
| 5 Procurement — Indent to Invoice to Payment | 4:45 | 80 s | 5a 0:00·21.8s → 5b 21.8·25.0s → 5c 46.8·33.2s |
| 6 Client Billing, P&L, GST & Finance | 6:05 | 75 s | 6a 0:00·22.3s → 6b 22.3·19.8s → 6c 42.1·17.9s → 6d 59.9·15.1s |
| 7 Role-Based & Mobile Apps — Hard Walls | 7:20 | 90 s | 7a 0:00·22.6s → 7b 22.6·17.3s → 7c 39.9·24.2s → 7d 64.1·25.9s |
| 8 Trust, Before vs After & Rollout | 8:50 | 70 s | 8a 0:00·23.4s → 8b 23.4·21.6s → 8c 45.0·25.0s |

Total: **600.00 s = 18,000 frames** (beat rounding drift is absorbed in-chapter; the last
chapter absorbs the global rounding remainder).

---

## 3. Full narration script (as spoken, per beat)

### Chapter 1 — 0:00–0:50 · The Problem
**1a (14s)** Every contractor runs on registers. The hazri book, the diesel bhaiya's notebook,
the chowkidar's gate diary, and the accountant's month-end scramble. Four books, four versions
of the truth.

**1b (17s)** Ghost workers draw wages for shifts they never worked. Fuel disappears between the
pump and the tank. Weighbridge readings are approximate, and March closes with a two crore
surprise nobody can explain. That shortfall is real money.

**1c (19s)** DE-CPM by Domain Expansion replaces all of it with one system for the site, the
ledger and the file. Forty seven working sections. Nine role apps. GST and Non-GST firms kept
strictly separate. English, Hindi and Marathi.

### Chapter 2 — 0:50–1:40 · How It Works
**2a (23s)** Here is how it works, end to end. The owner opens the doors. Every person gets
their own login, their own URL and their own permissions. No shared passwords, ever. Site
entries are recorded once, from site phones, with photos. The owner approves with proof.
And the books close themselves.

**2b (26s)** Log in at cpm dot domainexpansion dot in and pick your firm. GST and Non-GST
companies never share a page. The Project Hub shows every contract. Skyline Tower at 182 crore.
N H 48 Package 3 at 96 crore. Metro Station U 4 at 58 crore. Click a project, and the whole
system switches to its books.

### Chapter 3 — 1:40–2:55 · Admin Panel
**3a (18s)** Chapter one. The admin panel. This is the owner's control room. The Overview shows
every project, every account and every pending decision on one screen. From here, the owner
runs the whole firm, not just one site.

**3b (20s)** Team Accounts enforces the first wall. One account, one role, one project scope.
Passwords are stored hashed, wrong attempts lock the account, and every session is signed and
expires in twelve hours. Your site engineer literally cannot see what your accountant sees.

**3c (20s)** Vendor Access is where suppliers get in, and only in. Grant a vendor their app
login. Reset it when a supervisor changes. Revoke it the day they leave. Vendors see their
orders and their dispatches. Not your rates, not your margins, not your other projects.

**3d (17s)** Firm Details holds the legal identity. GSTIN, PAN, state and address. And the
Security Audit Log remembers everything. Who logged in, what they changed, and when. Disputes
end at this screen.

### Chapter 4 — 2:55–4:45 · Daily Site Operations
**4a (20s)** Chapter two. Daily site operations, where the site diary finally retires. The
Daily Workbook and Task Broadcast send each day's work to the right phone, with priority,
deadline, and a mandatory completion photo. No photo, no closure.

**4b (19s)** Labor and Mistri Hazri counts the gang the way the site actually works. By mistri,
by gang, by shift. Counts are verified, corrections stay logged with reasons, and the wage bill
flows to accounts without anyone re-typing a single number.

**4c (18s)** The Machinery Logbook tracks hours run, fuel filled and idle time for every
machine. When JCB 04 burns more diesel per hour than its own history, the variance flag opens
on its own. Theft has nowhere to hide.

**4d (21s)** Material Receipt and Issue meets the Gate and Weighbridge Log at the gate. Every
truck gets an inward pass. Gross, tare and net weights are captured with photos, and a
shortfall is flagged the same day, not discovered in March. What entered the gate is what
entered the ledger.

**4e (13s)** Site Petty Cash records chai to clamps. Every expense categorised, running total
on top, and refill requests raised the moment the box runs low.

**4f (19s)** And when a decision is needed, it lands in one place. The Approvals Queue. Every
request arrives with full context and photos. Approve or reject with a comment, and the trail
is permanent. Nothing waits in a WhatsApp thread.

### Chapter 5 — 4:45–6:05 · Procurement
**5a (22s)** Chapter three. Procurement. It starts at the Vendor Master Directory. Every
supplier, rate contract and blacklist note in one register. Rate Contracts and Purchase Orders
lock prices before the truck moves, so the negotiated rate is the billed rate.

**5b (25s)** Then the three-way match. The Purchase Order says what you ordered. The Gate and
Weighbridge log says what physically arrived. The GRN says what the site actually accepted.
Three documents, matched line by line, before a single rupee is released. Short deliveries
surface here, automatically.

**5c (33s)** Vendor invoices are matched against those same documents, so there is no more
paying for phantom cement. Payment Management runs the discipline. Prepared, approved, paid.
TDS is deducted at line level, not guessed at month-end. Aging shows which supplier is waiting
how long, so you protect the vendors who keep your sites running. Indent to invoice to payment.
One unbroken chain, zero re-entry.

### Chapter 6 — 6:05–7:20 · Billing, P&L, GST & Finance
**6a (22s)** Chapter four. Billing and vasuli. RA bills go out in proper GST format with
retention money held per contract. Receivables Aging shows who owes what since when, and the
Government File Movement Tracker follows the bill through the client's departments. Follow-ups
happen on facts, not memory.

**6b (20s)** Project-wise P&L, excluding GST, splits every rupee into Material, Labor,
Machinery, Subcontractor, Fuel and Petty Cash, with WIP, advances and EMD accounted properly.
Which site is profitable and which is bleeding is now a one-glance answer.

**6c (18s)** GST Filing prepares GSTR 1, 3B and 9 from the same entries your site made. Bank
and Cash Management reconciles the accounts. Staff Payroll runs from approved hazri. One source
of truth, end to end.

**6d (15s)** And for the owner on the move, Executive MIS Reports filter by project, period or
vendor, and export to Excel, PDF or PowerPoint. Board meeting in an hour? The deck builds
itself.

### Chapter 7 — 7:20–8:50 · Role Apps
**7a (23s)** Chapter five. The role apps, where hard walls replace promises. The Site
Engineer's app shows deliveries, tasks and photo proof. No rates, no margins, no other
projects. He records the truth, and the system decides who may see it.

**7b (17s)** The Machine Operator gets a shift timer, a fuel request button and a breakdown
pause. When JCB 04's fuel per hour drifts, the alert reaches the operator's phone before it
reaches your month-end P&L.

**7c (24s)** The Manager approves hazri, tasks and payments from his pocket. And the Vendor
Partner app. Vendors accept a request, dispatch the vehicle with driver number, ETA and
photos, and see only their own history. Your vendor knows exactly what to deliver. And
nothing more.

**7d (26s)** Behind them, three quiet watchers. The CPM Analyst sees numbers, never names.
The Auditor gets strict read-only access. Every register, zero edit buttons. And Finance works
inside a scoped ledger. Nine apps, one database, and walls between every role.

### Chapter 8 — 8:50–10:00 · Trust & Rollout
**8a (23s)** Underneath it all. A full audit log on every action. Photo and GPS proof on
entries. Twelve-hour signed sessions. And GST and Non-GST firms that never share a page.
Hosted on Vercel with Neon Postgres. Bank-grade infrastructure, without buying a single server.

**8b (22s)** So, today versus with DE-CPM. Attendance reconciliation, half a day becomes five
minutes. Fuel theft, hidden, then flagged per machine. Billing follow-ups, phone calls, then a
file tracker. Month-end, a three-day surprise, then books that are simply closed.

**8c (25s)** Rollout takes days, not months. Day one, firm and projects set up. Day two, team
accounts and vendor logins. Day three, first site entries from real phones. Week two, first RA
bill out of the system. DE-CPM by Domain Expansion. One system for the site, the ledger and
the file.

---

## 4. Animation inventory (distinct workflows per requirement)

| Technique | Where |
|---|---|
| Animated node/flow diagram with draw-on arrows | 2a six-step flow, 5b three-way match, 5c prepared→approved→paid chips |
| Zoom-pan camera over real screenshots | all desktop beats (BrowserShot, 1.02→1.16 zoom) |
| Focus brackets (highlighted regions that track zoom) | 3b/3c/4b/4c/4e/4f/5a/5c/6a/6b/6d |
| Callout cards with staggered spring entrances | every screenshot beat |
| Status transitions (chips, variance flags) | 4c, 4d, 4f, 5c |
| Split-screen mobile phone frames | 7a/7b/7c (up to 6 phones), 4a/4d desktop splits |
| Counter roll-ups | 1c (47 sections / 9 apps) |
| Before/after table with row stagger | 8b |
| Rollout timeline with animated progress line | 8c |
| Word-synced closed captions + chapter lower-thirds + 8-segment progress bar | persistent chrome |
| Subtle UI SFX (chime at chapter starts, whoosh at beat starts; synthesised in numpy) | mixed at low volume under narration |

## 5. Render / rebuild commands

```bash
# regenerate narration (only if text changes)
python3 ppt-build/tts/gen-narration.py

# rebuild timeline + captions + chapters
cd ppt-build/video && bun scripts/build-timeline.mjs

# full render (chunked) + concat
bash scripts/render-all.sh

# single chapter test
./node_modules/.bin/remotion render Ch4 out/test.mp4 --frames=0-300
```
