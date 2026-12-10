import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../theme";

/** Floating callout card with accent bar (screen-space, outside zoom group). */
export const Callout: React.FC<{
  title: string;
  desc?: string;
  tone?: "brand" | "ok" | "warn" | "bad";
  delay?: number;
  style?: React.CSSProperties;
  w?: number;
}> = ({ title, desc, tone = "brand", delay = 0, style, w = 360 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200, mass: 0.7 } });
  const colors: Record<string, string> = { brand: C.brand, ok: C.ok, warn: C.warn, bad: C.bad };
  const fg = colors[tone];
  return (
    <div
      style={{
        width: w,
        background: "rgba(13,20,28,0.92)",
        border: `1px solid ${C.line2}`,
        borderLeft: `4px solid ${fg}`,
        borderRadius: 12,
        padding: "16px 20px",
        boxShadow: "0 18px 50px rgba(0,0,0,0.5)",
        backdropFilter: "blur(6px)",
        opacity: s,
        transform: `translateY(${(1 - s) * 18}px)`,
        ...style,
      }}
    >
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 20.5, color: C.text, lineHeight: 1.25 }}>{title}</div>
      {desc ? <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 16.5, color: C.sub, marginTop: 5, lineHeight: 1.35 }}>{desc}</div> : null}
    </div>
  );
};

/** Status chip that pops in (standalone). */
export const StatusChip: React.FC<{ label: string; tone: "ok" | "warn" | "bad" | "brand" | "neutral"; delay?: number; style?: React.CSSProperties }> = ({
  label,
  tone,
  delay = 0,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 12, mass: 0.55 } });
  const colors: Record<string, string> = { ok: C.ok, warn: C.warn, bad: C.bad, brand: C.brand, neutral: C.sub };
  const fg = colors[tone];
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 9,
        padding: "8px 16px",
        borderRadius: 9,
        background: `${fg}1A`,
        border: `1.2px solid ${fg}`,
        color: fg,
        fontFamily: FONT,
        fontWeight: 800,
        fontSize: 18,
        letterSpacing: 1.5,
        opacity: s,
        transform: `scale(${0.8 + s * 0.2})`,
        ...style,
      }}
    >
      <span style={{ width: 8, height: 8, borderRadius: 99, background: fg }} />
      {label}
    </div>
  );
};
