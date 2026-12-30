// =============================================================================
// Decpm7RA — "RA Bill और GST" — 25 tarikh panic vs DE-CPM checklist calm.
// One persistent canvas: hook (calendar "25" + 3 due-today task cards) → stakes
// (Excel/Tally/WhatsApp ✕ cards) → RA bill scene (invoice from work-done,
// retention/EMD auto, receivables aging, govt file tracker) → GST scene (GSTR
// chips lighting in sequence, filing screen, ITC flow, tax calendar) → proof
// (month-end checklist all done) → close (wordmark + follow, calendar echo).
// All scene anchors are DERIVED from vo.gen.ts so visuals always match the voice.
// =============================================================================
import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { VO } from './vo.gen';
import {
  DE, DEBackdrop, HindiCaptions, SectionTag, BigTitle, Kicker, Wordmark,
  BrowserFrame, CheckRow, BarMeter, FlowChain, ProgressDots, prog, EASE_OUT,
} from '../../lib/decpm';

export const compositionConfig = {
  id: 'Decpm7RA',
  durationInSeconds: 120,
  fps: 30,
  width: 1080,
  height: 1920,
};

const HI = 'Noto Sans Devanagari, sans-serif';
const MONO = 'JetBrains Mono, monospace';
const DISP = 'Space Grotesk, sans-serif';

// ------------------------------------------------------------- VO-derived anchors
const VOi = (i: number, fb: number) => VO[i]?.start ?? fb;
const wAt = (li: number, wi: number, fb: number) => {
  const w = VO[li]?.words?.[wi];
  return w ? w.start : fb;
};

const S = {
  hook: VOi(0, 0.1),
  stakes: VOi(1, 9),
  ra1: VOi(2, 20), // RA bill work-done से
  ra2: VOi(3, 27), // Retention / EMD खुद
  ra3: VOi(4, 34), // invoice → Receivables Aging
  ra4: VOi(5, 41), // Govt File Tracker
  gst1: VOi(6, 48), // GSTR-1 / 3B / 9
  gst2: VOi(7, 64), // ITC + Tax calendar
  proof1: VOi(8, 80), // checklist
  proof2: VOi(9, 90), // एक ही सुबह
  close1: VOi(10, 100),
  close2: VOi(11, 110),
};

const W = {
  excel: wAt(1, 0, 9.1),
  tally: wAt(1, 1, 9.65),
  whatsapp: wAt(1, 2, 10.2),
  stakesLine: wAt(1, 4, 11.2),
  retention: wAt(3, 0, 27.1),
  emd: wAt(3, 4, 29.4),
  gstr1: wAt(6, 4, 50.4),
  gstr3b: wAt(6, 5, 51.5),
  gstr9: wAt(6, 6, 52.7),
  grn: wAt(7, 6, 66.5),
  invoice: wAt(7, 8, 67.15),
  itc: wAt(7, 9, 67.95),
  taxCal: wAt(7, 10, 68.2),
  row1: wAt(8, 8, 83.7),
  row2: wAt(8, 10, 84.6),
  row3: wAt(8, 12, 85.9),
  sysLine: wAt(9, 0, 90.1),
};

// =====================================================================
// HOOK PARTS
// =====================================================================
// small red clock — the "due today" chip
const ClockChip: React.FC<{ size?: number }> = ({ size = 46 }) => {
  const frame = useCurrentFrame();
  const deg = (frame * 1.2) % 360; // calm tick, frame-based
  return (
    <div
      style={{
        position: 'relative', width: size, height: size, flexShrink: 0,
        borderRadius: '50%', border: `3px solid ${DE.red}`,
        boxShadow: `0 0 16px ${DE.red}55`,
      }}
    >
      <div
        style={{
          position: 'absolute', left: size / 2 - 1.5, bottom: size / 2, width: 3,
          height: size * 0.34, background: DE.red, borderRadius: 2,
          transformOrigin: 'bottom center', transform: `rotate(${deg}deg)`,
        }}
      />
      <div
        style={{
          position: 'absolute', left: size / 2 - 2, bottom: size / 2, width: 4,
          height: size * 0.2, background: `${DE.red}bb`, borderRadius: 2,
          transformOrigin: 'bottom center', transform: 'rotate(300deg)',
        }}
      />
      <div style={{ position: 'absolute', left: size / 2 - 3, top: size / 2 - 3, width: 6, height: 6, borderRadius: '50%', background: DE.red }} />
    </div>
  );
};

// the calendar card — "25 tarikh" panic motif (hook + loop echo)
const CalendarCard: React.FC<{ at: number; x?: number; y?: number }> = ({ at, x = 60, y = 580 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.45));
  return (
    <div
      style={{
        position: 'absolute', left: x, top: y, width: 360, opacity: enter,
        transform: `translateY(${(1 - enter) * 26}px) scale(${0.96 + 0.04 * enter})`,
        transformOrigin: 'center top',
      }}
    >
      <div
        style={{
          borderRadius: 22, overflow: 'hidden', background: DE.panel,
          border: `1.5px solid ${DE.red}66`,
          boxShadow: `0 26px 80px rgba(0,0,0,0.55), 0 0 46px ${DE.red}26`,
        }}
      >
        <div
          style={{
            height: 58, background: `linear-gradient(90deg, ${DE.red}d9, ${DE.red}77)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: 3, color: '#fff' }}>
            MONTH-END
          </span>
        </div>
        <div style={{ textAlign: 'center', padding: '24px 0 18px' }}>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 132, lineHeight: 1, color: DE.red, textShadow: `0 0 40px ${DE.red}55` }}>
            25
          </div>
          <div style={{ fontFamily: HI, fontWeight: 500, fontSize: 26, color: DE.sub, marginTop: 12 }}>
            तारीख
          </div>
        </div>
        <div style={{ borderTop: `1px dashed ${DE.line}`, padding: '15px 22px', display: 'flex', justifyContent: 'space-between' }}>
          {['RA BILL', 'GST', 'TDS'].map((s) => (
            <span key={s} style={{ fontFamily: MONO, fontWeight: 700, fontSize: 17, letterSpacing: 1, color: `${DE.red}cc` }}>
              {s}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

const TASKS = [
  { label: 'RA bill भेजो', at: -0.6, y: 580 },
  { label: 'GST return भरो', at: -0.5, y: 740 },
  { label: 'TDS certificate', at: -0.4, y: 900 },
];

const TaskCard: React.FC<{ label: string; at: number; y: number }> = ({ label, at, y }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.45));
  return (
    <div
      style={{
        position: 'absolute', left: 450, width: 470, top: y, height: 140,
        display: 'flex', alignItems: 'center', gap: 24, padding: '0 28px',
        background: `${DE.red}0d`, border: `1.5px solid ${DE.red}44`, borderRadius: 20,
        boxShadow: '0 16px 50px rgba(0,0,0,0.4)',
        opacity: enter, transform: `translateY(${(1 - enter) * 24}px)`,
      }}
    >
      <ClockChip />
      <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 34, color: DE.text }}>{label}</div>
    </div>
  );
};

// =====================================================================
// STAKES PARTS
// =====================================================================
const XCard: React.FC<{ label: string; at: number }> = ({ label, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.45));
  return (
    <div
      style={{
        width: 244, height: 200, borderRadius: 20, background: DE.panel,
        border: `1.5px solid ${DE.red}40`, boxShadow: '0 16px 50px rgba(0,0,0,0.4)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 22,
        opacity: enter, transform: `translateY(${(1 - enter) * 22}px)`,
      }}
    >
      <div
        style={{
          width: 54, height: 54, borderRadius: 15, background: `${DE.red}1f`,
          border: `1.5px solid ${DE.red}66`, color: DE.red,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: MONO, fontWeight: 700, fontSize: 32,
        }}
      >
        ×
      </div>
      <div style={{ fontFamily: DISP, fontWeight: 700, fontSize: 34, color: DE.text }}>{label}</div>
    </div>
  );
};

// =====================================================================
// RABILL / GST PARTS
// =====================================================================
const Pill: React.FC<{ text: string; at: number; color?: string }> = ({ text, at, color = DE.amber }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.4));
  return (
    <div
      style={{
        background: `${color}14`, border: `1.5px solid ${color}55`, borderRadius: 999,
        padding: '18px 36px', fontFamily: HI, fontWeight: 700, fontSize: 30, color,
        whiteSpace: 'nowrap', opacity: enter, transform: `translateY(${(1 - enter) * 18}px)`,
      }}
    >
      {text}
    </div>
  );
};

// aging mini-card — 3 amber buckets (30d / 60d / 90d)
const AgingCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, S.ra3 - 0.05, S.ra3 + 0.4));
  return (
    <div
      style={{
        position: 'absolute', left: 80, top: 430, width: 840,
        background: DE.panel, border: `1.5px solid ${DE.line}`, borderRadius: 24,
        padding: '30px 40px', boxShadow: '0 30px 80px rgba(0,0,0,0.5)',
        opacity: enter, transform: `translateY(${(1 - enter) * 30}px)`,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 2, color: DE.text }}>
          Receivables Aging
        </span>
        <span style={{ fontFamily: HI, fontWeight: 500, fontSize: 22, color: DE.sub }}>
          payment कितने दिन लटका
        </span>
      </div>
      <div style={{ marginTop: 30, display: 'flex', flexDirection: 'column', gap: 26 }}>
        <BarMeter label="30 दिन" pct={20} at={S.ra3 + 0.5} color={DE.amber} width={760} />
        <BarMeter label="60 दिन" pct={45} at={S.ra3 + 1.3} color={DE.amber} width={760} />
        <BarMeter label="90 दिन" pct={70} at={S.ra3 + 2.1} color={DE.amber} width={760} />
      </div>
    </div>
  );
};

// GSTR chip — dim until its VO word lights it teal
const GstrChip: React.FC<{ label: string; at: number; lit: number }> = ({ label, at, lit }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.35));
  const on = EASE_OUT(prog(t, lit, lit + 0.3));
  const face: React.CSSProperties = {
    padding: '26px 0', textAlign: 'center',
    fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: 1,
  };
  return (
    <div
      style={{
        position: 'relative', width: 240, borderRadius: 18, overflow: 'hidden',
        opacity: enter, transform: `translateY(${(1 - enter) * 18}px)`,
      }}
    >
      <div style={{ ...face, background: DE.panel, border: `1.5px solid ${DE.line}`, color: DE.sub }}>
        {label}
      </div>
      <div
        style={{
          ...face, position: 'absolute', inset: 0,
          background: `${DE.teal}14`, border: `1.5px solid ${DE.teal}`,
          boxShadow: `0 0 26px ${DE.teal}44`, color: DE.teal, opacity: on,
        }}
      >
        {label}
      </div>
    </div>
  );
};

// =====================================================================
// PROOF PARTS
// =====================================================================
// checklist row: appears with the card (pending, dim), then ticks green when
// the VO names the item — card body is never empty
const DoneRow: React.FC<{ text: string; at: number; done: number }> = ({ text, at, done }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.35));
  const did = EASE_OUT(prog(t, done, done + 0.3));
  const face = (): React.CSSProperties => ({
    display: 'flex', alignItems: 'center', gap: 18, width: '100%', height: '100%',
    padding: '18px 24px', boxSizing: 'border-box',
  });
  return (
    <div
      style={{
        position: 'relative', background: DE.panel2, border: `1px solid ${DE.line}`,
        borderRadius: 16, opacity: enter,
        transform: `translateX(${(1 - enter) * 26}px)`,
      }}
    >
      <div style={face()}>
        <div
          style={{
            width: 44, height: 44, borderRadius: 12, background: DE.panel,
            border: `1.5px solid ${DE.line}`, color: DE.sub,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: HI, fontWeight: 700, fontSize: 24,
          }}
        >
          ✓
        </div>
        <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 32, color: DE.sub }}>{text}</div>
      </div>
      <div
        style={{
          position: 'absolute', inset: 0, borderRadius: 16,
          background: `${DE.green}0f`, border: `1.5px solid ${DE.green}55`,
          opacity: did, overflow: 'hidden',
        }}
      >
        <div style={face()}>
          <div
            style={{
              width: 44, height: 44, borderRadius: 12, background: `${DE.green}22`,
              color: DE.green, display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: HI, fontWeight: 700, fontSize: 24,
            }}
          >
            ✓
          </div>
          <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 32, color: DE.text }}>{text}</div>
        </div>
      </div>
    </div>
  );
};

// =====================================================================
const Decpm7RA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // scene envelopes — enter * (1 - exit), no persistent veils
  const hookOp = 1 - prog(t, S.stakes - 0.35, S.stakes + 0.3);
  const stakesOp = prog(t, S.stakes - 0.25, S.stakes + 0.35) * (1 - prog(t, S.ra1 - 0.35, S.ra1 + 0.3));
  const raOp = prog(t, S.ra1 - 0.25, S.ra1 + 0.35) * (1 - prog(t, S.gst1 - 0.35, S.gst1 + 0.3));
  const gstOp = prog(t, S.gst1 - 0.25, S.gst1 + 0.35) * (1 - prog(t, S.proof1 - 0.35, S.proof1 + 0.3));
  const proofOp = prog(t, S.proof1 - 0.25, S.proof1 + 0.35) * (1 - prog(t, S.close1 - 0.5, S.close1 + 0.15));
  const closeOp = prog(t, S.close1 + 0.15, S.close1 + 0.65) * (1 - prog(t, 117.8, 118.6));
  const loopOp = prog(t, 118.0, 119.3);

  // inner sub-scene envelopes (rabill + gst each have two visual phases)
  const raAOp = prog(t, S.ra1 - 0.15, S.ra1 + 0.35) * (1 - prog(t, S.ra3 - 0.3, S.ra3 + 0.15));
  const raBOp = prog(t, S.ra3 - 0.1, S.ra3 + 0.4);
  const gstAOp = prog(t, S.gst1 - 0.15, S.gst1 + 0.35) * (1 - prog(t, S.gst2 - 0.3, S.gst2 + 0.15));
  const gstBOp = prog(t, S.gst2 - 0.1, S.gst2 + 0.4);

  // proof checklist card lands on the VO word "checklist" — rows tick green
  // one by one as the VO names each item
  const cardAt = wAt(8, 7, 83.0) - 0.45; // "checklist."
  const cardIn = EASE_OUT(prog(t, cardAt, cardAt + 0.5));
  const done1 = W.row1 + 0.15;
  const done2 = W.row2 + 0.15;
  const done3 = W.row3 + 0.15;
  const doneCount = (t >= done1 ? 1 : 0) + (t >= done2 ? 1 : 0) + (t >= done3 ? 1 : 0);
  // proof checklist card lift-out once the "एक ही सुबह" line lands
  const proofLine = EASE_OUT(prog(t, W.sysLine + 0.2, W.sysLine + 0.7));

  return (
    <AbsoluteFill style={{ backgroundColor: DE.bg }}>
      <DEBackdrop accentPhase={0.4} />

      {/* ================= HOOK (0–9): 25 tarikh panic ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: hookOp }}>
        <Kicker text="RA BILL · GST · TDS" at={-0.6} color={DE.red} top={260} />
        <BigTitle text="तीनों एक ही दिन?" size={72} hi={['एक ही दिन']} at={-0.6} top={360} />
        <CalendarCard at={-0.6} />
        {TASKS.map((k) => (
          <TaskCard key={k.label} label={k.label} at={k.at} y={k.y} />
        ))}
      </div>

      {/* ================= STAKES (9–20): तीन जगह, तीन गलती ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: stakesOp }}>
        <SectionTag label="एक काम — तीन जगह" at={S.stakes} top={210} color={DE.red} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 480, display: 'flex', justifyContent: 'center', gap: 14 }}>
          <XCard label="Excel" at={W.excel} />
          <XCard label="Tally" at={W.tally} />
          <XCard label="WhatsApp" at={W.whatsapp} />
        </div>
        <div
          style={{
            position: 'absolute', left: 40, right: 40, top: 820, textAlign: 'center',
            fontFamily: HI, fontWeight: 700, fontSize: 48, lineHeight: 1.4, color: DE.text,
            opacity: EASE_OUT(prog(t, W.stakesLine, W.stakesLine + 0.5)),
            transform: `translateY(${(1 - EASE_OUT(prog(t, W.stakesLine, W.stakesLine + 0.5))) * 20}px)`,
          }}
        >
          <div>तीन जगह का हिसाब —</div>
          <div style={{ color: DE.red }}>तीन तरह की गलती</div>
        </div>
      </div>

      {/* ================= RA BILL (20–48) ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: raOp }}>
        <SectionTag label="RA BILL — work-done से" at={S.ra1} top={210} />

        {/* phase A: invoice screen + retention/EMD auto chips */}
        <div style={{ position: 'absolute', inset: 0, opacity: raAOp }}>
          <BrowserFrame
            src={staticFile('projects/assets/client-invoices.png')}
            at={S.ra1 + 0.25}
            y={430}
            width={760}
            label="DE-CPM · RA Bills"
          />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 950, display: 'flex', justifyContent: 'center' }}>
            <div style={{ width: 640 }}>
              <CheckRow text="Work-done से bill — सीधे" at={S.ra1 + 1.1} />
            </div>
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 1080, display: 'flex', justifyContent: 'center', gap: 22 }}>
            <Pill text="Retention — खुद" at={W.retention + 0.15} />
            <Pill text="EMD — खुद" at={W.emd + 0.15} />
          </div>
        </div>

        {/* phase B: receivables aging + govt file tracker */}
        <div style={{ position: 'absolute', inset: 0, opacity: raBOp }}>
          <AgingCard />
          <BrowserFrame
            src={staticFile('projects/assets/file-tracker.png')}
            at={S.ra3 + 1.2}
            y={880}
            width={640}
            label="Govt File Tracker"
          />
        </div>
      </div>

      {/* ================= GST (48–80) ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: gstOp }}>
        <SectionTag label="GST — तैयार data" at={S.gst1} top={210} />

        {/* phase A: GSTR chips light in sequence + filing screen */}
        <div style={{ position: 'absolute', inset: 0, opacity: gstAOp }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 430, display: 'flex', justifyContent: 'center', gap: 14 }}>
            <GstrChip label="GSTR-1" at={S.gst1 + 0.35} lit={W.gstr1} />
            <GstrChip label="GSTR-3B" at={S.gst1 + 0.6} lit={W.gstr3b} />
            <GstrChip label="GSTR-9" at={S.gst1 + 0.85} lit={W.gstr9} />
          </div>
          <BrowserFrame
            src={staticFile('projects/assets/gst-filing.png')}
            at={S.gst1 + 0.7}
            y={570}
            width={760}
            label="DE-CPM · GST Filing"
          />
        </div>

        {/* phase B: ITC auto-fill flow + tax calendar */}
        <div style={{ position: 'absolute', inset: 0, opacity: gstBOp }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 430, display: 'flex', justifyContent: 'center' }}>
            <div style={{ width: 680 }}>
              <CheckRow text="ITC register — खुद भरता है" at={S.gst2 + 0.3} color={DE.teal} />
            </div>
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 560, display: 'flex', justifyContent: 'center' }}>
            <FlowChain
              nodes={[
                { label: 'GRN', sub: 'माल आया', color: DE.blueHi },
                { label: 'Invoice', sub: 'vendor से', color: DE.violet },
                { label: 'ITC register', sub: 'खुद भरा', color: DE.teal },
              ]}
              at={W.grn}
              step={0.75}
              nodeW={220}
            />
          </div>
          <BrowserFrame
            src={staticFile('projects/assets/tax-calendar.png')}
            at={W.taxCal}
            y={750}
            width={560}
            label="Tax Calendar"
          />
        </div>
      </div>

      {/* ================= PROOF (80–100): month-end checklist ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: proofOp }}>
        <SectionTag label="PROOF — month-end checklist" at={S.proof1} top={210} color={DE.green} />
        <div
          style={{
            position: 'absolute', left: 80, top: 430, width: 840,
            background: DE.panel, border: `1.5px solid ${DE.line}`, borderRadius: 24,
            padding: '30px 40px', boxShadow: '0 30px 80px rgba(0,0,0,0.5)',
            opacity: cardIn,
            transform: `translateY(${(1 - cardIn) * 30}px) scale(${0.97 + 0.03 * EASE_OUT(prog(t, W.sysLine + 0.2, W.sysLine + 0.8))})`,
            transformOrigin: 'center top',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 2, color: DE.text }}>
              MONTH-END · 25
            </span>
            <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 20, color: doneCount === 3 ? DE.green : DE.sub }}>
              {doneCount}/3 DONE
            </span>
          </div>
          <div style={{ marginTop: 26, display: 'flex', flexDirection: 'column', gap: 18 }}>
            <DoneRow text="बिल निकला" at={cardAt + 0.15} done={done1} />
            <DoneRow text="return भरा" at={cardAt + 0.25} done={done2} />
            <DoneRow text="aging देखी" at={cardAt + 0.35} done={done3} />
          </div>
        </div>
        <div
          style={{
            position: 'absolute', left: 40, right: 40, top: 920, textAlign: 'center',
            fontFamily: HI, fontWeight: 700, fontSize: 44, lineHeight: 1.35, color: DE.text,
            opacity: proofLine, transform: `translateY(${(1 - proofLine) * 22}px)`,
          }}
        >
          एक system में — <span style={{ color: DE.amber }}>एक ही सुबह में</span>
        </div>
      </div>

      {/* ================= CLOSE (100–120) ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: closeOp }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 540, display: 'flex', justifyContent: 'center' }}>
          <Wordmark scale={1.5} tagline="RA bill · GST · TDS — एक जगह" />
        </div>
        <div
          style={{
            position: 'absolute', left: 40, right: 40, top: 820, textAlign: 'center',
            fontFamily: HI, fontWeight: 600, fontSize: 40, color: DE.sub, lineHeight: 1.4,
            opacity: EASE_OUT(prog(t, S.close1 + 0.35, S.close1 + 0.8)),
            transform: `translateY(${(1 - EASE_OUT(prog(t, S.close1 + 0.35, S.close1 + 0.8))) * 18}px)`,
          }}
        >
          RA bill से GST return — बिना घबराहट
        </div>
        <div
          style={{
            position: 'absolute', left: 40, right: 40, top: 990, textAlign: 'center',
            fontFamily: HI, fontWeight: 700, fontSize: 32, color: DE.amber,
            opacity: EASE_OUT(prog(t, S.close2 + 0.3, S.close2 + 0.8)),
          }}
        >
          Follow DE-CPM — अगली reel: Boss का one-pager
        </div>
      </div>

      {/* loop echo: the 25-tarikh calendar fades back in for the last 2s */}
      <div style={{ position: 'absolute', inset: 0, opacity: loopOp }}>
        <CalendarCard at={118} />
      </div>

      <ProgressDots
        total={6}
        active={t < S.stakes ? 0 : t < S.ra1 ? 1 : t < S.gst1 ? 2 : t < S.proof1 ? 3 : t < S.close1 ? 4 : 5}
      />

      <HindiCaptions lines={VO} y={1560} />
    </AbsoluteFill>
  );
};

export default Decpm7RA;
