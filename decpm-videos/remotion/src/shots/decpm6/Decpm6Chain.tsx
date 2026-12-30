// =============================================================================
// Decpm6Chain — "PO से Payment तक" — the procurement chain as ONE line.
// Hook: messy pile of bills/GRNs/POs with red "?" chips.
// Chain (hero): Vendor Master → Rate Contract → PO → GRN → Vendor Bill →
//   3-way Match, each node lighting as its VO line plays; bridge chips after.
// Match: PO / WEIGHBRIDGE / GRN cards + big teal ✓, HOLD banner → matched rows.
// Pay: PREPARED → APPROVED → PAID stepper, TDS row, aging bar, vendor portal phone.
// Close: wordmark + line + payment proof + follow; loop echoes the bill pile.
// All scene times DERIVED from vo.gen.ts. One persistent canvas, layers use
// opacity: enter * (1 - exit) — no persistent veils, no CSS transitions.
// =============================================================================
import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { VO } from './vo.gen';
import {
  DE, DEBackdrop, HindiCaptions, SectionTag, BigTitle, Kicker, Wordmark,
  PaperBook, AlertBanner, CheckRow, BarMeter, PhoneFrame, BrowserFrame,
  ProgressDots, prog, EASE_OUT,
} from '../../lib/decpm';

export const compositionConfig = {
  id: 'Decpm6Chain',
  durationInSeconds: 120,
  fps: 30,
  width: 1080,
  height: 1920,
};

// ------------------------------------------------- anchors from real VO timing
const wAt = (line: number, word: number, fb: number) =>
  VO[line]?.words?.[word]?.start ?? fb;

const S = {
  chain: VO[1]?.start ?? 10,
  vm: VO[2]?.start ?? 18.5,
  rc: VO[3]?.start ?? 27,
  po: wAt(4, 0, 35.6), // "PO issue"
  grn: wAt(4, 3, 36.6), // "GRN gate पर"
  bill: wAt(4, 7, 37.9), // "vendor का bill"
  trio: wAt(4, 10, 39.2), // "तीनों दस्तावेज़"
  ekJagah: wAt(4, 12, 40.3), // "एक ही जगह"
  payChip: wAt(4, 15, 41.5), // "एक ही लिंक" (second एक)
  paidChip: wAt(4, 17, 42.2), // "लिंक में"
  match: VO[5]?.start ?? 44,
  poW: wAt(5, 6, 46.8), // "PO,"
  wbW: wAt(5, 7, 47.1), // "weighbridge,"
  grnW: wAt(5, 8, 48.3), // "GRN."
  fark: wAt(5, 9, 48.7), // "फर्क हुआ"
  matched: VO[6]?.start ?? 56,
  preparedM: wAt(6, 13, 61.2), // "prepared." (match scene)
  pay: VO[7]?.start ?? 68,
  prepW: wAt(7, 7, 70.5), // "prepared,"
  apprW: wAt(7, 8, 71.3), // "approved,"
  paidW: wAt(7, 9, 72.1), // "paid."
  naamW: wAt(7, 13, 73.6), // "नाम और समय दर्ज"
  tds: wAt(8, 0, 77.5), // "TDS"
  postW: wAt(8, 7, 81.1), // "खुद post"
  aging: wAt(8, 10, 82.2), // "Aging report"
  portal: VO[9]?.start ?? 86.7,
  pPO: wAt(9, 6, 88.8), // "अपने PO"
  pBill: wAt(9, 9, 89.8), // "bill की status"
  pPay: wAt(9, 12, 91.1), // "अपना payment"
  pOff: wAt(9, 14, 92.1), // "कब मिलेगा' के फोन बंद"
  close: VO[10]?.start ?? 96,
  next: VO[11]?.start ?? 108,
  follow: wAt(11, 9, 111.8), // "Follow करो"
};

// ============================================================== HOOK — bill pile
const PILE = [
  { title: 'BILL', lines: ['माल — कितना?', 'किस PO का?'], x: 100, y: 470, rot: -5 },
  { title: 'GRN', lines: ['gate — कब आया?', 'किस slip से?'], x: 540, y: 430, rot: 4 },
  { title: 'PO', lines: ['कौन सा vendor?', 'rate तय है?'], x: 80, y: 720, rot: 3 },
  { title: 'BILL-2', lines: ['तारीख़ — पुरानी', 'status — ???'], x: 530, y: 760, rot: -6 },
  { title: 'BILL-3', lines: ['किसका bill?', 'कहाँ रखा?'], x: 300, y: 990, rot: 2 },
];

const QCHIPS = [
  { x: 465, y: 595 },
  { x: 205, y: 690 },
  { x: 510, y: 950 },
  { x: 235, y: 1180 },
  { x: 600, y: 1075 },
];

const HookPile: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ position: 'absolute', inset: 0 }}>
    {PILE.map((c, i) => (
      <PaperBook key={i} title={c.title} lines={c.lines} at={0} x={c.x} y={c.y} rot={c.rot} settled />
    ))}
    {QCHIPS.map((q, i) => (
      <div
        key={`q${i}`}
        style={{
          position: 'absolute',
          left: q.x,
          top: q.y,
          width: 64,
          height: 64,
          borderRadius: '50%',
          background: `${DE.red}1f`,
          border: `2px solid ${DE.red}99`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'JetBrains Mono, monospace',
          fontWeight: 700,
          fontSize: 32,
          color: DE.red,
          transform: `scale(${1 + 0.05 * Math.sin(t * 3.1 + i * 1.3)})`,
          boxShadow: `0 0 24px ${DE.red}33`,
        }}
      >
        ?
      </div>
    ))}
  </div>
);

// ============================================================== CHAIN — the hero
type NodeSpec = { code: string; label: string; sub: string; color: string; at: number };

const NODES: NodeSpec[] = [
  { code: 'VM', label: 'Vendor Master', sub: 'GST · TDS · bank', color: DE.blueHi, at: S.vm },
  { code: 'RC', label: 'Rate Contract', sub: 'material rate — lock', color: DE.violet, at: S.rc },
  { code: 'PO', label: 'PO', sub: 'उसी rate पर', color: DE.blue, at: S.po },
  { code: 'GRN', label: 'GRN', sub: 'gate पर', color: DE.teal, at: S.grn },
  { code: 'BILL', label: 'Vendor Bill', sub: 'एक ही जगह', color: DE.amber, at: S.bill },
  { code: '3WM', label: '3-way Match', sub: 'PO · weighbridge · GRN', color: DE.green, at: S.trio },
];

const ChainNodes: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ position: 'absolute', left: 130, right: 150, top: 430 }}>
    {NODES.map((n, i) => {
      const enter = EASE_OUT(prog(t, n.at, n.at + 0.45));
      const lit = t >= n.at;
      const next = NODES[i + 1];
      const linkP = next ? EASE_OUT(prog(t, next.at, next.at + 0.4)) : 0;
      return (
        <div key={i} style={{ display: 'flex', alignItems: 'stretch', height: 106 }}>
          {/* left rail: code circle + connector to the next node */}
          <div style={{ width: 62, display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 'none' }}>
            <div
              style={{
                width: 62,
                height: 62,
                borderRadius: 18,
                background: lit ? `${n.color}22` : DE.panel,
                border: `1.5px solid ${lit ? n.color : DE.line}`,
                boxShadow: lit ? `0 0 26px ${n.color}44` : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'JetBrains Mono, monospace',
                fontWeight: 700,
                fontSize: 19,
                color: lit ? n.color : DE.sub,
                opacity: 0.25 + 0.75 * enter,
                transform: `scale(${0.9 + 0.1 * enter})`,
              }}
            >
              {n.code}
            </div>
            {i < NODES.length - 1 && (
              <div style={{ position: 'relative', width: 3, flex: 1, background: DE.line, borderRadius: 2 }}>
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: 3,
                    height: `${linkP * 100}%`,
                    background: next.color,
                    borderRadius: 2,
                    boxShadow: linkP > 0.5 ? `0 0 10px ${next.color}66` : 'none',
                  }}
                />
              </div>
            )}
          </div>
          {/* node card */}
          <div
            style={{
              flex: 1,
              marginLeft: 18,
              marginBottom: 0,
              background: lit ? `${n.color}14` : DE.panel,
              border: `1.5px solid ${lit ? n.color : DE.line}`,
              borderRadius: 16,
              display: 'flex',
              alignItems: 'center',
              padding: '0 26px',
              opacity: 0.25 + 0.75 * enter,
              transform: `translateX(${(1 - enter) * 36}px)`,
              boxShadow: lit ? `0 0 34px ${n.color}22` : 'none',
            }}
          >
            <div
              style={{
                fontFamily: 'Noto Sans Devanagari, sans-serif',
                fontWeight: 700,
                fontSize: 34,
                color: lit ? DE.text : DE.sub,
                lineHeight: 1.1,
              }}
            >
              {n.label}
            </div>
            <div
              style={{
                marginLeft: 'auto',
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 20,
                fontWeight: 600,
                color: lit ? n.color : DE.sub,
                textAlign: 'right',
              }}
            >
              {n.sub}
            </div>
          </div>
        </div>
      );
    })}
  </div>
);

// bridge chips: what comes after the shown chain — Approvals → Payment → Paid
const BRIDGE = [
  { label: 'Approvals', color: DE.violet, at: S.ekJagah },
  { label: 'Payment', color: DE.blueHi, at: S.payChip },
  { label: 'Paid', color: DE.green, at: S.paidChip },
];

const ChainBridge: React.FC<{ t: number }> = ({ t }) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      right: 0,
      top: 1112,
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 16,
    }}
  >
    {BRIDGE.map((c, i) => {
      const enter = EASE_OUT(prog(t, c.at, c.at + 0.4));
      return (
        <React.Fragment key={i}>
          {i > 0 && (
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 26, color: DE.sub, opacity: enter }}>→</div>
          )}
          <div
            style={{
              fontFamily: 'JetBrains Mono, monospace',
              fontWeight: 700,
              fontSize: 24,
              color: enter >= 0.5 ? c.color : DE.sub,
              background: DE.panel,
              border: `1.5px solid ${enter >= 0.5 ? c.color : DE.line}`,
              borderRadius: 999,
              padding: '12px 26px',
              opacity: 0.25 + 0.75 * enter,
              transform: `scale(${0.9 + 0.1 * enter})`,
              boxShadow: enter >= 0.5 ? `0 0 22px ${c.color}33` : 'none',
            }}
          >
            {c.label}
          </div>
        </React.Fragment>
      );
    })}
  </div>
);

// ============================================================== MATCH — 3 cards + verdict
const MCard: React.FC<{ t: number; title: string; sub: string; color: string; okAt: number; enterAt: number }> = ({
  t, title, sub, color, okAt, enterAt,
}) => {
  const enter = EASE_OUT(prog(t, enterAt, enterAt + 0.45));
  const ok = EASE_OUT(prog(t, okAt, okAt + 0.3));
  return (
    <div
      style={{
        flex: 1,
        background: DE.panel,
        border: `1.5px solid ${ok > 0.5 ? color : DE.line}`,
        borderRadius: 18,
        padding: '26px 24px',
        display: 'flex',
        flexDirection: 'column',
        opacity: enter,
        transform: `translateY(${(1 - enter) * 34}px)`,
        boxShadow: ok > 0.5 ? `0 0 30px ${color}22` : 'none',
      }}
    >
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, fontSize: 27, color }}>{title}</div>
      <div style={{ fontFamily: 'Noto Sans Devanagari, sans-serif', fontSize: 23, color: DE.sub, marginTop: 10 }}>
        {sub}
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 16,
            height: 16,
            borderRadius: '50%',
            background: ok > 0.5 ? color : DE.panel2,
            border: `2px solid ${ok > 0.5 ? color : DE.line}`,
            boxShadow: ok > 0.5 ? `0 0 14px ${color}88` : 'none',
          }}
        />
        <div
          style={{
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 19,
            fontWeight: 700,
            color: ok > 0.5 ? color : DE.sub,
          }}
        >
          {ok > 0.5 ? 'linked' : 'wait'}
        </div>
      </div>
    </div>
  );
};

// ============================================================== component
const Decpm6Chain: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // scene layer opacities — enter * (1 - exit), overlapping crossfades
  const hookOut = prog(t, S.chain - 0.3, S.chain + 0.4);
  const chainIn = prog(t, S.chain - 0.3, S.chain + 0.4);
  const chainOut = prog(t, S.match - 0.3, S.match + 0.4);
  const matchIn = prog(t, S.match - 0.3, S.match + 0.4);
  const matchOut = prog(t, S.pay - 0.3, S.pay + 0.4);
  const payIn = prog(t, S.pay - 0.3, S.pay + 0.4);
  const payOut = prog(t, S.close - 0.3, S.close + 0.4);
  const closeIn = prog(t, S.close - 0.3, S.close + 0.4);

  // pay scene sub-layers: stages → TDS/aging → vendor portal
  const stagesOut = prog(t, S.portal - 0.5, S.portal + 0.1);
  const tdsOut = prog(t, S.portal - 0.5, S.portal + 0.1);
  const portalIn = prog(t, S.portal - 0.4, S.portal + 0.2);

  // close: proof frame window, next chip, follow line, loop echo
  const proofOut = prog(t, 111.6, 112.4);
  const nextChipOut = prog(t, 111.5, 111.9);
  const echo = prog(t, 117.5, 119.0);
  const closeDim = 1 - echo;

  const dot =
    t < S.chain ? 0 : t < S.match ? 1 : t < S.pay ? 2 : t < S.close ? 3 : 4;

  return (
    <AbsoluteFill style={{ backgroundColor: DE.bg }}>
      <DEBackdrop accentPhase={0.7} />

      {/* ================= HOOK: messy bill pile + big question ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - hookOut }}>
        <Kicker text="PROCUREMENT · DE-CPM" at={-0.6} top={165} />
        <BigTitle
          text="कौन किस से मैच करता है?"
          sub="दस bill · तीन GRN · छह PO"
          size={66}
          hi={['किस से']}
          at={-0.6}
          top={250}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 408,
            textAlign: 'center',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 24,
            fontWeight: 700,
            letterSpacing: 3,
            color: DE.sub,
            opacity: EASE_OUT(prog(t, 0.4, 1.0)),
          }}
        >
          10 BILL · 3 GRN · 6 PO
        </div>
        <HookPile t={t} />
      </div>

      {/* ================= CHAIN: the one line, lighting node by node ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: chainIn * (1 - chainOut) }}>
        <SectionTag label="पूरी chain — एक line में" at={S.chain} exit={S.match - 0.2} top={210} />
        <ChainNodes t={t} />
        <ChainBridge t={t} />
      </div>

      {/* ================= MATCH: three docs, one verdict ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: matchIn * (1 - matchOut) }}>
        <SectionTag label="3-way match — खुद चलता है" at={S.match} exit={S.pay - 0.2} top={210} />

        {/* three doc cards */}
        <div style={{ position: 'absolute', left: 70, right: 70, top: 400, height: 220, display: 'flex', gap: 14 }}>
          <MCard t={t} title="PO" sub="contract rate" color={DE.blueHi} okAt={S.poW} enterAt={S.match + 0.3} />
          <MCard t={t} title="WEIGHBRIDGE" sub="gross · tare · net" color={DE.violet} okAt={S.wbW} enterAt={S.match + 0.45} />
          <MCard t={t} title="GRN" sub="gate entry" color={DE.teal} okAt={S.grnW} enterAt={S.match + 0.6} />
        </div>

        {/* big teal ✓ over all three, appears when the match lands */}
        <div
          style={{
            position: 'absolute',
            left: 70,
            right: 70,
            top: 400,
            height: 220,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              fontFamily: 'Noto Sans Devanagari, sans-serif',
              fontWeight: 700,
              fontSize: 150,
              lineHeight: 1,
              color: DE.teal,
              textShadow: `0 0 60px ${DE.teal}88, 0 0 18px ${DE.teal}66`,
              opacity: EASE_OUT(prog(t, S.matched, S.matched + 0.4)),
              transform: `rotate(-6deg) scale(${0.5 + 0.5 * EASE_OUT(prog(t, S.matched, S.matched + 0.4))})`,
            }}
          >
            ✓
          </div>
        </div>

        {/* HOLD banner → matched rows (same slots, swapped) */}
        <div
          style={{
            position: 'absolute',
            left: 70,
            right: 70,
            top: 652,
            opacity: EASE_OUT(prog(t, S.fark + 0.5, S.fark + 0.9)) * (1 - prog(t, 55.5, 56.0)),
          }}
        >
          <AlertBanner text="फर्क हुआ — invoice HOLD" at={S.fark + 0.5} sub="match engine ने पकड़ लिया" />
        </div>
        <div style={{ position: 'absolute', left: 70, right: 70, top: 652, opacity: EASE_OUT(prog(t, 56.15, 56.5)) }}>
          <CheckRow text="Matched — Approvals में" at={56.15} />
        </div>
        <div style={{ position: 'absolute', left: 70, right: 70, top: 744, opacity: EASE_OUT(prog(t, S.preparedM + 0.2, S.preparedM + 0.55)) }}>
          <CheckRow text="Payment Management में prepared" at={S.preparedM + 0.2} icon="→" color={DE.blueHi} />
        </div>

        {/* proof: real GRN matching screen */}
        <BrowserFrame
          src={staticFile('projects/assets/grn-matching.png')}
          at={44.6}
          y={860}
          width={800}
          label="DE-CPM · GRN Matching"
        />
      </div>

      {/* ================= PAY: stepper → TDS/aging → vendor portal ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: payIn * (1 - payOut) }}>
        <SectionTag label="payment — तीन stage" at={S.pay} exit={S.close - 0.2} top={210} />

        {/* stages layer */}
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - stagesOut }}>
          {/* stepper card */}
          <div
            style={{
              position: 'absolute',
              left: 70,
              right: 70,
              top: 390,
              height: 250,
              background: DE.panel,
              border: `1px solid ${DE.line}`,
              borderRadius: 20,
              boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 28,
                top: 22,
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: 3,
                color: DE.sub,
              }}
            >
              PAYMENT · 3 STAGE
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 92, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14 }}>
              {[
                { label: 'PREPARED', color: DE.blueHi, at: S.prepW + 0.1 },
                { label: 'APPROVED', color: DE.violet, at: S.apprW },
                { label: 'PAID', color: DE.green, at: S.paidW },
              ].map((c, i) => {
                const lit = t >= c.at;
                return (
                  <React.Fragment key={i}>
                    {i > 0 && (
                      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 28, color: t >= c.at ? c.color : DE.sub }}>→</div>
                    )}
                    <div
                      style={{
                        fontFamily: 'JetBrains Mono, monospace',
                        fontWeight: 700,
                        fontSize: 26,
                        color: lit ? c.color : DE.sub,
                        background: lit ? `${c.color}1f` : DE.panel2,
                        border: `1.5px solid ${lit ? c.color : DE.line}`,
                        borderRadius: 14,
                        padding: '18px 26px',
                        boxShadow: lit ? `0 0 26px ${c.color}33` : 'none',
                        transform: `scale(${lit ? 1.04 : 1})`,
                      }}
                    >
                      {c.label}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 22,
                textAlign: 'center',
                fontFamily: 'Noto Sans Devanagari, sans-serif',
                fontSize: 24,
                fontWeight: 600,
                color: DE.sub,
                opacity: EASE_OUT(prog(t, S.naamW, S.naamW + 0.4)),
              }}
            >
              हर stage का नाम + समय दर्ज
            </div>
          </div>

          {/* TDS row */}
          <div
            style={{
              position: 'absolute',
              left: 70,
              right: 70,
              top: 690,
              height: 84,
              background: DE.panel,
              border: `1px solid ${DE.line}`,
              borderRadius: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              padding: '0 24px',
              opacity: EASE_OUT(prog(t, S.tds, S.tds + 0.4)),
              transform: `translateX(${(1 - EASE_OUT(prog(t, S.tds, S.tds + 0.4))) * 30}px)`,
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                background: `${DE.amber}1f`,
                color: DE.amber,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'JetBrains Mono, monospace',
                fontWeight: 700,
                fontSize: 26,
              }}
            >
              ₹
            </div>
            <div style={{ fontFamily: 'Noto Sans Devanagari, sans-serif', fontWeight: 700, fontSize: 32, color: DE.text }}>
              TDS — line-level कटा
            </div>
            <div
              style={{
                marginLeft: 'auto',
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 20,
                fontWeight: 700,
                color: DE.amber,
                border: `1.5px solid ${DE.amber}66`,
                background: `${DE.amber}14`,
                borderRadius: 999,
                padding: '10px 18px',
                opacity: EASE_OUT(prog(t, S.postW, S.postW + 0.4)),
              }}
            >
              ledger में खुद post
            </div>
          </div>

          {/* aging card */}
          <div
            style={{
              position: 'absolute',
              left: 70,
              right: 70,
              top: 806,
              height: 200,
              background: DE.panel,
              border: `1px solid ${DE.line}`,
              borderRadius: 20,
              padding: '28px 34px',
              opacity: EASE_OUT(prog(t, S.aging - 0.3, S.aging + 0.2)),
              transform: `translateY(${(1 - EASE_OUT(prog(t, S.aging - 0.3, S.aging + 0.2))) * 28}px)`,
            }}
          >
            <BarMeter label="Aging — कब pending" pct={62} at={S.aging + 0.3} color={DE.amber} width={700} />
            <div
              style={{
                marginTop: 22,
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 20,
                fontWeight: 600,
                color: DE.sub,
                letterSpacing: 1,
                opacity: EASE_OUT(prog(t, S.aging + 0.9, S.aging + 1.3)),
              }}
            >
              0–30 दिन · 30–60 · 60+ दिन
            </div>
          </div>
        </div>

        {/* vendor portal layer */}
        <div style={{ position: 'absolute', inset: 0, opacity: portalIn }}>
          <PhoneFrame
            src={staticFile('projects/assets/vendor-dispatch.png')}
            at={S.portal + 0.2}
            x="left"
            y={380}
            height={760}
            label="Vendor portal"
          />
          <div style={{ position: 'absolute', left: 520, width: 410, top: 460 }}>
            {[
              { n: '01', text: 'अपने PO', at: S.pPO, color: DE.blueHi },
              { n: '02', text: 'Bill की status', at: S.pBill, color: DE.teal },
              { n: '03', text: 'अपना payment', at: S.pPay, color: DE.green },
            ].map((r, i) => {
              const enter = EASE_OUT(prog(t, r.at, r.at + 0.4));
              return (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    height: 78,
                    marginBottom: 18,
                    background: DE.panel,
                    border: `1px solid ${DE.line}`,
                    borderRadius: 14,
                    padding: '0 20px',
                    opacity: enter,
                    transform: `translateX(${(1 - enter) * 30}px)`,
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: `${r.color}1f`,
                      color: r.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: 'JetBrains Mono, monospace',
                      fontWeight: 700,
                      fontSize: 18,
                      flex: 'none',
                    }}
                  >
                    {r.n}
                  </div>
                  <div style={{ fontFamily: 'Noto Sans Devanagari, sans-serif', fontWeight: 700, fontSize: 28, color: DE.text }}>
                    {r.text}
                  </div>
                </div>
              );
            })}
            <div
              style={{
                display: 'inline-block',
                fontFamily: 'Noto Sans Devanagari, sans-serif',
                fontWeight: 700,
                fontSize: 26,
                color: DE.amber,
                background: `${DE.amber}14`,
                border: `1.5px solid ${DE.amber}66`,
                borderRadius: 999,
                padding: '12px 22px',
                marginTop: 6,
                opacity: EASE_OUT(prog(t, S.pOff + 0.2, S.pOff + 0.6)),
              }}
            >
              'कब मिलेगा' के फोन — बंद
            </div>
          </div>
        </div>
      </div>

      {/* ================= CLOSE: wordmark + line + proof + follow ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: closeIn * closeDim }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 380, display: 'flex', justifyContent: 'center' }}>
          <Wordmark scale={1.35} />
        </div>
        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 640,
            textAlign: 'center',
            fontFamily: 'Noto Sans Devanagari, sans-serif',
            fontWeight: 700,
            fontSize: 42,
            color: DE.text,
          }}
        >
          PO से payment तक — एक line, एक हिसाब
          <div style={{ marginTop: 14, fontFamily: 'Noto Sans Devanagari, sans-serif', fontWeight: 600, fontSize: 30, color: DE.sub }}>
            — एक system
          </div>
        </div>
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - proofOut }}>
          <BrowserFrame
            src={staticFile('projects/assets/vendor-payments.png')}
            at={97.6}
            y={830}
            width={780}
            label="DE-CPM · Payment Management"
          />
        </div>
      </div>

      {/* NEXT chip → follow line (same slot) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 1352,
          display: 'flex',
          justifyContent: 'center',
          opacity: EASE_OUT(prog(t, S.next + 0.5, S.next + 0.9)) * (1 - nextChipOut) * (1 - echo),
        }}
      >
        <div
          style={{
            fontFamily: 'JetBrains Mono, monospace',
            fontWeight: 700,
            fontSize: 24,
            letterSpacing: 2,
            color: DE.violet,
            background: `${DE.violet}14`,
            border: `1.5px solid ${DE.violet}66`,
            borderRadius: 999,
            padding: '12px 26px',
          }}
        >
          NEXT · RA BILL + GST
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 40,
          right: 40,
          top: 1352,
          textAlign: 'center',
          fontFamily: 'Noto Sans Devanagari, sans-serif',
          fontWeight: 700,
          fontSize: 34,
          color: DE.amber,
          textShadow: `0 0 30px ${DE.amber}44`,
          opacity: EASE_OUT(prog(t, S.follow + 0.1, S.follow + 0.5)) * (1 - echo),
        }}
      >
        Follow DE-CPM — अगली reel: RA Bill और GST
      </div>

      {/* ================= LOOP ECHO: the bill pile dissolves back in ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: echo }}>
        <HookPile t={t} />
      </div>

      <ProgressDots total={5} active={dot} />

      <HindiCaptions lines={VO} y={1560} />
    </AbsoluteFill>
  );
};

export default Decpm6Chain;
