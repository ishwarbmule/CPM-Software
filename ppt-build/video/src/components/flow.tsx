import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../theme";
import { Icon, In } from "./primitives";

/** Flow node used in workflow diagrams. */
export const FlowNode: React.FC<{
  n: number;
  title: string;
  sub?: string;
  icon?: string;
  active: boolean;
  delay?: number;
  w?: number;
}> = ({ n, title, sub, icon, active, delay = 0, w = 250 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200, mass: 0.7 } });
  const pulse = active ? 0.5 + 0.5 * Math.sin(frame / 6) : 0;
  return (
    <div
      style={{
        width: w,
        background: active ? C.panel2 : C.panel,
        border: `1.5px solid ${active ? C.brand : C.line}`,
        boxShadow: active ? `0 0 ${18 + pulse * 26}px ${C.brand}44, inset 0 0 0 1px ${C.brand}22` : "none",
        borderRadius: 16,
        padding: "18px 20px",
        display: "flex",
        gap: 16,
        alignItems: "center",
        opacity: s,
        transform: `translateY(${(1 - s) * 16}px) scale(${active ? 1.02 : 1})`,
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          background: active ? `${C.brand}1E` : C.panel2,
          border: `1px solid ${active ? C.brand : C.line}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: active ? C.brand : C.sub,
          flexShrink: 0,
        }}
      >
        {icon ? <Icon name={icon} size={22} color={active ? C.brand : C.sub} /> : <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 19 }}>{n}</span>}
      </div>
      <div>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 20, color: C.text, lineHeight: 1.2 }}>{title}</div>
        {sub ? <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 15.5, color: C.sub, marginTop: 4, lineHeight: 1.3 }}>{sub}</div> : null}
      </div>
    </div>
  );
};

/** Animated SVG arrow between two points (draw-on effect). */
export const FlowArrow: React.FC<{
  from: [number, number];
  to: [number, number];
  delay?: number;
  color?: string;
  curve?: number;
  dur?: number;
}> = ({ from, to, delay = 0, color = C.brand, curve = 0, dur = 22 }) => {
  const frame = useCurrentFrame();
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + curve;
  const d = `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
  const len = 320;
  const p = interpolate(frame - delay, [0, dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const dash = len;
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={3} strokeDasharray={dash} strokeDashoffset={dash * (1 - p)} opacity={0.9} strokeLinecap="round" />
      {p > 0.98 ? (
        <circle cx={x2} cy={y2} r={6} fill={color}>
          <animate attributeName="r" values="5;7;5" dur="1.2s" repeatCount="indefinite" />
        </circle>
      ) : null}
    </g>
  );
};

/** Six-step "how it works" flow (ch2a). */
export const SixStepFlow: React.FC<{ frame: number; duration: number }> = ({ frame, duration }) => {
  const steps = [
    { title: "Owner opens the doors", sub: "Accounts created per person", icon: "shield" },
    { title: "Own URL + own login", sub: "No shared passwords, ever", icon: "lock" },
    { title: "One project at a time", sub: "Strict project scoping", icon: "file" },
    { title: "Recorded once, on site", sub: "From phones, with photos", icon: "phone" },
    { title: "Owner approves with proof", sub: "Context + photos attached", icon: "check" },
    { title: "Books close themselves", sub: "Ledger posts from entries", icon: "ledger" },
  ];
  const seg = duration / 6.4;
  return (
    <div style={{ position: "relative", width: 1560, height: 640, margin: "0 auto" }}>
      <svg width={1560} height={640} viewBox="0 0 1560 640" style={{ position: "absolute", inset: 0, zIndex: 0 }}>
        <FlowArrow from={[430, 110]} to={[600, 240]} delay={seg * 1.1} curve={-30} />
        <FlowArrow from={[890, 110]} to={[1060, 240]} delay={seg * 2.2} curve={-30} />
        <FlowArrow from={[1160, 330]} to={[990, 460]} delay={seg * 3.3} curve={30} />
        <FlowArrow from={[890, 530]} to={[720, 430]} delay={seg * 4.4} curve={30} />
        <FlowArrow from={[430, 530]} to={[260, 430]} delay={seg * 5.5} curve={30} />
      </svg>
      {/* 3 top, then 2 right-bottom + 1 left-bottom in snake layout */}
      <div style={{ position: "absolute", top: 30, left: 30, display: "flex", gap: 40 }}>
        {steps.slice(0, 3).map((st, i) => (
          <FlowNode key={st.title} n={i + 1} title={st.title} sub={st.sub} icon={st.icon} active={frame > seg * (i + 0.6)} delay={i * seg * 0.9} />
        ))}
      </div>
      <div style={{ position: "absolute", top: 420, left: 540, display: "flex", gap: 40 }}>
        {steps.slice(3).map((st, i) => (
          <FlowNode key={st.title} n={i + 4} title={st.title} sub={st.sub} icon={st.icon} active={frame > seg * (i + 3.6)} delay={(i + 3) * seg * 0.9} />
        ))}
      </div>
    </div>
  );
};

/** 3-way matching diagram (ch5b). */
export const ThreeWayMatch: React.FC<{ frame: number }> = ({ frame }) => {
  const { fps } = useVideoConfig();
  const docs = [
    { label: "Purchase Order", sub: "What you ordered", icon: "file", win: [0, 6] },
    { label: "Gate & Weighbridge", sub: "What physically arrived", icon: "truck", win: [7, 13] },
    { label: "GRN at site", sub: "What the site accepted", icon: "check", win: [14, 20] },
  ];
  const matchIn = spring({ frame: frame - 21, fps, config: { damping: 200, mass: 0.6 } });
  const gateIn = spring({ frame: frame - 26, fps, config: { damping: 200, mass: 0.6 } });
  const docsActive = docs.map((d) => frame >= d.win[0]);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 40, flex: 1 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
        {docs.map((d, i) => (
          <div key={d.label}>
            <FlowNode n={i + 1} title={d.label} sub={d.sub} icon={d.icon} active={docsActive[i]} delay={d.win[0] * 0.8} w={430} />
            <div
              style={{
                marginTop: 10,
                fontFamily: FONT,
                fontWeight: 700,
                fontSize: 16,
                color: docsActive[i] ? C.ok : C.dim,
                opacity: docsActive[i] ? 1 : 0,
                transition: "none",
                paddingLeft: 8,
              }}
            >
              {docsActive[i] ? "✓ matched" : "waiting…"}
            </div>
          </div>
        ))}
      </div>
      <svg width={220} height={330} viewBox="0 0 220 330">
        <FlowArrow from={[10, 60]} to={[200, 165]} delay={6} />
        <FlowArrow from={[10, 165]} to={[200, 165]} delay={13} />
        <FlowArrow from={[10, 270]} to={[200, 165]} delay={20} />
      </svg>
      <div style={{ display: "flex", flexDirection: "column", gap: 26, alignItems: "center" }}>
        <div
          style={{
            width: 400,
            background: C.panel2,
            border: `2px solid ${C.ok}`,
            borderRadius: 18,
            padding: "26px 30px",
            boxShadow: `0 0 40px ${C.ok}33`,
            opacity: matchIn,
            transform: `scale(${0.94 + matchIn * 0.06})`,
          }}
        >
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 26, color: C.ok, display: "flex", alignItems: "center", gap: 12 }}>
            <Icon name="check" size={26} color={C.ok} /> 3-Way Match
          </div>
          <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 18, color: C.sub, marginTop: 8, lineHeight: 1.4 }}>
            PO vs weighbridge vs GRN — line by line, before a single rupee is released.
          </div>
        </div>
        <svg width={40} height={60}>
          <FlowArrow from={[20, 0]} to={[20, 55]} delay={26} color={C.ok} />
        </svg>
        <div
          style={{
            width: 400,
            background: C.panel,
            border: `1.5px solid ${gateIn > 0.5 ? C.ok : C.line}`,
            borderRadius: 18,
            padding: "22px 30px",
            opacity: gateIn,
          }}
        >
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 24, color: C.text }}>Payment released</div>
          <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 17, color: C.ok, marginTop: 6 }}>
            Short deliveries flagged automatically
          </div>
        </div>
      </div>
    </div>
  );
};

/** Procurement chain pipeline (ch5c bottom strip). */
export const StatusPipeline: React.FC<{ steps: string[]; activeIdx: number; tone?: string }> = ({ steps, activeIdx, tone = C.brand }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
    {steps.map((s, i) => (
      <React.Fragment key={s}>
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 700,
            fontSize: 19,
            padding: "10px 22px",
            borderRadius: 999,
            border: `1.5px solid ${i <= activeIdx ? tone : C.line}`,
            color: i <= activeIdx ? C.text : C.dim,
            background: i <= activeIdx ? `${tone}18` : C.panel,
            opacity: i <= activeIdx ? 1 : 0.45,
          }}
        >
          {s}
        </div>
        {i < steps.length - 1 ? (
          <svg width={54} height={20} viewBox="0 0 54 20">
            <FlowArrow from={[2, 10]} to={[52, 10]} delay={i * 4} color={i < activeIdx ? tone : C.line2} dur={10} />
          </svg>
        ) : null}
      </React.Fragment>
    ))}
  </div>
);
