// =============================================================================
// Decpm1Books — "पैसे की 4 किताबें" — the 4 bad paper books hook reel.
// One persistent canvas: 2x2 book grid → each book zooms as its VO line plays
// → books collapse into the system → proof stats → close loops back to hook.
// All scene times are DERIVED from vo.gen.ts so visuals always match the voice.
// =============================================================================
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { VO } from './vo.gen';
import {
  DE, DEBackdrop, HindiCaptions, SectionTag, BigTitle, Wordmark,
  PaperBook, LeakDrip, StatChip, MoneyCounter, FlowChain, CheckRow,
  AlertBanner, Stamp, ProgressDots, prog, EASE_OUT,
} from '../../lib/decpm';

export const compositionConfig = {
  id: 'Decpm1Books',
  durationInSeconds: 120,
  fps: 30,
  width: 1080,
  height: 1920,
};

// scene anchors from the real voice timing
const S = {
  book1: VO[1]?.start ?? 8,
  book2: VO[2]?.start ?? 15,
  book3: VO[3]?.start ?? 22,
  book4: VO[4]?.start ?? 29,
  sys1: VO[5]?.start ?? 36,
  sys2: VO[6]?.start ?? 42.5,
  sys3: VO[7]?.start ?? 49,
  sys4: VO[8]?.start ?? 55.5,
  proof1: VO[9]?.start ?? 62,
  proof2: VO[10]?.start ?? 73.3,
  proof3: VO[11]?.start ?? 84.7,
  close1: VO[12]?.start ?? 96,
  close2: VO[13]?.start ?? 108,
};

// ------------------------------------------------------------- hook books
const BOOKS = [
  { title: 'HAZRI REGISTER', lines: ['रामू — उपस्थित', 'श्यामू — उपस्थित', 'घोस्ट — उपस्थित', 'घोस्ट-2 — उपस्थित'], x: 90, y: 430, rot: -5 },
  { title: 'DIESEL KHATA', lines: ['JCB-04 — 22 लीटर', 'JCB-04 — 12 लीटर ?', 'TRAX — 8 लीटर', '??? — 4 लीटर'], x: 570, y: 430, rot: 4 },
  { title: 'GATE REGISTER', lines: ['Slip — 28 टन', 'Gate — 26.8 टन', 'Slip — 20 टन', 'Gate — 19.2 टन'], x: 90, y: 900, rot: 6 },
  { title: 'MONTH-END बही', lines: ['₹2 Cr+ बकिया', 'किसका? कब का?', 'पक्का हिसाब — नहीं', 'सर, मिल नहीं रहा'], x: 570, y: 900, rot: -4 },
];

const HookBooks: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0 }}>
    {BOOKS.map((b, i) => (
      <React.Fragment key={i}>
        <PaperBook title={b.title} lines={b.lines} at={0} x={b.x} y={b.y} rot={b.rot} settled />
        <LeakDrip at={0} x={b.x + 210} y={b.y + 150} />
        <LeakDrip at={0} x={b.x + 130} y={b.y + 170} />
      </React.Fragment>
    ))}
  </div>
);

// per-book center focus card (the zoomed problem view)
const BookFocus: React.FC<{ t: number; from: number; to: number; title: string; children: React.ReactNode; tag: string }> = ({
  t, from, to, title, children, tag,
}) => {
  const enter = EASE_OUT(prog(t, from, from + 0.45));
  const leave = EASE_OUT(prog(t, to - 0.35, to));
  if (t < from || t > to) return null;
  return (
    <div
      style={{
        position: 'absolute', left: 70, right: 70, top: 560,
        background: DE.panel,
        border: `1.5px solid ${DE.line}`,
        borderRadius: 24,
        padding: '34px 40px',
        opacity: enter * (1 - leave),
        transform: `scale(${0.94 + 0.06 * enter - 0.04 * leave}) translateY(${(1 - enter) * 40}px)`,
        boxShadow: '0 34px 90px rgba(0,0,0,0.55)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22 }}>
        <div style={{ width: 14, height: 14, borderRadius: 4, background: DE.red, boxShadow: `0 0 18px ${DE.red}` }} />
        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, fontSize: 26, color: DE.red, letterSpacing: 2 }}>
          {tag}
        </div>
      </div>
      <div style={{ fontFamily: 'Noto Sans Devanagari, sans-serif', fontWeight: 700, fontSize: 44, color: DE.text, marginBottom: 24 }}>
        {title}
      </div>
      {children}
    </div>
  );
};

// row pair "register vs reality" — verdict sits under the boxes
const VsRow: React.FC<{ left: string; right: string; verdict: string; at: number; t: number }> = ({ left, right, verdict, at, t }) => {
  const enter = EASE_OUT(prog(t, at, at + 0.35));
  return (
    <div style={{ marginBottom: 16, opacity: enter, transform: `translateX(${(1 - enter) * 24}px)` }}>
      <div style={{ display: 'flex', gap: 14 }}>
        <div style={{ flex: 1, background: DE.panel2, border: `1px solid ${DE.line}`, borderRadius: 12, padding: '12px 16px' }}>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 16, color: DE.sub, marginBottom: 4 }}>किताब</div>
          <div style={{ fontFamily: 'Noto Sans Devanagari, sans-serif', fontWeight: 700, fontSize: 28, color: DE.text }}>{left}</div>
        </div>
        <div style={{ flex: 1, background: `${DE.red}14`, border: `1px solid ${DE.red}55`, borderRadius: 12, padding: '12px 16px' }}>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 16, color: DE.red, marginBottom: 4 }}>हकीकत</div>
          <div style={{ fontFamily: 'Noto Sans Devanagari, sans-serif', fontWeight: 700, fontSize: 28, color: DE.red }}>{right}</div>
        </div>
      </div>
      <div style={{ textAlign: 'right', marginTop: 6, fontFamily: 'Noto Sans Devanagari, sans-serif', fontWeight: 700, fontSize: 22, color: DE.amber }}>
        {verdict}
      </div>
    </div>
  );
};

// =====================================================================
const Decpm1Books: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // scene opacities (each scene exits into the next — no persistent veils)
  const booksOpacity = 1 - prog(t, S.sys1 - 0.3, S.sys1 + 0.3);
  const sysEnter = prog(t, S.sys1 - 0.2, S.sys1 + 0.4);
  const sysExit = prog(t, S.proof1 - 0.2, S.proof1 + 0.4);
  const closeEnter = prog(t, S.close1, S.close1 + 0.5);
  const closeExit = prog(t, S.close2 + 1.4, S.close2 + 2.4);
  const loopBack = prog(t, S.close2 + 1.4, S.close2 + 2.4);
  const focusDim = Math.max(
    prog(t, S.book1 - 0.2, S.book1 + 0.3) * (1 - prog(t, S.sys1 - 0.4, S.sys1 - 0.1)),
    0,
  );

  return (
    <AbsoluteFill style={{ backgroundColor: DE.bg }}>
      <DEBackdrop accentPhase={0.4} />

      {/* ---------- HOOK + STAKES: the four books ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: booksOpacity }}>
        <HookBooks />
      </div>

      {/* hook headline over the grid (gone by first focus) */}
      {t < S.book1 && (
        <BigTitle
          text="4 किताबें — 4 लीक"
          sub="हर site का पक्का नुकसान"
          size={78}
          hi={['4 लीक']}
          at={-0.6}
          top={220}
        />
      )}

      {/* spotlight dim behind focus cards */}
      {focusDim > 0 && (
        <div style={{ position: 'absolute', inset: 0, background: '#05070a', opacity: focusDim * 0.72 }} />
      )}

      {/* ---------- per-book focus cards ---------- */}
      <BookFocus t={t} from={S.book1} to={S.book2} tag="LEAK 01 · HAZRI" title="Ghost मजदूर">
        <VsRow t={t} at={S.book1 + 0.5} left="28 नाम" right="21 आदमी" verdict="7 ghost मजदूर" />
        <VsRow t={t} at={S.book1 + 1.6} left="हर दिन पगार" right="बिना काम" verdict="हर महीने ₹ लीक" />
        <Stamp text="GHOST" at={S.book1 + 4.4} color={DE.red} />
      </BookFocus>

      <BookFocus t={t} from={S.book2} to={S.book3} tag="LEAK 02 · DIESEL" title="JCB-04 का डीज़ल">
        <VsRow t={t} at={S.book2 + 0.5} left="4 घंटे काम" right="22 लीटर bill" verdict="कहाँ गए?" />
        <div style={{ marginTop: 10 }}>
          <AlertBanner text="12 लीटर कहाँ गए?" at={S.book2 + 2.2} sub="~₹16,000+ का फर्क" />
        </div>
      </BookFocus>

      <BookFocus t={t} from={S.book3} to={S.book4} tag="LEAK 03 · GATE" title="Weighbridge पर कट">
        <VsRow t={t} at={S.book3 + 0.5} left="Slip — 28.0 टन" right="Gate — 26.8 टन" verdict="-1.2 टन" />
        <div style={{ marginTop: 8, fontFamily: 'Noto Sans Devanagari, sans-serif', fontSize: 26, color: DE.sub }}>
          दिन का shortage — महीने का लाखों
        </div>
      </BookFocus>

      <BookFocus t={t} from={S.book4} to={S.sys1} tag="LEAK 04 · MONTH-END" title="बही का बकिया">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 6 }}>
          <MoneyCounter to={2.4} unit="Cr+" at={S.book4 + 0.6} size={92} color={DE.red} decimals={1} dur={1.4} />
        </div>
        <div style={{ marginTop: 12, fontFamily: 'Noto Sans Devanagari, sans-serif', fontSize: 30, color: DE.sub }}>
          पक्का हिसाब किसी को नहीं
        </div>
      </BookFocus>

      {/* ---------- SYSTEM ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: sysEnter * (1 - sysExit) }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 330, display: 'flex', justifyContent: 'center' }}>
          <Wordmark scale={1.15} tagline="site · ledger · file — एक जगह" />
        </div>
        <SectionTag label="एक system — तीन जगह" at={S.sys1} exit={S.proof1} top={620} />
        {/* three system reveals */}
        <div style={{ position: 'absolute', left: 70, right: 70, top: 760, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <CheckRow text="Hazri app से — photo + approval के साथ" at={S.sys2 + 0.3} />
          <CheckRow text="Machinery logbook — घंटे + diesel + flag" at={S.sys3 + 0.3} icon="₹" />
          <CheckRow text="Gate — gross, tare, net अपने आप" at={S.sys4 + 0.3} icon="T" />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1160, display: 'flex', justifyContent: 'center' }}>
          <FlowChain
            nodes={[
              { label: 'Site', color: DE.blueHi },
              { label: 'Ledger', color: DE.teal },
              { label: 'File', color: DE.violet },
            ]}
            at={S.sys1 + 0.4}
            step={1.2}
          />
        </div>
      </div>

      {/* ---------- PROOF ---------- */}
      {t >= S.proof1 && t < S.close1 && (
        <>
          <SectionTag label="सबूत — पूरा system" at={S.proof1} exit={S.close1} top={225} />
          <div
            style={{
              position: 'absolute', left: 60, right: 60, top: 330,
              display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20,
              opacity: 1 - prog(t, S.proof2 - 0.2, S.proof2 + 0.3),
            }}
          >
            <StatChip big="47" label="working sections" at={S.proof1 + 0.3} />
            <StatChip big="9" label="role apps" at={S.proof1 + 0.9} color={DE.violet} />
            <StatChip big="2" label="firm modes · GST/Non-GST" at={S.proof1 + 1.5} color={DE.teal} />
            <StatChip big="3" label="languages · EN HI MR" at={S.proof1 + 2.1} color={DE.amber} />
          </div>

          {t >= S.proof2 && t < S.proof3 && (
            <div style={{ position: 'absolute', left: 60, right: 60, top: 380, display: 'flex', flexDirection: 'column', gap: 22, opacity: 1 - prog(t, S.proof3 - 0.2, S.proof3 + 0.3) }}>
              {[
                { n: 'Skyline Tower', v: 182, c: DE.blueHi },
                { n: 'NH-48', v: 96, c: DE.teal },
                { n: 'Metro U-4', v: 58, c: DE.violet },
              ].map((p, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: DE.panel, border: `1px solid ${DE.line}`, borderRadius: 18, padding: '22px 30px' }}>
                  <div style={{ fontFamily: 'Noto Sans Devanagari, sans-serif', fontWeight: 700, fontSize: 36, color: DE.text }}>{p.n}</div>
                  <MoneyCounter to={p.v} unit="Cr" at={S.proof2 + 0.4 + i * 0.9} size={56} color={p.c} dur={1.0} />
                </div>
              ))}
            </div>
          )}

          {t >= S.proof3 && (
            <div style={{ position: 'absolute', left: 20, right: 20, top: 480 }}>
              <FlowChain
                nodes={[
                  { label: 'Entry एक बार', sub: 'site पर', color: DE.blueHi },
                  { label: 'Ledger', sub: 'खुद बनता है', color: DE.teal },
                  { label: 'MIS', sub: 'खुद बनता है', color: DE.violet },
                  { label: 'Audit log', sub: 'खुद', color: DE.amber },
                ]}
                at={S.proof3 + 0.5}
                step={1.6}
                nodeW={200}
              />
            </div>
          )}
        </>
      )}

      {/* ---------- CLOSE: wordmark + loop back to books ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: closeEnter * (1 - closeExit) }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 520, display: 'flex', justifyContent: 'center' }}>
          <Wordmark scale={1.5} />
        </div>
        <div style={{ position: 'absolute', left: 40, right: 40, top: 760, textAlign: 'center', fontFamily: 'Noto Sans Devanagari, sans-serif', fontWeight: 600, fontSize: 34, color: DE.sub, lineHeight: 1.5 }}>
          site के लिए · ledger के लिए · file के लिए
          <div style={{ marginTop: 18, fontFamily: 'Space Grotesk, sans-serif', fontWeight: 600, fontSize: 30, color: DE.blueHi }}>
            One system for the site, the ledger and the file.
          </div>
        </div>
      </div>
      {t >= S.close2 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1060, textAlign: 'center', fontFamily: 'Noto Sans Devanagari, sans-serif', fontWeight: 700, fontSize: 38, color: DE.amber, opacity: prog(t, S.close2 + 0.3, S.close2 + 0.8) * (1 - loopBack) }}>
          Follow DE-CPM — अगली reel: Entry एक बार
        </div>
      )}

      {/* loop dissolve: last second dissolves the books back into frame 0 */}
      <div style={{ position: 'absolute', inset: 0, opacity: loopBack }}>
        <HookBooks />
      </div>

      {/* progress dots */}
      <ProgressDots total={5} active={t < S.sys1 ? (t < S.book1 ? 0 : 1) : t < S.proof1 ? 2 : t < S.close1 ? 3 : 4} />

      {/* captions above safe area */}
      <HindiCaptions lines={VO} y={1560} />
    </AbsoluteFill>
  );
};

export default Decpm1Books;
