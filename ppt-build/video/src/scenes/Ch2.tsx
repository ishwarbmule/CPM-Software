import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { C, FONT } from "../theme";
import { getBeat } from "../data/access";
import { In } from "../components/primitives";
import { BrowserShot } from "../components/frames";
import { Callout, StatusChip } from "../components/overlay";
import { SixStepFlow } from "../components/flow";
import type { Chapter as TChapter } from "../data/access";

export const SceneCh2: React.FC<{ chapter: TChapter }> = ({ chapter }) => (
  <>
    <Sequence from={getBeat("ch2", "2a").startFrame} durationInFrames={getBeat("ch2", "2a").durFrames}>
      <Beat2a dur={getBeat("ch2", "2a").durFrames} />
    </Sequence>
    <Sequence from={getBeat("ch2", "2b").startFrame} durationInFrames={getBeat("ch2", "2b").durFrames}>
      <Beat2b dur={getBeat("ch2", "2b").durFrames} />
    </Sequence>
  </>
);

const Beat2a: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "absolute", top: 84, left: 110 }}>
        <In>
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 17, letterSpacing: 5, color: C.brand }}>HOW IT WORKS</div>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 48, color: C.text, marginTop: 8 }}>Six steps. One unbroken chain.</div>
        </In>
      </div>
      <div style={{ marginTop: 120 }}>
        <SixStepFlow frame={frame} duration={dur} />
      </div>
      {frame > dur - 36 ? (
        <div style={{ position: "absolute", bottom: 112, left: 0, right: 0, textAlign: "center", fontFamily: FONT, fontWeight: 600, fontSize: 24, color: C.sub }}>
          Entries are recorded once — the ledger, approvals and files follow on their own.
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const Beat2b: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const swap = interpolate(frame, [dur * 0.22, dur * 0.3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ padding: "110px 46px 90px" }}>
      <div style={{ marginBottom: 24, opacity: 1 }}>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 17, letterSpacing: 5, color: C.brand }}>LOG IN → PROJECT HUB</div>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44, color: C.text, marginTop: 8 }}>Firm first. Then project.</div>
      </div>
      <div style={{ display: "flex", gap: 36, alignItems: "flex-start" }}>
        <div style={{ position: "relative", width: 1180, height: 738 }}>
          <BrowserShot
            file="shots/desktop/login-hub.png"
            url="cpm.domainexpansion.in/login"
            zoom={[1, 1.05]}
            style={{ position: "absolute", inset: 0, opacity: 1 - swap }}
          />
          <BrowserShot
            file="shots/desktop/app-hub.png"
            url="cpm.domainexpansion.in/app"
            zoom={[1.02, 1.1]}
            focus={[50, 42]}
            style={{ position: "absolute", inset: 0, opacity: swap }}
          />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1 }}>
          <Callout title="GST & Non-GST firms" desc="Two companies, two books — never a shared page." tone="brand" delay={dur * 0.12} />
          <Callout title="Skyline Tower · ₹182 Cr" desc="DE-GST-001 · Government" tone="ok" delay={dur * 0.3} />
          <Callout title="NH-48 Pkg 3 · ₹96 Cr" desc="DE-GST-002 · Highway package" tone="ok" delay={dur * 0.38} />
          <Callout title="Metro Station U-4 · ₹58 Cr" desc="DE-GST-004 · Metro contract" tone="ok" delay={dur * 0.46} />
          <Callout title="One click switches books" desc="Every register below the hub belongs to that project." delay={dur * 0.6} />
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <StatusChip label="GOVT / PRIVATE" tone="brand" delay={dur * 0.52} />
            <StatusChip label="FIRM-ISOLATED" tone="ok" delay={dur * 0.56} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
