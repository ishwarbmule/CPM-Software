import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT, GRAD_BG } from "../theme";

/** Staggered fade+rise entrance. */
export const In: React.FC<{ delay?: number; dy?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  delay = 0,
  dy = 24,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200, mass: 0.7 } });
  return (
    <div
      style={{
        opacity: s,
        transform: `translateY(${(1 - s) * dy}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Continuous gentle drift for backgrounds. */
export const useKenBurns = (range: number, speed = 1) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame * speed, [0, range], [0, 1], { extrapolateRight: "extend" });
  return p;
};

export const AbsoluteBg: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: GRAD_BG }}>{children}</AbsoluteFill>
);

/** Small uppercase kicker line. */
export const Kicker: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({
  children,
  color = C.brand,
  style,
}) => (
  <div
    style={{
      fontFamily: FONT,
      fontWeight: 700,
      fontSize: 22,
      letterSpacing: 6,
      textTransform: "uppercase",
      color,
      ...style,
    }}
  >
    {children}
  </div>
);

/** Beat headline. */
export const Headline: React.FC<{ children: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({
  children,
  size = 46,
  style,
}) => (
  <div
    style={{
      fontFamily: FONT,
      fontWeight: 800,
      fontSize: size,
      color: C.text,
      letterSpacing: -0.5,
      lineHeight: 1.15,
      ...style,
    }}
  >
    {children}
  </div>
);

export const Sub: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 24, color: C.sub, lineHeight: 1.4, ...style }}>{children}</div>
);

/** Small pill chip. */
export const Chip: React.FC<{
  children: React.ReactNode;
  tone?: "brand" | "ok" | "warn" | "bad" | "neutral";
  delay?: number;
  style?: React.CSSProperties;
}> = ({ children, tone = "neutral", delay = 0, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200, mass: 0.5 } });
  const colors: Record<string, [string, string]> = {
    brand: [C.brand, "rgba(56,189,248,0.12)"],
    ok: [C.ok, "rgba(16,185,129,0.12)"],
    warn: [C.warn, "rgba(245,158,11,0.12)"],
    bad: [C.bad, "rgba(239,68,68,0.14)"],
    neutral: [C.sub, "rgba(147,162,177,0.10)"],
  };
  const [fg, bg] = colors[tone];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        padding: "10px 18px",
        borderRadius: 999,
        background: bg,
        border: `1px solid ${fg}55`,
        color: fg,
        fontFamily: FONT,
        fontWeight: 700,
        fontSize: 22,
        opacity: s,
        transform: `scale(${0.9 + s * 0.1})`,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      <span style={{ width: 9, height: 9, borderRadius: 99, background: fg, display: "inline-block" }} />
      {children}
    </span>
  );
};

/** Animated counter (integers). */
export const Counter: React.FC<{ to: number; delay?: number; suffix?: string; prefix?: string; style?: React.CSSProperties }> = ({
  to,
  delay = 0,
  suffix = "",
  prefix = "",
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 30, mass: 0.8 } });
  const val = Math.round(interpolate(s, [0, 1], [0, to]));
  return (
    <span style={{ fontVariantNumeric: "tabular-nums", ...style }}>
      {prefix}
      {val}
      {suffix}
    </span>
  );
};

/** Card panel. */
export const Panel: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div
    style={{
      background: C.panel,
      border: `1px solid ${C.line}`,
      borderRadius: 18,
      padding: 28,
      ...style,
    }}
  >
    {children}
  </div>
);

/** Minimal inline SVG icons (stroke style, lucide-like). */
export const Icon: React.FC<{ name: string; size?: number; color?: string; style?: React.CSSProperties }> = ({
  name,
  size = 24,
  color = C.text,
  style,
}) => {
  const paths: Record<string, React.ReactNode> = {
    book: (
      <>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </>
    ),
    fuel: (
      <>
        <line x1="3" y1="22" x2="12" y2="22" />
        <path d="M4 9h7a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9a1 1 0 0 1 1-1z" />
        <path d="M6 2h5v7H6z" />
        <path d="M12 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V9.8a2 2 0 0 0-.6-1.4L17 6" />
      </>
    ),
    gate: (
      <>
        <path d="M3 21h18" />
        <path d="M6 21V8l6-4 6 4v13" />
        <path d="M10 21v-6h4v6" />
      </>
    ),
    ledger: (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <line x1="8" y1="8" x2="16" y2="8" />
        <line x1="8" y1="12" x2="16" y2="12" />
        <line x1="8" y1="16" x2="13" y2="16" />
      </>
    ),
    users: (
      <>
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    truck: (
      <>
        <rect x="1" y="6" width="14" height="11" rx="1" />
        <path d="M15 10h4l3 3v4h-7v-7z" />
        <circle cx="6" cy="19" r="2" />
        <circle cx="18" cy="19" r="2" />
      </>
    ),
    check: <path d="M20 6L9 17l-5-5" />,
    x: (
      <>
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </>
    ),
    lock: (
      <>
        <rect x="4" y="11" width="16" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </>
    ),
    camera: (
      <>
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6v6l4 2" />
      </>
    ),
    wallet: (
      <>
        <rect x="2" y="6" width="20" height="14" rx="3" />
        <path d="M16 13h4" />
        <path d="M2 10h20" />
      </>
    ),
    file: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
      </>
    ),
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    chart: (
      <>
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </>
    ),
    phone: (
      <>
        <rect x="7" y="2" width="10" height="20" rx="2.5" />
        <line x1="11" y1="18" x2="13" y2="18" />
      </>
    ),
    wrench: <path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3z" />,
    alert: (
      <>
        <path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12" y2="17" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
    >
      {paths[name] ?? null}
    </svg>
  );
};
