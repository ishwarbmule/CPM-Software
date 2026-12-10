#!/usr/bin/env bun
/**
 * build-timeline.mjs — turns narration audio + word boundaries into the
 * exact 600s (18000-frame @30fps) timeline used by the Remotion composition,
 * plus SRT captions and YouTube-style chapter markers.
 *
 * Outputs:
 *   ppt-build/video/src/data/timeline.json
 *   download/DE-CPM-Demo-Walkthrough.srt
 *   download/DE-CPM-Demo-Chapters.txt
 *   ppt-build/tts/out/timeline-report.txt
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = "/home/z/my-project";
const BEATS = JSON.parse(fs.readFileSync(`${ROOT}/ppt-build/tts/beats.json`, "utf8"));
const AUDIO_DIR = `${ROOT}/ppt-build/video/public/audio`;
const FPS = 30;
const TOTAL_SECONDS = 600;
const MIN_TAIL = 0.7; // breath after narration inside a beat
const FALLBACK_TAIL = 0.55; // when chapter is tight

function audioDur(id) {
  const out = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `${AUDIO_DIR}/${id}.mp3`]).toString().trim();
  return parseFloat(out);
}

// chunk word boundaries into caption groups (<=9 words, break on punctuation)
// edge-tts strips punctuation from boundary words, so re-attach it from the
// original narration text (aligned word-by-word).
function captionChunks(words, audioDur, text) {
  const tokens = text.split(/\s+/);
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, "");
  let ti = 0;
  const spoken = [];
  for (const w of words) {
    let token = w.w;
    if (ti < tokens.length && norm(tokens[ti]) === norm(w.w)) {
      token = tokens[ti];
      ti++;
    }
    spoken.push({ w: token, t: w.t, d: w.d });
  }
  // fold skipped tokens that are pure punctuation onto previous word
  const chunks = [];
  let cur = [];
  for (const w of spoken) {
    cur.push(w);
    const isBreak = /[.?!]$/.test(w.w) || cur.length >= 9;
    if (isBreak) {
      chunks.push(cur);
      cur = [];
    }
  }
  if (cur.length) chunks.push(cur);
  const mapped = chunks
    .map((c) => {
      const start = Math.max(0, c[0].t - 0.18);
      const end = Math.min(audioDur, c[c.length - 1].t + c[c.length - 1].d + 0.4);
      return { start, end, text: c.map((x) => x.w).join(" ").replace(/\s+([,.?!])/g, "$1") };
    })
    .filter((c) => c.end > c.start);
  // enforce monotonic, non-overlapping caption windows
  for (let i = 1; i < mapped.length; i++) {
    if (mapped[i].start < mapped[i - 1].end) {
      mapped[i - 1].end = Math.max(mapped[i - 1].start + 0.3, mapped[i].start - 0.05);
    }
  }
  return mapped.filter((c) => c.end > c.start);
}

const chaptersOut = [];
const srtLines = [];
const chapterMarkers = [];
let absolute = 0; // seconds
let srtIdx = 1;

for (const ch of BEATS.chapters) {
  const beats = BEATS.beats.filter((b) => b.chapter === ch.id);
  const durs = beats.map((b) => audioDur(b.id));
  const base = durs.map((d) => d + MIN_TAIL);
  let sum = base.reduce((a, b) => a + b, 0);
  let tails = beats.map(() => MIN_TAIL);
  let slack = ch.targetSeconds - sum;
  if (slack < 0) {
    // shrink tails uniformly
    const need = -slack;
    const per = Math.min(need / beats.length, MIN_TAIL - FALLBACK_TAIL);
    tails = tails.map((t) => t - per);
    sum = base.reduce((a, b, i) => a + durs[i] + tails[i], 0);
    slack = ch.targetSeconds - sum;
  }
  let extra = beats.map(() => 0);
  if (slack > 0) {
    // distribute slack proportionally (weights = base durations)
    const wsum = base.reduce((a, b) => a + b, 0);
    extra = beats.map((_, i) => (slack * base[i]) / wsum);
  }
  // seconds -> frames
  const beatFrames = beats.map((_, i) => Math.round((durs[i] + tails[i] + extra[i]) * FPS));
  let chFrames = beatFrames.reduce((a, b) => a + b, 0);

  const chapterOut = { id: ch.id, index: ch.index, title: ch.title, startFrame: 0, durFrames: 0, beats: [] };
  let rel = 0;
  beats.forEach((b, i) => {
    const startF = rel;
    const dF = beatFrames[i];
    const words = JSON.parse(fs.readFileSync(`${ROOT}/ppt-build/tts/out/boundaries/${b.id}.json`, "utf8")).words;
    const caps = captionChunks(words, durs[i], b.text).map((c) => ({
      startFrame: startF + Math.round(c.start * FPS),
      endFrame: startF + Math.round(c.end * FPS),
      text: c.text,
    }));
    chapterOut.beats.push({ id: b.id, startFrame: startF, durFrames: dF, audioDur: durs[i], captions: caps });
    // srt (absolute)
    for (const c of caps) {
      const a0 = absolute + c.startFrame / FPS;
      const a1 = absolute + c.endFrame / FPS;
      srtLines.push(`${srtIdx}\n${srtTime(a0)} --> ${srtTime(a1)}\n${c.text}\n`);
      srtIdx++;
    }
    rel += dF;
  });

  // rounding drift inside chapter -> absorb in last beat
  const targetChFrames = Math.round(ch.targetSeconds * FPS);
  const drift = chFrames - targetChFrames;
  if (drift !== 0) {
    chapterOut.beats[chapterOut.beats.length - 1].durFrames -= drift;
    chFrames -= drift;
  }
  chapterOut.durFrames = chFrames;
  chapterOut.startFrame = Math.round(absolute * FPS);
  chaptersOut.push(chapterOut);
  chapterMarkers.push({ seconds: absolute, title: `${ch.index}. ${ch.title}` });
  absolute += chFrames / FPS;
}

// global exactness: force total = 18000 frames
const totalFrames = chaptersOut.reduce((a, c) => a + c.durFrames, 0);
const diff = TOTAL_SECONDS * FPS - totalFrames;
if (diff !== 0) {
  const last = chaptersOut[chaptersOut.length - 1];
  last.beats[last.beats.length - 1].durFrames += diff;
  last.durFrames += diff;
}

function srtTime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.round((sec - Math.floor(sec)) * 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}
function markerTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

const timeline = { fps: FPS, width: 1920, height: 1080, totalFrames: TOTAL_SECONDS * FPS, chapters: chaptersOut };
fs.mkdirSync(`${ROOT}/ppt-build/video/src/data`, { recursive: true });
fs.writeFileSync(`${ROOT}/ppt-build/video/src/data/timeline.json`, JSON.stringify(timeline, null, 1));
fs.writeFileSync(`${ROOT}/download/DE-CPM-Demo-Walkthrough.srt`, srtLines.join("\n"));
fs.writeFileSync(
  `${ROOT}/download/DE-CPM-Demo-Chapters.txt`,
  chapterMarkers.map((c) => `${markerTime(c.seconds)} ${c.title}`).join("\n") + "\n"
);

// report
const rep = [];
rep.push(`fps=${FPS} totalFrames=${TOTAL_SECONDS * FPS} totalSeconds=${(chaptersOut.reduce((a, c) => a + c.durFrames, 0) / FPS).toFixed(2)}`);
for (const c of chaptersOut) {
  rep.push(`${c.id} "${c.title}" start=${(c.startFrame / FPS).toFixed(2)}s dur=${(c.durFrames / FPS).toFixed(2)}s (target ${BEATS.chapters.find((x) => x.id === c.id).targetSeconds})`);
  for (const b of c.beats) rep.push(`   ${b.id} start=${(b.startFrame / FPS).toFixed(2)} dur=${(b.durFrames / FPS).toFixed(2)} audio=${b.audioDur.toFixed(2)} caps=${b.captions.length}`);
}
fs.writeFileSync(`${ROOT}/ppt-build/tts/out/timeline-report.txt`, rep.join("\n"));
console.log(rep.join("\n"));
console.log("timeline.json written; total frames:", chaptersOut.reduce((a, c) => a + c.durFrames, 0));
