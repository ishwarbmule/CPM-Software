import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { C, FONT } from "../theme";
import { BrowserShot, FocusBracket } from "./frames";
import { Callout, StatusChip } from "./overlay";

type CalloutSpec = {
  title: string;
  desc?: string;
  tone?: "brand" | "ok" | "warn" | "bad";
  at: number; // 0..1 fraction of beat duration
};
type ChipSpec = { label: string; tone: "brand" | "ok" | "warn" | "bad" | "neutral"; at: number };
type BracketSpec = { x: number; y: number; w: number; h: number; color?: string; at: number; shot?: number };

type BeatShotProps = {
  beatId: string;
  chapterId: string;
  durFrames: number;
  startFrame: number;
  kicker: string;
  title: string;
  url: string;
  file?: string; // full layout
  files?: [string, string] | [string, string, string]; // split / triple
  zoom?: [number, number];
  focus?: [number, number];
  callouts?: CalloutSpec[];
  chips?: ChipSpec[];
  brackets?: BracketSpec[];
};

/** Screenshot beat: full / split / triple layouts with callouts, chips and focus brackets. */
export const BeatShot: React.FC<BeatShotProps> = ({ chapterId, beatId, durFrames, startFrame, kicker, title, url, file, files, zoom = [1.02, 1.1], focus = [50, 45], callouts = [], chips = [], brackets = [] }) => {
  const d = durFrames;
  const layout = file ? "full" : files && files.length === 3 ? "triple" : "split";
  const bracketEls = (shotIdx: number) =>
    brackets
      .filter((b) => (b.shot ?? 0) === shotIdx)
      .map((b, i) => <FocusBracket key={i} x={b.x} y={b.y} w={b.w} h={b.h} color={b.color} delay={b.at * d} />);

  const shotH = layout === "full" ? 700 : layout === "split" ? 540 : 366;
  const shotW = layout === "full" ? 1120 : layout === "split" ? 864 : 586;

  return (
    <Sequence from={startFrame} durationInFrames={durFrames}>
      <AbsoluteFill style={{ padding: "104px 46px 92px" }}>
        <div style={{ marginBottom: 22 }}>
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 17, letterSpacing: 5, color: C.brand, textTransform: "uppercase" }}>{kicker}</div>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44, color: C.text, marginTop: 8, letterSpacing: -0.5 }}>{title}</div>
        </div>

        {layout === "full" ? (
          <div style={{ display: "flex", gap: 36, alignItems: "flex-start" }}>
            <BrowserShot file={file!} url={url} zoom={zoom} focus={focus} style={{ width: shotW, height: shotH }}>
              {bracketEls(0)}
            </BrowserShot>
            <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1 }}>
              {callouts.map((c, i) => (
                <Callout key={i} title={c.title} desc={c.desc} tone={c.tone} delay={c.at * d} />
              ))}
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 4 }}>
                {chips.map((c, i) => (
                  <StatusChip key={i} label={c.label} tone={c.tone} delay={c.at * d} />
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {layout === "split" ? (
          <>
            <div style={{ display: "flex", gap: 30 }}>
              <BrowserShot file={files![0]} url={url} zoom={zoom} focus={focus} style={{ width: shotW, height: shotH }}>
                {bracketEls(0)}
              </BrowserShot>
              <BrowserShot file={files![1]} url={url} zoom={zoom} focus={focus} style={{ width: shotW, height: shotH }}>
                {bracketEls(1)}
              </BrowserShot>
            </div>
            <div style={{ display: "flex", gap: 22, marginTop: 26 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
                {callouts.map((c, i) => (
                  <Callout key={i} title={c.title} desc={c.desc} tone={c.tone} delay={c.at * d} w={560} />
                ))}
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", flex: 1, justifyContent: "flex-end" }}>
                {chips.map((c, i) => (
                  <StatusChip key={i} label={c.label} tone={c.tone} delay={c.at * d} />
                ))}
              </div>
            </div>
          </>
        ) : null}

        {layout === "triple" ? (
          <>
            <div style={{ display: "flex", gap: 30 }}>
              {files!.map((f, i) => (
                <BrowserShot key={f} file={f} url={url} zoom={zoom} focus={focus} style={{ width: shotW, height: shotH }}>
                  {bracketEls(i)}
                </BrowserShot>
              ))}
            </div>
            <div style={{ display: "flex", gap: 22, marginTop: 28, alignItems: "center" }}>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", flex: 1 }}>
                {chips.map((c, i) => (
                  <StatusChip key={i} label={c.label} tone={c.tone} delay={c.at * d} />
                ))}
              </div>
              {callouts.map((c, i) => (
                <Callout key={i} title={c.title} desc={c.desc} tone={c.tone} delay={c.at * d} w={470} />
              ))}
            </div>
          </>
        ) : null}
      </AbsoluteFill>
    </Sequence>
  );
};
