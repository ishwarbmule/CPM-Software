// =============================================================================
// Decpm8MIS — "Boss का one-pager" — boss asks for the P&L; the accountant burns
// a day in Excel; DE-CPM shows it live + Executive MIS exports Excel/PDF/PPT.
// One persistent canvas: hook (boss chat card) → stakes (4 Excel sheets + 2 बही)
// → pnl (live P&L screen + six cost-head bars) → mis (export chips + export
// screen) → proof (module chips + analyst console + the one-pager) → close
// (wordmark, loops back to the boss message). All scene anchors are DERIVED
// from vo.gen.ts so visuals always match the voice.
// =============================================================================
import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { VO } from './vo.gen';
import {
  DE, DEBackdrop, HindiCaptions, SectionTag, BigTitle, Kicker, Wordmark,
  PaperBook, CheckRow, Stamp, BrowserFrame, BarMeter, ProgressDots,
  prog, EASE_OUT,
} from '../../lib/decpm';

export const compositionConfig = {
  id: 'Decpm8MIS',
  durationInSeconds: 120,
  fps: 30,
  width: 1080,
  height: 1920,
};

// ---------------------------------------------------------------- anchors
const S = {
  hook: VO[0]?.start ?? 0,
  stakes: VO[1]?.start ?? 9,
  pnl: VO[2]?.start ?? 20,
  pnl2: VO[3]?.start ?? 28,
  pnl3: VO[4]?.start ?? 36,
  pnl4: VO[5]?.start ?? 44,
  mis: VO[6]?.start ?? 52,
  mis2: VO[7]?.start ?? 66,
  proof: VO[8]?.start ?? 80,
  proof2: VO[9]?.start ?? 90,
  close: VO[10]?.start ?? 100,
  close2: VO[11]?.start ?? 110,
};

// first word starting with `w` in VO line i (words carry punctuation)
const wordAt = (i: number, w: string, fallback: number) => {
  const hit = VO[i]?.words?.find((x) => x.w.startsWith(w));
  return hit?.start ?? fallback;
};

const HI = 'Noto Sans Devanagari, sans-serif';
const MONO = 'JetBrains Mono, monospace';
const DISPLAY = 'Space Grotesk, sans-serif';

// ---------------------------------------------------------------- stakes data
type SheetRow = { t: string; bad?: boolean };
const SHEETS: { name: string; x: number; y: number; rot: number; rows: SheetRow[] }[] = [
  { name: 'Sheet1', x: 60, y: 318, rot: -2, rows: [{ t: '=SUM(B2:B40)' }, { t: 'C12 → #REF!', bad: true }, { t: 'D7 → ???', bad: true }] },
  { name: 'Sheet2', x: 560, y: 318, rot: 2, rows: [{ t: 'VLOOKUP → #N/A', bad: true }, { t: 'merge — मैनुअल' }, { t: 'rate — पुराना' }] },
  { name: 'Sheet3', x: 60, y: 502, rot: 1.5, rows: [{ t: 'pivot टूटा हुआ' }, { t: 'row 87 — blank', bad: true }, { t: 'filter गायब' }] },
  { name: 'Sheet4', x: 560, y: 502, rot: -1.5, rows: [{ t: '=IF(फर्क > 0)' }, { t: 'link टूटा हुआ', bad: true }, { t: 'शाम तक wait', bad: true }] },
];

const BAHI = [
  { title: 'खरीद बही', lines: ['उधार — कितना?', 'bill कब आया?', 'कल देखूँगा', 'सर से confirm'], x: 60, y: 706, rot: -3 },
  { title: 'रोकड़ बही', lines: ['payment — याद नहीं', 'cash — खाता अलग', 'बकिया — मैनुअल', 'शाम को मिलेगा'], x: 560, y: 706, rot: 2.5 },
];

const EXCEL_BASE = wordAt(1, 'चार', 11.8); // "चार Excel"
const BAHI_BASE = wordAt(1, 'बही', 12.9); // "दो बही"
const FARAK_AT = wordAt(1, 'फर्क', 14.6); // "फर्क रह जाता है"

// ---------------------------------------------------------------- pnl data
// share of each cost head (illustrative demo split, sums to 100)
const HEADS = [
  { label: 'Labor', pct: 38, color: DE.blueHi, at: wordAt(3, 'labor', 31.6) },
  { label: 'Material', pct: 24, color: DE.teal, at: wordAt(3, 'material', 32.1) },
  { label: 'Machinery', pct: 13, color: DE.violet, at: wordAt(3, 'machinery', 32.85) },
  { label: 'Subcontract', pct: 11, color: DE.amber, at: wordAt(3, 'subcontract', 33.7) },
  { label: 'Site expense', pct: 9, color: DE.green, at: wordAt(3, 'site', 34.7) },
  { label: 'Overhead', pct: 5, color: DE.sub, at: wordAt(3, 'overhead', 35.45) },
];

// ---------------------------------------------------------------- mis data
const EXPORTS = [
  { label: 'Excel', ext: '.xlsx', color: DE.green, at: wordAt(6, 'Excel', 55.4), extAt: wordAt(7, 'Operational', 66.2) },
  { label: 'PDF', ext: '.pdf', color: DE.red, at: wordAt(6, 'PDF', 56.1), extAt: wordAt(7, 'Financial', 70.0) },
  { label: 'PPT', ext: '.pptx', color: DE.amber, at: wordAt(6, 'PPT', 56.55), extAt: wordAt(7, 'Analyst', 73.3) + 0.2 },
];

// ---------------------------------------------------------------- proof data
const MODULES = [
  { title: 'Operational', sub: 'hazri · machinery · material', color: DE.blueHi, at: wordAt(8, 'नियंत्रण', 83.8) - 1.3 },
  { title: 'Financial', sub: 'P&L · aging · cash', color: DE.teal, at: wordAt(8, 'नियंत्रण', 83.8) - 0.9 },
  { title: 'Analyst console', sub: 'गहराई में', color: DE.violet, at: wordAt(8, 'नियंत्रण', 83.8) - 0.5 },
];

// =====================================================================
// HOOK — boss chat card + clock chip
// =====================================================================
const MiniClock: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <div style={{ position: 'relative', width: size, height: size, borderRadius: '50%', border: `3px solid ${DE.blueHi}`, flex: 'none' }}>
    <div style={{ position: 'absolute', left: '50%', bottom: '50%', width: 3, height: size * 0.26, marginLeft: -1.5, background: DE.blueHi, transformOrigin: '50% 100%', transform: 'rotate(-40deg)', borderRadius: 2 }} />
    <div style={{ position: 'absolute', left: '50%', bottom: '50%', width: 3, height: size * 0.34, marginLeft: -1.5, background: DE.blueHi, transformOrigin: '50% 100%', transform: 'rotate(140deg)', borderRadius: 2 }} />
    <div style={{ position: 'absolute', left: '50%', top: '50%', width: 5, height: 5, marginLeft: -2.5, marginTop: -2.5, borderRadius: '50%', background: DE.blueHi }} />
  </div>
);

const BossCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, -0.6, -0.05)); // negative at → fully composed at frame 0
  const replyAt = wordAt(0, 'चाहिए', 5.6) + 0.9;
  const reply = EASE_OUT(prog(t, replyAt, replyAt + 0.4));
  return (
    <div
      style={{
        position: 'absolute', left: 80, right: 80, top: 580,
        opacity: enter,
        transform: `translateY(${(1 - enter) * 30}px) scale(${0.97 + 0.03 * enter})`,
      }}
    >
      <div
        style={{
          background: DE.panel,
          border: `1.5px solid ${DE.line}`,
          borderRadius: 26,
          padding: '24px 28px',
          boxShadow: '0 30px 80px rgba(0,0,0,0.55)',
        }}
      >
        {/* header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 52, height: 52, borderRadius: 16,
              background: `linear-gradient(135deg, ${DE.blue}, ${DE.blueHi})`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontFamily: DISPLAY, fontWeight: 700, fontSize: 26,
            }}
          >
            B
          </div>
          <div>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 2, color: DE.text }}>BOSS</div>
            <div style={{ fontFamily: MONO, fontSize: 16, color: DE.sub, marginTop: 3 }}>chat · 09:01 AM</div>
          </div>
          <div style={{ marginLeft: 'auto', fontFamily: HI, fontSize: 16, color: DE.sub, border: `1px solid ${DE.line}`, borderRadius: 999, padding: '6px 14px' }}>
            महीने का पहला दिन
          </div>
        </div>

        {/* boss message bubble */}
        <div
          style={{
            marginTop: 20,
            background: `${DE.blue}1f`,
            border: `1px solid ${DE.blue}66`,
            borderRadius: 18,
            padding: '20px 26px',
          }}
        >
          <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 40, color: DE.text, lineHeight: 1.3 }}>
            “Project का <span style={{ color: DE.blueHi }}>P&L</span> <span style={{ color: DE.amber }}>आज</span> चाहिए.”
          </div>
        </div>

        {/* accountant reply (lands after the VO line finishes) */}
        {reply > 0 && (
          <div
            style={{
              marginTop: 14,
              background: DE.panel2,
              border: `1px solid ${DE.line}`,
              borderLeft: `3px solid ${DE.amber}`,
              borderRadius: 18,
              padding: '14px 24px',
              opacity: reply,
              transform: `translateY(${(1 - reply) * 12}px)`,
            }}
          >
            <div style={{ fontFamily: HI, fontWeight: 600, fontSize: 28, color: DE.sub }}>
              सर, शाम तक — Excel में बन जाएगा.
            </div>
          </div>
        )}

        {/* footer: clock chip + read receipt */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 20 }}>
          <div
            style={{
              display: 'flex', alignItems: 'center', gap: 14,
              background: `${DE.blue}14`,
              border: `1px solid ${DE.blue}55`,
              borderRadius: 999,
              padding: '9px 22px 9px 12px',
            }}
          >
            <MiniClock size={38} />
            <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 26, color: DE.text }}>पहली तारीख</div>
          </div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, color: DE.blueHi }}>✓✓</div>
        </div>
      </div>
    </div>
  );
};

const HookHero: React.FC = () => (
  <>
    <Kicker text="Boss का one-pager" at={-0.5} top={208} />
    <BigTitle text="P&L आज चाहिए" sub="महीने का पहला दिन — boss का message" size={80} hi={['P&L', 'आज']} at={-0.6} top={330} />
    <BossCard />
  </>
);

// =====================================================================
// STAKES — four Excel sheets + two बही + red punchline
// =====================================================================
const ExcelSheet: React.FC<{ name: string; rows: SheetRow[]; at: number; x: number; y: number; rot: number }> = ({
  name, rows, at, x, y, rot,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.4));
  return (
    <div
      style={{
        position: 'absolute', left: x, top: y, width: 430,
        opacity: enter,
        transform: `rotate(${rot}deg) translateY(${(1 - enter) * 26}px)`,
      }}
    >
      <div style={{ background: DE.panel, border: `1px solid ${DE.line}`, borderRadius: 14, overflow: 'hidden', boxShadow: '0 18px 50px rgba(0,0,0,0.45)' }}>
        <div style={{ height: 44, background: `${DE.green}16`, borderBottom: `1px solid ${DE.green}44`, display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px' }}>
          <div style={{ width: 10, height: 10, borderRadius: 3, background: DE.green }} />
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 21, color: DE.green }}>{name}</div>
          <div style={{ marginLeft: 'auto', fontFamily: MONO, fontSize: 14, color: DE.sub }}>.xlsx</div>
        </div>
        <div style={{ padding: '6px 18px 8px' }}>
          {rows.map((r, i) => (
            <div
              key={i}
              style={{
                fontFamily: HI, fontSize: 18,
                color: r.bad ? DE.red : DE.sub,
                padding: '8px 0',
                borderBottom: i < rows.length - 1 ? `1px dashed ${DE.line}` : 'none',
              }}
            >
              {r.t}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const RedLine: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.45));
  return (
    <div
      style={{
        position: 'absolute', left: 0, right: 0, top: 1010,
        textAlign: 'center', opacity: enter,
        transform: `scale(${0.94 + 0.06 * enter})`,
      }}
    >
      <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 46, color: DE.red, textShadow: `0 0 34px ${DE.red}55` }}>
        शाम को भी फर्क रह जाता है
      </div>
    </div>
  );
};

// =====================================================================
// PNL — live badge over the frame
// =====================================================================
const LiveBadge: React.FC<{ at: number; x?: number; y?: number }> = ({ at, x = 788, y = 326 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.4));
  const pulse = 0.5 + 0.5 * Math.sin(t * 4);
  if (enter <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute', left: x, top: y,
        display: 'flex', alignItems: 'center', gap: 10,
        background: 'rgba(8,10,14,0.85)', border: `1px solid ${DE.green}66`,
        borderRadius: 999, padding: '8px 18px',
        opacity: enter,
      }}
    >
      <div style={{ width: 12, height: 12, borderRadius: '50%', background: DE.green, boxShadow: `0 0 ${8 + pulse * 14}px ${DE.green}` }} />
      <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 20, letterSpacing: 2, color: DE.green }}>LIVE</div>
    </div>
  );
};

const MonoChip: React.FC<{ label: string; color: string; at: number }> = ({ label, color, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.35));
  if (enter <= 0) return null;
  return (
    <div
      style={{
        fontFamily: MONO, fontWeight: 700, fontSize: 24, color,
        background: `${color}14`, border: `1px solid ${color}55`,
        borderRadius: 12, padding: '12px 24px',
        opacity: enter,
        transform: `translateY(${(1 - enter) * 14}px)`,
      }}
    >
      {label}
    </div>
  );
};

// =====================================================================
// MIS — big export chips (Excel / PDF / PPT)
// =====================================================================
const ExportChip: React.FC<{ label: string; ext: string; color: string; at: number; extAt: number }> = ({
  label, ext, color, at, extAt,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.4));
  const extO = EASE_OUT(prog(t, extAt, extAt + 0.4));
  if (enter <= 0) return null;
  return (
    <div
      style={{
        width: 280, height: 132,
        background: DE.panel,
        border: `1.5px solid ${t >= at ? color : DE.line}`,
        borderRadius: 20,
        boxShadow: t >= at ? `0 0 34px ${color}2e` : 'none',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6,
        opacity: enter,
        transform: `translateY(${(1 - enter) * 20}px) scale(${0.95 + 0.05 * enter})`,
      }}
    >
      <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 42, color }}>{label}</div>
      <div style={{ fontFamily: MONO, fontSize: 19, color: DE.sub, opacity: extO }}>{ext}</div>
    </div>
  );
};

// =====================================================================
// PROOF — module chips + one-pager paper card
// =====================================================================
const ModuleChip: React.FC<{ title: string; sub: string; color: string; at: number }> = ({ title, sub, color, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.4));
  if (enter <= 0) return null;
  return (
    <div
      style={{
        width: 300,
        background: `${color}12`,
        border: `1.5px solid ${color}55`,
        borderRadius: 18,
        padding: '18px 20px',
        opacity: enter,
        transform: `translateY(${(1 - enter) * 18}px)`,
      }}
    >
      <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 28, color: DE.text }}>{title}</div>
      <div style={{ fontFamily: HI, fontSize: 17, color, marginTop: 8, lineHeight: 1.4 }}>{sub}</div>
    </div>
  );
};

const OnePager: React.FC<{ at: number; stampAt: number }> = ({ at, stampAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.5));
  const stamp = EASE_OUT(prog(t, stampAt, stampAt + 0.3));
  if (enter <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute', left: 250, top: 1015, width: 580,
        opacity: enter,
        transform: `rotate(-2deg) translateY(${(1 - enter) * 36}px)`,
      }}
    >
      <div
        style={{
          position: 'relative',
          background: '#f4ecd8',
          borderRadius: 12,
          padding: '22px 30px 18px',
          color: '#3b3223',
          boxShadow: '0 26px 66px rgba(0,0,0,0.5)',
        }}
      >
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 2, borderBottom: '2px solid #c9b98f', paddingBottom: 10 }}>
          PROJECT ONE-PAGER
        </div>
        {['P&L — live', 'MIS — एक click', 'Cash · Aging · WIP', 'Board-ready'].map((l, i) => (
          <div key={i} style={{ fontFamily: HI, fontSize: 26, fontWeight: 500, padding: '9px 0', borderBottom: i < 3 ? '1px dashed #d8cba6' : 'none' }}>
            {l}
          </div>
        ))}
        {stamp > 0 && (
          <div
            style={{
              position: 'absolute', right: 16, top: 52,
              transform: `rotate(9deg) scale(${0.7 + 0.3 * stamp})`,
              border: `3px solid #15803d`,
              color: '#15803d',
              borderRadius: 10,
              padding: '6px 14px',
              background: 'rgba(21,128,61,0.10)',
              fontFamily: HI, fontWeight: 700, fontSize: 22,
              opacity: stamp,
            }}
          >
            खुद बनता है
          </div>
        )}
      </div>
    </div>
  );
};

// =====================================================================
const Decpm8MIS: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // scene layer opacities — enter AND exit, no persistent veils
  const oHook = 1 - prog(t, S.stakes - 0.35, S.stakes + 0.25);
  const oStakes = prog(t, S.stakes - 0.15, S.stakes + 0.4) * (1 - prog(t, S.pnl - 0.3, S.pnl + 0.3));
  const oPnl = prog(t, S.pnl - 0.2, S.pnl + 0.4) * (1 - prog(t, S.mis - 0.3, S.mis + 0.3));
  const oMis = prog(t, S.mis - 0.2, S.mis + 0.4) * (1 - prog(t, S.proof - 0.3, S.proof + 0.3));
  const oProof = prog(t, S.proof - 0.2, S.proof + 0.4) * (1 - prog(t, S.close - 0.3, S.close + 0.3));
  const oClose = prog(t, S.close, S.close + 0.5);
  const oLoop = prog(t, 117.7, 119.3); // loop echo: the boss card returns

  return (
    <AbsoluteFill style={{ backgroundColor: DE.bg }}>
      <DEBackdrop accentPhase={0.8} />

      {/* ---------- HOOK: boss chat card ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: oHook }}>
        <HookHero />
      </div>

      {/* ---------- STAKES: 4 Excel + 2 बही ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: oStakes }}>
        <SectionTag label="पुराना तरीका — एक दिन" at={S.stakes + 0.3} top={210} />
        {SHEETS.map((s, i) => (
          <ExcelSheet key={i} name={s.name} rows={s.rows} x={s.x} y={s.y} rot={s.rot} at={EXCEL_BASE + i * 0.25} />
        ))}
        {BAHI.map((b, i) => (
          <PaperBook key={i} title={b.title} lines={b.lines} at={BAHI_BASE + i * 0.25} x={b.x} y={b.y} rot={b.rot} />
        ))}
        <RedLine at={FARAK_AT} />
      </div>

      {/* ---------- PNL: live screen + cost heads ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: oPnl }}>
        <SectionTag label="Project P&L — live" at={S.pnl + 0.3} top={210} />
        <BrowserFrame
          src={staticFile('projects/assets/pnl.png')}
          at={S.pnl + 0.5}
          y={272}
          width={880}
          label="DE-CPM · Project P&L"
        />
        <LiveBadge at={S.pnl + 0.9} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 830, display: 'flex', justifyContent: 'center', gap: 14 }}>
          <MonoChip label="ex-GST" color={DE.teal} at={wordAt(3, 'ex-GST', 29.4)} />
          <MonoChip label="WIP" color={DE.blueHi} at={wordAt(5, 'WIP', 44.1)} />
          <MonoChip label="Advance" color={DE.blueHi} at={wordAt(5, 'advance', 44.55)} />
          <MonoChip label="EMD" color={DE.blueHi} at={wordAt(5, 'EMD', 45.42)} />
          <MonoChip label="Retention" color={DE.blueHi} at={wordAt(5, 'retention', 45.9)} />
        </div>
        <div style={{ position: 'absolute', left: 240, top: 905, width: 600, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {HEADS.map((h, i) => (
            <div key={i} style={{ opacity: EASE_OUT(prog(t, h.at, h.at + 0.3)) }}>
              <BarMeter label={h.label} pct={h.pct} at={h.at} color={h.color} width={600} />
            </div>
          ))}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1312, display: 'flex', justifyContent: 'center' }}>
          <CheckRow text="आज की hazri — कल के P&L में" at={wordAt(4, 'hazri', 36.8) - 0.1} />
        </div>
      </div>

      {/* ---------- MIS: export chips + export screen ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: oMis }}>
        <SectionTag label="Executive MIS" at={S.mis + 0.3} top={210} />
        <div style={{ position: 'absolute', left: 100, top: 300, display: 'flex', gap: 20 }}>
          {EXPORTS.map((e, i) => (
            <ExportChip key={i} label={e.label} ext={e.ext} color={e.color} at={e.at} extAt={e.extAt} />
          ))}
        </div>
        <BrowserFrame
          src={staticFile('projects/assets/reports-export.png')}
          at={S.mis + 0.6}
          y={452}
          width={880}
          label="Executive MIS"
        />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1032, display: 'flex', justifyContent: 'center' }}>
          <CheckRow text="Board meeting से पहले — बस एक button" at={wordAt(6, 'Board', 57.0)} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1122, display: 'flex', justifyContent: 'center' }}>
          <CheckRow text="Analyst console — गहराई में" at={wordAt(7, 'Analyst', 73.3) + 0.6} color={DE.violet} icon="→" />
        </div>
      </div>

      {/* ---------- PROOF: module chips + analyst console + one-pager ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: oProof }}>
        <SectionTag label="पूरा नियंत्रण — एक पन्ना" at={S.proof + 0.3} top={210} />
        <div style={{ position: 'absolute', left: 75, top: 290, display: 'flex', gap: 15 }}>
          {MODULES.map((m, i) => (
            <ModuleChip key={i} title={m.title} sub={m.sub} color={m.color} at={m.at} />
          ))}
        </div>
        <BrowserFrame
          src={staticFile('projects/assets/analyst-console.png')}
          at={S.proof + 4.2}
          y={440}
          width={880}
          label="DE-CPM · Analyst Console"
        />
        <OnePager at={wordAt(8, 'पन्ना', 81.7)} stampAt={wordAt(8, 'खुद', 86.4)} />
        <Stamp text="LIVE" at={wordAt(9, 'जिंदा', 93.9)} color={DE.green} />
      </div>

      {/* ---------- CLOSE: wordmark ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: oClose }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 500, display: 'flex', justifyContent: 'center' }}>
          <Wordmark scale={1.4} tagline="live P&L · live MIS · live निर्णय" />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 780, textAlign: 'center', fontFamily: HI, fontWeight: 700, fontSize: 48, color: DE.blueHi }}>
          Live P&L — live निर्णय
        </div>
        <div
          style={{
            position: 'absolute', left: 60, right: 60, top: 1080,
            textAlign: 'center', fontFamily: HI, fontWeight: 700, fontSize: 36,
            color: DE.amber, lineHeight: 1.5,
            opacity: EASE_OUT(prog(t, S.close2 + 3.1, S.close2 + 3.7)),
          }}
        >
          Follow DE-CPM — अगली reel: 9 apps, एक control room
        </div>
      </div>

      {/* ---------- LOOP ECHO: the boss message dissolves back ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: oLoop }}>
        <div style={{ position: 'absolute', inset: 0, background: '#05070a', opacity: 0.82 }} />
        <HookHero />
      </div>

      <ProgressDots
        total={6}
        active={t < S.stakes ? 0 : t < S.pnl ? 1 : t < S.mis ? 2 : t < S.proof ? 3 : t < S.close ? 4 : 5}
      />
      <HindiCaptions lines={VO} y={1560} />
    </AbsoluteFill>
  );
};

export default Decpm8MIS;
