import React from "react";
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { staticFile } from "remotion";
import { C, FONT } from "../theme";

/** Browser window frame around a real dark-mode screenshot with zoom-pan camera. */
export const BrowserShot: React.FC<{
  file: string;
  url: string;
  zoom?: [number, number];
  focus?: [number, number]; // pan target in % of image
  delay?: number;
  style?: React.CSSProperties;
  imgStyle?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ file, url, zoom = [1, 1.05], focus = [50, 50], delay = 0, style, imgStyle, children }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200, mass: 0.9 } });
  const p = interpolate(frame - delay, [10, Math.max(24, durationInFrames - 10)], [0, 1]);
  const z = interpolate(p, [0, 1], [zoom[0], zoom[1]]);
  const tx = 50 - focus[0];
  const ty = 50 - focus[1];
  return (
    <div
      style={{
        borderRadius: 14,
        overflow: "hidden",
        background: "#0D141C",
        border: `1px solid ${C.line2}`,
        boxShadow: "0 30px 80px rgba(0,0,0,0.55)",
        opacity: s,
        transform: `scale(${0.97 + s * 0.03}) translateY(${(1 - s) * 18}px)`,
        display: "flex",
        flexDirection: "column",
        ...style,
      }}
    >
      <div
        style={{
          height: 44,
          background: "#0A0F15",
          borderBottom: `1px solid ${C.line}`,
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "0 16px",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", gap: 7 }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
            <div key={c} style={{ width: 12, height: 12, borderRadius: 99, background: c, opacity: 0.85 }} />
          ))}
        </div>
        <div
          style={{
            flex: 1,
            maxWidth: 520,
            margin: "0 auto",
            background: "#111A24",
            border: `1px solid ${C.line}`,
            borderRadius: 9,
            padding: "5px 14px",
            fontFamily: FONT,
            fontSize: 15,
            color: C.sub,
            display: "flex",
            alignItems: "center",
            gap: 8,
            overflow: "hidden",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.ok} strokeWidth="2.4">
            <rect x="4" y="11" width="16" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          {url}
        </div>
        <div style={{ width: 46 }} />
      </div>
      <div style={{ position: "relative", flex: 1, overflow: "hidden", background: "#0B0F14" }}>
        <Img
          src={staticFile(file)}
          style={{
            position: "absolute",
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "top left",
            transform: `scale(${z}) translate(${tx * 0.35}%, ${ty * 0.35}%)`,
            transformOrigin: "center",
            ...imgStyle,
          }}
        />
        {children}
      </div>
    </div>
  );
};

/** Physical phone frame for mobile app screenshots (390x844). */
export const Phone: React.FC<{
  file: string;
  delay?: number;
  width?: number;
  style?: React.CSSProperties;
  tilt?: number;
}> = ({ file, delay = 0, width = 300, tilt = 0, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 14, mass: 0.8 } });
  const h = width * (844 / 390);
  return (
    <div
      style={{
        width,
        height: h,
        borderRadius: width * 0.13,
        background: "#05080C",
        border: "3px solid #232E3A",
        padding: 8,
        boxShadow: "0 34px 70px rgba(0,0,0,0.6)",
        opacity: s,
        transform: `translateY(${(1 - s) * 40}px) scale(${0.94 + s * 0.06}) rotate(${tilt}deg)`,
        position: "relative",
        ...style,
      }}
    >
      <div style={{ width: "100%", height: "100%", borderRadius: width * 0.1, overflow: "hidden", position: "relative", background: "#0B1118" }}>
        <Img src={staticFile(file)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
        <div
          style={{
            position: "absolute",
            top: 8,
            left: "50%",
            transform: "translateX(-50%)",
            width: width * 0.3,
            height: 22,
            borderRadius: 99,
            background: "#05080C",
          }}
        />
      </div>
    </div>
  );
};

/** Corner-bracket focus marker that tracks the zoomed screenshot. */
export const FocusBracket: React.FC<{ x: number; y: number; w: number; h: number; color?: string; delay?: number }> = ({
  x,
  y,
  w,
  h,
  color = C.brand,
  delay = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200, mass: 0.5 } });
  const t = 3;
  const corner = (cx: number, cy: number, dx: number, dy: number): React.CSSProperties => ({
    position: "absolute",
    left: `${cx}%`,
    top: `${cy}%`,
    width: 26,
    height: 26,
    borderColor: color,
    borderStyle: "solid",
    borderWidth: 0,
    [`border${dy < 0 ? "Top" : "Bottom"}Width`]: t,
    [`border${dx < 0 ? "Left" : "Right"}Width`]: t,
    [`border${dy < 0 ? "Top" : "Bottom"}${dx < 0 ? "Left" : "Right"}Radius`]: 8,
  });
  return (
    <div style={{ position: "absolute", inset: 0, opacity: s }}>
      <div style={{ position: "absolute", left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}>
        <div style={{ position: "absolute", inset: -10, background: `${color}14`, borderRadius: 10 }} />
        {[
          [0, 0, -1, -1],
          [100, 0, 1, -1],
          [0, 100, -1, 1],
          [100, 100, 1, 1],
        ].map(([cx, cy, dx, dy], i) => (
          <div key={i} style={{ ...corner(cx as number, cy as number, dx as number, dy as number), transform: `translate(${dx < 0 ? 0 : -26}px, ${dy < 0 ? 0 : -26}px)` }} />
        ))}
      </div>
    </div>
  );
};

/** Two desktop shots side by side. */
export const Split: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ display: "flex", gap: 26, flex: 1, minHeight: 0, ...style }}>{children}</div>
);
