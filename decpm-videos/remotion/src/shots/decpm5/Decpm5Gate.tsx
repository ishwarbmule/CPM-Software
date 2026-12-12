// =============================================================================
// Decpm5Gate — "Gate पर कटता है" — slip says 28T, weighbridge says 26.8T.
// Scenes: hook (slip vs gate + shrinking gap bar) → stakes (36T/month counter)
// → system (gate register screen + GROSS/TARE/NET + slip-vs-gate check)
// → grn (vertical receipt chain + GRN matching screen) → proof (day-end
// shortage report) → close (wordmark, loops back to the hook motif).
// All scene anchors are DERIVED from vo.gen.ts so visuals match the voice.
// =============================================================================
import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { VO } from './vo.gen';
import {
  DE, DEBackdrop, HindiCaptions, SectionTag, BigTitle, Kicker, Wordmark,
  MoneyCounter, CheckRow, AlertBanner, BrowserFrame, ProgressDots,
  prog, EASE_OUT, EASE_INOUT,
} from '../../lib/decpm';

export const compositionConfig = {
  id: 'Decpm5Gate',
  durationInSeconds: 120,
  fps: 30,
  width: 1080,
  height: 1920,
};

// ---------------------------------------------------------------- anchors
const S = {
  hook: VO[0]?.start ?? 0,
  stakes: VO[1]?.start ?? 9,
  sys1: VO[2]?.start ?? 20, // module intro
  sys2: VO[3]?.start ?? 30, // gross / tare / net
  sys3: VO[4]?.start ?? 40, // slip vs gate compare
  grn1: VO[5]?.start ?? 50, // GRN chain
  grn2: VO[6]?.start ?? 64, // stock + ledger
  proof1: VO[7]?.start ?? 78, // month-end report
  proof2: VO[8]?.start ?? 89, // supplier ko pata
  close1: VO[9]?.start ?? 100,
  close2: VO[10]?.start ?? 110,
};

// first word starting with `w` in VO line i (words carry punctuation)
const wordAt = (i: number, w: string, fallback: number) => {
  const hit = VO[i]?.words?.find((x) => x.w.startsWith(w));
  return hit?.start ?? fallback;
};

const HI = 'Noto Sans Devanagari, sans-serif';
const MONO = 'JetBrains Mono, monospace';

// =====================================================================
// HOOK — paper slip card vs dark weighbridge panel + shrinking gap bar
// =====================================================================
const SlipCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, -0.5, -0.05));
  return (
    <div
      style={{
        position: 'absolute',
        left: 80,
        top: 460,
        width: 420,
        minHeight: 280,
        background: '#f4ecd8',
        borderRadius: 12,
        padding: '24px 28px',
        transform: `rotate(-1.5deg) translateY(${(1 - enter) * 30}px)`,
        opacity: enter,
        boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
        color: '#3b3223',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '2px solid #c9b98f',
          paddingBottom: 10,
        }}
      >
        <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 20, letterSpacing: 2 }}>DELIVERY SLIP</span>
        <span style={{ fontFamily: MONO, fontSize: 15, color: '#8a7a52' }}>NO. 0421</span>
      </div>
      <div style={{ marginTop: 18, display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 68 }}>28.0</span>
        <span style={{ fontFamily: HI, fontWeight: 700, fontSize: 40 }}>टन</span>
      </div>
      <div style={{ marginTop: 6, fontFamily: HI, fontWeight: 500, fontSize: 22, color: '#7a6b48' }}>
        Supplier की slip
      </div>
      <div
        style={{
          marginTop: 16,
          height: 26,
          width: 170,
          opacity: 0.6,
          backgroundImage: 'repeating-linear-gradient(90deg, #3b3223 0 2px, transparent 2px 6px)',
        }}
      />
    </div>
  );
};

const GatePanel: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, -0.5, -0.05));
  const live = 0.5 + 0.5 * Math.sin(t * 3.4);
  return (
    <div
      style={{
        position: 'absolute',
        left: 540,
        top: 460,
        width: 420,
        minHeight: 280,
        background: DE.panel,
        border: `1.5px solid ${DE.line}`,
        borderRadius: 12,
        padding: '24px 28px',
        transform: `rotate(1.5deg) translateY(${(1 - enter) * 30}px)`,
        opacity: enter,
        boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `2px solid ${DE.line}`, paddingBottom: 10 }}>
        <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 20, letterSpacing: 2, color: DE.sub }}>GATE · WEIGHBRIDGE</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: DE.red, boxShadow: `0 0 ${8 + live * 12}px ${DE.red}` }} />
          <span style={{ fontFamily: MONO, fontSize: 15, fontWeight: 700, color: DE.red }}>LIVE</span>
        </span>
      </div>
      <div style={{ marginTop: 18, display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 68, color: DE.red }}>26.8</span>
        <span style={{ fontFamily: HI, fontWeight: 700, fontSize: 40, color: DE.text }}>टन</span>
      </div>
      <div style={{ marginTop: 6, fontFamily: HI, fontWeight: 500, fontSize: 22, color: DE.sub }}>
        Weighbridge का reading
      </div>
      <div style={{ marginTop: 16, height: 26, width: 170, opacity: 0.5, backgroundImage: `repeating-linear-gradient(90deg, ${DE.sub} 0 2px, transparent 2px 6px)` }} />
    </div>
  );
};

const GAP_W = 820;
const NET_W = (GAP_W * 26.8) / 28; // track length that stays after the 1.2T cut

const GapBar: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  // fill erodes from full 28.0T to 26.8T while the weighbridge speaks (4.2-6.0s)
  const shrink = EASE_INOUT(prog(t, 4.8, 6.1));
  const fillW = NET_W + (1 - shrink) * (GAP_W - NET_W);
  const pulse = 0.82 + 0.18 * Math.sin(t * 3.1);
  return (
    <>
      {/* dashed drop lines: slip + gate cards feed the bar */}
      <div style={{ position: 'absolute', left: 290, top: 780, height: 204, borderLeft: '2px dashed #2a2f3a' }} />
      <div style={{ position: 'absolute', left: 750, top: 780, height: 204, borderLeft: '2px dashed #2a2f3a' }} />
      <div
        style={{
          position: 'absolute',
          left: 130,
          top: 990,
          width: GAP_W,
          height: 44,
          background: DE.panel2,
          border: `1px solid ${DE.line}`,
          borderRadius: 10,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            height: '100%',
            width: fillW,
            borderRadius: 10,
            background: `linear-gradient(90deg, ${DE.blue}, ${DE.blueHi})`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: NET_W,
            top: 3,
            width: GAP_W - NET_W,
            height: 38,
            borderRadius: 8,
            background: DE.red,
            opacity: pulse,
            boxShadow: `0 0 22px ${DE.red}88`,
            transform: `translateY(${2 * Math.sin(t * 2.3)}px)`,
          }}
        />
      </div>
      <div style={{ position: 'absolute', left: 130, top: 1048, fontFamily: MONO, fontSize: 21, color: DE.sub, letterSpacing: 1 }}>
        SLIP → GATE
      </div>
      <div
        style={{
          position: 'absolute',
          left: 690,
          top: 1040,
          width: 260,
          textAlign: 'right',
          fontFamily: HI,
          fontWeight: 700,
          fontSize: 34,
          color: DE.red,
          textShadow: `0 0 24px ${DE.red}55`,
          opacity: pulse,
        }}
      >
        <span style={{ fontFamily: MONO }}>-1.2</span> टन
      </div>
    </>
  );
};

const VsChip: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      left: 494,
      top: 588,
      width: 52,
      height: 52,
      borderRadius: '50%',
      background: DE.bg,
      border: `1.5px solid ${DE.line}`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: MONO,
      fontSize: 18,
      fontWeight: 700,
      color: DE.sub,
      boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
    }}
  >
    VS
  </div>
);

const HookMotif: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0 }}>
    <Kicker text="Gate · Weighbridge" at={-0.5} color={DE.teal} top={206} />
    <BigTitle text="दस प्रतिशत कहाँ गया?" size={72} hi={['कहाँ']} at={-0.6} top={300} />
    <SlipCard />
    <GatePanel />
    <VsChip />
    <GapBar />
  </div>
);

// =====================================================================
// STAKES — roz ka shortage → 36 T/month counter, "kitaab me kahin nahi"
// =====================================================================
const StakesScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, S.stakes - 0.2, S.stakes + 0.4));
  const p = EASE_OUT(prog(t, S.stakes + 1.5, S.stakes + 3.1)); // counter + 30-day ticks
  const kitabAt = wordAt(1, 'किताब', 16.2);
  const kitabEnter = EASE_OUT(prog(t, kitabAt, kitabAt + 0.4));
  return (
    <div style={{ position: 'absolute', left: 70, right: 70, top: 400 }}>
      <div
        style={{
          background: `${DE.red}0d`,
          border: `1.5px solid ${DE.red}55`,
          borderRadius: 24,
          padding: '34px 40px 38px',
          boxShadow: '0 30px 80px rgba(0,0,0,0.45)',
          opacity: enter,
          transform: `scale(${0.97 + 0.03 * enter})`,
        }}
      >
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 17, letterSpacing: 3, color: `${DE.red}bb` }}>
          SHORTAGE METER
        </div>
        <div style={{ marginTop: 12, fontFamily: HI, fontWeight: 700, fontSize: 46, color: DE.text, lineHeight: 1.3 }}>
          Roz का shortage
          <div style={{ color: DE.red }}>— महीने का नुकसान</div>
        </div>
        <div style={{ marginTop: 16, textAlign: 'center' }}>
          <MoneyCounter to={36} prefix="T" unit="टन/महीने" at={S.stakes + 1.5} dur={1.6} size={112} color={DE.red} />
        </div>
        <div style={{ marginTop: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 15, color: DE.sub, letterSpacing: 2 }}>
            <span>ROZ</span>
            <span>× 30</span>
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
            {Array.from({ length: 30 }).map((_, i) => {
              const on = (i + 1) / 30 <= p;
              return (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    height: 28,
                    borderRadius: 4,
                    background: on ? `${DE.red}${Math.round(120 + 80 * p).toString(16)}` : DE.panel2,
                    border: `1px solid ${on ? `${DE.red}88` : DE.line}`,
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
      <div
        style={{
          marginTop: 30,
          border: `1.5px dashed ${DE.sub}66`,
          borderRadius: 16,
          padding: '18px 26px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: kitabEnter,
          transform: `translateY(${(1 - kitabEnter) * 18}px)`,
        }}
      >
        <span style={{ fontFamily: HI, fontWeight: 700, fontSize: 32, color: DE.sub }}>किताब में कहीं नहीं लिखा</span>
        <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 16, letterSpacing: 2, color: DE.sub }}>NO ENTRY</span>
      </div>
    </div>
  );
};

// =====================================================================
// SYSTEM — gate register screen + GROSS/TARE/NET chips + slip-vs-gate
// =====================================================================
const GateChip: React.FC<{ label: string; at: number }> = ({ label, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.45));
  return (
    <div
      style={{
        fontFamily: MONO,
        fontWeight: 700,
        fontSize: 30,
        letterSpacing: 4,
        color: DE.teal,
        background: `${DE.teal}14`,
        border: `1.5px solid ${DE.teal}55`,
        borderRadius: 14,
        padding: '16px 36px',
        opacity: enter,
        transform: `translateY(${(1 - enter) * 18}px) scale(${0.94 + 0.06 * enter})`,
        boxShadow: enter > 0.5 ? `0 0 30px ${DE.teal}22` : 'none',
      }}
    >
      {label}
    </div>
  );
};

const SystemScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const grossAt = wordAt(3, 'gross', 31.3);
  const tareAt = wordAt(3, 'tare', 33.4);
  const netAt = wordAt(3, 'net', 35.35);
  const teenoAt = wordAt(3, 'तीनों', 37.4);
  const khudAt = wordAt(4, 'खुद', 42.5);
  const dayEndAt = wordAt(4, 'Day-end', 46.5);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <BrowserFrame
        src={staticFile('projects/assets/gate-register.png')}
        at={S.sys1 + 0.4}
        y={295}
        width={940}
        label="DE-CPM · Gate & Weighbridge"
      />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 915, display: 'flex', justifyContent: 'center', gap: 26 }}>
        <GateChip label="GROSS" at={grossAt} />
        <GateChip label="TARE" at={tareAt} />
        <GateChip label="NET" at={netAt} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 1005,
          textAlign: 'center',
          fontFamily: HI,
          fontSize: 28,
          fontWeight: 600,
          color: DE.sub,
          opacity: EASE_OUT(prog(t, teenoAt, teenoAt + 0.4)),
        }}
      >
        तीनों अपने आप दर्ज
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1085, display: 'flex', justifyContent: 'center' }}>
        <CheckRow text="Slip vs Gate — खुद compare" at={khudAt} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1195, display: 'flex', justifyContent: 'center' }}>
        <AlertBanner text="Day-end shortage report" sub="हर फर्क — लाल में" at={dayEndAt + 0.3} />
      </div>
    </div>
  );
};

// =====================================================================
// GRN — vertical receipt chain + GRN matching screen (width 820)
// =====================================================================
const CHAIN = [
  { label: 'Truck आया', sub: 'slip के साथ', color: DE.blueHi },
  { label: 'Weighbridge', sub: 'gross · tare · net', color: DE.teal },
  { label: 'GRN बना', sub: 'Material Receipt में', color: DE.green },
  { label: 'Quality pass', sub: 'कितना pass हुआ', color: DE.violet },
  { label: 'Site issue', sub: 'कितना issue हुआ', color: DE.amber },
  { label: 'Stock + Ledger', sub: 'project-wise · material-wise', color: DE.blueHi },
];

const CHAIN_ATS = [
  S.grn1 + 0.4,
  S.grn1 + 0.9, // Weighbridge lights just before the GRN word
  wordAt(5, 'GRN', 53.3),
  wordAt(5, 'quality', 57.3),
  wordAt(5, 'site', 60.7),
  wordAt(6, 'Stock', 64.0),
];

const VChain: React.FC<{ ats: number[] }> = ({ ats }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {CHAIN.map((n, i) => {
        const at = ats[i] ?? S.grn1;
        const enter = EASE_OUT(prog(t, at, at + 0.45));
        const lit = t >= at + 0.05;
        const c = n.color;
        return (
          <React.Fragment key={i}>
            {i > 0 && (
              <div style={{ display: 'flex', justifyContent: 'center', height: 20 }}>
                <div
                  style={{
                    width: 3,
                    height: 20 * EASE_OUT(prog(t, at - 0.25, at + 0.1)),
                    background: `${CHAIN[i - 1].color}66`,
                    borderRadius: 2,
                  }}
                />
              </div>
            )}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 22,
                background: lit ? `${c}14` : DE.panel,
                border: `1.5px solid ${lit ? `${c}88` : DE.line}`,
                borderRadius: 16,
                padding: '8px 22px',
                boxShadow: lit ? `0 0 26px ${c}22` : 'none',
                opacity: enter,
                transform: `translateX(${(1 - enter) * -26}px)`,
              }}
            >
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 12,
                  flex: 'none',
                  background: `${c}22`,
                  color: c,
                  border: `1px solid ${c}55`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: MONO,
                  fontWeight: 700,
                  fontSize: 19,
                }}
              >
                {lit ? '✓' : String(i + 1).padStart(2, '0')}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontFamily: HI,
                    fontWeight: 700,
                    fontSize: 30,
                    color: lit ? DE.text : DE.sub,
                    lineHeight: 1.15,
                  }}
                >
                  {n.label}
                </div>
                <div style={{ fontFamily: HI, fontSize: 18, color: DE.sub, marginTop: 3 }}>{n.sub}</div>
              </div>
              <div
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  flex: 'none',
                  background: lit ? c : DE.line,
                  boxShadow: lit ? `0 0 14px ${c}` : 'none',
                }}
              />
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const GrnScene: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0 }}>
    <div style={{ position: 'absolute', left: 100, right: 100, top: 265 }}>
      <VChain ats={CHAIN_ATS} />
    </div>
    <BrowserFrame
      src={staticFile('projects/assets/grn-matching.png')}
      at={S.grn1 + 6.5}
      y={890}
      width={820}
      label="DE-CPM · GRN"
    />
  </div>
);

// =====================================================================
// PROOF — day-end shortage report (3 red rows) + naam ke saath
// =====================================================================
const REPORT = [
  { name: 'SHREE TRADERS', times: 6, short: '14.2' },
  { name: 'BALAJI AGGREGATES', times: 5, short: '11.6' },
  { name: 'PATIL STEEL', times: 4, short: '10.2' },
];

const ProofScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, S.proof1 - 0.1, S.proof1 + 0.5));
  const naamAt = wordAt(7, 'नाम', 87.4);
  const deterrentAt = wordAt(8, 'अगली', 89.2);
  const subAt = wordAt(8, 'site', 96.6);
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div
        style={{
          position: 'absolute',
          left: 60,
          right: 60,
          top: 320,
          background: DE.panel,
          border: `1.5px solid ${DE.red}44`,
          borderRadius: 22,
          padding: '26px 32px',
          boxShadow: '0 30px 80px rgba(0,0,0,0.45)',
          opacity: enter,
          transform: `scale(${0.97 + 0.03 * enter})`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 12, height: 12, borderRadius: '50%', background: DE.red, boxShadow: `0 0 ${10 + pulse * 14}px ${DE.red}` }} />
            <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 2, color: DE.red }}>
              DAY-END SHORTAGE REPORT
            </span>
          </div>
          <span
            style={{
              fontFamily: MONO,
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: 2,
              color: DE.sub,
              border: `1px solid ${DE.line}`,
              borderRadius: 8,
              padding: '6px 12px',
            }}
          >
            MONTH-END
          </span>
        </div>
        <div style={{ display: 'flex', marginTop: 20, paddingBottom: 8, borderBottom: `1px solid ${DE.line}` }}>
          <span style={{ flex: 1, fontFamily: MONO, fontSize: 15, letterSpacing: 2, color: DE.sub }}>SUPPLIER</span>
          <span style={{ width: 130, textAlign: 'right', fontFamily: HI, fontSize: 15, color: DE.sub }}>बार</span>
          <span style={{ width: 200, textAlign: 'right', fontFamily: HI, fontSize: 15, color: DE.sub }}>फर्क (टन)</span>
        </div>
        {REPORT.map((r, i) => {
          const at = S.proof1 + 2.0 + i * 1.8;
          const rowEnter = EASE_OUT(prog(t, at, at + 0.4));
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                marginTop: 14,
                background: `${DE.red}0d`,
                border: `1px solid ${DE.red}33`,
                borderRadius: 14,
                padding: '18px 24px',
                opacity: rowEnter,
                transform: `translateX(${(1 - rowEnter) * 30}px)`,
              }}
            >
              <span style={{ flex: 1, fontFamily: MONO, fontWeight: 700, fontSize: 28, color: DE.text }}>{r.name}</span>
              <span style={{ width: 130, textAlign: 'right', fontFamily: HI, fontWeight: 700, fontSize: 26, color: DE.amber }}>
                ×{r.times} बार
              </span>
              <span style={{ width: 200, textAlign: 'right', fontFamily: HI, fontWeight: 700, fontSize: 38, color: DE.red }}>
                <span style={{ fontFamily: MONO }}>-{r.short}</span> टन
              </span>
            </div>
          );
        })}
      </div>

      <div style={{ position: 'absolute', left: 0, right: 0, top: 770, display: 'flex', justifyContent: 'center' }}>
        <CheckRow text="हर टन — नाम के साथ दर्ज" at={naamAt} />
      </div>

      <div
        style={{
          position: 'absolute',
          left: 80,
          right: 80,
          top: 880,
          background: `${DE.green}12`,
          border: `1.5px solid ${DE.green}44`,
          borderRadius: 18,
          padding: '22px 30px',
          textAlign: 'center',
          opacity: EASE_OUT(prog(t, deterrentAt, deterrentAt + 0.5)),
          transform: `translateY(${(1 - EASE_OUT(prog(t, deterrentAt, deterrentAt + 0.5))) * 20}px)`,
        }}
      >
        <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 32, color: DE.green }}>
          अगली delivery से पहले ही — supplier को पता
        </div>
        <div
          style={{
            marginTop: 10,
            fontFamily: HI,
            fontWeight: 500,
            fontSize: 25,
            color: DE.sub,
            opacity: EASE_OUT(prog(t, subAt, subAt + 0.4)),
          }}
        >
          इस site पर हिसाब होता है
        </div>
      </div>
    </div>
  );
};

// =====================================================================
// MAIN
// =====================================================================
const Decpm5Gate: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // scene layer opacities — every scene enters AND exits (no persistent veils).
  // Transitions are SEQUENTIAL (out ends at the boundary, next starts after it)
  // so no two scenes' text ever superimposes during a cut.
  const hookOpacity = 1 - prog(t, S.stakes - 0.4, S.stakes);
  const stakesIn = prog(t, S.stakes + 0.05, S.stakes + 0.5);
  const stakesOut = prog(t, S.sys1 - 0.4, S.sys1);
  const sysIn = prog(t, S.sys1 + 0.05, S.sys1 + 0.5);
  const sysOut = prog(t, S.grn1 - 0.4, S.grn1);
  const grnIn = prog(t, S.grn1 + 0.05, S.grn1 + 0.5);
  const grnOut = prog(t, S.proof1 - 0.4, S.proof1);
  const proofIn = prog(t, S.proof1 + 0.05, S.proof1 + 0.5);
  const proofOut = prog(t, S.close1 - 0.4, S.close1);
  const closeIn = prog(t, S.close1 + 0.05, S.close1 + 0.6);
  const closeOut = prog(t, 117.7, 118.5);
  const loopBack = prog(t, 117.9, 119.1); // hook motif dissolves back in the last ~2s
  const followIn = prog(t, wordAt(10, 'PO', 111.8) + 0.1, wordAt(10, 'PO', 111.8) + 0.6);

  const dot = t < S.stakes ? 0 : t < S.sys1 ? 1 : t < S.grn1 ? 2 : t < S.proof1 ? 3 : t < S.close1 ? 4 : 5;

  return (
    <AbsoluteFill style={{ backgroundColor: DE.bg }}>
      <DEBackdrop accentPhase={0.8} />

      {/* ---------- HOOK: slip vs gate + gap bar ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: hookOpacity }}>
        <HookMotif />
      </div>

      {/* ---------- STAKES ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: stakesIn * (1 - stakesOut) }}>
        <SectionTag label="हर रोज़ का नुकसान" at={S.stakes} exit={S.sys1} color={DE.red} top={210} />
        <StakesScene />
      </div>

      {/* ---------- SYSTEM ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: sysIn * (1 - sysOut) }}>
        <SectionTag label="Gate & Weighbridge module" at={S.sys1} exit={S.grn1} color={DE.teal} top={210} />
        <SystemScene />
      </div>

      {/* ---------- GRN ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: grnIn * (1 - grnOut) }}>
        <SectionTag label="GRN — Material Receipt" at={S.grn1} exit={S.proof1} color={DE.green} top={210} />
        <GrnScene />
      </div>

      {/* ---------- PROOF ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: proofIn * (1 - proofOut) }}>
        <SectionTag label="सबूत — shortage report" at={S.proof1} exit={S.close1} color={DE.amber} top={210} />
        <ProofScene />
      </div>

      {/* ---------- CLOSE ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: closeIn * (1 - closeOut) }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 480, display: 'flex', justifyContent: 'center' }}>
          <Wordmark scale={1.5} tagline="हर टन — नाम के साथ दर्ज" />
        </div>
        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 830,
            textAlign: 'center',
            fontFamily: HI,
            fontWeight: 700,
            fontSize: 44,
            color: DE.text,
            opacity: prog(t, S.close1 + 0.8, S.close1 + 1.3),
          }}
        >
          Gate की चोरी <span style={{ color: DE.green }}>बंद</span> — हर टन दर्ज
        </div>
        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 1060,
            textAlign: 'center',
            fontFamily: HI,
            fontWeight: 700,
            fontSize: 36,
            color: DE.amber,
            opacity: followIn * (1 - loopBack),
          }}
        >
          Follow DE-CPM — अगली reel: PO से Payment
        </div>
      </div>

      {/* ---------- LOOP ECHO: hook motif dissolves back ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: loopBack }}>
        <HookMotif />
      </div>

      {/* progress dots */}
      <ProgressDots total={6} active={dot} />

      {/* captions above safe area */}
      <HindiCaptions lines={VO} y={1560} />
    </AbsoluteFill>
  );
};

export default Decpm5Gate;
