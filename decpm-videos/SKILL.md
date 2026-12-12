---
name: faceless-shorts
description: Make faceless vertical YouTube Shorts (1080x1920, about 40 seconds) from a topic, with a script, code-animated visuals, an AI voiceover with word-synced captions, sound effects and an optional music bed. Use when the user asks to "make a faceless short", "make a YouTube short about X", "create a shorts video", or wants a vox-style or AI-video short. Routes to the make-short, make-ai-short or make-vox skill in this folder.
---

# Faceless Shorts

This folder is a complete workspace, not a single-file skill. Open the whole
`faceless-shorts` folder as your project in Antigravity or Claude Code and run every
command from this folder (the repo root).

## Pick the track

| The user asks for | Read and follow |
|---|---|
| A short about a topic (default) | `.agents/skills/make-short/SKILL.md` (100% code-animated, Remotion) |
| An AI video short with a recurring character | `.agents/skills/make-ai-short/SKILL.md` (paid fal video clips) |
| A vox-style, documentary or explainer short | `.agents/skills/make-vox/SKILL.md` (paper-collage layers) |

The same skills are also in `.claude/skills/` for Claude Code. TSX crash rules are in
`vidtsx-2d-generator`; sound-effect choices are in `suggest-sfx`. The project conventions
are in `AGENTS.md` (same text as `CLAUDE.md`) and the style contract is `brand.md`.

## First-time setup

1. Check that `node`/`npx`, `ffmpeg`/`ffprobe` and Python 3.10+ are on PATH. If one is
   missing, tell the user what to install instead of continuing.
2. `cd remotion && npm install`, then return to the folder root.
3. Copy `.env.example` to `.env` and ask the user to fill in `ELEVENLABS_API_KEY` (required
   for voice). `GEMINI_API_KEY` is for images (vox track) and `FAL_KEY` is for paid AI video
   clips. Never print, log or commit `.env`.
4. Only for the vox track: `pip install pillow rembg playwright && playwright install chromium`.

## Rules

- Before any step that spends API credits (ElevenLabs voice, fal clips, Gemini images),
  tell the user what will be generated and roughly what it costs.
- Render frames at phone scale and look at them before the full render.
- Example compositions for short-7, ai-1 and vox-1 need demo media that this download
  leaves out (see `NOTICE.md`); the other examples and every new short work as-is.
