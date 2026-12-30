import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../theme";
import { TL, type Chapter as TChapter } from "../data/access";

/** Persistent bottom progress bar with chapter segments. */
export const ProgressBar: React.FC<{ chapter: TChapter }> = ({ chapter }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const localAbs = chapter.startFrame + frame;
  const p = localAbs / TL.totalFrames;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 64, background: "rgba(7,11,16,0.88)", borderTop: `1px solid ${C.line}`, display: "flex", alignItems: "center", padding: "0 40px", gap: 18 }}>
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 17, color: C.brand, letterSpacing: 2 }}>
        DE-CPM
      </div>
      <div style={{ flex: 1, display: "flex", gap: 6, alignItems: "center" }}>
        {TL.chapters.map((c) => {
          const w = (c.durFrames / TL.totalFrames) * 100;
          const fill = Math.min(1, Math.max(0, (localAbs - c.startFrame) / c.durFrames));
          return (
            <div key={c.id} style={{ width: `${w}%`, position: "relative" }}>
              <div style={{ height: 7, borderRadius: 99, background: C.line }} />
              <div style={{ position: "absolute", top: 0, left: 0, height: 7, borderRadius: 99, width: `${fill * 100}%`, background: c.id === chapter.id ? C.brand : C.brandDeep, transition: "none" }} />
            </div>
          );
        })}
      </div>
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 17, color: C.sub, fontVariantNumeric: "tabular-nums" }}>
        {fmtTime(localAbs / TL.fps)} / 10:00
      </div>
    </div>
  );
};

function fmtTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Watermark top corners. */
export const TopChrome: React.FC<{ chapter: TChapter }> = ({ chapter }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200, mass: 0.6 } });
  return (
    <div style={{ position: "absolute", top: 0, left: 0, right: 0, display: "flex", justifyContent: "space-between", padding: "26px 40px", opacity: 0.92, pointerEvents: "none" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            background: `linear-gradient(135deg, ${C.brand}, ${C.brandDeep})`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: 16,
            color: "#04101C",
          }}
        >
          DE
        </div>
        <div>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 18, color: C.text, letterSpacing: 0.4 }}>DE-CPM · Domain Expansion</div>
          <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 14, color: C.dim }}>cpm.domainexpansion.in</div>
        </div>
      </div>
      <div style={{ textAlign: "right", opacity: s }}>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 15, color: C.brand, letterSpacing: 3 }}>CHAPTER {String(chapter.index).padStart(2, "0")}</div>
        <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 14, color: C.dim, maxWidth: 460 }}>{chapter.title}</div>
      </div>
    </div>
  );
};

/** Chapter intro lower-third (first seconds of each chapter). */
export const ChapterIntro: React.FC<{ chapter: TChapter }> = ({ chapter }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame > 150) return null;
  const s = spring({ frame, fps, config: { damping: 200, mass: 0.7 } });
  const out = interpolate(frame, [120, 150], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 40, bottom: 96, opacity: Math.min(s, out), transform: `translateY(${(1 - s) * 26}px)` }}>
      <div style={{ background: "rgba(10,15,22,0.9)", border: `1px solid ${C.line2}`, borderLeft: `5px solid ${C.brand}`, borderRadius: 14, padding: "18px 30px", backdropFilter: "blur(8px)", boxShadow: "0 20px 60px rgba(0,0,0,0.5)" }}>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 16, color: C.brand, letterSpacing: 4 }}>CHAPTER {String(chapter.index).padStart(2, "0")}</div>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 34, color: C.text, marginTop: 4 }}>{chapter.title}</div>
      </div>
    </div>
  );
};

/** Caption pill (one caption chunk). */
export const CaptionPill: React.FC<{ text: string }> = ({ text }) => {
  return (
    <div style={{ position: "absolute", bottom: 78, left: 0, right: 0, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
      <div
        style={{
          background: "rgba(6,10,15,0.86)",
          border: `1px solid ${C.line}`,
          borderRadius: 12,
          padding: "10px 26px",
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: 27,
          color: C.text,
          maxWidth: 1560,
          textAlign: "center",
          lineHeight: 1.3,
        }}
      >
        {text}
      </div>
    </div>
  );
};

/** All audio for a chapter: narration per beat + subtle SFX. */
export const ChapterAudio: React.FC<{ chapter: TChapter }> = ({ chapter }) => (
  <>
    <Sequence from={0} durationInFrames={26}>
      <Audio src={staticFile("sfx/chime.wav")} volume={0.26} />
    </Sequence>
    {chapter.beats.map((b) => (
      <Sequence key={`a-${b.id}`} from={b.startFrame} durationInFrames={b.durFrames}>
        <Audio src={staticFile(`audio/${b.id}.mp3`)} />
      </Sequence>
    ))}
    {chapter.beats.slice(1).map((b) => (
      <Sequence key={`s-${b.id}`} from={b.startFrame} durationInFrames={30}>
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.16} />
      </Sequence>
    ))}
  </>
);

/** Caption sequences for the whole chapter. */
export const ChapterCaptions: React.FC<{ chapter: TChapter }> = ({ chapter }) => (
  <>
    {chapter.beats.map((b) =>
      b.captions.map((c, i) => (
        <Sequence key={`${b.id}-${i}`} from={c.startFrame} durationInFrames={c.endFrame - c.startFrame}>
          <CaptionPill text={c.text} />
        </Sequence>
      ))
    )}
  </>
);

/** Standard beat frame: header + content, used by scenes. */
export const BeatFrame: React.FC<{ kicker: string; title: React.ReactNode; children: React.ReactNode; pad?: number }> = ({ kicker, title, children, pad = 46 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200, mass: 0.8 } });
  return (
    <AbsoluteFill style={{ padding: `${pad}px ${pad}px 90px` }}>
      <div style={{ opacity: s, transform: `translateY(${(1 - s) * -14}px)`, marginBottom: 26 }}>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 17, letterSpacing: 5, color: C.brand, textTransform: "uppercase" }}>{kicker}</div>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44, color: C.text, marginTop: 8, letterSpacing: -0.5 }}>{title}</div>
      </div>
      <div style={{ flex: 1, minHeight: 0, position: "relative" }}>{children}</div>
    </AbsoluteFill>
  );
};
