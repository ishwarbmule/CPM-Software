// =============================================================================
// Decpm10Tour — "पूरा tour — 2 मिनट" — the FULL product tour + CTA (finale).
// Hook: wordmark + big "2 MIN TOUR" chip + title + mini montage of the house.
// Hub: real Project Hub screen + 3 project money rows + mode/badge/language
//   mono chips lighting in pairs.
// Day walk: सुबह (3 phone apps) → दोपहर (procurement chain + PO screen) →
//   शाम (account chips + day-closed row) → रात (Executive MIS card + exports).
// Stats: 47 / 9 / 2 / 3 huge chips → site·ledger·file chain → DE-CPM.
// Close: wordmark + tagline + amber CTA card + follow → last 2s dissolve back
//   to the hook state (frame 0 IS the wordmark, so the loop is seamless).
// All scene times DERIVED from vo.gen.ts. One persistent canvas; layers use
// opacity: enter * (1 - exit). Frame 0 fully composed (no fade-from-black).
// =============================================================================
import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { VO } from './vo.gen';
import {
  DE, DEBackdrop, HindiCaptions, SectionTag, BigTitle, Wordmark, StatChip,
  MoneyCounter, FlowChain, CheckRow, BrowserFrame, ProgressDots, prog, EASE_OUT,
} from '../../lib/decpm';

export const compositionConfig = {
  id: 'Decpm10Tour',
  durationInSeconds: 120,
  fps: 30,
  width: 1080,
  height: 1920,
};

// ------------------------------------------------- anchors from real VO timing
const wAt = (line: number, word: number, fb: number) =>
  VO[line]?.words?.[word]?.start ?? fb;

const S = {
  hub1: VO[1]?.start ?? 7, // "Login → Project Hub"
  hub2: VO[2]?.start ?? 18.5, // modes / badges / languages
  skyW: wAt(1, 10, 10.8), // "Skyline"
  nhW: wAt(1, 16, 13.2), // "NH-48"
  metroW: wAt(1, 19, 14.4), // "Metro"
  ganeshW: wAt(1, 23, 16.1), // "Ganesh Plaza Mall"
  gstW: wAt(2, 0, 18.6), // "GST firm"
  nGSTW: wAt(2, 3, 20.1), // "Non-GST firm"
  govtW: wAt(2, 8, 22.9), // "Government"
  pvtW: wAt(2, 10, 24.2), // "private"
  enW: wAt(2, 17, 27.3), // "English"
  hiW: wAt(2, 18, 28.0), // "Hindi"
  mrW: wAt(2, 19, 28.6), // "Marathi"
  morning: VO[3]?.start ?? 30, // "Subah"
  wbW: wAt(3, 2, 30.7), // "Daily Workbook"
  bcastW: wAt(3, 5, 32.3), // "broadcast"
  hazriW: wAt(3, 6, 33.1), // "hazri"
  machW: wAt(3, 7, 33.6), // "machinery logbook"
  gateW: wAt(3, 9, 35.0), // "gate register"
  noon: VO[4]?.start ?? 52, // "दोपहर"
  venW: wAt(4, 2, 52.7), // "Vendor"
  matchW: wAt(4, 8, 56.0), // "three-way match"
  payW: wAt(4, 10, 57.4), // "payment"
  lineW: wAt(4, 16, 60.6), // "एक line में"
  noonShotAt: (VO[4]?.words?.[10]?.end ?? 58.2) + 0.8, // PO screen after "payment"
  evening: VO[5]?.start ?? 72, // "शाम"
  raW: wAt(5, 2, 72.6), // "RA bill"
  recvW: wAt(5, 4, 73.4), // "receivables"
  gstfW: wAt(5, 5, 74.6), // "GST filing"
  bankW: wAt(5, 7, 75.7), // "bank-cash"
  payrW: wAt(5, 8, 76.6), // "payroll"
  bandW: wAt(5, 12, 79.3), // "बंद."
  night: VO[6]?.start ?? 82, // "और रात"
  misW: wAt(6, 3, 83.0), // "Executive MIS"
  excelW: wAt(6, 5, 84.7), // "Excel"
  pdfW: wAt(6, 6, 85.5), // "PDF"
  pptW: wAt(6, 7, 86.0), // "PPT"
  readyW: wAt(6, 12, 87.9), // "तैयार."
  stats1: VO[7]?.start ?? 92, // "Forty-seven sections"
  nineW: wAt(7, 2, 94.2), // "Nine role apps"
  twoW: wAt(7, 5, 95.9), // "Two firm modes"
  threeW: wAt(7, 8, 97.75), // "Three languages" (word list ends at modes)
  stats2: VO[8]?.start ?? 98, // "Site के लिए..."
  ekSysW: wAt(8, 10, 101.1), // "एक system."
  decpmW: wAt(8, 12, 102.0), // "DE-CPM."
  close1: VO[9]?.start ?? 104, // "LinkedIn पर DM करो"
  liveW: wAt(9, 5, 105.8), // "live demo"
  dataW: wAt(9, 9, 107.5), // "अपने असली project के data"
  close2: VO[10]?.start ?? 112, // "DE-CPM follow करो"
  weekW: wAt(10, 4, 113.8), // "हर हफ्ते"
  hisabW: wAt(10, 8, 115.3), // "construction के हर हिसाब"
};

// scene crossfade windows (edges ride the segment boundaries)
const WIN = {
  hubOut: S.morning - 0.2,
  morningOut: S.noon - 0.2,
  noonOut: S.evening - 0.2,
  eveningOut: S.stats1 - 0.2,
  statsOut: S.close1 - 0.3, // fast exit: clears before the close wordmark rises
  loopT0: 118, // last 2s: dissolve back to the hook state
};

const FONT_HI = 'Noto Sans Devanagari, sans-serif';
const FONT_MONO = 'JetBrains Mono, monospace';
const FONT_DISPLAY = 'Space Grotesk, sans-serif';

// =====================================================================
// LOCAL PARTS
// =====================================================================

// mono chip — appears (dim) at `at`, flips "lit" at `lit`; no lit = lit at `at`
const MonoChip: React.FC<{
  label: string;
  at: number;
  lit?: number;
  color?: string;
  size?: number;
}> = ({ label, at, lit, color = DE.blueHi, size = 24 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const appear = EASE_OUT(prog(t, at, at + 0.3));
  if (t < at || appear <= 0) return null;
  const litP = lit === undefined ? 1 : EASE_OUT(prog(t, lit, lit + 0.3));
  const on = litP >= 1;
  return (
    <div
      style={{
        fontFamily: FONT_MONO,
        fontWeight: 700,
        fontSize: size,
        letterSpacing: 1,
        color: on ? DE.text : DE.sub,
        background: on ? `${color}1c` : DE.panel,
        border: `1.5px solid ${on ? `${color}88` : DE.line}`,
        borderRadius: 12,
        padding: `${size * 0.42}px ${size * 0.82}px`,
        opacity: appear,
        transform: `scale(${(0.92 + 0.08 * appear) * (1 + 0.06 * (1 - litP))})`,
        boxShadow: on ? `0 0 ${18 * litP}px ${color}33` : 'none',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </div>
  );
};

// small labelled screenshot card (hook montage — "पूरा घर" in 3 thumbnails)
const MiniShot: React.FC<{ img: string; label: string; at: number }> = ({ img, label, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const e = EASE_OUT(prog(t, at, at + 0.4));
  return (
    <div style={{ width: 244, opacity: e, transform: `translateY(${(1 - e) * 16}px)` }}>
      <div
        style={{
          background: '#1c1f26',
          borderRadius: 14,
          border: '1px solid #333845',
          overflow: 'hidden',
          boxShadow: '0 16px 44px rgba(0,0,0,0.45)',
        }}
      >
        <div style={{ height: 26, background: '#22262f', display: 'flex', alignItems: 'center', paddingLeft: 10 }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 12, fontWeight: 700, color: '#9aa3b2', letterSpacing: 1 }}>
            {label}
          </div>
        </div>
        <div style={{ height: 137, overflow: 'hidden', background: '#101216', position: 'relative' }}>
          <img
            src={staticFile(img)}
            alt={label}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top' }}
          />
        </div>
      </div>
    </div>
  );
};

// compact phone frame with explicit left (keeps the row inside the 160px rails)
const MiniPhone: React.FC<{ img: string; label: string; at: number; left: number }> = ({
  img, label, at, left,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const e = EASE_OUT(prog(t, at, at + 0.5));
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top: 400,
        width: 212,
        opacity: e,
        transform: `translateY(${(1 - e) * 40}px) rotate(${0.5 * Math.sin(t * 0.7 + at)}deg)`,
      }}
    >
      <div
        style={{
          borderRadius: 34,
          border: '9px solid #262b34',
          background: '#000',
          overflow: 'hidden',
          height: 420,
          position: 'relative',
          boxShadow: '0 26px 70px rgba(0,0,0,0.55)',
        }}
      >
        <img
          src={staticFile(img)}
          alt={label}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center' }}
        />
        <div style={{ position: 'absolute', top: 9, left: '50%', transform: 'translateX(-50%)', width: 84, height: 20, background: '#000', borderRadius: 10 }} />
      </div>
      <div style={{ marginTop: 12, textAlign: 'center', fontFamily: FONT_HI, fontSize: 23, fontWeight: 600, color: DE.sub }}>
        {label}
      </div>
    </div>
  );
};

// project money row — name + animated rupee counter
const MoneyRow: React.FC<{ name: string; to: number; at: number; cAt: number; color: string }> = ({
  name, to, at, cAt, color,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const e = EASE_OUT(prog(t, at, at + 0.4));
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        background: DE.panel,
        border: `1px solid ${DE.line}`,
        borderRadius: 16,
        padding: '14px 26px',
        opacity: e,
        transform: `translateY(${(1 - e) * 18}px)`,
      }}
    >
      <div style={{ fontFamily: FONT_HI, fontWeight: 700, fontSize: 32, color: DE.text }}>{name}</div>
      <MoneyCounter to={to} unit="Cr" at={cAt} size={46} color={color} dur={1.0} />
    </div>
  );
};

// =====================================================================
// HOOK SCENE — shared by the opening AND the final loop echo (identical
// pixels so the reel loops seamlessly). All `at` values are negative:
// everything is settled at frame 0.
// =====================================================================
const HOOK_SHOTS = [
  { img: 'projects/assets/project-hub.png', label: 'PROJECT HUB', at: -0.5 },
  { img: 'projects/assets/engineer-workbook.png', label: 'SITE · दिन', at: -0.42 },
  { img: 'projects/assets/reports-mis.png', label: 'MIS · रात', at: -0.34 },
];

const TourChip: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const e = EASE_OUT(prog(t, -0.5, -0.1));
  return (
    <div
      style={{
        fontFamily: FONT_MONO,
        fontWeight: 700,
        fontSize: 32,
        letterSpacing: 6,
        color: DE.text,
        background: `${DE.amber}18`,
        border: `1.5px solid ${DE.amber}77`,
        borderRadius: 16,
        padding: '16px 42px',
        opacity: e,
        transform: `scale(${0.94 + 0.06 * e})`,
        boxShadow: `0 0 34px ${DE.amber}30`,
        whiteSpace: 'nowrap',
      }}
    >
      2 MIN TOUR
    </div>
  );
};

const TourLine: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const e = EASE_OUT(prog(t, -0.35, 0.05));
  return (
    <div
      style={{
        fontFamily: FONT_HI,
        fontWeight: 500,
        fontSize: 26,
        color: DE.sub,
        opacity: e,
        transform: `translateY(${(1 - e) * 10}px)`,
        whiteSpace: 'nowrap',
      }}
    >
      HUB → SITE → CHAIN → MIS — पूरा दिन, एक reel में
    </div>
  );
};

const HookScene: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0 }}>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 236, display: 'flex', justifyContent: 'center' }}>
      <Wordmark scale={1.3} />
    </div>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 424, display: 'flex', justifyContent: 'center' }}>
      <TourChip />
    </div>
    <BigTitle
      text="पूरा घर दिखाता हूँ"
      sub="सुबह से रात तक — पूरा system"
      hi={['पूरा घर']}
      size={88}
      at={-0.6}
      top={556}
    />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 880, display: 'flex', justifyContent: 'center', gap: 14 }}>
      {HOOK_SHOTS.map((s, i) => (
        <MiniShot key={i} img={s.img} label={s.label} at={s.at} />
      ))}
    </div>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1078, display: 'flex', justifyContent: 'center' }}>
      <TourLine />
    </div>
  </div>
);

// =====================================================================
const PROC_NODES = [
  { label: 'Vendor', sub: 'Master' },
  { label: 'Rate', sub: 'Contract' },
  { label: 'PO', sub: 'order' },
  { label: 'GRN', sub: 'gate entry' },
  { label: 'Match', sub: '3-way' },
  { label: 'Payment', sub: 'auto' },
];

const Decpm10Tour: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // scene opacities: enter * (1 - exit) — no persistent veils
  const sceneO = (enterAt: number, exitAt: number) =>
    EASE_OUT(prog(t, enterAt, enterAt + 0.5)) * (1 - EASE_OUT(prog(t, exitAt, exitAt + 0.5)));

  const hookO = 1 - EASE_OUT(prog(t, S.hub1 - 0.3, S.hub1 + 0.2));
  const hubO = sceneO(S.hub1 - 0.2, WIN.hubOut);
  const morningO = sceneO(S.morning - 0.2, WIN.morningOut);
  const noonO = sceneO(S.noon - 0.2, WIN.noonOut);
  const eveningO = sceneO(S.evening - 0.2, WIN.eveningOut);
  const statsO = sceneO(S.stats1 - 0.2, WIN.statsOut);
  const closeO =
    EASE_OUT(prog(t, S.close1 - 0.05, S.close1 + 0.45)) *
    (1 - EASE_OUT(prog(t, WIN.loopT0, WIN.loopT0 + 1.4)));
  const loopO = EASE_OUT(prog(t, WIN.loopT0, WIN.loopT0 + 1.6));

  const dot =
    t < S.hub1 ? 0 : t < S.morning ? 1 : t < S.noon ? 2 : t < S.evening ? 3 : t < S.stats1 ? 4 : t < S.close1 ? 5 : 6;

  const ekSysE = EASE_OUT(prog(t, S.ekSysW, S.ekSysW + 0.4));
  const decpmE = EASE_OUT(prog(t, S.decpmW, S.decpmW + 0.4));
  const tagE = EASE_OUT(prog(t, S.close1 + 0.15, S.close1 + 0.55));
  const cardE = EASE_OUT(prog(t, S.close1 + 0.25, S.close1 + 0.65));
  const liveE = EASE_OUT(prog(t, S.liveW + 0.1, S.liveW + 0.5));
  const dataE = EASE_OUT(prog(t, S.dataW + 0.1, S.dataW + 0.5));
  const followE = EASE_OUT(prog(t, S.close2 + 0.3, S.close2 + 0.7));
  const hisabE = EASE_OUT(prog(t, S.hisabW + 0.2, S.hisabW + 0.6));
  const misE = EASE_OUT(prog(t, S.night + 0.3, S.night + 0.7));
  const ganeshE = EASE_OUT(prog(t, S.ganeshW + 0.2, S.ganeshW + 0.6));
  const noonLineE = EASE_OUT(prog(t, S.lineW + 0.1, S.lineW + 0.5));

  return (
    <AbsoluteFill style={{ backgroundColor: DE.bg }}>
      <DEBackdrop accentPhase={0.4} />

      {/* ---------- HOOK (frame 0 fully composed) ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: hookO }}>
        <HookScene />
      </div>

      {/* ---------- HUB: 7–30 ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: hubO }}>
        <SectionTag label="PROJECT HUB — login के बाद" at={S.hub1 + 0.1} exit={WIN.hubOut} top={205} />
        <BrowserFrame
          src={staticFile('projects/assets/project-hub.png')}
          at={S.hub1 + 0.2}
          y={300}
          width={840}
          label="DE-CPM · Project Hub"
        />
        <div style={{ position: 'absolute', left: 80, right: 80, top: 836, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <MoneyRow name="Skyline Tower" to={182} at={S.hub1 + 2.1} cAt={S.skyW} color={DE.blueHi} />
          <MoneyRow name="NH-48" to={96} at={S.hub1 + 2.3} cAt={S.nhW} color={DE.teal} />
          <MoneyRow name="Metro U-4" to={58} at={S.hub1 + 2.5} cAt={S.metroW} color={DE.violet} />
        </div>
        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 1140,
            textAlign: 'center',
            fontFamily: FONT_HI,
            fontWeight: 500,
            fontSize: 25,
            color: DE.sub,
            opacity: ganeshE,
            transform: `translateY(${(1 - ganeshE) * 10}px)`,
          }}
        >
          + Ganesh Plaza Mall · Shivaji Nagar School — कुल 6 project
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1190, display: 'flex', justifyContent: 'center', gap: 16 }}>
          <MonoChip label="GST firm" at={S.hub2 + 0.1} lit={S.gstW + 0.15} color={DE.teal} />
          <MonoChip label="Non-GST firm" at={S.hub2 + 0.1} lit={S.nGSTW + 0.15} color={DE.teal} />
          <MonoChip label="Govt" at={S.hub2 + 0.1} lit={S.govtW + 0.15} color={DE.violet} />
          <MonoChip label="Private" at={S.hub2 + 0.1} lit={S.pvtW + 0.15} color={DE.violet} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1278, display: 'flex', justifyContent: 'center', gap: 14 }}>
          <MonoChip label="ENGLISH" at={S.enW} color={DE.blueHi} size={21} />
          <MonoChip label="HINDI" at={S.hiW} color={DE.blueHi} size={21} />
          <MonoChip label="MARATHI" at={S.mrW} color={DE.blueHi} size={21} />
        </div>
      </div>

      {/* ---------- MORNING (सुबह): 30–52 ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: morningO }}>
        <SectionTag label="सुबह — SITE" at={S.morning + 0.1} exit={WIN.morningOut} color={DE.green} top={205} />
        <MiniPhone img="projects/assets/engineer-workbook.png" label="Daily Workbook" at={S.wbW + 0.2} left={160} />
        <MiniPhone img="projects/assets/manager-attendance.png" label="Hazri" at={S.hazriW + 0.2} left={434} />
        <MiniPhone img="projects/assets/operator-logbook.png" label="Machinery" at={S.machW + 0.2} left={708} />
        <div style={{ position: 'absolute', left: 120, right: 120, top: 915, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <CheckRow text="Task broadcast — पूरी team को" at={S.bcastW + 0.3} color={DE.green} />
          <CheckRow text="Gate + Petty cash — एक जगह" at={S.gateW + 0.4} color={DE.green} />
          <CheckRow text="हर entry — खुद ledger में" at={S.morning + 14.5} icon="₹" />
        </div>
      </div>

      {/* ---------- NOON (दोपहर): 52–72 ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: noonO }}>
        <SectionTag label="दोपहर — PROCUREMENT" at={S.noon + 0.1} exit={WIN.noonOut} color={DE.teal} top={205} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 405, display: 'flex', justifyContent: 'center', transform: 'scale(0.75)' }}>
          <FlowChain nodes={PROC_NODES} at={S.venW + 0.15} step={0.9} nodeW={190} />
        </div>
        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 545,
            textAlign: 'center',
            fontFamily: FONT_HI,
            fontWeight: 600,
            fontSize: 30,
            color: DE.text,
            opacity: noonLineE,
            transform: `translateY(${(1 - noonLineE) * 12}px)`,
          }}
        >
          PO से payment — पूरी chain एक line में
        </div>
        <div style={{ position: 'absolute', left: 130, right: 130, top: 610 }}>
          <CheckRow text="Three-way match — पक्का हिसाब" at={S.matchW + 0.4} color={DE.teal} />
        </div>
        <BrowserFrame
          src={staticFile('projects/assets/purchase-orders.png')}
          at={S.noonShotAt}
          y={700}
          width={840}
          label="Purchase Orders"
        />
      </div>

      {/* ---------- EVENING (शाम + रात): 72–92 ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: eveningO }}>
        <SectionTag label="शाम — ACCOUNTS" at={S.evening + 0.1} exit={WIN.eveningOut} color={DE.violet} top={205} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', gap: 18 }}>
          <MonoChip label="RA Bill" at={S.raW} color={DE.blueHi} size={26} />
          <MonoChip label="Receivables" at={S.recvW} color={DE.blueHi} size={26} />
          <MonoChip label="GST Filing" at={S.gstfW} color={DE.blueHi} size={26} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 388, display: 'flex', justifyContent: 'center', gap: 18 }}>
          <MonoChip label="Bank & Cash" at={S.bankW} color={DE.blueHi} size={26} />
          <MonoChip label="Payroll" at={S.payrW} color={DE.blueHi} size={26} />
        </div>
        <div style={{ position: 'absolute', left: 150, right: 150, top: 482 }}>
          <CheckRow text="पूरा financial दिन — बंद" at={S.bandW + 0.2} color={DE.green} />
        </div>

        {/* Executive MIS card */}
        <div
          style={{
            position: 'absolute',
            left: 80,
            right: 80,
            top: 610,
            background: DE.panel,
            border: `1.5px solid ${DE.violet}55`,
            borderRadius: 24,
            padding: '30px 34px',
            opacity: misE,
            transform: `scale(${0.95 + 0.05 * misE}) translateY(${(1 - misE) * 26}px)`,
            boxShadow: '0 30px 80px rgba(0,0,0,0.5)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontWeight: 700,
                fontSize: 20,
                letterSpacing: 2,
                color: DE.violet,
                background: `${DE.violet}1c`,
                border: `1px solid ${DE.violet}66`,
                borderRadius: 10,
                padding: '8px 16px',
              }}
            >
              रात
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 44, color: DE.text }}>Executive MIS</div>
          </div>
          <div style={{ display: 'flex', gap: 16, marginTop: 22 }}>
            <MonoChip label="Excel" at={S.excelW} color={DE.green} size={26} />
            <MonoChip label="PDF" at={S.pdfW} color={DE.red} size={26} />
            <MonoChip label="PPT" at={S.pptW} color={DE.amber} size={26} />
          </div>
          <div
            style={{
              marginTop: 18,
              fontFamily: FONT_HI,
              fontWeight: 600,
              fontSize: 28,
              color: DE.sub,
              opacity: EASE_OUT(prog(t, S.readyW, S.readyW + 0.4)),
            }}
          >
            boss के लिए तैयार
          </div>
        </div>
        <BrowserFrame
          src={staticFile('projects/assets/reports-mis.png')}
          at={S.night + 1.2}
          y={880}
          width={700}
          label="Reports · MIS"
        />
      </div>

      {/* ---------- STATS: 92–104 ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: statsO }}>
        <SectionTag label="पूरा SYSTEM — numbers" at={S.stats1 + 0.1} exit={WIN.statsOut} color={DE.amber} top={205} />
        <div style={{ position: 'absolute', left: 70, right: 70, top: 320, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 }}>
          <StatChip big="47" label="sections" at={S.stats1 + 0.15} />
          <StatChip big="9" label="role apps" at={S.nineW + 0.1} color={DE.violet} />
          <StatChip big="2" label="firm modes · GST / Non-GST" at={S.twoW + 0.1} color={DE.teal} />
          <StatChip big="3" label="languages · EN HI MR" at={S.threeW} color={DE.amber} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 700, display: 'flex', justifyContent: 'center' }}>
          <FlowChain
            nodes={[
              { label: 'Site', color: DE.blueHi },
              { label: 'Ledger', color: DE.teal },
              { label: 'File', color: DE.violet },
            ]}
            at={S.stats2 + 0.2}
            step={1.0}
          />
        </div>
        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 830,
            textAlign: 'center',
            fontFamily: FONT_HI,
            fontWeight: 700,
            fontSize: 44,
            color: DE.text,
            opacity: ekSysE,
            transform: `translateY(${(1 - ekSysE) * 14}px)`,
          }}
        >
          site · ledger · file — एक system
        </div>
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 930,
            textAlign: 'center',
            fontFamily: FONT_DISPLAY,
            fontWeight: 700,
            fontSize: 84,
            letterSpacing: 6,
            color: DE.text,
            textShadow: `0 0 46px ${DE.blueHi}55`,
            opacity: decpmE,
            transform: `scale(${0.96 + 0.04 * decpmE})`,
          }}
        >
          DE-CPM
        </div>
      </div>

      {/* ---------- CLOSE: 104–120 ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: closeO }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 280, display: 'flex', justifyContent: 'center' }}>
          <Wordmark scale={1.6} />
        </div>
        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 484,
            textAlign: 'center',
            fontFamily: FONT_DISPLAY,
            fontWeight: 500,
            fontSize: 32,
            color: DE.sub,
            opacity: tagE,
            transform: `translateY(${(1 - tagE) * 12}px)`,
          }}
        >
          One system for the site, the ledger and the file.
        </div>

        {/* CTA card — amber border */}
        <div
          style={{
            position: 'absolute',
            left: 90,
            right: 90,
            top: 580,
            background: `${DE.amber}10`,
            border: `1.5px solid ${DE.amber}66`,
            borderRadius: 26,
            padding: '32px 38px',
            opacity: cardE,
            transform: `scale(${0.96 + 0.04 * cardE}) translateY(${(1 - cardE) * 26}px)`,
            boxShadow: `0 30px 80px rgba(0,0,0,0.5), 0 0 40px ${DE.amber}18`,
          }}
        >
          <div
            style={{
              fontFamily: FONT_MONO,
              fontWeight: 700,
              fontSize: 20,
              letterSpacing: 3,
              color: DE.amber,
              opacity: cardE,
            }}
          >
            LINKEDIN · DM
          </div>
          <div style={{ fontFamily: FONT_HI, fontWeight: 700, fontSize: 46, color: DE.text, marginTop: 14 }}>
            LinkedIn पर <span style={{ color: DE.amber }}>DM</span> करो
          </div>
          <div
            style={{
              fontFamily: FONT_HI,
              fontWeight: 600,
              fontSize: 32,
              color: DE.text,
              marginTop: 14,
              opacity: liveE,
              transform: `translateX(${(1 - liveE) * 20}px)`,
            }}
          >
            live demo book करवाओ
          </div>
          <div
            style={{
              fontFamily: FONT_HI,
              fontWeight: 500,
              fontSize: 26,
              color: DE.sub,
              marginTop: 10,
              opacity: dataE,
            }}
          >
            अपने असली project के data से देखो
          </div>
        </div>

        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 950,
            textAlign: 'center',
            fontFamily: FONT_HI,
            fontWeight: 700,
            fontSize: 40,
            color: DE.text,
            opacity: followE,
            transform: `translateY(${(1 - followE) * 16}px)`,
          }}
        >
          Follow <span style={{ color: DE.blueHi }}>DE-CPM</span> — हर हफ्ते दो reels
        </div>
        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 1018,
            textAlign: 'center',
            fontFamily: FONT_HI,
            fontWeight: 500,
            fontSize: 26,
            color: DE.sub,
            opacity: hisabE,
          }}
        >
          construction के हर हिसाब की
        </div>
      </div>

      {/* ---------- LOOP ECHO: last 2s dissolve back to the hook state ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: loopO }}>
        <HookScene />
      </div>

      <ProgressDots total={7} active={dot} />
      <HindiCaptions lines={VO} y={1560} />
    </AbsoluteFill>
  );
};

export default Decpm10Tour;
