// =============================================================================
// lib/decpm.tsx — DE-CPM reel design system (dark, matches the real product UI)
// Shared by all 10 compositions. Palette mirrors the actual app screenshots
// (near-black surfaces, blue primary, semantic green/amber/red states).
// All motion is frame-based, calm & premium per brand.md §5.
// =============================================================================
import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONT_BODY, FONT_DISPLAY, FONT_HI, FONT_MONO } from '../fonts';

// ---------------------------------------------------------------- palette
export const DE = {
  bg: '#0a0c10', // page background (real app: near-black)
  panel: '#14171d', // card surface
  panel2: '#1a1e26', // raised surface
  line: '#2a2f3a', // 1px borders
  text: '#eef1f6',
  sub: '#98a1b3', // muted
  blue: '#2563eb', // product primary (matches DE logo / buttons)
  blueHi: '#5b8bff', // hover/glow
  teal: '#2dd4bf',
  green: '#34d399',
  amber: '#fbbf24',
  red: '#f87171',
  violet: '#8b7cc4',
} as const;

export const SAFE = { top: 150, bottom: 500, right: 160, left: 60 } as const;
export const EASE_OUT = Easing.bezier(0.33, 1, 0.68, 1);
export const EASE_INOUT = Easing.bezier(0.37, 0, 0.63, 1);

export const prog = (t: number, a: number, b: number) =>
  Math.max(0, Math.min(1, (t - a) / Math.max(0.0001, b - a)));

export type TimedWord = { w: string; start: number; end: number };
export type VoLine = { text: string; start: number; end: number; words?: TimedWord[] };

// ---------------------------------------------------------------- types
export type Segment = { name: string; start: number; end: number };

// =====================================================================
// BACKDROP — dark, slow blue/violet glow blobs + faint dot grid
// =====================================================================
const BLOBS = [
  { x: 0.22, y: 0.18, r: 0.55, c: DE.blue, o: 0.16, dx: 0.05, dy: 0.03, spd: 0.011 },
  { x: 0.82, y: 0.62, r: 0.5, c: DE.violet, o: 0.12, dx: -0.04, dy: 0.05, spd: 0.009 },
  { x: 0.5, y: 1.02, r: 0.62, c: DE.teal, o: 0.07, dx: 0.03, dy: -0.04, spd: 0.013 },
];

export const DEBackdrop: React.FC<{ dim?: number; accentPhase?: number }> = ({ dim = 0, accentPhase = 0 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ backgroundColor: DE.bg }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.05) 1.2px, transparent 1.2px)',
          backgroundSize: '34px 34px',
          opacity: 0.5,
        }}
      />
      {BLOBS.map((b, i) => {
        const ph = t * b.spd * 2 * Math.PI + i * 2.1 + accentPhase;
        const x = (b.x + b.dx * Math.sin(ph)) * width;
        const y = (b.y + b.dy * Math.cos(ph * 0.8)) * height;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x - b.r * width / 2,
              top: y - b.r * height / 2,
              width: b.r * width,
              height: b.r * width,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${b.c}${Math.round(b.o * 255).toString(16).padStart(2, '0')} 0%, transparent 68%)`,
            }}
          />
        );
      })}
      {dim > 0 && <AbsoluteFill style={{ background: '#0a0c10', opacity: dim }} />}
    </AbsoluteFill>
  );
};

// =====================================================================
// WORDMARK — "DE CPM" logo tile + word, like the real app header
// =====================================================================
export const Wordmark: React.FC<{ scale?: number; tagline?: string }> = ({ scale = 1, tagline }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 * scale }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 22 * scale }}>
      <div
        style={{
          width: 96 * scale,
          height: 96 * scale,
          borderRadius: 22 * scale,
          background: `linear-gradient(135deg, ${DE.blue}, ${DE.blueHi})`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `0 10px 40px ${DE.blue}55`,
        }}
      >
        <div style={{ textAlign: 'center', color: '#fff', fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 26 * scale, lineHeight: 1.05 }}>
          DE<br />CPM
        </div>
      </div>
      <div style={{ color: DE.text, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 58 * scale }}>
        DE-CPM
      </div>
    </div>
    {tagline && (
      <div style={{ color: DE.sub, fontFamily: FONT_HI, fontSize: 30 * scale, fontWeight: 500 }}>
        {tagline}
      </div>
    )}
  </div>
);

// =====================================================================
// HINDI CAPTIONS — chunked karaoke, Devanagari-aware word weights
// =====================================================================
const wordWeight = (w: string) => {
  const core = Array.from(w).filter((c) => /[\p{L}\p{N}]/u.test(c)).length;
  return Math.max(1.5, core + 1.2);
};

export const timeWordsDe = (line: VoLine): TimedWord[] => {
  if (line.words && line.words.length > 0) return line.words;
  const words = line.text.split(/\s+/).filter(Boolean);
  const ws = words.map(wordWeight);
  const total = ws.reduce((a, b) => a + b, 0);
  const span = line.end - line.start;
  let t = line.start;
  return words.map((w, i) => {
    const d = (ws[i] / total) * span;
    const out = { w, start: t, end: t + d };
    t += d;
    return out;
  });
};

type Chunk = { words: TimedWord[]; start: number; end: number; hold: number };

const chunkLinesDe = (lines: VoLine[], maxWords: number): Chunk[] => {
  const chunks: Chunk[] = [];
  lines.forEach((line) => {
    const words = timeWordsDe(line);
    for (let i = 0; i < words.length; i += maxWords) {
      const ws = words.slice(i, i + maxWords);
      chunks.push({ words: ws, start: ws[0].start, end: ws[ws.length - 1].end, hold: 0 });
    }
  });
  chunks.forEach((c, i) => {
    const next = chunks[i + 1];
    c.hold = next ? Math.min(next.start, c.end + 0.5) : c.end + 0.6;
  });
  return chunks;
};

export const HindiCaptions: React.FC<{
  lines: VoLine[];
  y?: number;
  size?: number;
  accent?: string;
  maxWords?: number;
}> = ({ lines, y = 1560, size = 52, accent = DE.amber, maxWords = 4 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const chunks = chunkLinesDe(lines, maxWords);
  const active = chunks.find((c) => t >= c.start && t < c.hold);
  if (!active) return null;
  const enter = prog(t, active.start, active.start + 0.13);
  return (
    <div
      style={{
        position: 'absolute',
        left: 30,
        right: 30,
        top: y,
        transform: `translateY(${(1 - EASE_OUT(enter)) * 14 - 50}%)`,
        opacity: 0.3 + 0.7 * enter,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          columnGap: size * 0.3,
          rowGap: size * 0.16,
          maxWidth: '100%',
          background: 'rgba(8,10,14,0.88)',
          borderRadius: 20,
          padding: `${size * 0.3}px ${size * 0.52}px`,
          boxShadow: '0 12px 44px rgba(0,0,0,0.5)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {active.words.map((word, i) => {
          const started = prog(t, word.start, word.start + 0.1);
          const isActive = t >= word.start && t < word.end + 0.05;
          return (
            <span
              key={i}
              style={{
                fontFamily: FONT_HI,
                fontWeight: 700,
                fontSize: size,
                color: isActive ? accent : DE.text,
                opacity: 0.35 + 0.65 * started,
                transform: `scale(${isActive ? 1.06 : 1})`,
                transition: 'none',
                textShadow: isActive ? `0 0 26px ${accent}66` : 'none',
                lineHeight: 1.25,
              }}
            >
              {word.w}
            </span>
          );
        })}
      </div>
    </div>
  );
};

// =====================================================================
// TITLES & LABELS
// =====================================================================
export const BigTitle: React.FC<{
  text: string;
  sub?: string;
  size?: number;
  hi?: string[]; // substrings to paint in accent
  color?: string;
  at?: number; // global second to enter
  align?: 'center' | 'left';
  top?: number;
}> = ({ text, sub, size = 74, hi = [], color, at = 0, align = 'center', top }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = prog(t, at, at + 0.5);
  const parts = (() => {
    let rest = text;
    const out: { s: string; hi: boolean }[] = [];
    hi.forEach((h) => {
      const idx = rest.indexOf(h);
      if (idx >= 0) {
        if (idx > 0) out.push({ s: rest.slice(0, idx), hi: false });
        out.push({ s: h, hi: true });
        rest = rest.slice(idx + h.length);
      }
    });
    if (rest) out.push({ s: rest, hi: false });
    return out;
  })();
  return (
    <div
      style={{
        position: 'absolute',
        left: 60,
        right: 60,
        ...(top !== undefined ? { top } : { top: 320 }),
        textAlign: align,
        opacity: EASE_OUT(enter),
        transform: `translateY(${(1 - EASE_OUT(enter)) * 26}px)`,
      }}
    >
      <div
        style={{
          fontFamily: FONT_HI,
          fontWeight: 700,
          fontSize: size,
          lineHeight: 1.22,
          color: color ?? DE.text,
          letterSpacing: '-0.5px',
        }}
      >
        {parts.map((p, i) => (
          <span key={i} style={{ color: p.hi ? DE.blueHi : undefined }}>
            {p.s}
          </span>
        ))}
      </div>
      {sub && (
        <div
          style={{
            fontFamily: FONT_HI,
            fontWeight: 500,
            fontSize: size * 0.44,
            color: DE.sub,
            marginTop: 18,
          }}
        >
          {sub}
        </div>
      )}
    </div>
  );
};

export const Kicker: React.FC<{ text: string; at?: number; color?: string; top?: number }> = ({
  text,
  at = 0,
  color = DE.blueHi,
  top = 208,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = prog(t, at, at + 0.4);
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top,
        display: 'flex',
        justifyContent: 'center',
        opacity: EASE_OUT(enter),
        transform: `translateY(${(1 - EASE_OUT(enter)) * 14}px)`,
      }}
    >
      <div
        style={{
          fontFamily: FONT_MONO,
          fontSize: 24,
          fontWeight: 700,
          letterSpacing: 3,
          color,
          background: `${color}1a`,
          border: `1px solid ${color}44`,
          borderRadius: 999,
          padding: '10px 26px',
        }}
      >
        {text.toUpperCase()}
      </div>
    </div>
  );
};

// chapter pill shown during the module walk: "पहली किताब — HAZRI REGISTER"
export const SectionTag: React.FC<{ label: string; at?: number; exit?: number; color?: string; top?: number }> = ({
  label,
  at = 0,
  exit,
  color = DE.blueHi,
  top = 210,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = prog(t, at, at + 0.35);
  const leave = exit !== undefined ? prog(t, exit, exit + 0.35) : 0;
  if (t < at || (exit !== undefined && t > exit + 0.35)) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top,
        display: 'flex',
        justifyContent: 'center',
        opacity: EASE_OUT(enter) * (1 - EASE_OUT(leave)),
        transform: `translateY(${(1 - EASE_OUT(enter)) * 12 - EASE_OUT(leave) * 10}px)`,
      }}
    >
      <div
        style={{
          fontFamily: FONT_HI,
          fontWeight: 600,
          fontSize: 30,
          color: DE.text,
          background: DE.panel,
          border: `1px solid ${line2(color)}`,
          borderRadius: 999,
          padding: '10px 28px',
          display: 'flex',
          gap: 12,
          alignItems: 'center',
        }}
      >
        <span style={{ width: 12, height: 12, borderRadius: 4, background: color }} />
        {label}
      </div>
    </div>
  );
};

const line2 = (c: string) => `${c}55`;

// =====================================================================
// CARDS & CHIPS
// =====================================================================
export const StatChip: React.FC<{ big: string; label: string; at: number; color?: string }> = ({
  big,
  label,
  at,
  color = DE.blueHi,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = prog(t, at, at + 0.45);
  return (
    <div
      style={{
        background: DE.panel,
        border: `1px solid ${DE.line}`,
        borderRadius: 18,
        padding: '22px 26px',
        opacity: EASE_OUT(enter),
        transform: `translateY(${(1 - EASE_OUT(enter)) * 22}px)`,
        minWidth: 200,
        boxShadow: '0 14px 44px rgba(0,0,0,0.35)',
      }}
    >
      <div style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: 44, color }}>{big}</div>
      <div style={{ fontFamily: FONT_HI, fontSize: 22, color: DE.sub, marginTop: 6 }}>{label}</div>
    </div>
  );
};

export const CheckRow: React.FC<{ text: string; at: number; color?: string; icon?: string }> = ({
  text,
  at,
  color = DE.green,
  icon = '✓',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = prog(t, at, at + 0.4);
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        background: DE.panel,
        border: `1px solid ${DE.line}`,
        borderRadius: 14,
        padding: '16px 22px',
        opacity: EASE_OUT(enter),
        transform: `translateX(${(1 - EASE_OUT(enter)) * 30}px)`,
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          background: `${color}22`,
          color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 22,
          fontWeight: 700,
          fontFamily: FONT_BODY,
        }}
      >
        {icon}
      </div>
      <div style={{ fontFamily: FONT_HI, fontSize: 30, fontWeight: 600, color: DE.text }}>{text}</div>
    </div>
  );
};

export const AlertBanner: React.FC<{ text: string; at: number; sub?: string }> = ({ text, at, sub }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = prog(t, at, at + 0.4);
  const pulse = 0.5 + 0.5 * Math.sin(t * 4);
  return (
    <div
      style={{
        background: `${DE.red}14`,
        border: `1.5px solid ${DE.red}${Math.round(90 + pulse * 60).toString(16)}`,
        borderRadius: 16,
        padding: '18px 24px',
        opacity: EASE_OUT(enter),
        transform: `scale(${0.96 + 0.04 * EASE_OUT(enter)})`,
        display: 'flex',
        gap: 14,
        alignItems: 'center',
      }}
    >
      <div style={{ width: 14, height: 14, borderRadius: '50%', background: DE.red, boxShadow: `0 0 ${10 + pulse * 16}px ${DE.red}` }} />
      <div>
        <div style={{ fontFamily: FONT_HI, fontWeight: 700, fontSize: 28, color: DE.red }}>{text}</div>
        {sub && <div style={{ fontFamily: FONT_HI, fontSize: 22, color: DE.sub, marginTop: 4 }}>{sub}</div>}
      </div>
    </div>
  );
};

// animated rupee counter, e.g. <MoneyCounter to={182} unit="Cr" at={..}/>
export const MoneyCounter: React.FC<{ to: number; unit?: string; prefix?: string; at: number; dur?: number; size?: number; color?: string; decimals?: number }> = ({
  to,
  unit = '',
  prefix = '₹',
  at,
  dur = 1.1,
  size = 64,
  color = DE.green,
  decimals = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const p = EASE_OUT(prog(t, at, at + dur));
  const val = to * p;
  return (
    <span style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: size, color }}>
      {prefix}
      {val.toFixed(decimals)}
      {unit && <span style={{ fontSize: size * 0.55, marginLeft: 6 }}>{unit}</span>}
    </span>
  );
};

// =====================================================================
// FLOW CHAIN — animated node diagram (site → ledger → file)
// =====================================================================
export type FlowNodeSpec = { label: string; sub?: string; color?: string; icon?: string };

export const FlowChain: React.FC<{
  nodes: FlowNodeSpec[];
  at: number; // global second the first node lights
  step: number; // seconds between nodes
  vertical?: boolean;
  nodeW?: number;
}> = ({ nodes, at, step, vertical = false, nodeW = 250 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const wrap: React.CSSProperties = {
    display: 'flex',
    flexDirection: vertical ? 'column' : 'row',
    alignItems: vertical ? 'stretch' : 'center',
    justifyContent: 'center',
    gap: vertical ? 0 : 0,
  };
  return (
    <div style={wrap}>
      {nodes.map((n, i) => {
        const atN = at + i * step;
        const enter = prog(t, atN, atN + 0.4);
        const lit = t >= atN;
        const c = n.color ?? DE.blueHi;
        return (
          <React.Fragment key={i}>
            {i > 0 && <Arrow at={atN - step * 0.25} vertical={vertical} color={c} />}
            <div
              style={{
                display: 'flex',
                flexDirection: vertical ? 'row' : 'column',
                alignItems: 'center',
                gap: vertical ? 18 : 0,
                flex: vertical ? 'none' : `0 0 ${nodeW}px`,
              }}
            >
              <div
                style={{
                  width: vertical ? 64 : nodeW,
                  ...(vertical ? { height: 64 } : {}),
                  borderRadius: vertical ? 18 : 16,
                  background: lit ? `${c}1f` : DE.panel,
                  border: `1.5px solid ${lit ? c : DE.line}`,
                  boxShadow: lit ? `0 0 30px ${c}33` : 'none',
                  padding: vertical ? 0 : '16px 12px',
                  display: 'flex',
                  flexDirection: vertical ? 'row' : 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: vertical ? 14 : 8,
                  opacity: EASE_OUT(enter),
                  transform: `translateY(${(1 - EASE_OUT(enter)) * (vertical ? 0 : 16)}px) scale(${0.95 + 0.05 * EASE_OUT(enter)})`,
                }}
              >
                {n.icon && <div style={{ fontSize: vertical ? 30 : 34, lineHeight: 1 }}>{n.icon}</div>}
                <div
                  style={{
                    fontFamily: FONT_HI,
                    fontWeight: 700,
                    fontSize: vertical ? 26 : 24,
                    color: lit ? DE.text : DE.sub,
                    textAlign: 'center',
                    lineHeight: 1.15,
                  }}
                >
                  {n.label}
                </div>
                {n.sub && !vertical && (
                  <div style={{ fontFamily: FONT_MONO, fontSize: 16, color: DE.sub, textAlign: 'center' }}>
                    {n.sub}
                  </div>
                )}
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const Arrow: React.FC<{ at: number; vertical?: boolean; color: string }> = ({ at, vertical, color }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const p = EASE_OUT(prog(t, at, at + 0.35));
  const size = vertical ? 8 : 30;
  const long = vertical ? 54 : 40;
  if (vertical) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', height: long, alignItems: 'center' }}>
        <div style={{ width: 3, height: long * p, background: color, borderRadius: 2 }} />
      </div>
    );
  }
  return (
    <div style={{ width: long, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: long * p, height: 3, background: color, borderRadius: 2, position: 'relative' }}>
        <div
          style={{
            position: 'absolute',
            right: -6,
            top: -5,
            width: 0,
            height: 0,
            borderTop: `6px solid transparent`,
            borderBottom: `6px solid transparent`,
            borderLeft: `9px solid ${color}`,
            opacity: p > 0.9 ? 1 : 0,
          }}
        />
      </div>
    </div>
  );
};

// =====================================================================
// PRODUCT SCREENS — real app screenshots in chrome
// =====================================================================
export const BrowserFrame: React.FC<{
  src: string;
  at: number;
  y?: number;
  width?: number;
  label?: string;
  zoom?: number; // 1 = fit; >1 punch-in on the interesting part
  focus?: { x: string; y: string };
}> = ({ src, at, y = 460, width = 940, label, zoom = 1, focus }) => {
  const frame = useCurrentFrame();
  const { fps, width: W } = useVideoConfig();
  const t = frame / fps;
  const enter = prog(t, at, at + 0.55);
  const h = (width * 9) / 16;
  const z = zoom * (1 + 0.012 * Math.sin(t * 0.9)); // imperceptible drift
  return (
    <div
      style={{
        position: 'absolute',
        left: (W - width) / 2,
        top: y,
        width,
        opacity: EASE_OUT(enter),
        transform: `translateY(${(1 - EASE_OUT(enter)) * 34}px)`,
      }}
    >
      <div
        style={{
          background: '#1c1f26',
          borderRadius: 18,
          border: '1px solid #333845',
          overflow: 'hidden',
          boxShadow: '0 30px 80px rgba(0,0,0,0.55)',
        }}
      >
        <div
          style={{
            height: 44,
            background: '#22262f',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            paddingLeft: 16,
          }}
        >
          {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
            <div key={c} style={{ width: 13, height: 13, borderRadius: '50%', background: c, opacity: 0.9 }} />
          ))}
          <div
            style={{
              marginLeft: 12,
              fontFamily: FONT_MONO,
              fontSize: 15,
              color: '#9aa3b2',
              background: '#181b21',
              borderRadius: 8,
              padding: '5px 14px',
            }}
          >
            {label ?? 'DE-CPM'}
          </div>
        </div>
        <div
          style={{
            height: h,
            overflow: 'hidden',
            background: '#101216',
            position: 'relative',
          }}
        >
          <img
            src={src}
            alt={label ?? 'DE-CPM screen'}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: focus ? `${focus.x} ${focus.y}` : 'center top',
              transform: `scale(${z})`,
              transformOrigin: focus ? `${focus.x} ${focus.y}` : 'center top',
            }}
          />
        </div>
      </div>
    </div>
  );
};

export const PhoneFrame: React.FC<{
  src: string;
  at: number;
  x?: 'left' | 'right' | 'center';
  y?: number;
  height?: number;
  label?: string;
  tilt?: number;
}> = ({ src, at, x = 'center', y = 500, height = 780, label, tilt = 0 }) => {
  const frame = useCurrentFrame();
  const { fps, width: W } = useVideoConfig();
  const t = frame / fps;
  const enter = prog(t, at, at + 0.5);
  const w = height * 0.505;
  const left = x === 'left' ? 90 : x === 'right' ? W - w - 90 : (W - w) / 2;
  const drift = 6 * Math.sin(t * 0.8 + at);
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top: y,
        width: w,
        opacity: EASE_OUT(enter),
        transform: `translateY(${(1 - EASE_OUT(enter)) * 40}px) rotate(${tilt + drift * 0.2}deg)`,
      }}
    >
      <div
        style={{
          borderRadius: 40,
          border: '10px solid #262b34',
          background: '#000',
          overflow: 'hidden',
          boxShadow: '0 34px 90px rgba(0,0,0,0.6)',
          height,
          position: 'relative',
        }}
      >
        <img
          src={src}
          alt={label ?? 'DE-CPM mobile app'}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center' }}
        />
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 110,
            height: 24,
            background: '#000',
            borderRadius: 12,
          }}
        />
      </div>
      {label && (
        <div
          style={{
            marginTop: 14,
            textAlign: 'center',
            fontFamily: FONT_HI,
            fontSize: 24,
            fontWeight: 600,
            color: DE.sub,
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
};

// =====================================================================
// SMALL PARTS
// =====================================================================
export const Stamp: React.FC<{ text: string; at: number; color?: string; rotate?: number }> = ({
  text,
  at,
  color = DE.green,
  rotate = -8,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const p = EASE_OUT(prog(t, at, at + 0.22));
  if (p <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '44%',
        transform: `translate(-50%,-50%) rotate(${rotate}deg) scale(${0.6 + 0.55 * p})`,
        border: `5px solid ${color}`,
        color,
        borderRadius: 14,
        padding: '10px 30px',
        fontFamily: FONT_HI,
        fontWeight: 700,
        fontSize: 56,
        letterSpacing: 2,
        opacity: p * 0.95,
        background: `${color}12`,
        textShadow: `0 0 30px ${color}55`,
      }}
    >
      {text}
    </div>
  );
};

export const BarMeter: React.FC<{ label: string; pct: number; at: number; color?: string; width?: number }> = ({
  label,
  pct,
  at,
  color = DE.blueHi,
  width = 560,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const p = EASE_OUT(prog(t, at, at + 0.8));
  return (
    <div style={{ width }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontFamily: FONT_HI, fontSize: 24, color: DE.text, fontWeight: 600 }}>{label}</span>
        <span style={{ fontFamily: FONT_MONO, fontSize: 24, color }}>{Math.round(pct * p)}%</span>
      </div>
      <div style={{ height: 16, background: DE.panel2, borderRadius: 999, border: `1px solid ${DE.line}` }}>
        <div
          style={{
            width: `${pct * p}%`,
            height: '100%',
            borderRadius: 999,
            background: `linear-gradient(90deg, ${DE.blue}, ${color})`,
          }}
        />
      </div>
    </div>
  );
};

// book / ledger paper card (the "bad books" motif)
export const PaperBook: React.FC<{ title: string; lines: string[]; at: number; x?: number; y?: number; rot?: number; settled?: boolean }> = ({
  title,
  lines,
  at,
  x = 0,
  y = 0,
  rot = 0,
  settled = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = settled ? 1 : EASE_OUT(prog(t, at, at + 0.45));
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 420,
        background: '#f4ecd8',
        borderRadius: 10,
        padding: '22px 26px',
        transform: `rotate(${rot}deg) translateY(${(1 - EASE_OUT(enter)) * 40}px)`,
        opacity: EASE_OUT(enter),
        boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
        color: '#3b3223',
      }}
    >
      <div style={{ fontFamily: FONT_HI, fontWeight: 700, fontSize: 30, borderBottom: '2px solid #c9b98f', paddingBottom: 8, marginBottom: 12 }}>
        {title}
      </div>
      {lines.map((l, i) => (
        <div
          key={i}
          style={{
            fontFamily: FONT_HI,
            fontSize: 22,
            opacity: settled ? 1 : EASE_OUT(prog(t, at + 0.2 + i * 0.15, at + 0.5 + i * 0.15)),
            borderBottom: '1px dashed #d8cba6',
            padding: '7px 0',
          }}
        >
          {l}
        </div>
      ))}
    </div>
  );
};

// leak drip under a paper book
export const LeakDrip: React.FC<{ at: number; x: number; y: number; color?: string }> = ({ at, x, y, color = DE.red }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const p = prog(t % 1.6, 0, 1.6); // repeating drip
  if (t < at) return null;
  const dropY = y + 40 + p * 150;
  const fade = 1 - p;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: dropY,
        width: 16,
        height: 22,
        borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%',
        background: color,
        opacity: fade * 0.85,
        filter: `drop-shadow(0 0 12px ${color}88)`,
      }}
    />
  );
};

// section progress dots (bottom of the frame)
export const ProgressDots: React.FC<{ total: number; active: number; y?: number }> = ({ total, active, y = 1720 }) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      right: 0,
      top: y,
      display: 'flex',
      justifyContent: 'center',
      gap: 10,
    }}
  >
    {Array.from({ length: total }).map((_, i) => (
      <div
        key={i}
        style={{
          width: i === active ? 26 : 9,
          height: 9,
          borderRadius: 999,
          background: i === active ? DE.blueHi : DE.line,
          transition: 'none',
        }}
      />
    ))}
  </div>
);

// helper: seconds -> frames
export const sf = (s: number, fps = 30) => Math.round(s * fps);
