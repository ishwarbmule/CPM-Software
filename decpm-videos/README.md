# DE-CPM Reels Factory — 10 Hindi LinkedIn Shorts (2 min each)

Production workspace for **10 faceless vertical reels** (1080x1920 authored @30fps,
delivered 810x1440) promoting **DE-CPM** — "One system for the site, the ledger and the
file" (construction project management SaaS · 47 working sections · 9 role apps · 2 firm
modes GST/Non-GST · 3 languages EN/HI/MR).

Built on the **faceless-shorts** skill (Remotion code-animated pipeline) with a fully
free/local audio stack. `hyperframes` (HeyGen HTML-to-video) is installed under
`tools-node/` as an alternative renderer but production runs on the skill's Remotion
engine.

## Pipeline (all free, no paid APIs)

| Stage | Tool | Output |
|---|---|---|
| Script + beats | `tools/content_all.py` → `tools/make_beats.py` | `shorts/<id>/beats.json` (vo[] + segments) |
| Voice (Hindi) | `tools/gen_voice_hindi.py` — **edge-tts** `hi-IN-MadhurNeural`, sentence-boundary timing, atempo fit ≤1.3, faster-whisper QA | `shorts/<id>/voice/voice.wav` + retimed beats.json + `remotion/src/shots/decpmN/vo.gen.ts` |
| Whisper QA | `tools/align_whisper.py` — **faster-whisper** base int8 | `shorts/<id>/voice/whisper-align.json` |
| SFX | `tools/gen_sfx_free.py` — numpy synth library (whoosh/riser/impact/pop/click/chime/stamp) | `media/library/sfx/` + `shorts/<id>/sfx-plan.json` |
| Music | `tools/gen_music_free.py` — procedural beds, 6 moods | `media/library/music/<mood>-120.wav` |
| Animation | Remotion compositions per video (`remotion/src/shots/decpm1..10/`), scene times derived from real VO timings | `remotion/out/<Comp>.mp4` |
| Final mix | `tools/mix_free.py` — voice + ducked music (sidechain) + SFX bus → loudnorm -16 LUFS, mux | `output/decpm-NN-*.mp4` |

## The 10 videos

| # | id | Title | Modules (real) |
|---|----|-------|----------------|
| 01 | decpm-01-paise-ki-4-kitaabein | पैसे की 4 किताबें | 4 pain books → One system |
| 02 | decpm-02-entry-ek-baar | Entry सिर्फ एक बार | Daily Workbook → auto ledger |
| 03 | decpm-03-ghost-mazdoor | Ghost मजदूर का खेल | Labor & Mistri Hazri + Approvals |
| 04 | decpm-04-jcb-diesel-raaz | JCB-04 का diesel राज़ | Machinery Logbook + fuel flags |
| 05 | decpm-05-gate-par-kata | Gate पर कटता है | Gate & Weighbridge + GRN |
| 06 | decpm-06-po-se-payment | PO से Payment तक | Procurement chain + 3-way match |
| 07 | decpm-07-ra-bill-gst | RA Bill और GST | RA Bills + GSTR-1/3B/9 + ITC |
| 08 | decpm-08-boss-ka-one-pager | Boss का one-pager | P&L + Executive MIS exports |
| 09 | decpm-09-9-apps-ek-control | 9 apps, एक control room | Role apps + Admin/Security |
| 10 | decpm-10-poora-tour | पूरा tour — 2 मिनट | Full tour + demo CTA |

LinkedIn captions per video: `shorts/<id>/post.md`.

## Rebuild everything

```bash
python3 tools/make_beats.py                                  # scripts -> beats
python3 tools/gen_voice_hindi.py --all                       # Hindi voice (edge-tts)
python3 tools/gen_sfx_free.py                                # SFX library
python3 tools/gen_music_free.py --all                        # music beds
cd remotion && npm run gen && npm run render                 # all compositions
cd .. && for id in decpm-*; do comp=$(jq -r .composition shorts/$id/beats.json); \
  python3 tools/mix_free.py --comp $comp --id $id; done      # final mixes -> output/
```

## Repo layout

```
decpm-videos/
  VIDEO-PLAN.md          audience + 10-video plan
  shorts/decpm-*/        vo.json, script.md, beats.json, post.md, sfx-plan.json, voice/, output/
  remotion/              TSX compositions + src/lib/decpm.tsx (shared design system)
  tools/                 python pipeline (voice/music/sfx/mix) + tools-node (hyperframes)
  media/library/         shared sfx + music   media/projects/assets/ real product screenshots
  output/                FINAL LinkedIn-ready MP4s (committed)
```

`.env` is not required — the whole stack is local/procedural.
