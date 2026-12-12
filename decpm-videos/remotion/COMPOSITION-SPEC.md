# DE-CPM reel composition spec — READ FULLY before writing code

You are writing ONE Remotion composition for the DE-CPM reel series. Read
`src/lib/decpm.tsx` (the shared design system) and `src/shots/decpm1/Decpm1Books.tsx`
(the reference implementation) first. Your file replaces the stub at
`src/shots/decpmN/<Comp>.tsx`.

## Hard rules (renders crash otherwise)

- 1080x1920 @30fps, `durationInSeconds: 120`. Export `compositionConfig` + default component.
- Frame-based only: `useCurrentFrame()`, `interpolate`, `prog()`. NO useState/useEffect/
  setTimeout/CSS transitions/animations. No randomness except module-level seeded arrays.
- `interpolate` input ranges strictly increasing; ALWAYS clamp with `extrapolateLeft/Right: 'clamp'`
  or use the `prog(t,a,b)` helper (already clamped).
- Easing: use `EASE_OUT`/`EASE_INOUT` from lib or `Easing.bezier(...)`. Never `Easing.out(...)`.
- NO emoji glyphs — headless Chromium has no emoji font; they render as tofu boxes. Use
  plain text, letters, or simple unicode (✓ ₹ —) only.
- All text uses the lib fonts via inline fontFamily strings exactly like Decpm1Books does
  ('Noto Sans Devanagari, sans-serif' for Hindi, 'JetBrains Mono, monospace' for numbers,
  'Space Grotesk, sans-serif' for Latin display).
- Import VO: `import { VO } from './vo.gen'` (exists — real edge-tts timings). Derive ALL
  scene anchor times from VO line starts: `const S = { x: VO[k]?.start ?? fallback, ... }`.
  Never hardcode scene times.

## Scene structure pattern (copy from Decpm1Books)

- ONE persistent canvas; scenes are absolutely-positioned layers whose opacity enters AND
  exits: `opacity: enter * (1 - exit)`. No persistent full-screen dark veils.
- `HindiCaptions lines={VO} y={1560}` mounted at root (always).
- `ProgressDots total={N}` at root reflecting the current segment.
- `SectionTag` per segment, `Kicker`/`BigTitle` for hooks.
- Frame 0 must be FULLY COMPOSED (thumbnail-grade): hook visuals visible at t=0 with
  settle-scale/fade, no fade-from-black. Use `at={-0.6}` style negative entrances or
  `settled` props where available.
- Safe areas: keep critical content above y=1420 (captions sit at 1560); right rail 160px.
- Loop-friendly ending: the last frame should visually echo frame 0 (wordmark/hook motif)
  — crossfade in the final ~2s is fine.

## Real product screenshots

Available under `staticFile('projects/assets/<file>.png')`. Use `BrowserFrame` (desktop
shots, 16:9) or `PhoneFrame` (mobile shots, tall). Relevant files per video are listed in
your task prompt. Only use files from that list (they are real product screens; do not
invent file names). Screenshots are dark-theme app UI — they blend into DE.bg.

## Voice + facts

Your video's beats.json: `shorts/<id>/beats.json` — read it for the exact VO lines and
segment windows. Facts are product-real; do not invent numbers beyond what the VO says.

## What NOT to do

- Do NOT edit shared files (src/lib/decpm.tsx, src/fonts.ts, src/Root.tsx, registry, scripts).
  If you need a small helper, define it INSIDE your shot file.
- Do NOT run `npm run gen` (registry is pre-generated with your stub).
- Do NOT render the full video. Do NOT touch voice/music/mix.

## Verify (required)

1. `cd remotion && npx tsc --noEmit` — must be clean.
2. Render QA stills at phone scale (frames = seconds x 30):
   `node scripts/frames.mjs <CompId> 0,<keyframes in FRAMES>,3599 --scale=0.5`
   Include frame 0, one frame per scene segment (use S.* times x 30), and 3599.
3. READ every PNG (they land in out/qa/). Check: frame 0 composed; no text overflow;
   no overlap with captions; scene transitions clean; nothing in the bottom 340px/right 160px.
4. Fix and re-render frames until clean.
5. Report: what scenes you built, screenshot files used, QA frames checked, any caveats.
