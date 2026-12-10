import React from "react";
import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { C, FONT } from "../theme";
import { getBeat } from "../data/access";
import { In } from "../components/primitives";
import { BeatShot } from "../components/beatShot";
import { ThreeWayMatch } from "../components/flow";
import { Callout } from "../components/overlay";
import type { Chapter as TChapter } from "../data/access";

const URL = "cpm.domainexpansion.in/admin";

export const SceneCh5: React.FC<{ chapter: TChapter }> = () => {
  const b = (id: string) => getBeat("ch5", id);
  return (
    <>
      <BeatShot
        chapterId="ch5"
        beatId="5a"
        startFrame={b("5a").startFrame}
        durFrames={b("5a").durFrames}
        kicker="Chapter 03 · Procurement"
        title="Vendor Master & Rate Contracts"
        url={URL}
        files={["shots/desktop/vendor-directory.png", "shots/desktop/purchase-orders.png"]}
        zoom={[1.02, 1.08]}
        focus={[50, 40]}
        callouts={[
          { title: "One register for every supplier", desc: "Contacts, rates, blacklist notes — nothing lives in a diary anymore.", tone: "brand", at: 0.05 },
          { title: "Rates locked before the truck moves", desc: "The negotiated rate is the billed rate. No negotiation amnesia.", tone: "ok", at: 0.42 },
        ]}
        chips={[{ label: "PO → BILL, SAME RATE", tone: "brand", at: 0.62 }]}
        brackets={[{ x: 12, y: 18, w: 76, h: 58, at: 0.22, shot: 0 }, { x: 12, y: 18, w: 76, h: 58, at: 0.5, shot: 1 }]}
      />
      <Sequence from={b("5b").startFrame} durationInFrames={b("5b").durFrames}>
        <AbsoluteFill style={{ padding: "110px 46px 92px" }}>
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 17, letterSpacing: 5, color: C.brand }}>CHAPTER 03 · PROCUREMENT</div>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44, color: C.text, marginTop: 8 }}>GRN & the 3-Way Match</div>
          </div>
          <ThreeWayMatch frame={useFrameRel()} />
          <div style={{ position: "absolute", bottom: 110, left: 46 }}>
            <In delay={b("5b").durFrames * 0.82}>
              <Callout title="GRN & 3-Way Matching" desc="The register in DE-CPM does this automatically, document by document." tone="ok" w={560} />
            </In>
          </div>
        </AbsoluteFill>
      </Sequence>
      <BeatShot
        chapterId="ch5"
        beatId="5c"
        startFrame={b("5c").startFrame}
        durFrames={b("5c").durFrames}
        kicker="Chapter 03 · Procurement"
        title="Invoices matched. Payments disciplined."
        url={URL}
        files={["shots/desktop/vendor-invoices.png", "shots/desktop/vendor-payments.png"]}
        zoom={[1.02, 1.08]}
        focus={[50, 40]}
        callouts={[
          { title: "Matched against the same documents", desc: "No more paying for phantom cement.", tone: "brand", at: 0.03 },
          { title: "TDS deducted at line level", desc: "Not guessed at month-end — computed per line.", tone: "warn", at: 0.34 },
          { title: "Aging: who waits how long", desc: "Protect the vendors who keep your sites running.", tone: "ok", at: 0.6 },
        ]}
        chips={[{ label: "PREPARED", tone: "brand", at: 0.14 }, { label: "APPROVED", tone: "brand", at: 0.2 }, { label: "PAID", tone: "ok", at: 0.26 }]}
        brackets={[{ x: 12, y: 18, w: 76, h: 58, at: 0.18, shot: 0 }, { x: 12, y: 18, w: 76, h: 58, at: 0.45, shot: 1 }]}
      />
    </>
  );
};

// local frame for the 5b diagram
function useFrameRel() {
  return useCurrentFrame();
}
