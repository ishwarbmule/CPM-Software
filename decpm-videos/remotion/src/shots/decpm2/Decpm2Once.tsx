// =============================================================================
// Decpm2Once — "Entry सिर्फ एक बार" — the same site data typed 4 times
// (paper, Excel, WhatsApp, ledger) is the villain; DE-CPM = one entry at the
// site, everything auto-posts to ledger / daybook / P&L.
// Layering copied from Decpm1Books: one persistent canvas, scene layers whose
// opacity enters AND exits, every time derived from vo.gen.ts word timings.
// =============================================================================
import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { VO } from './vo.gen';
import {
  DE, DEBackdrop, HindiCaptions, SectionTag, BigTitle, Kicker, Wordmark,
  FlowChain, CheckRow, AlertBanner, BrowserFrame, PhoneFrame, Stamp,
  ProgressDots, prog, EASE_OUT,
} from '../../lib/decpm';

export const compositionConfig = {
  id: 'Decpm2Once',
  durationInSeconds: 120,
  fps: 30,
  width: 1080,
  height: 1920,
};

const HI = 'Noto Sans Devanagari, sans-serif';
const MONO = 'JetBrains Mono, monospace';

// ---------------------------------------------------------------- anchors
const S = {
  hook: VO[0]?.start ?? 0.05,
  stakes: VO[1]?.start ?? 8,
  sys1: VO[2]?.start ?? 20,
  sys2: VO[3]?.start ?? 29.33,
  sys3: VO[4]?.start ?? 38.67,
  flow1: VO[5]?.start ?? 48,
  flow2: VO[6]?.start ?? 56.67,
  flow3: VO[7]?.start ?? 65.33,
  proof1: VO[8]?.start ?? 74,
  proof2: VO[9]?.start ?? 86,
  close1: VO[10]?.start ?? 98,
  close2: VO[11]?.start ?? 109,
};

// word-level anchors (edge-tts word timings are real, so use them)
const wAt = (line: number, w: string, fb: number) =>
  VO[line]?.words?.find((x) => x.w === w)?.start ?? fb;

const M = {
  paper: wAt(0, 'paper', 1.94),
  excel: wAt(0, 'Excel', 2.81),
  chat: wAt(0, 'WhatsApp', 3.58),
  ledger: wAt(0, 'ledger', 4.63),
  sab: wAt(0, 'अलग-अलग', 6.41), // "चारों जगह अलग-अलग गलती"
  hazri: wAt(6, 'Hazri', 56.77),
  mach: wAt(6, 'Machinery', 58.87),
  grn: wAt(6, 'GRN', 61.62),
  petty: wAt(6, 'Petty', 63.8),
  daybook: wAt(7, 'Daybook', 65.43),
  exGst: wAt(7, 'ex-GST,', 71.03),
};

// ---------------------------------------------------------------- X badge
const XMark: React.FC<{ d?: number; scale?: number }> = ({ d = 30, scale = 1 }) => (
  <div
    style={{
      width: d,
      height: d,
      borderRadius: '50%',
      background: DE.red,
      position: 'relative',
      flex: 'none',
      transform: `scale(${scale})`,
      boxShadow: `0 0 ${10 + 10 * scale}px ${DE.red}77`,
    }}
  >
    <div
      style={{
        position: 'absolute', left: '50%', top: '50%',
        width: d * 0.5, height: 3, background: '#fff', borderRadius: 2,
        transform: 'translate(-50%,-50%) rotate(45deg)',
      }}
    />
    <div
      style={{
        position: 'absolute', left: '50%', top: '50%',
        width: d * 0.5, height: 3, background: '#fff', borderRadius: 2,
        transform: 'translate(-50%,-50%) rotate(-45deg)',
      }}
    />
  </div>
);

// ---------------------------------------------------------------- hook windows
type WinVariant = 'paper' | 'excel' | 'chat' | 'ledger';

const WINS: { v: WinVariant; title: string; num: string; copy: string; x: number; y: number; rot: number; mAt: number }[] = [
  { v: 'paper', title: 'SITE REGISTER', num: '40', copy: 'COPY 1/4', x: 80, y: 510, rot: -2, mAt: M.paper },
  { v: 'excel', title: 'Excel — site.xlsx', num: '38', copy: 'COPY 2/4', x: 515, y: 515, rot: 2, mAt: M.excel },
  { v: 'chat', title: 'WhatsApp — Site Group', num: '40', copy: 'COPY 3/4', x: 85, y: 895, rot: 2, mAt: M.chat },
  { v: 'ledger', title: 'LEDGER KHATA', num: '39', copy: 'COPY 4/4', x: 510, y: 890, rot: -2, mAt: M.ledger },
];

const LINE_TXT = 'आज 40 बैग सीमेंट आए';

const EntryWin: React.FC<{ v: WinVariant; title: string; num: string; copy: string; x: number; y: number; rot: number; mAt: number }> = ({
  v, title, num, copy, x, y, rot, mAt,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const men = EASE_OUT(prog(t, mAt, mAt + 0.35)); // amber ring when VO names it
  const sab = prog(t, M.sab, M.sab + 0.4); // red when "अलग-अलग गलती"
  const pop = 1 + 0.28 * EASE_OUT(prog(t, M.sab + 0.15, M.sab + 0.45)) * (1 - prog(t, M.sab + 1.0, M.sab + 1.5));
  const cream = v === 'paper' || v === 'ledger';
  const border = sab > 0 ? DE.red : men > 0 ? DE.amber : cream ? 'transparent' : DE.line;
  const ring = sab > 0 ? `0 0 34px ${DE.red}55` : men > 0 ? `0 0 26px ${DE.amber}44` : 'none';

  const headerEl =
    cream ? (
      <div
        style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
          borderBottom: '2px solid #c9b98f', paddingBottom: 10,
        }}
      >
        <div style={{ fontFamily: MONO, fontSize: 17, fontWeight: 700, letterSpacing: 1.5, color: '#7a6a45' }}>{title}</div>
        <div style={{ fontFamily: HI, fontSize: 15, color: '#7a6a45' }}>आज</div>
      </div>
    ) : (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
          <div key={c} style={{ width: 11, height: 11, borderRadius: '50%', background: c, opacity: 0.85 }} />
        ))}
        <div style={{ marginLeft: 6, fontFamily: MONO, fontSize: 15, color: DE.sub }}>{title}</div>
      </div>
    );

  let body: React.ReactNode = null;
  if (v === 'paper') {
    body = (
      <>
        <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 25, color: '#3b3223', lineHeight: 1.35 }}>{LINE_TXT}</div>
        <div style={{ marginTop: 12, fontFamily: HI, fontSize: 20, color: '#5c5140', borderBottom: '1px dashed #c9b98f', paddingBottom: 9 }}>
          सीमेंट (OPC) — हाथ से लिखी गिनती
        </div>
        <div style={{ marginTop: 9, fontFamily: HI, fontSize: 20, color: '#5c5140', borderBottom: '1px dashed #c9b98f', paddingBottom: 9 }}>
          रात को फिर से — ledger में
        </div>
      </>
    );
  } else if (v === 'excel') {
    body = (
      <div style={{ border: `1px solid ${DE.line}`, borderRadius: 10, overflow: 'hidden' }}>
        <div
          style={{
            display: 'flex', background: DE.panel2, borderBottom: `1px solid ${DE.line}`,
            fontFamily: MONO, fontSize: 14, color: DE.sub,
          }}
        >
          <div style={{ flex: 1, padding: '7px 14px' }}>ITEM</div>
          <div style={{ width: 96, padding: '7px 0', textAlign: 'center', borderLeft: `1px solid ${DE.line}` }}>QTY</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', borderBottom: `1px solid ${DE.line}` }}>
          <div style={{ flex: 1, padding: '9px 14px', fontFamily: HI, fontSize: 19, color: DE.text }}>सीमेंट (OPC)</div>
          <div
            style={{
              width: 96, padding: '9px 0', textAlign: 'center',
              fontFamily: MONO, fontSize: 22, fontWeight: 700, color: DE.red,
              background: `${DE.red}14`, boxShadow: `inset 0 0 0 1.5px ${DE.blueHi}`,
            }}
          >
            {num}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div style={{ flex: 1, padding: '9px 14px', fontFamily: HI, fontSize: 19, color: DE.text }}>रेत (ट्रैक्टर)</div>
          <div style={{ width: 96, padding: '9px 0', textAlign: 'center', fontFamily: MONO, fontSize: 20, color: DE.text, borderLeft: `1px solid ${DE.line}` }}>
            12
          </div>
        </div>
      </div>
    );
  } else if (v === 'chat') {
    body = (
      <>
        <div
          style={{
            maxWidth: 300, background: '#22303a', borderRadius: '14px 14px 14px 4px',
            padding: '12px 16px',
          }}
        >
          <div style={{ fontFamily: HI, fontSize: 20, color: '#e9edef', lineHeight: 1.4 }}>{LINE_TXT}</div>
          <div style={{ marginTop: 5, textAlign: 'right', fontFamily: MONO, fontSize: 12, color: '#8fa3ad' }}>9:12 AM</div>
        </div>
        <div style={{ marginTop: 14, fontFamily: MONO, fontSize: 14, color: DE.sub }}>
          एक ही message — अलग-अलग groups में
        </div>
      </>
    );
  } else {
    body = (
      <div style={{ position: 'relative', paddingLeft: 40 }}>
        <div style={{ position: 'absolute', left: 26, top: 2, bottom: 2, width: 2, background: `${DE.red}55` }} />
        <div
          style={{
            backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0px, transparent 30px, #d9ccab 30px, #d9ccab 31px)',
          }}
        >
          <div style={{ fontFamily: HI, fontSize: 20, color: '#3b3223', lineHeight: '31px', fontWeight: 600 }}>{LINE_TXT}</div>
          <div style={{ fontFamily: HI, fontSize: 20, color: '#5c5140', lineHeight: '31px' }}>
            बैग गिने — <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 21, color: DE.red }}>{num}</span> ?
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'absolute', left: x, top: y, width: 385, height: 320,
        background: cream ? (v === 'ledger' ? '#f7f3ea' : '#f4ecd8') : DE.panel,
        border: `1.5px solid ${border}`,
        borderRadius: 14,
        padding: '16px 20px',
        display: 'flex', flexDirection: 'column',
        transform: `rotate(${rot}deg)`,
        boxShadow: `0 24px 60px rgba(0,0,0,0.5), ${ring}`,
        color: cream ? '#3b3223' : DE.text,
      }}
    >
      <div style={{ position: 'absolute', top: -13, right: -11 }}>
        <XMark d={30} scale={pop} />
      </div>
      {headerEl}
      <div style={{ flex: 1, marginTop: 12, position: 'relative' }}>{body}</div>
      <div
        style={{
          marginTop: 12, display: 'flex', alignItems: 'center', gap: 12,
          background: `${DE.red}12`, border: `1px solid ${DE.red}55`,
          borderRadius: 10, padding: '8px 14px',
        }}
      >
        <XMark d={24} />
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, color: DE.red }}>{num}</div>
        <div style={{ fontFamily: MONO, fontSize: 13, letterSpacing: 2, color: DE.red, opacity: 0.85 }}>RECORDED</div>
        <div style={{ marginLeft: 'auto', fontFamily: MONO, fontSize: 13, fontWeight: 700, color: DE.sub, border: `1px solid ${DE.line}`, borderRadius: 7, padding: '4px 8px' }}>
          {copy}
        </div>
      </div>
    </div>
  );
};

const HookGrid: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0 }}>
    {WINS.map((w, i) => (
      <EntryWin key={i} {...w} />
    ))}
  </div>
);

// ------------------------------------------------------- dead chain (system)
const DeadChain: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const items = ['Paper', 'Excel', 'WhatsApp', 'Ledger'];
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'center' }}>
      {items.map((it, i) => {
        const e = EASE_OUT(prog(t, at + i * 0.28, at + i * 0.28 + 0.4));
        return (
          <React.Fragment key={i}>
            {i > 0 && <div style={{ width: 24, height: 2, background: DE.line, marginTop: 40, opacity: e }} />}
            <div
              style={{
                position: 'relative', width: 170, textAlign: 'center',
                background: DE.panel2, border: `1px solid ${DE.line}`, borderRadius: 12,
                padding: '14px 0 12px',
                opacity: e * 0.85,
                transform: `translateY(${(1 - e) * 14}px)`,
              }}
            >
              <div style={{ position: 'absolute', top: -12, right: 2 }}>
                <XMark d={26} scale={e} />
              </div>
              <div style={{ fontFamily: MONO, fontSize: 20, fontWeight: 700, color: DE.sub }}>{it}</div>
              <div style={{ marginTop: 5, fontFamily: HI, fontSize: 14, color: DE.sub, opacity: 0.85 }}>दोबारा type</div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

// ------------------------------------------------------- stakes timeline row
const TLRow: React.FC<{ chip: string; who: string; sub: string; copy: string; at: number; color: string }> = ({
  chip, who, sub, copy, at, color,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const e = EASE_OUT(prog(t, at, at + 0.45));
  return (
    <div style={{ display: 'flex', alignItems: 'center', marginBottom: 26, opacity: e, transform: `translateX(${(1 - e) * 36}px)` }}>
      <div style={{ width: 150, flex: 'none' }}>
        <div
          style={{
            fontFamily: MONO, fontSize: 17, fontWeight: 700, letterSpacing: 2, color,
            background: `${color}1a`, border: `1px solid ${color}44`,
            borderRadius: 10, padding: '10px 0', textAlign: 'center',
          }}
        >
          {chip}
        </div>
      </div>
      <div style={{ width: 36, flex: 'none', display: 'flex', justifyContent: 'center' }}>
        <div style={{ width: 16, height: 16, borderRadius: '50%', background: color, boxShadow: `0 0 16px ${color}66` }} />
      </div>
      <div
        style={{
          flex: 1, background: DE.panel, border: `1px solid ${DE.line}`, borderRadius: 14,
          padding: '13px 20px', display: 'flex', alignItems: 'center', gap: 14,
        }}
      >
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: HI, fontWeight: 700, fontSize: 27, color: DE.text }}>{who}</div>
          <div style={{ fontFamily: HI, fontSize: 19, color: DE.sub, marginTop: 3 }}>{sub}</div>
        </div>
        <div
          style={{
            fontFamily: MONO, fontSize: 14, fontWeight: 700, color: DE.red,
            background: `${DE.red}14`, border: `1px solid ${DE.red}44`,
            borderRadius: 8, padding: '6px 10px', flex: 'none',
          }}
        >
          {copy}
        </div>
      </div>
    </div>
  );
};

// workbook task row (system scene)
const TaskRow: React.FC<{ id: string; text: string; chip: string; chipColor: string; at: number }> = ({
  id, text, chip, chipColor, at,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const e = EASE_OUT(prog(t, at, at + 0.4));
  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 16,
        background: DE.panel, border: `1px solid ${DE.line}`, borderRadius: 14,
        padding: '14px 20px',
        opacity: e, transform: `translateY(${(1 - e) * 18}px)`,
      }}
    >
      <div style={{ fontFamily: MONO, fontSize: 18, fontWeight: 700, color: DE.blueHi, flex: 'none' }}>{id}</div>
      <div style={{ flex: 1, fontFamily: HI, fontSize: 24, fontWeight: 600, color: DE.text }}>{text}</div>
      <div
        style={{
          fontFamily: MONO, fontSize: 13, fontWeight: 700, letterSpacing: 1, color: chipColor,
          background: `${chipColor}14`, border: `1px solid ${chipColor}44`,
          borderRadius: 8, padding: '6px 10px', flex: 'none',
        }}
      >
        {chip}
      </div>
    </div>
  );
};

// =====================================================================
const Decpm2Once: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // scene layer opacities — every layer enters AND exits (no persistent veils)
  const hookExit = prog(t, S.stakes - 0.25, S.stakes + 0.2);
  const stakesIn = EASE_OUT(prog(t, S.stakes - 0.15, S.stakes + 0.4));
  const stakesOut = prog(t, S.sys1 - 0.3, S.sys1 + 0.1);
  const sysChainIn = EASE_OUT(prog(t, S.sys1 - 0.25, S.sys1 + 0.35));
  const sysChainOut = prog(t, S.sys2 - 0.3, S.sys2 + 0.1);
  const sysWorkIn = EASE_OUT(prog(t, S.sys2 - 0.25, S.sys2 + 0.35));
  const sysWorkOut = prog(t, S.sys3 - 0.3, S.sys3 + 0.1);
  const sysPhoneIn = EASE_OUT(prog(t, S.sys3 - 0.25, S.sys3 + 0.35));
  const sysPhoneOut = prog(t, S.flow1 - 0.3, S.flow1 + 0.1);
  const flowLeadIn = EASE_OUT(prog(t, S.flow1 - 0.25, S.flow1 + 0.35));
  const flowLeadOut = prog(t, S.flow2 - 0.3, S.flow2 + 0.1);
  const flowRowsIn = EASE_OUT(prog(t, S.flow2 - 0.25, S.flow2 + 0.35));
  const flowRowsOut = prog(t, S.flow3 - 0.3, S.flow3 + 0.1);
  const flowHeroIn = EASE_OUT(prog(t, S.flow3 - 0.25, S.flow3 + 0.35));
  const flowHeroOut = prog(t, S.proof1 - 0.3, S.proof1 + 0.1);
  const proofDayIn = EASE_OUT(prog(t, S.proof1 - 0.25, S.proof1 + 0.35));
  const proofDayOut = prog(t, S.proof2 - 0.3, S.proof2 + 0.1);
  const proofAprIn = EASE_OUT(prog(t, S.proof2 - 0.25, S.proof2 + 0.35));
  const proofAprOut = prog(t, S.close1 - 0.3, S.close1 + 0.1);
  const closeIn = EASE_OUT(prog(t, S.close1 + 0.05, S.close1 + 0.6));
  const closeOut = prog(t, 117.4, 118.4);
  const followIn = EASE_OUT(prog(t, S.close2 + 4.3, S.close2 + 4.9)); // VO "Follow" ~113.35
  const followOut = prog(t, 117.5, 118.2);
  const loopBack = prog(t, 117.6, 118.9); // last ~2s dissolve back to the hook grid

  const seg = t < S.stakes ? 0 : t < S.sys1 ? 1 : t < S.flow1 ? 2 : t < S.proof1 ? 3 : t < S.close1 ? 4 : 5;

  return (
    <AbsoluteFill style={{ backgroundColor: DE.bg }}>
      <DEBackdrop accentPhase={1.7} />

      {/* ---------- HOOK: 4 entry windows — same line, different numbers ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - hookExit }}>
        <HookGrid />
        <BigTitle
          text="एक ही entry — 4 बार"
          sub="paper · Excel · WhatsApp · ledger"
          size={76}
          hi={['4 बार']}
          at={-0.6}
          top={250}
        />
      </div>

      {/* ---------- STAKES: the whole day, same data retyped ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: stakesIn * (1 - stakesOut) }}>
        <SectionTag label="पूरा दिन — same data, चार बार" at={S.stakes} exit={S.sys1} top={215} />
        <div style={{ position: 'absolute', left: 237, top: 455, height: 430, width: 2, background: DE.line }} />
        <div style={{ position: 'absolute', left: 70, right: 170, top: 420 }}>
          <TLRow chip="SUBAH" who="Site engineer — register भरता है" sub="हाथ से — paper register में" copy="COPY 1" at={S.stakes + 0.1} color={DE.blueHi} />
          <TLRow chip="DOPAHAR" who="Supervisor — WhatsApp पर" sub="same message — अलग group में" copy="COPY 2" at={wAt(1, 'register', 9.87) + 1.0} color={DE.teal} />
          <TLRow chip="SHAAM" who="Clerk — ledger में लिखता है" sub="दोबारा — हाथ से" copy="COPY 3" at={wAt(1, 'शाम', 11.21)} color={DE.amber} />
          <TLRow chip="RAAT" who="Accountant — Excel में डालता है" sub="फिर से — sheet में" copy="COPY 4" at={wAt(1, 'रात', 13.56)} color={DE.violet} />
        </div>
        <div style={{ position: 'absolute', left: 90, right: 170, top: 975 }}>
          <AlertBanner text="MONTH-END — MISMATCH" sub="चार numbers — चार अलग हिसाब" at={wAt(1, 'है.', 16.26) + 0.3} />
        </div>
        <div
          style={{
            position: 'absolute', left: 0, right: 170, top: 1100, textAlign: 'center',
            fontFamily: MONO, fontSize: 18, color: DE.sub, letterSpacing: 1,
          }}
        >
          हर दिन — यही लूप
        </div>
      </div>

      {/* ---------- SYSTEM A: the chain breaks — one entry, straight from site ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: sysChainIn * (1 - sysChainOut) }}>
        <SectionTag label="DE-CPM में — chain टूटती है" at={S.sys1} exit={S.sys2} top={215} />
        <BigTitle text="यह chain — टूटती है" size={72} hi={['टूटती है']} at={S.sys1 + 0.1} top={330} />
        <div
          style={{
            position: 'absolute', left: 0, right: 0, top: 580, textAlign: 'center',
            fontFamily: MONO, fontSize: 17, color: DE.sub, letterSpacing: 1.5,
          }}
        >
          पुराना तरीका — same data, हर जगह दोबारा type
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 655 }}>
          <DeadChain at={S.sys1 + 0.5} />
        </div>
        <div style={{ position: 'absolute', left: 80, right: 160, top: 920 }}>
          <CheckRow text="अब — entry सिर्फ एक बार, सीधे site से" at={S.sys1 + 4.6} color={DE.teal} />
        </div>
        <div
          style={{
            position: 'absolute', left: 0, right: 160, top: 1030, textAlign: 'center',
            fontFamily: HI, fontSize: 22, color: DE.sub,
          }}
        >
          एक ही जगह — Daily Workbook
        </div>
      </div>

      {/* ---------- SYSTEM B: Daily Workbook browser + task cards ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: sysWorkIn * (1 - sysWorkOut) }}>
        <SectionTag label="Daily Workbook — दिन का plan" at={S.sys2} exit={S.sys3} top={215} />
        <BrowserFrame
          src={staticFile('projects/assets/daily-workbook.png')}
          at={S.sys2 + 0.2}
          y={385}
          width={940}
          label="DE-CPM · Daily Workbook"
        />
        <div style={{ position: 'absolute', left: 80, right: 160, top: 1020, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <TaskRow id="T-112" text="Slab shuttering — Skyline Tower" chip="BROADCAST ✓" chipColor={DE.green} at={S.sys2 + 2.3} />
          <TaskRow id="T-113" text="Brick work — 2nd lift" chip="PHOTO PENDING" chipColor={DE.amber} at={S.sys2 + 3.4} />
        </div>
        <div
          style={{
            position: 'absolute', left: 0, right: 160, top: 1215, textAlign: 'center',
            fontFamily: HI, fontSize: 22, color: DE.sub,
          }}
        >
          हर task — seedha मिस्त्री के phone पर
        </div>
      </div>

      {/* ---------- SYSTEM C: task broadcast phone + photo mandatory ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: sysPhoneIn * (1 - sysPhoneOut) }}>
        <SectionTag label="काम पूरा? — Photo mandatory" at={S.sys3} exit={S.flow1} top={215} />
        <PhoneFrame
          src={staticFile('projects/assets/engineer-workbook.png')}
          at={S.sys3 + 0.2}
          x="center"
          y={400}
          height={640}
          label="Task Broadcast"
        />
        <Stamp text="PHOTO MANDATORY" at={S.sys3 + 4.1} color={DE.amber} rotate={-6} />
        <div style={{ position: 'absolute', left: 80, right: 160, top: 1160 }}>
          <CheckRow text="Photo mandatory — बिना photo, task complete नहीं" at={S.sys3 + 1.6} />
        </div>
        <div
          style={{
            position: 'absolute', left: 0, right: 160, top: 1270, textAlign: 'center',
            fontFamily: HI, fontSize: 21, color: DE.sub,
          }}
        >
          completion photo = task का proof
        </div>
      </div>

      {/* ---------- FLOW A: asli jadoo — one entry posts itself ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: flowLeadIn * (1 - flowLeadOut) }}>
        <Kicker text="asli jadoo" at={S.flow1 + 0.15} top={235} />
        <BigTitle text="हर entry — अपने आप ledger में" size={58} hi={['अपने आप']} at={S.flow1 + 0.3} top={345} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 690, display: 'flex', justifyContent: 'center' }}>
          <FlowChain
            nodes={[
              { label: 'Site', sub: 'एक entry', color: DE.blueHi },
              { label: 'Ledger', sub: 'खुद भरता', color: DE.teal },
              { label: 'P&L', sub: 'खुद', color: DE.violet },
            ]}
            at={S.flow1 + 0.8}
            step={1.0}
            nodeW={225}
          />
        </div>
        <div style={{ position: 'absolute', left: 80, right: 160, top: 955 }}>
          <CheckRow text="बीच में कोई दोबारा typing — नहीं" at={S.flow1 + 3.4} color={DE.teal} />
        </div>
      </div>

      {/* ---------- FLOW B: four auto-posts, exactly as the VO lists them ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: flowRowsIn * (1 - flowRowsOut) }}>
        <SectionTag label="हर entry — अपने आप post होती है" at={S.flow2} exit={S.flow3} top={215} />
        {[
          { nodes: [{ label: 'Hazri', color: DE.blueHi }, { label: 'Labor cost', color: DE.green }], at: M.hazri, top: 430 },
          { nodes: [{ label: 'Machinery', color: DE.amber }, { label: 'Fuel cost', color: DE.green }], at: M.mach, top: 585 },
          { nodes: [{ label: 'GRN', color: DE.teal }, { label: 'Stock', color: DE.green }], at: M.grn, top: 740 },
          { nodes: [{ label: 'Petty cash', color: DE.violet }, { label: 'Site expense', color: DE.green }], at: M.petty, top: 895 },
        ].map((r, i) => (
          <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: r.top, display: 'flex', justifyContent: 'center' }}>
            <FlowChain nodes={r.nodes} at={r.at} step={0.7} nodeW={300} />
          </div>
        ))}
        <div style={{ position: 'absolute', left: 80, right: 160, top: 1095 }}>
          <CheckRow text="एक भी दोबारा typing — नहीं" at={wAt(6, 'से', 64.85) + 0.2} color={DE.teal} />
        </div>
      </div>

      {/* ---------- FLOW C: Daybook + P&L build themselves ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: flowHeroIn * (1 - flowHeroOut) }}>
        <SectionTag label="Daybook · P&L — खुद बनता है" at={S.flow3} exit={S.proof1} top={215} />
        <div
          style={{
            position: 'absolute', left: 60, right: 60, top: 455,
            background: DE.panel, border: `1px solid ${DE.line}`, borderRadius: 24,
            padding: '38px 16px 34px',
            boxShadow: '0 30px 80px rgba(0,0,0,0.45)',
          }}
        >
          <div
            style={{
              textAlign: 'center', fontFamily: MONO, fontSize: 15, color: DE.sub,
              letterSpacing: 2, marginBottom: 26,
            }}
          >
            एक ही entry से — नीचे तक
          </div>
          <FlowChain
            nodes={[
              { label: 'Entry एक बार', sub: 'site से', color: DE.blueHi },
              { label: 'Ledger', sub: 'खुद', color: DE.teal },
              { label: 'Daybook', sub: 'खुद बनता', color: DE.green },
              { label: 'P&L', sub: 'खुद update', color: DE.violet },
            ]}
            at={S.flow3 + 0.3}
            step={1.25}
            nodeW={190}
          />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 790, display: 'flex', justifyContent: 'center', gap: 16 }}>
          {[
            { c: DE.amber, t: 'ex-GST', at: M.exGst },
            { c: DE.blueHi, t: 'cost heads के साथ', at: M.exGst + 0.7 },
          ].map((c, i) => (
            <div
              key={i}
              style={{
                fontFamily: MONO, fontSize: 20, fontWeight: 700, color: c.c,
                background: `${c.c}14`, border: `1px solid ${c.c}44`,
                borderRadius: 999, padding: '10px 24px',
                opacity: EASE_OUT(prog(t, c.at, c.at + 0.4)),
              }}
            >
              {c.t}
            </div>
          ))}
        </div>
        <div style={{ position: 'absolute', left: 80, right: 160, top: 905 }}>
          <CheckRow text="Project का P&L — खुद update" at={S.flow3 + 4.2} />
        </div>
      </div>

      {/* ---------- PROOF A: Daybook — site जो हुआ, वही ledger में ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: proofDayIn * (1 - proofDayOut) }}>
        <SectionTag label="सबूत 01 — Daybook" at={S.proof1} exit={S.proof2} top={215} />
        <BrowserFrame
          src={staticFile('projects/assets/daybook.png')}
          at={S.proof1 + 0.2}
          y={400}
          width={940}
          label="DE-CPM · Daybook"
        />
        <div style={{ position: 'absolute', left: 80, right: 160, top: 1040, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <CheckRow text="Site पर जो हुआ — वही ledger में" at={S.proof1 + 1.6} />
          <CheckRow text="Ledger में जो है — वही MIS में" at={wAt(8, 'Ledger', 77.49)} color={DE.teal} />
        </div>
        <Stamp text="ZERO MISMATCH" at={wAt(8, 'mismatch,', 82.12)} color={DE.green} rotate={-6} />
      </div>

      {/* ---------- PROOF B: Approvals queue — बिना approval, कुछ नहीं घुसता ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: proofAprIn * (1 - proofAprOut) }}>
        <SectionTag label="सबूत 02 — Approvals Queue" at={S.proof2} exit={S.close1} top={215} />
        <BrowserFrame
          src={staticFile('projects/assets/approvals-queue.png')}
          at={S.proof2 + 0.2}
          y={400}
          width={940}
          label="DE-CPM · Approvals Queue"
        />
        <div style={{ position: 'absolute', left: 80, right: 160, top: 1040, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <CheckRow text="Supervisor हर entry cross-check करता है" at={wAt(9, 'supervisor', 87.5)} />
          <CheckRow text="बिना approval — ledger में कुछ नहीं घुसता" at={wAt(9, 'बिना', 90.48)} color={DE.amber} />
        </div>
        <Stamp text="APPROVED" at={wAt(9, 'घुसता.', 92.59) + 1.2} color={DE.green} rotate={6} />
      </div>

      {/* ---------- CLOSE: wordmark + promise ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: closeIn * (1 - closeOut) }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 500, display: 'flex', justifyContent: 'center' }}>
          <Wordmark scale={1.5} tagline="site · ledger · file — एक जगह" />
        </div>
        <div
          style={{
            position: 'absolute', left: 40, right: 40, top: 840, textAlign: 'center',
            fontFamily: HI, fontWeight: 700, fontSize: 46, color: DE.text,
          }}
        >
          एक बार entry — <span style={{ color: DE.amber }}>तीनों जगह</span>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 975, display: 'flex', justifyContent: 'center' }}>
          <FlowChain
            nodes={[
              { label: 'Site', color: DE.blueHi },
              { label: 'Ledger', color: DE.teal },
              { label: 'File', color: DE.violet },
            ]}
            at={S.close1 + 1.2}
            step={0.9}
            nodeW={225}
          />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1155, display: 'flex', justifyContent: 'center' }}>
          <div
            style={{
              fontFamily: HI, fontSize: 26, fontWeight: 600, color: DE.amber,
              background: `${DE.amber}14`, border: `1px solid ${DE.amber}44`,
              borderRadius: 999, padding: '12px 28px',
              opacity: EASE_OUT(prog(t, S.close1 + 4.3, S.close1 + 4.9)),
            }}
          >
            यही DE-CPM का वादा है
          </div>
        </div>
      </div>

      {/* follow line — rides above the close layer, fades with the loop dissolve */}
      <div
        style={{
          position: 'absolute', left: 40, right: 40, top: 1230, textAlign: 'center',
          fontFamily: HI, fontWeight: 700, fontSize: 36, color: DE.amber,
          opacity: followIn * (1 - followOut),
          textShadow: '0 0 30px rgba(251,191,36,0.35)',
        }}
      >
        Follow DE-CPM — अगली reel: Ghost मजदूर
      </div>

      {/* ---------- LOOP ECHO: last ~2s dissolves back into the 4-window hook ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: loopBack }}>
        <HookGrid />
        <BigTitle
          text="एक ही entry — 4 बार"
          sub="paper · Excel · WhatsApp · ledger"
          size={76}
          hi={['4 बार']}
          at={0}
          top={250}
        />
      </div>

      <ProgressDots total={6} active={seg} />
      <HindiCaptions lines={VO} y={1560} />
    </AbsoluteFill>
  );
};

export default Decpm2Once;
