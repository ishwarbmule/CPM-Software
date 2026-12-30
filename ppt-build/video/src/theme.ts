/** DE-CPM demo video theme — dark construction-control-room palette. */
export const C = {
  bg0: "#070B10",
  bg1: "#0B1118",
  panel: "#101822",
  panel2: "#141E2A",
  line: "#1F2C3A",
  line2: "#2A3A4C",
  text: "#EAF1F7",
  sub: "#93A2B1",
  dim: "#5D6B7A",
  brand: "#38BDF8",
  brandDeep: "#1E40AF",
  ok: "#10B981",
  warn: "#F59E0B",
  bad: "#EF4444",
  paper: "#F1E9D8",
  ink: "#2A2620",
} as const;

export const FONT = "Inter, system-ui, sans-serif";
export const FONT_DEVA = "'Noto Sans Devanagari', Inter, sans-serif";

export const GRAD_BG = `linear-gradient(160deg, ${C.bg0} 0%, ${C.bg1} 55%, #0A1520 100%)`;

/** simplified spring entrance helper values */
export const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

export const fmtINR = (cr: number) => `₹${cr} Cr`;
