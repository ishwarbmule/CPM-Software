import React from "react";
import { AbsoluteFill, Img, Sequence, spring, staticFile, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../theme";
import { getBeat } from "../data/access";
import { In, Icon, Kicker } from "../components/primitives";
import { Callout } from "../components/overlay";
import type { Chapter as TChapter } from "../data/access";

export const SceneCh8: React.FC<{ chapter: TChapter }> = () => {
  const b = (id: string) => getBeat("ch8", id);
  return (
    <>
      <Sequence from={b("8a").startFrame} durationInFrames={b("8a").durFrames}>
        <Beat8a dur={b("8a").durFrames} />
      </Sequence>
      <Sequence from={b("8b").startFrame} durationInFrames={b("8b").durFrames}>
        <Beat8b dur={b("8b").durFrames} />
      </Sequence>
      <Sequence from={b("8c").startFrame} durationInFrames={b("8c").durFrames}>
        <Beat8c dur={b("8c").durFrames} />
      </Sequence>
    </>
  );
};

/** 8a — security & trust checklist */
const trustItems = [
  { icon: "shield", title: "Audit log on every action", desc: "Who did what, when — permanently recorded." },
  { icon: "camera", title: "Photo + GPS proof on entries", desc: "Where permitted, entries carry location and timestamp." },
  { icon: "clock", title: "12-hour signed sessions", desc: "Sessions expire on their own; lockout on wrong attempts." },
  { icon: "lock", title: "GST & Non-GST firms isolated", desc: "Two companies never share a single page of data." },
  { icon: "check", title: "Vercel + Neon Postgres", desc: "Bank-grade cloud infrastructure, without owning a server." },
];

const Beat8a: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Img src={staticFile("photos/skyline.jpg")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "brightness(0.5) saturate(0.8)" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(7,11,16,0.82), rgba(7,11,16,0.95))" }} />
      <div style={{ position: "relative", padding: "96px 120px 0" }}>
        <In>
          <Kicker>TRUST & SECURITY</Kicker>
        </In>
        <In delay={6}>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 60, color: C.text, marginTop: 12 }}>
            Built so you can <span style={{ color: C.brand }}>trust the screen.</span>
          </div>
        </In>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 40 }}>
          {trustItems.map((t, i) => {
            const s = frame > 20 + i * 14;
            return (
              <div
                key={t.title}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 20,
                  background: "rgba(16,24,34,0.92)",
                  border: `1px solid ${C.line}`,
                  borderRadius: 14,
                  padding: "16px 24px",
                  maxWidth: 1080,
                  opacity: s ? 1 : 0,
                  transform: `translateX(${s ? 0 : -30}px)`,
                }}
              >
                <div style={{ width: 46, height: 46, borderRadius: 12, background: `${C.ok}1A`, border: `1px solid ${C.ok}55`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name={t.icon} size={22} color={C.ok} />
                </div>
                <div>
                  <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 23, color: C.text }}>{t.title}</div>
                  <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 17, color: C.sub, marginTop: 2 }}>{t.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** 8b — before vs after table */
const rows = [
  { work: "Attendance reconciliation", today: "Half a day every evening", withCpm: "5 minutes, from the queue" },
  { work: "Fuel theft", today: "Hidden in averages", withCpm: "Flagged per machine, same day" },
  { work: "Billing follow-ups", today: "Phone calls & memory", withCpm: "File tracker + receivables aging" },
  { work: "Month-end books", today: "3-day surprise scramble", withCpm: "Books that are simply closed" },
];

const Beat8b: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ padding: "110px 120px 0" }}>
      <In>
        <Kicker color={C.ok}>TODAY VS. WITH DE-CPM</Kicker>
      </In>
      <In delay={6}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 58, color: C.text, marginTop: 12 }}>The same site. Different maths.</div>
      </In>
      <div style={{ marginTop: 44 }}>
        <div style={{ display: "flex", fontWeight: 700, fontSize: 19, color: C.dim, padding: "0 30px 12px", fontFamily: FONT }}>
          <div style={{ width: 360 }}>Work</div>
          <div style={{ width: 520 }}>Today</div>
          <div style={{ flex: 1 }}>With DE-CPM</div>
        </div>
        {rows.map((r, i) => {
          const s = frame > 24 + i * 18;
          return (
            <div
              key={r.work}
              style={{
                display: "flex",
                alignItems: "center",
                background: C.panel,
                border: `1px solid ${C.line}`,
                borderRadius: 14,
                padding: "20px 30px",
                marginBottom: 14,
                opacity: s ? 1 : 0,
                transform: `translateY(${s ? 0 : 20}px)`,
              }}
            >
              <div style={{ width: 360, fontFamily: FONT, fontWeight: 800, fontSize: 22, color: C.text }}>{r.work}</div>
              <div style={{ width: 520, display: "flex", alignItems: "center", gap: 10, fontFamily: FONT, fontWeight: 600, fontSize: 20, color: C.bad }}>
                <span style={{ width: 8, height: 8, borderRadius: 99, background: C.bad, display: "inline-block" }} />
                {r.today}
              </div>
              <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, fontFamily: FONT, fontWeight: 700, fontSize: 20, color: C.ok }}>
                <span style={{ width: 8, height: 8, borderRadius: 99, background: C.ok, display: "inline-block" }} />
                {r.withCpm}
              </div>
            </div>
          );
        })}
      </div>
      {frame > dur - 30 ? (
        <div style={{ marginTop: 20, fontFamily: FONT, fontWeight: 600, fontSize: 22, color: C.sub }}>
          Time comes back. Money stays where it was earned.
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** 8c — rollout timeline + contact */
const milestones = [
  { day: "Day 1", text: "Firm & projects set up" },
  { day: "Day 2", text: "Team accounts + vendor logins" },
  { day: "Day 3", text: "First site entries from real phones" },
  { day: "Week 2", text: "First RA bill out of the system" },
];

const Beat8c: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const out = interpolate(frame, [dur - 26, dur - 4], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const lineP = spring({ frame: frame - 16, fps, config: { damping: 200, mass: 0.9 } });
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <Img src={staticFile("photos/orange-vest.jpg")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "brightness(0.55) saturate(0.85)" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(7,11,16,0.78), rgba(7,11,16,0.96))" }} />
      <div style={{ position: "relative", padding: "92px 120px 0" }}>
        <In>
          <Kicker>ROLLOUT — DAYS, NOT MONTHS</Kicker>
        </In>
        <In delay={6}>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 56, color: C.text, marginTop: 12 }}>Live in two weeks. Honest books from day three.</div>
        </In>
        {/* timeline */}
        <div style={{ position: "relative", marginTop: 66, height: 150 }}>
          <div style={{ position: "absolute", top: 26, left: 40, right: 40, height: 4, background: C.line, borderRadius: 99 }}>
            <div style={{ height: "100%", width: `${lineP * 100}%`, background: `linear-gradient(90deg, ${C.brand}, ${C.ok})`, borderRadius: 99 }} />
          </div>
          {milestones.map((m, i) => {
            const s = frame > 30 + i * 22;
            const left = `${5 + i * 24.5}%`;
            return (
              <div key={m.day} style={{ position: "absolute", left, top: 0, width: 300, opacity: s ? 1 : 0, transform: `translateY(${s ? 0 : 18}px)` }}>
                <div style={{ width: 22, height: 22, borderRadius: 99, background: i === 3 ? C.ok : C.brand, border: "4px solid #0B1118", margin: "16px 0 0 0", boxShadow: `0 0 18px ${i === 3 ? C.ok : C.brand}` }} />
                <div style={{ marginTop: 12, fontFamily: FONT, fontWeight: 800, fontSize: 26, color: i === 3 ? C.ok : C.brand }}>{m.day}</div>
                <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 20, color: C.text, marginTop: 4, maxWidth: 290, lineHeight: 1.3 }}>{m.text}</div>
              </div>
            );
          })}
        </div>
        {/* contact card */}
        <div style={{ display: "flex", gap: 26, marginTop: 54, alignItems: "stretch" }}>
          <Callout
            title="DE-CPM — Domain Expansion"
            desc="ishwar@domainexpansion.in · +91 95294 33664"
            tone="brand"
            w={640}
          />
          <Callout title="See it live" desc="cpm.domainexpansion.in · domainexpansion.in" tone="ok" w={560} />
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 28, color: C.brand }}>One system for the site,</div>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 28, color: C.brand }}>the ledger and the file.</div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
