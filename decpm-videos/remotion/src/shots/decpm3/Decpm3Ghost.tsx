// =============================================================================
// Decpm3Ghost — "Ghost मजदूर का खेल" — hazri register vs site reality reel.
// One persistent canvas, scene layers enter AND exit (Decpm1Books pattern):
//   hook (register 28 vs 19) → stakes (₹ leak) → system (4-step flow +
//   real app screens) → proof (flag → पूछताछ → attendance record) →
//   payroll (ledger + एक button) → close (wordmark + loop echo of register).
// All scene anchors derive from vo.gen.ts — never hardcoded.
// =============================================================================
import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { VO } from './vo.gen';
import {
  DE, DEBackdrop, HindiCaptions, SectionTag, Kicker, BigTitle, Wordmark,
  MoneyCounter, FlowChain, CheckRow, AlertBanner, ProgressDots,
  BrowserFrame, PhoneFrame, Stamp, LeakDrip, prog, EASE_OUT,
} from '../../lib/decpm';

export const compositionConfig = {
  id: 'Decpm3Ghost',
  durationInSeconds: 120,
  fps: 30,
  width: 1080,
  height: 1920,
};

// ------------------------------------------------------------- scene anchors
const S = {
  hook: VO[0]?.start ?? 0.1,     // 0.05  hook
  stakes: VO[1]?.start ?? 9,     // 9.0   stakes
  sys1: VO[2]?.start ?? 22,      // 22.0  system intro (data पर)
  sys2: VO[3]?.start ?? 29.5,    // 29.5  module intro
  sys3: VO[4]?.start ?? 37,      // 37.0  step 01/02 — app + engineer
  sys4: VO[5]?.start ?? 44.5,    // 44.5  step 03/04 — approvals + flag
  proof1: VO[6]?.start ?? 52,    // 52.0  flag / पूछताछ
  proof2: VO[7]?.start ?? 68,    // 68.0  payroll-ready data
  pay1: VO[8]?.start ?? 84,      // 84.0  hazri → ledger
  pay2: VO[9]?.start ?? 92,      // 92.0  month-end एक button
  close1: VO[10]?.start ?? 100,  // 100.0 close
  close2: VO[11]?.start ?? 110,  // 110.0 follow / next reel
};

const HI = 'Noto Sans Devanagari, sans-serif';
const MONO = 'JetBrains Mono, monospace';

// ------------------------------------------------------------- hazri register
type RegRow = { n: string; g: boolean };
const REG_ROWS: RegRow[] = [
  { n: 'रामू कुमार', g: false },
  { n: 'पप्पू सिंह', g: true },
  { n: 'दिनेश पासवान', g: false },
  { n: 'मो. इमरान', g: true },
  { n: 'S. वर्मा', g: true },
  { n: 'घोस्ट-04', g: true },
  { n: '??? — नाम नहीं', g: true },
];

const HazriRegister: React.FC<{
  x?: number; y?: number; rot?: number; opacity?: number;
}> = ({ x = 60, y = 560, rot = -2, opacity = 1 }) => (
  <div
    style={{
      position: 'absolute', left: x, top: y, width: 460,
      background: '#f4ecd8', borderRadius: 12, padding: '22px 26px',
      transform: `rotate(${rot}deg)`,
      boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
      color: '#3b3223', opacity,
    }}
  >
    <div
      style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
        borderBottom: '2px solid #c9b98f', paddingBottom: 8,
      }}
    >
      <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 30 }}>HAZRI REGISTER</div>
      <div style={{ fontFamily: MONO, fontSize: 15, color: '#8a7a56' }}>SITE-07</div>
    </div>
    <div style={{ fontFamily: MONO, fontSize: 15, color: '#8a7a56', margin: '8px 0 10px' }}>
      MORNING HAZRI — दिन की हाज़िरी
    </div>
    {REG_ROWS.map((r, i) => (
      <div
        key={i}
        style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '7px 12px', marginBottom: 6, borderRadius: 8,
          background: r.g ? 'rgba(196,60,50,0.13)' : 'transparent',
          borderBottom: '1px dashed #d8cba6',
          fontFamily: HI, fontSize: 23, fontWeight: r.g ? 700 : 500,
          color: r.g ? '#a03128' : '#3b3223',
        }}
      >
        <span>{r.n}</span>
        {r.g ? (
          <span
            style={{
              fontFamily: MONO, fontSize: 14, fontWeight: 700, letterSpacing: 1,
              color: '#fff', background: '#c43c32', borderRadius: 6, padding: '3px 9px',
            }}
          >
            GHOST
          </span>
        ) : (
          <span style={{ fontFamily: HI, fontWeight: 700, fontSize: 21, color: '#2e7d4f' }}>
            ✓ हाज़िर
          </span>
        )}
      </div>
    ))}
  </div>
);

// hook right column — register vs reality numbers
const HookNumbers: React.FC = () => (
  <div style={{ position: 'absolute', left: 560, width: 400, top: 560 }}>
    <div style={{ display: 'flex', gap: 20 }}>
      <div
        style={{
          flex: 1, background: DE.panel, border: `1px solid ${DE.line}`,
          borderRadius: 18, padding: '20px 22px',
        }}
      >
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 64, color: DE.text, lineHeight: 1 }}>28</div>
        <div style={{ fontFamily: HI, fontSize: 23, color: DE.sub, marginTop: 8 }}>नाम · register</div>
      </div>
      <div
        style={{
          flex: 1, background: DE.panel, border: `1px solid ${DE.teal}55`,
          borderRadius: 18, padding: '20px 22px',
        }}
      >
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 64, color: DE.teal, lineHeight: 1 }}>19</div>
        <div style={{ fontFamily: HI, fontSize: 23, color: DE.sub, marginTop: 8 }}>आदमी · site</div>
      </div>
    </div>
    <div style={{ marginTop: 30, textAlign: 'center' }}>
      <MoneyCounter to={9} prefix="" at={-1.5} dur={1.2} size={170} color={DE.red} />
      <div
        style={{
          fontFamily: MONO, fontSize: 26, fontWeight: 700, letterSpacing: 5,
          color: DE.red, marginTop: 4,
        }}
      >
        GHOST मजदूर
      </div>
    </div>
  </div>
);

// hook motif — register + numbers (+ drips); reused for the loop echo
const HookMotif: React.FC<{ opacity: number }> = ({ opacity }) => (
  <div style={{ position: 'absolute', inset: 0, opacity }}>
    <HazriRegister x={60} y={560} rot={-2} />
    <HookNumbers />
    <LeakDrip at={0} x={190} y={1010} />
    <LeakDrip at={0.4} x={310} y={1015} />
  </div>
);

// ------------------------------------------------------------- local helpers
// rupee counter with Indian digit grouping (₹1,18,000)
const RupeeCounter: React.FC<{ to: number; at: number; dur?: number; size?: number; color?: string }> = ({
  to, at, dur = 2.2, size = 100, color = DE.red,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const val = Math.round(to * EASE_OUT(prog(t, at, at + dur)));
  return (
    <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: size, color, letterSpacing: '-1px', lineHeight: 1 }}>
      ₹{val.toLocaleString('en-IN')}
    </span>
  );
};

// big numbered step card (CheckRow-style, oversized)
const StepCard: React.FC<{
  num: string; text: string; sub?: string; subAt?: number; at: number; y: number; color?: string;
}> = ({ num, text, sub, subAt, at, y, color = DE.blueHi }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.45));
  const subEnter = subAt !== undefined ? EASE_OUT(prog(t, subAt, subAt + 0.4)) : 1;
  return (
    <div
      style={{
        position: 'absolute', left: 60, right: 60, top: y,
        display: 'flex', gap: 24, alignItems: 'center',
        background: DE.panel, border: `1.5px solid ${color}44`, borderRadius: 20,
        padding: '24px 30px',
        opacity: enter, transform: `translateY(${(1 - enter) * 30}px)`,
        boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
      }}
    >
      <div
        style={{
          width: 78, height: 78, borderRadius: 18, flexShrink: 0,
          background: `${color}1f`, border: `1.5px solid ${color}66`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: MONO, fontWeight: 700, fontSize: 34, color,
        }}
      >
        {num}
      </div>
      <div>
        <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 34, color: DE.text, lineHeight: 1.25 }}>{text}</div>
        {sub && (
          <div style={{ fontFamily: HI, fontSize: 25, color: DE.sub, marginTop: 6, opacity: subEnter }}>{sub}</div>
        )}
      </div>
    </div>
  );
};

// big mismatch banner (proof moment)
const BigFlag: React.FC<{ text: string; sub: string; at: number; y: number }> = ({ text, sub, at, y }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.45));
  const pulse = 0.5 + 0.5 * Math.sin(t * 4);
  return (
    <div
      style={{
        position: 'absolute', left: 70, right: 70, top: y,
        background: `${DE.red}14`, border: `1.5px solid ${DE.red}${Math.round(90 + pulse * 60).toString(16)}`,
        borderRadius: 22, padding: '30px 36px',
        display: 'flex', gap: 20, alignItems: 'center',
        opacity: enter, transform: `scale(${0.96 + 0.04 * enter})`,
        boxShadow: '0 30px 80px rgba(0,0,0,0.5)',
      }}
    >
      <div
        style={{
          width: 20, height: 20, borderRadius: '50%', background: DE.red, flexShrink: 0,
          boxShadow: `0 0 ${14 + pulse * 22}px ${DE.red}`,
        }}
      />
      <div>
        <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 42, color: DE.red, lineHeight: 1.2 }}>{text}</div>
        <div style={{ fontFamily: MONO, fontSize: 25, color: DE.sub, marginTop: 10 }}>{sub}</div>
      </div>
    </div>
  );
};

// pill chip (module facts)
const Chip: React.FC<{ text: string; at: number; color?: string }> = ({ text, at, color = DE.blueHi }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.4));
  return (
    <div
      style={{
        fontFamily: HI, fontSize: 26, fontWeight: 600, color: DE.text,
        background: `${color}16`, border: `1px solid ${color}55`,
        borderRadius: 999, padding: '10px 24px',
        opacity: enter, transform: `translateY(${(1 - enter) * 14}px)`,
      }}
    >
      {text}
    </div>
  );
};

// fade+rise wrapper for static children
const Rise: React.FC<{ at: number; y?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  at, y, children, style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.45));
  return (
    <div
      style={{
        position: 'absolute', left: 0, right: 0,
        ...(y !== undefined ? { top: y } : {}),
        opacity: enter, transform: `translateY(${(1 - enter) * 24}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

// =====================================================================
const Decpm3Ghost: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // ---- scene layer opacities (each enters AND exits — no persistent veils)
  // exits finish 0.1s BEFORE the next line starts; enters begin 0.2s before —
  // so the outgoing scene is fully gone when the incoming one is still faint.
  const hookOp = 1 - prog(t, S.stakes - 0.5, S.stakes - 0.1);
  const stakesEnter = prog(t, S.stakes - 0.2, S.stakes + 0.3);
  const stakesExit = prog(t, S.sys1 - 0.5, S.sys1 - 0.1);
  const sysAEnter = prog(t, S.sys1 - 0.2, S.sys1 + 0.3);
  const sysAExit = prog(t, S.sys3 - 0.5, S.sys3 - 0.1);
  const sysBEnter = prog(t, S.sys3 - 0.2, S.sys3 + 0.3);
  const sysBExit = prog(t, S.sys4 - 0.5, S.sys4 - 0.1);
  const sysCEnter = prog(t, S.sys4 - 0.2, S.sys4 + 0.3);
  const sysCExit = prog(t, S.proof1 - 0.5, S.proof1 - 0.1);
  const proofAEnter = prog(t, S.proof1 - 0.2, S.proof1 + 0.3);
  const proofAExit = prog(t, S.proof2 - 0.5, S.proof2 - 0.1);
  const proofBEnter = prog(t, S.proof2 - 0.2, S.proof2 + 0.3);
  const proofBExit = prog(t, S.pay1 - 0.5, S.pay1 - 0.1);
  const payAEnter = prog(t, S.pay1 - 0.2, S.pay1 + 0.3);
  const payAExit = prog(t, S.pay2 - 0.5, S.pay2 - 0.1);
  const payBEnter = prog(t, S.pay2 - 0.2, S.pay2 + 0.3);
  const payBExit = prog(t, S.close1 - 0.5, S.close1 - 0.1);
  const closeEnter = prog(t, S.close1 + 0.1, S.close1 + 0.6);
  const loopBack = prog(t, 118, 119.5);
  const closeOp = closeEnter * (1 - loopBack);

  const dot = t < S.stakes ? 0 : t < S.sys1 ? 1 : t < S.proof1 ? 2 : t < S.pay1 ? 3 : t < S.close1 ? 4 : 5;

  return (
    <AbsoluteFill style={{ backgroundColor: DE.bg }}>
      <DEBackdrop accentPhase={0.8} />

      {/* ================= HOOK: register 28 vs site 19 ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: hookOp }}>
        <Kicker text="Ghost मजदूर का खेल" at={-0.5} color={DE.red} top={190} />
        <BigTitle text="नौ आदमी कहाँ हैं?" size={76} hi={['कहाँ']} at={-0.6} top={300} />
        <HookMotif opacity={1} />
        <Rise at={6.6} y={1120}>
          <div style={{ textAlign: 'center', fontFamily: HI, fontWeight: 700, fontSize: 32, color: DE.amber }}>
            हाज़िरी में थे — site पर नहीं
          </div>
        </Rise>
      </div>

      {/* ================= STAKES: the money leak ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: stakesEnter * (1 - stakesExit) }}>
        <SectionTag label="हर दिन का leak" at={S.stakes} exit={S.sys1 - 0.4} color={DE.red} />
        <div
          style={{
            position: 'absolute', left: 60, right: 60, top: 430,
            background: `${DE.red}10`, border: `1.5px solid ${DE.red}55`, borderRadius: 26,
            padding: '42px 46px', textAlign: 'center',
            boxShadow: '0 34px 90px rgba(0,0,0,0.5)',
          }}
        >
          <div style={{ fontFamily: MONO, fontSize: 24, fontWeight: 700, letterSpacing: 3, color: DE.red }}>
            MONEY LEAK · हर महीना
          </div>
          <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 46, color: DE.text, marginTop: 16, lineHeight: 1.25 }}>
            हर ghost नाम = हर दिन की पगार
          </div>
          <div style={{ marginTop: 30 }}>
            <RupeeCounter to={118000} at={S.stakes + 0.7} dur={2.2} size={108} color={DE.red} />
          </div>
          <div style={{ fontFamily: HI, fontSize: 27, color: DE.red, marginTop: 12, fontWeight: 600 }}>
            हर महीने का leak (illustrative)
          </div>
          <div style={{ fontFamily: HI, fontSize: 30, color: DE.sub, marginTop: 18 }}>
            बिना काम, बिना आदमी — बस कागज़ पर नाम
          </div>
        </div>
        <div style={{ position: 'absolute', left: 60, right: 60, top: 1020, display: 'flex', gap: 16, justifyContent: 'center' }}>
          <Chip text="28 register नाम" at={S.stakes + 2.8} color={DE.blueHi} />
          <Chip text="19 असली आदमी" at={S.stakes + 3.3} color={DE.teal} />
          <Chip text="9 ghost" at={S.stakes + 3.8} color={DE.red} />
        </div>
      </div>

      {/* ================= SYSTEM A: intro + module + 4-step roadmap ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: sysAEnter * (1 - sysAExit) }}>
        <SectionTag label="पक्का सिस्टम चाहिए" at={S.sys1} exit={S.sys3 - 0.4} />
        <div
          style={{
            position: 'absolute', left: 60, right: 60, top: 330,
            background: DE.panel, border: `1px solid ${DE.line}`, borderRadius: 22,
            padding: '28px 36px', textAlign: 'center',
          }}
        >
          <div style={{ fontFamily: MONO, fontSize: 22, fontWeight: 700, letterSpacing: 3, color: DE.blueHi }}>
            RULE · NO TRUST
          </div>
          <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 44, color: DE.text, marginTop: 12 }}>
            भरोसे पर नहीं — data पर चलने वाला
          </div>
        </div>
        <div
          style={{
            position: 'absolute', left: 60, right: 60, top: 520,
            background: DE.panel2, border: `1.5px solid ${DE.blueHi}44`, borderRadius: 22,
            padding: '30px 36px', textAlign: 'center',
          }}
        >
          <div style={{ fontFamily: MONO, fontSize: 22, fontWeight: 700, letterSpacing: 3, color: DE.blueHi }}>
            DE-CPM · MODULE
          </div>
          <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 46, color: DE.text, marginTop: 12 }}>
            Labor और Mistri Hazri
          </div>
          <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 20 }}>
            <Chip text="हर project — अलग record" at={S.sys2 + 0.8} />
            <Chip text="हर मिस्त्री — अपनी gang" at={S.sys2 + 1.1} color={DE.violet} />
          </div>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 800, display: 'flex', justifyContent: 'center' }}>
          <FlowChain
            vertical
            nodes={[
              { icon: '01', label: 'मिस्त्री app — gang count', color: DE.blueHi },
              { icon: '02', label: 'Engineer — आँख से confirm', color: DE.teal },
              { icon: '03', label: 'Approvals — कल vs आज', color: DE.violet },
              { icon: '04', label: 'Flag + पूछताछ', color: DE.amber },
            ]}
            at={S.sys2 + 1.5}
            step={1.0}
          />
        </div>
      </div>

      {/* ================= SYSTEM B: step 01 + 02 with the mistri app ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: sysBEnter * (1 - sysBExit) }}>
        <SectionTag label="step 01-02 — app + आँख" at={S.sys3} exit={S.sys4 - 0.4} />
        <StepCard
          num="01" text="मिस्त्री app पर gang count"
          sub="सुबह — अपनी gang की गिनती, app में" subAt={S.sys3 + 2.4}
          at={S.sys3 + 0.2} y={300} color={DE.blueHi}
        />
        <PhoneFrame
          src={staticFile('projects/assets/manager-attendance.png')}
          at={S.sys3 + 0.5} x="center" y={480} height={600}
          label="मिस्त्री app · gang attendance"
        />
        <StepCard
          num="02" text="Site engineer आँख से confirm"
          sub="गिनती पर मोहर — अपनी आँख से" subAt={S.sys3 + 5.2}
          at={S.sys3 + 3.3} y={1190} color={DE.teal}
        />
      </div>

      {/* ================= SYSTEM C: step 03 + 04 approvals queue ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: sysCEnter * (1 - sysCExit) }}>
        <SectionTag label="step 03-04 — approvals" at={S.sys4} exit={S.proof1 - 0.4} color={DE.violet} />
        <StepCard
          num="03" text="Approvals queue — कल vs आज cross-check"
          sub="हर hazri की entry — shift से shift" subAt={S.sys4 + 4.6}
          at={S.sys4 + 0.2} y={300} color={DE.violet}
        />
        <BrowserFrame
          src={staticFile('projects/assets/approvals-queue.png')}
          at={S.sys4 + 0.5} y={490} width={880}
          label="DE-CPM · Approvals queue"
        />
        <StepCard
          num="04" text="अजीब count? Flag + पूछताछ"
          at={S.sys4 + 4.4} y={1060} color={DE.amber}
        />
        <div style={{ position: 'absolute', left: 70, right: 70, top: 1210 }}>
          <AlertBanner text="Count mismatch — flag उठा" at={S.sys4 + 6.0} sub="अजीब count? पूछताछ होगी" />
        </div>
      </div>

      {/* ================= PROOF A: flag → पूछताछ → approve → post ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: proofAEnter * (1 - proofAExit) }}>
        <SectionTag label="सबूत — flag से post तक" at={S.proof1} exit={S.proof2 - 0.4} color={DE.amber} />
        <BigFlag
          text="Supervisor पूछताछ करता है"
          sub="register बोला 28 — site बोला 19 · फर्क 9"
          at={S.proof1 + 0.3} y={380}
        />
        <Stamp text="पूछताछ" at={S.proof1 + 5} color={DE.amber} rotate={-8} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 780, display: 'flex', justifyContent: 'center' }}>
          <FlowChain
            nodes={[
              { label: 'Count', color: DE.blueHi },
              { label: 'Flag', color: DE.red },
              { label: 'पूछताछ', color: DE.amber },
              { label: 'Approve', color: DE.green },
              { label: 'Post', color: DE.teal },
            ]}
            at={S.proof1 + 5.5}
            step={1.3}
            nodeW={150}
          />
        </div>
        <div style={{ position: 'absolute', left: 70, right: 70, top: 1000, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <CheckRow text="तभी approve — तभी post" at={S.proof1 + 6.6} />
          <CheckRow text="बिना पूछताछ — कोई post नहीं" at={S.proof1 + 8.0} color={DE.amber} icon="!" />
        </div>
      </div>

      {/* ================= PROOF B: approved → labor-attendance record ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: proofBEnter * (1 - proofBExit) }}>
        <SectionTag label="approve → payroll-ready data" at={S.proof2} exit={S.pay1 - 0.4} color={DE.green} />
        <BrowserFrame
          src={staticFile('projects/assets/labor-attendance.png')}
          at={S.proof2 + 0.3} y={360} width={940}
          label="DE-CPM · Labor & Mistri Hazri"
        />
        <Stamp text="APPROVED" at={S.proof2 + 1.0} color={DE.green} rotate={-6} />
        <div style={{ position: 'absolute', left: 70, right: 70, top: 985, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <CheckRow text="gang-wise — हर gang का record" at={S.proof2 + 1.6} />
          <CheckRow text="project-wise — हर project का हिसाब" at={S.proof2 + 2.7} color={DE.blueHi} icon="#" />
          <CheckRow text="दिन-wise — हर दिन की hazri" at={S.proof2 + 3.8} color={DE.teal} icon="✓" />
        </div>
      </div>

      {/* ================= PAYROLL A: hazri सीधे ledger में ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: payAEnter * (1 - payAExit) }}>
        <SectionTag label="hazri → ledger — खुद" at={S.pay1} exit={S.pay2 - 0.4} color={DE.teal} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 430, display: 'flex', justifyContent: 'center' }}>
          <FlowChain
            nodes={[
              { label: 'Hazri', sub: 'site पर ✓', color: DE.blueHi },
              { label: 'Ledger', sub: 'खुद entry', color: DE.teal },
              { label: 'Labor cost', sub: '₹ खुद बनता', color: DE.green },
            ]}
            at={S.pay1 + 0.5}
            step={1.2}
            nodeW={230}
          />
        </div>
        <div
          style={{
            position: 'absolute', left: 60, right: 60, top: 660,
            background: DE.panel, border: `1px solid ${DE.line}`, borderRadius: 22,
            padding: '30px 36px', textAlign: 'center',
          }}
        >
          <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 42, color: DE.text }}>
            दोबारा लिखने की ज़रूरत ही नहीं
          </div>
          <div style={{ fontFamily: HI, fontSize: 27, color: DE.sub, marginTop: 12 }}>
            एक बार hazri — labor cost खुद बनती है
          </div>
        </div>
        <div style={{ position: 'absolute', left: 70, right: 70, top: 880 }}>
          <CheckRow text="एक ही entry — hazri से ledger तक" at={S.pay1 + 3.4} color={DE.teal} icon="₹" />
        </div>
      </div>

      {/* ================= PAYROLL B: month-end — एक button ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: payBEnter * (1 - payBExit) }}>
        <SectionTag label="month-end — एक button" at={S.pay2} exit={S.close1 - 0.4} color={DE.green} />
        <div
          style={{
            position: 'absolute', left: 60, right: 60, top: 320,
            background: `${DE.green}0e`, border: `1.5px solid ${DE.green}44`, borderRadius: 24,
            padding: '30px 36px', textAlign: 'center',
            boxShadow: '0 30px 80px rgba(0,0,0,0.5)',
          }}
        >
          <div style={{ fontFamily: MONO, fontSize: 22, fontWeight: 700, letterSpacing: 3, color: DE.green }}>
            MONTH-END · PAYROLL
          </div>
          <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 44, color: DE.text, marginTop: 12 }}>
            Payroll-ready data —
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 18, marginTop: 4 }}>
            <MoneyCounter to={1} prefix="" at={S.pay2 + 0.6} dur={1.0} size={140} color={DE.green} />
            <span style={{ fontFamily: HI, fontWeight: 700, fontSize: 52, color: DE.green }}>button</span>
          </div>
          <div style={{ fontFamily: HI, fontSize: 27, color: DE.sub, marginTop: 6 }}>
            पूरा पगार हिसाब — एक click में
          </div>
        </div>
        <BrowserFrame
          src={staticFile('projects/assets/payroll.png')}
          at={S.pay2 + 0.8} y={700} width={840}
          label="DE-CPM · Payroll"
        />
        <div style={{ position: 'absolute', left: 70, right: 70, top: 1270 }}>
          <CheckRow text="Advance काटकर — बकिया के साथ" at={S.pay2 + 4.5} color={DE.amber} icon="₹" />
        </div>
      </div>

      {/* ================= CLOSE: wordmark + promise + follow ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: closeOp }}>
        <Rise at={S.close1 + 0.2} y={520}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Wordmark scale={1.5} />
          </div>
        </Rise>
        <Rise at={S.close1 + 0.7} y={820}>
          <div style={{ textAlign: 'center', fontFamily: HI, fontWeight: 600, fontSize: 40, color: DE.text, lineHeight: 1.4 }}>
            हर रुपया एक असली आदमी के नाम पर
          </div>
        </Rise>
        {t >= S.close2 + 0.3 && (
          <Rise at={S.close2 + 0.3} y={950}>
            <div style={{ textAlign: 'center', fontFamily: HI, fontWeight: 700, fontSize: 34, color: DE.amber }}>
              Follow DE-CPM — अगली reel: JCB-04 का diesel
            </div>
          </Rise>
        )}
      </div>

      {/* loop echo: the hazri-register hook motif dissolves back in the last 2s */}
      <HookMotif opacity={loopBack} />

      {/* progress + captions */}
      <ProgressDots total={6} active={dot} />
      <HindiCaptions lines={VO} y={1560} />
    </AbsoluteFill>
  );
};

export default Decpm3Ghost;
