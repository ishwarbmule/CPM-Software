// =============================================================================
// Decpm4Diesel — "JCB-04 का diesel राज़"
// 4 hours of work vs 22 liters billed. Hook: two cards face off (machine vs
// diesel bill) → stakes: ₹16,000+ ka sawaal → system: Machinery Logbook
// (browser) + operator app (phone) → flag: the hero deviation scene with
// hours-vs-fuel bar meters → proof: month-end report rows → close loops back
// to the facing cards. All scene anchors derived from vo.gen.ts timings.
// =============================================================================
import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { VO } from './vo.gen';
import {
  DE, DEBackdrop, HindiCaptions, SectionTag, BigTitle, Wordmark, Kicker,
  MoneyCounter, CheckRow, AlertBanner, BarMeter, BrowserFrame, PhoneFrame,
  LeakDrip, ProgressDots, prog, EASE_OUT,
} from '../../lib/decpm';

export const compositionConfig = {
  id: 'Decpm4Diesel',
  durationInSeconds: 120,
  fps: 30,
  width: 1080,
  height: 1920,
};

// ------------------------------------------------------------- VO anchors
// start of a word inside VO[i] (words carry real edge-tts timings)
const wAt = (li: number, w: string, fb: number): number =>
  VO[li]?.words?.find((x) => x.w === w)?.start ?? fb;

const S = {
  hook:   VO[0]?.start  ?? 0,      // 0     "JCB-04 ने आज सिर्फ चार घंटे..."
  stakes: VO[1]?.start  ?? 10,     // 10    "सोलह हज़ार से ज़्यादा..."
  sys1:   VO[2]?.start  ?? 22,     // 22    "machine ज़्यादा खाती है..."
  sys2:   VO[3]?.start  ?? 31.33,  // 31.33 "Machinery Logbook में पूरा record"
  sys3:   VO[4]?.start  ?? 40.67,  // 40.67 "Operator hours डालता है..."
  flag1:  VO[5]?.start  ?? 50,     // 50    "system खुद हिसाब लगाता है..."
  flag2:  VO[6]?.start  ?? 62,     // 62    "JCB-04 पर flag उठ चुका है..."
  proof1: VO[7]?.start  ?? 74,     // 74    "report ready..."
  proof2: VO[8]?.start  ?? 86,     // 86    "सबूत अब system में..."
  close1: VO[9]?.start  ?? 98,     // 98    "जब हर लीटर का हिसाब..."
  close2: VO[10]?.start ?? 109,    // 109   "अगली बार — gate पर..."
};

// word-level anchors (fallback = beat window offsets)
const A = {
  solah:       wAt(1, 'सोलह', S.stakes + 2.7),          // ₹16,000 counter
  sawaal:      wAt(1, 'सवाल', S.stakes + 5.8),          // "सवाल एक ही है"
  machineSays: wAt(2, 'machine', S.sys1 + 2.8),         // site excuse quote
  excelNo:     wAt(2, 'Excel', S.sys1 + 5.4),           // "Excel में सबूत नहीं"
  hoursChip:   wAt(3, 'hours', S.sys2 + 5.5),           // record chips
  dieselChip:  wAt(3, 'diesel', S.sys2 + 6.3),
  naamChip:    wAt(3, 'operator', S.sys2 + 7.3),
  fuelIn:      wAt(4, 'Fuel-in', S.sys3 + 3.5),         // engineer checkrow
  litreRate:   wAt(4, 'लीटर', S.sys3 + 6.9),            // लीटर + rate note
  nahee:       wAt(5, 'नहीं?', S.flag1 + 8.8),          // verdict pill
  owner:       wAt(6, 'Owner', S.flag2 + 7.4),          // owner dashboard
  rowMachine:  wAt(7, 'machine-wise,', S.proof1 + 4.6), // report rows
  rowOperator: wAt(7, 'operator-wise,', S.proof1 + 6.6),
  rowHours:    wAt(7, 'hours-versus-liters.', S.proof1 + 8.7),
  tareekh:     wAt(8, 'तारीख', S.proof2 + 7.4),         // तारीख/नाम chips
  naam:        wAt(8, 'नाम', S.proof2 + 9.6),
  dar:         wAt(9, 'डर', S.close1 + 6.3),            // "डर machine का नहीं"
};

const LOOP_AT = 120 - 2; // loop echo: last 2s — the two cards face off again

const FONT_HI = 'Noto Sans Devanagari, sans-serif';
const FONT_MONO = 'JetBrains Mono, monospace';
const FONT_DISPLAY = 'Space Grotesk, sans-serif';

// =====================================================================
// HOOK MOTIF — the two facing cards + pulsing "?" between them
// (rendered at t=0 fully settled; re-used for the closing loop echo)
// =====================================================================
const FaceCard: React.FC<{
  x: number; title: string; accent: string; value: string; unit: string; sub: string;
}> = ({ x, title, accent, value, unit, sub }) => (
  <div
    style={{
      position: 'absolute', left: x, top: 440, width: 350,
      background: DE.panel,
      border: `1.5px solid ${accent}55`,
      borderRadius: 22,
      padding: '26px 26px',
      boxShadow: `0 26px 70px rgba(0,0,0,0.55), 0 0 34px ${accent}18`,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
      <div style={{ width: 12, height: 12, borderRadius: 4, background: accent, boxShadow: `0 0 14px ${accent}` }} />
      <div style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: 20, letterSpacing: 3, color: accent }}>
        {title}
      </div>
    </div>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
      <span style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: 84, lineHeight: 1, color: accent }}>{value}</span>
      <span style={{ fontFamily: FONT_HI, fontWeight: 700, fontSize: 40, color: DE.text }}>{unit}</span>
    </div>
    <div style={{ marginTop: 14, fontFamily: FONT_MONO, fontSize: 18, letterSpacing: 2, color: DE.sub }}>{sub}</div>
  </div>
);

const HookCards: React.FC<{ t: number }> = ({ t }) => {
  const pulse = 1 + 0.07 * Math.sin(t * 3.6);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <FaceCard x={70} title="JCB-04" accent={DE.teal} value="4" unit="घंटे" sub="SHIFT HOURS" />
      <FaceCard x={570} title="DIESEL BILL" accent={DE.red} value="22" unit="लीटर" sub="FUEL BILLED" />
      {/* diesel drip leaking out of the bill card */}
      <LeakDrip at={0} x={905} y={690} />
      {/* pulsing red "?" facing off the two numbers */}
      <div
        style={{
          position: 'absolute', left: 435, top: 520, width: 120, height: 120,
          borderRadius: '50%',
          background: DE.bg,
          border: `3px solid ${DE.red}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          transform: `scale(${pulse})`,
          boxShadow: `0 0 ${24 + 14 * Math.sin(t * 3.6)}px ${DE.red}88`,
          zIndex: 2,
        }}
      >
        <span style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: 58, color: DE.red }}>?</span>
      </div>
    </div>
  );
};

// =====================================================================
// small helpers (defined here — shared lib untouched)
// =====================================================================
const Card: React.FC<{ top: number; children: React.ReactNode; pad?: number }> = ({ top, children, pad = 36 }) => (
  <div
    style={{
      position: 'absolute', left: 70, width: 850, top,
      background: DE.panel,
      border: `1.5px solid ${DE.line}`,
      borderRadius: 24,
      padding: pad,
      boxShadow: '0 30px 80px rgba(0,0,0,0.5)',
    }}
  >
    {children}
  </div>
);

const Enter: React.FC<{ t: number; at: number; children: React.ReactNode; y?: number }> = ({ t, at, children, y = 26 }) => {
  const e = EASE_OUT(prog(t, at, at + 0.4));
  return (
    <div style={{ opacity: e, transform: `translateY(${(1 - e) * y}px)` }}>{children}</div>
  );
};

const MonoLabel: React.FC<{ text: string; color?: string }> = ({ text, color = DE.blueHi }) => (
  <div style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: 21, letterSpacing: 3, color }}>{text}</div>
);

// =====================================================================
const Decpm4Diesel: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // scene opacities — every layer enters AND exits (no persistent veils)
  const hookOp = 1 - prog(t, S.stakes - 0.3, S.stakes + 0.3);
  const stakesOp = prog(t, S.stakes - 0.2, S.stakes + 0.4) * (1 - prog(t, S.sys1 - 0.3, S.sys1 + 0.3));
  const sysOp = prog(t, S.sys1 - 0.2, S.sys1 + 0.4) * (1 - prog(t, S.proof1 - 0.3, S.proof1 + 0.3));
  const sysAOp = 1 - prog(t, S.sys2 - 0.4, S.sys2 + 0.1); // site excuse
  const sysBOp = prog(t, S.sys2 - 0.15, S.sys2 + 0.4) * (1 - prog(t, S.sys3 - 0.35, S.sys3 + 0.1)); // logbook browser
  const sysCOp = prog(t, S.sys3 - 0.15, S.sys3 + 0.4) * (1 - prog(t, S.flag1 - 0.35, S.flag1 + 0.1)); // phone + roles
  const flagOp = prog(t, S.flag1 - 0.2, S.flag1 + 0.4) * (1 - prog(t, S.proof1 - 0.3, S.proof1 + 0.3));
  const proofOp = prog(t, S.proof1 - 0.2, S.proof1 + 0.4) * (1 - prog(t, S.close1 - 0.3, S.close1 + 0.3));
  const closeOp = prog(t, S.close1, S.close1 + 0.5) * (1 - prog(t, LOOP_AT, LOOP_AT + 1.2));
  const loopBack = prog(t, LOOP_AT, LOOP_AT + 1.2);

  const seg = t < S.stakes ? 0 : t < S.sys1 ? 1 : t < S.flag1 ? 2 : t < S.proof1 ? 3 : t < S.close1 ? 4 : 5;

  const reportRows = [
    { n: '01', label: 'machine-wise', sub: 'हर machine का diesel', at: A.rowMachine - 0.15, c: DE.blueHi },
    { n: '02', label: 'operator-wise', sub: 'हर operator का record', at: A.rowOperator - 0.15, c: DE.teal },
    { n: '03', label: 'hours-vs-liters', sub: 'घंटे vs लीटर — फर्क साफ़', at: A.rowHours - 0.15, c: DE.violet },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: DE.bg }}>
      <DEBackdrop accentPhase={0.8} />

      {/* ================= HOOK (0–10): two cards face off ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: hookOp }}>
        <HookCards t={t} />
        <Kicker text="Machinery Logbook" at={-0.6} color={DE.red} top={250} />
        <BigTitle text="बारह लीटर कहाँ गए?" hi={['कहाँ']} size={76} at={-0.6} top={800} />
      </div>

      {/* ================= STAKES (10–22): the money math ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: stakesOp }}>
        <SectionTag label="सवाल की कीमत" at={S.stakes} exit={S.sys1 - 0.3} top={250} />
        <Card top={500}>
          <Enter t={t} at={S.stakes + 0.2}>
            <MonoLabel text="DIESEL BILL · JCB-04" color={DE.red} />
          </Enter>
          <div style={{ display: 'flex', gap: 16, marginTop: 20 }}>
            {[
              { v: '4', u: 'घंटे', l: 'काम', c: DE.teal, at: S.stakes + 0.4 },
              { v: '22', u: 'लीटर', l: 'bill', c: DE.red, at: S.stakes + 0.6 },
              { v: '12', u: 'लीटर ?', l: 'कहाँ गया?', c: DE.amber, at: S.stakes + 0.8 },
            ].map((k, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  background: DE.panel2,
                  border: `1px solid ${DE.line}`,
                  borderRadius: 16,
                  padding: '16px 20px',
                  opacity: EASE_OUT(prog(t, k.at, k.at + 0.4)),
                  transform: `translateY(${(1 - EASE_OUT(prog(t, k.at, k.at + 0.4))) * 18}px)`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <span style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: 40, color: k.c }}>{k.v}</span>
                  <span style={{ fontFamily: FONT_HI, fontWeight: 700, fontSize: 24, color: k.c }}>{k.u}</span>
                </div>
                <div style={{ fontFamily: FONT_HI, fontSize: 21, color: DE.sub, marginTop: 4 }}>{k.l}</div>
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 34, opacity: prog(t, A.solah - 0.3, A.solah - 0.15) }}>
            <MoneyCounter to={16000} prefix="₹" at={A.solah - 0.2} dur={1.2} size={92} color={DE.red} />
            <Enter t={t} at={A.solah + 0.9}>
              <div style={{ fontFamily: FONT_HI, fontWeight: 700, fontSize: 34, color: DE.red, marginTop: 10 }}>
                सोलह हज़ार+ का सवाल
              </div>
            </Enter>
          </div>
          <div style={{ height: 1, background: DE.line, margin: '26px 0 0' }} />
          <Enter t={t} at={A.sawaal + 0.1}>
            <div style={{ textAlign: 'center', fontFamily: FONT_HI, fontWeight: 600, fontSize: 32, marginTop: 22, color: DE.sub }}>
              Excel में सबूत — <span style={{ color: DE.red, fontWeight: 700 }}>नहीं</span>
            </div>
          </Enter>
        </Card>
      </div>

      {/* ================= SYSTEM (22–50): logbook in, proof out ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: sysOp }}>
        {/* — site excuse (22–31.3) */}
        <div style={{ position: 'absolute', inset: 0, opacity: sysAOp }}>
          <SectionTag label="site पर एक ही बात" at={S.sys1} exit={S.sys2 - 0.3} top={250} />
          <Card top={520}>
            <Enter t={t} at={S.sys1 + 0.2}>
              <div style={{ fontFamily: FONT_HI, fontWeight: 600, fontSize: 30, color: DE.sub }}>
                Site पर सब कहते हैं —
              </div>
            </Enter>
            <Enter t={t} at={A.machineSays - 0.1}>
              <div style={{ fontFamily: FONT_HI, fontWeight: 700, fontSize: 52, color: DE.text, marginTop: 18, lineHeight: 1.3 }}>
                “machine ज़्यादा खाती है”
              </div>
            </Enter>
            <div style={{ height: 1, background: DE.line, margin: '26px 0 0' }} />
            <Enter t={t} at={A.excelNo - 0.1}>
              <div style={{ fontFamily: FONT_HI, fontWeight: 700, fontSize: 34, color: DE.red, marginTop: 24 }}>
                सबूत? Excel में — किसी के पास नहीं
              </div>
            </Enter>
          </Card>
        </div>

        {/* — Machinery Logbook browser (31.3–40.5) */}
        <div style={{ position: 'absolute', inset: 0, opacity: sysBOp }}>
          <BrowserFrame
            src={staticFile('projects/assets/machinery-logbook.png')}
            at={S.sys2 - 0.15}
            y={440}
            width={760}
            label="DE-CPM · Machinery Logbook"
          />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 985, display: 'flex', justifyContent: 'center', gap: 14 }}>
            {[
              { l: 'hours भी', at: A.hoursChip - 0.1, c: DE.blueHi },
              { l: 'diesel भी', at: A.dieselChip - 0.1, c: DE.red },
              { l: 'operator का नाम भी', at: A.naamChip - 0.1, c: DE.teal },
            ].map((k, i) => (
              <div
                key={i}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  background: DE.panel2, border: `1px solid ${DE.line}`, borderRadius: 999,
                  padding: '10px 20px',
                  opacity: EASE_OUT(prog(t, k.at, k.at + 0.35)),
                  transform: `translateY(${(1 - EASE_OUT(prog(t, k.at, k.at + 0.35))) * 14}px)`,
                }}
              >
                <div style={{ width: 10, height: 10, borderRadius: 3, background: k.c }} />
                <span style={{ fontFamily: FONT_HI, fontWeight: 600, fontSize: 26, color: DE.text }}>{k.l}</span>
              </div>
            ))}
          </div>
        </div>

        {/* — operator app + who enters what (40.5–50) */}
        <div style={{ position: 'absolute', inset: 0, opacity: sysCOp }}>
          <SectionTag label="कौन क्या डालता है" at={S.sys3} top={250} />
          <PhoneFrame
            src={staticFile('projects/assets/operator-logbook.png')}
            at={S.sys3 - 0.1}
            x="left"
            y={430}
            height={640}
            label="Operator app"
          />
          <div style={{ position: 'absolute', left: 470, width: 450, top: 460 }}>
            <Enter t={t} at={S.sys3 + 0.2}>
              <MonoLabel text="Machinery Logbook · JCB-04" />
            </Enter>
            <div style={{ marginTop: 26 }}>
              <CheckRow text="Operator — shift hours" at={S.sys3 + 0.3} color={DE.teal} />
            </div>
            <div style={{ marginTop: 18 }}>
              <CheckRow text="Engineer — fuel-in (लीटर + rate)" at={A.fuelIn - 0.15} icon="₹" color={DE.amber} />
            </div>
            <Enter t={t} at={A.litreRate - 0.2}>
              <div
                style={{
                  marginTop: 22,
                  background: DE.panel2,
                  border: `1px solid ${DE.line}`,
                  borderRadius: 14,
                  padding: '14px 20px',
                }}
              >
                <div style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: 17, letterSpacing: 2, color: DE.sub }}>
                  FUEL-IN ENTRY
                </div>
                <div style={{ fontFamily: FONT_HI, fontWeight: 600, fontSize: 27, color: DE.text, marginTop: 6 }}>
                  लीटर <span style={{ color: DE.sub }}>+</span> rate — दोनों
                </div>
              </div>
            </Enter>
          </div>
        </div>
      </div>

      {/* ================= FLAG (50–74): the hero deviation scene ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: flagOp }}>
        <SectionTag label="system खुद हिसाब लगाता है" at={S.flag1} exit={S.flag2 - 0.35} top={250} />
        {/* owner dashboard alert (appears when VO names it) */}
        <BrowserFrame
          src={staticFile('projects/assets/alerts-notifications.png')}
          at={A.owner - 0.2}
          y={820}
          width={520}
          label="Owner dashboard — red alert"
        />
        <div style={{ position: 'absolute', left: 70, width: 850, top: 240, opacity: prog(t, S.flag2, S.flag2 + 0.4) }}>
          <AlertBanner
            text="DEVIATION FLAG — JCB-04"
            at={S.flag2}
            sub="तीन दिन लगातार — hours से ज़्यादा fuel"
          />
        </div>
        <Card top={390}>
          <Enter t={t} at={S.flag1 + 0.2}>
            <MonoLabel text="Machinery Logbook · Hisaab Check" color={DE.sub} />
          </Enter>
          <Enter t={t} at={S.flag1 + 0.35}>
            <div style={{ fontFamily: FONT_HI, fontWeight: 600, fontSize: 29, color: DE.sub, marginTop: 14 }}>
              इतने घंटे में इतना diesel — सही या नहीं?
            </div>
          </Enter>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 30 }}>
            <BarMeter label="Hours (shift)" pct={45} at={S.flag1 + 0.5} color={DE.teal} width={620} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 24 }}>
            <BarMeter label="Fuel used" pct={88} at={S.flag1 + 1.2} color={DE.red} width={620} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 28, opacity: prog(t, A.nahee, A.nahee + 0.3) }}>
            <div
              style={{
                display: 'flex', alignItems: 'center', gap: 14,
                background: `${DE.red}14`, border: `1.5px solid ${DE.red}77`,
                borderRadius: 14, padding: '14px 26px',
              }}
            >
              <div style={{ width: 13, height: 13, borderRadius: '50%', background: DE.red, boxShadow: `0 0 16px ${DE.red}` }} />
              <span style={{ fontFamily: FONT_HI, fontWeight: 700, fontSize: 31, color: DE.red }}>
                नहीं — Deviation flag
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* ================= PROOF (74–98): month-end report ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: proofOp }}>
        <SectionTag label="month-end report" at={S.proof1} exit={S.close1 - 0.2} top={250} />
        <Card top={430}>
          <Enter t={t} at={S.proof1 + 0.2}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 12, height: 12, borderRadius: 4, background: DE.green, boxShadow: `0 0 14px ${DE.green}` }} />
              <MonoLabel text="MONTH-END · REPORT READY" color={DE.green} />
            </div>
          </Enter>
          {reportRows.map((r, i) => {
            const e = EASE_OUT(prog(t, r.at, r.at + 0.45));
            // rows sit as a faint skeleton until the VO names them (audio-synced)
            const op = 0.22 + 0.78 * e;
            return (
              <div
                key={i}
                style={{
                  display: 'flex', alignItems: 'center', gap: 22,
                  borderBottom: i < reportRows.length - 1 ? `1px solid ${DE.line}` : 'none',
                  padding: '26px 4px',
                  opacity: op,
                  transform: `translateX(${(1 - e) * 30}px)`,
                }}
              >
                <span style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: 38, color: r.c, width: 70 }}>{r.n}</span>
                <div>
                  <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 35, color: DE.text }}>{r.label}</div>
                  <div style={{ fontFamily: FONT_HI, fontSize: 23, color: DE.sub, marginTop: 4 }}>{r.sub}</div>
                </div>
              </div>
            );
          })}
        </Card>
        <div style={{ position: 'absolute', left: 70, width: 850, top: 900 }}>
          <CheckRow text="सबूत अब system में — तारीख + नाम के साथ" at={S.proof2 + 0.2} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1010, display: 'flex', justifyContent: 'center', gap: 16 }}>
          {[
            { l: 'तारीख के साथ', at: A.tareekh - 0.1 },
            { l: 'नाम के साथ', at: A.naam - 0.1 },
          ].map((k, i) => (
            <div
              key={i}
              style={{
                fontFamily: FONT_HI, fontWeight: 600, fontSize: 26, color: DE.text,
                background: DE.panel2, border: `1px solid ${DE.line}`, borderRadius: 999,
                padding: '10px 24px',
                opacity: EASE_OUT(prog(t, k.at, k.at + 0.35)),
              }}
            >
              {k.l}
            </div>
          ))}
        </div>
      </div>

      {/* ================= CLOSE (98–120): wordmark + line ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: closeOp }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 470, display: 'flex', justifyContent: 'center' }}>
          <Wordmark scale={1.35} tagline="diesel की चोरी — अपने आप बंद" />
        </div>
        <Enter t={t} at={A.dar - 0.1}>
          <div
            style={{
              position: 'absolute', left: 40, right: 40, top: 810, textAlign: 'center',
              fontFamily: FONT_HI, fontWeight: 700, fontSize: 40, color: DE.text,
            }}
          >
            डर machine का नहीं — <span style={{ color: DE.teal }}>data</span> का होना चाहिए
          </div>
        </Enter>
        <div
          style={{
            position: 'absolute', left: 40, right: 40, top: 1020, textAlign: 'center',
            fontFamily: FONT_HI, fontWeight: 700, fontSize: 36, color: DE.amber,
            opacity: prog(t, S.close2 + 0.4, S.close2 + 0.9),
          }}
        >
          Follow DE-CPM — अगली reel: Gate पर कट
        </div>
      </div>

      {/* ================= LOOP ECHO: cards face off again (last 2s) ================= */}
      <div style={{ position: 'absolute', inset: 0, opacity: loopBack }}>
        <HookCards t={t} />
        <BigTitle text="बारह लीटर कहाँ गए?" hi={['कहाँ']} size={76} at={LOOP_AT} top={800} />
      </div>

      <ProgressDots total={6} active={seg} />
      <HindiCaptions lines={VO} y={1560} />
    </AbsoluteFill>
  );
};

export default Decpm4Diesel;
