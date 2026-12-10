import React from "react";
import { AbsoluteFill, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT, FONT_DEVA } from "../theme";
import { getBeat } from "../data/access";
import { Chip, Counter, Icon, In, Kicker } from "../components/primitives";
import type { Chapter as TChapter } from "../data/access";

const PHOTO_DIM = "linear-gradient(180deg, rgba(7,11,16,0.72), rgba(7,11,16,0.9))";

const registerCards = [
  { icon: "users", title: "Hazri Book", sub: "Gang attendance, by hand" },
  { icon: "fuel", title: "Diesel Register", sub: "Fuel filled, by memory" },
  { icon: "gate", title: "Gate Diary", sub: "Chowkidar's 'approx' weights" },
  { icon: "ledger", title: "Month-End Ledger", sub: "The accountant's surprise" },
];

const pains = [
  { title: "Ghost attendance", desc: "Wages drawn for shifts that never worked", tone: "bad" as const },
  { title: "Fuel that walks away", desc: "Diesel lost between pump and tank", tone: "bad" as const },
  { title: "'Approx' weighbridge readings", desc: "Short material discovered only in March", tone: "warn" as const },
  { title: "₹2 Cr+ closing surprise", desc: "No idea which site ate the money", tone: "bad" as const },
];

export const SceneCh1: React.FC<{ chapter: TChapter }> = ({ chapter }) => (
  <>
    <Sequence from={getBeat("ch1", "1a").startFrame} durationInFrames={getBeat("ch1", "1a").durFrames}>
      <Beat1a dur={getBeat("ch1", "1a").durFrames} />
    </Sequence>
    <Sequence from={getBeat("ch1", "1b").startFrame} durationInFrames={getBeat("ch1", "1b").durFrames}>
      <Beat1b />
    </Sequence>
    <Sequence from={getBeat("ch1", "1c").startFrame} durationInFrames={getBeat("ch1", "1c").durFrames}>
      <Beat1c />
    </Sequence>
  </>
);

const Beat1a: React.FC<{ dur: number }> = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Img src={staticFile("photos/orange-vest.jpg")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "saturate(0.75)" }} />
      <div style={{ position: "absolute", inset: 0, background: PHOTO_DIM }} />
      <div style={{ position: "relative", padding: "100px 110px 0" }}>
        <In delay={2}>
          <Kicker>DE-CPM · CONSTRUCTION PROJECT MANAGEMENT</Kicker>
        </In>
        <In delay={8}>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 74, color: C.text, lineHeight: 1.08, marginTop: 18, maxWidth: 1300 }}>
            The site writes one thing.
            <br />
            <span style={{ color: C.warn }}>The ledger says another.</span>
          </div>
        </In>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 620px)", gap: 22, marginTop: 46 }}>
          {registerCards.map((r, i) => (
            <In key={r.title} delay={22 + i * 12}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  background: "rgba(16,24,34,0.9)",
                  border: `1px solid ${C.line2}`,
                  borderRadius: 16,
                  padding: "20px 26px",
                  backdropFilter: "blur(4px)",
                }}
              >
                <div style={{ width: 52, height: 52, borderRadius: 13, background: C.panel2, border: `1px solid ${C.line}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name={r.icon} size={26} color={C.sub} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 24, color: C.text }}>{r.title}</div>
                  <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 17, color: C.sub, marginTop: 3 }}>{r.sub}</div>
                </div>
                {frame > 40 + i * 12 ? (
                  <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 15, color: C.bad, border: `1.5px solid ${C.bad}`, borderRadius: 8, padding: "6px 12px", letterSpacing: 1.5, transform: "rotate(-6deg)" }}>
                    ✕ TRUTH # {i + 1}
                  </div>
                ) : null}
              </div>
            </In>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Beat1b: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Img src={staticFile("photos/orange-vest.jpg")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "saturate(0.75) brightness(0.8)" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(7,11,16,0.86), rgba(7,11,16,0.96))" }} />
      <div style={{ position: "relative", padding: "96px 110px 0" }}>
        <In>
          <Kicker color={C.bad}>WHAT IT COSTS TODAY</Kicker>
        </In>
        <In delay={6}>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 62, color: C.text, marginTop: 14 }}>
            Small leaks. <span style={{ color: C.bad }}>Big holes.</span>
          </div>
        </In>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 760px)", gap: 24, marginTop: 44 }}>
          {pains.map((p, i) => {
            const s = frame > 26 + i * 16;
            return (
              <div
                key={p.title}
                style={{
                  background: C.panel,
                  border: `1px solid ${C.line}`,
                  borderLeft: `5px solid ${p.tone === "bad" ? C.bad : C.warn}`,
                  borderRadius: 16,
                  padding: "24px 30px",
                  opacity: s ? 1 : 0,
                  transform: `translateY(${s ? 0 : 26}px)`,
                }}
              >
                <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 27, color: C.text }}>{p.title}</div>
                <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 19, color: C.sub, marginTop: 6 }}>{p.desc}</div>
              </div>
            );
          })}
        </div>
        <In delay={100}>
          <div style={{ marginTop: 40, fontFamily: FONT, fontWeight: 700, fontSize: 26, color: C.sub }}>
            Every rupee is still there. It just never reaches the ledger.
          </div>
        </In>
      </div>
    </AbsoluteFill>
  );
};

const Beat1c: React.FC = () => {
  return (
    <AbsoluteFill>
      <Img src={staticFile("photos/skyline.jpg")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "saturate(0.85)" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(7,11,16,0.6) 0%, rgba(7,11,16,0.93) 70%)" }} />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 130 }}>
        <In delay={2}>
          <div
            style={{
              width: 92,
              height: 92,
              borderRadius: 22,
              background: `linear-gradient(135deg, ${C.brand}, ${C.brandDeep})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONT,
              fontWeight: 900,
              fontSize: 34,
              color: "#04101C",
              boxShadow: `0 20px 60px ${C.brand}55`,
            }}
          >
            DE
          </div>
        </In>
        <In delay={10}>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 96, color: C.text, letterSpacing: -1, marginTop: 26 }}>
            DE<span style={{ color: C.brand }}>-</span>CPM
          </div>
        </In>
        <In delay={18}>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 34, color: C.brand, marginTop: 6 }}>
            One system for the site, the ledger and the file.
          </div>
        </In>
        <In delay={26}>
          <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 22, color: C.sub, marginTop: 14 }}>by Domain Expansion · Pune · Latur · Maharashtra</div>
        </In>
        <div style={{ display: "flex", gap: 20, marginTop: 56 }}>
          {[
            { n: 47, label: "Working Sections", suffix: "" },
            { n: 9, label: "Role Apps", suffix: "" },
            { n: 2, label: "Firm Modes · GST & Non-GST", suffix: "" },
          ].map((s, i) => (
            <In key={s.label} delay={38 + i * 10}>
              <div style={{ background: "rgba(16,24,34,0.92)", border: `1px solid ${C.line2}`, borderRadius: 18, padding: "22px 34px", textAlign: "center" }}>
                <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 52, color: C.brand }}>
                  <Counter to={s.n} delay={40 + i * 10} suffix={s.suffix} />
                </div>
                <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 18, color: C.sub, marginTop: 2 }}>{s.label}</div>
              </div>
            </In>
          ))}
          <In delay={68}>
            <div style={{ background: "rgba(16,24,34,0.92)", border: `1px solid ${C.line2}`, borderRadius: 18, padding: "22px 34px", textAlign: "center" }}>
              <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 40, color: C.brand, marginTop: 6 }}>
                EN <span style={{ fontFamily: FONT_DEVA, color: C.sub }}>हिंदी मराठी</span>
              </div>
              <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 18, color: C.sub, marginTop: 6 }}>3 Languages</div>
            </div>
          </In>
        </div>
        <In delay={90}>
          <div style={{ marginTop: 44 }}>
            <Chip tone="brand" delay={90}>Live at cpm.domainexpansion.in</Chip>
          </div>
        </In>
      </div>
    </AbsoluteFill>
  );
};
