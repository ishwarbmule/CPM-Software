import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { C, FONT } from "../theme";
import { getBeat } from "../data/access";
import { In, Chip, Icon } from "../components/primitives";
import { Phone } from "../components/frames";
import { Callout, StatusChip } from "../components/overlay";
import type { Chapter as TChapter } from "../data/access";

export const SceneCh7: React.FC<{ chapter: TChapter }> = () => {
  const b = (id: string) => getBeat("ch7", id);
  return (
    <>
      <Sequence from={b("7a").startFrame} durationInFrames={b("7a").durFrames}>
        <Beat7a dur={b("7a").durFrames} />
      </Sequence>
      <Sequence from={b("7b").startFrame} durationInFrames={b("7b").durFrames}>
        <Beat7b dur={b("7b").durFrames} />
      </Sequence>
      <Sequence from={b("7c").startFrame} durationInFrames={b("7c").durFrames}>
        <Beat7c dur={b("7c").durFrames} />
      </Sequence>
      <Sequence from={b("7d").startFrame} durationInFrames={b("7d").durFrames}>
        <Beat7d dur={b("7d").durFrames} />
      </Sequence>
    </>
  );
};

const Head: React.FC<{ kicker: string; title: string }> = ({ kicker, title }) => (
  <div style={{ padding: "104px 46px 0" }}>
    <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 17, letterSpacing: 5, color: C.brand }}>CHAPTER 05 · ROLE APPS</div>
    <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44, color: C.text, marginTop: 8 }}>{title}</div>
    <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 20, color: C.sub, marginTop: 10 }}>{kicker}</div>
  </div>
);

/** 7a — role wall concept + Site Engineer app */
const Beat7a: React.FC<{ dur: number }> = ({ dur }) => (
  <AbsoluteFill>
    <Head kicker="Hard walls replace promises." title="Site Engineer App" />
    <div style={{ display: "flex", gap: 60, alignItems: "flex-start", padding: "30px 120px 0" }}>
      <Phone file="shots/mobile/m-engineer-home.png" width={296} delay={4} />
      <Phone file="shots/mobile/m-engineer-actions.png" width={296} delay={14} tilt={-2} />
      <Phone file="shots/mobile/m-engineer-workbook.png" width={296} delay={24} tilt={2} />
      <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1, paddingTop: 8 }}>
        <Callout title="Deliveries, tasks & photo proof" desc="The engineer records the truth from the phone in his hand." tone="brand" delay={dur * 0.1} w={420} />
        <Callout title="What he cannot see" desc="No rates. No margins. No other projects. The system decides who may see what." tone="bad" delay={dur * 0.45} w={420} />
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <StatusChip label="NO PRICING" tone="bad" delay={dur * 0.55} />
          <StatusChip label="PHOTO PROOF" tone="ok" delay={dur * 0.62} />
        </div>
        <In delay={dur * 0.75}>
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 20, color: C.sub }}>9 role apps · 1 database · walls between every role</div>
        </In>
      </div>
    </div>
  </AbsoluteFill>
);

/** 7b — Machine Operator app */
const Beat7b: React.FC<{ dur: number }> = ({ dur }) => (
  <AbsoluteFill>
    <Head kicker="Shift timer · fuel request · breakdown pause." title="Machine Operator App" />
    <div style={{ display: "flex", gap: 60, alignItems: "flex-start", padding: "30px 120px 0" }}>
      <Phone file="shots/mobile/m-operator-shift.png" width={296} delay={4} />
      <Phone file="shots/mobile/m-operator-shift-running.png" width={296} delay={14} tilt={-2} />
      <Phone file="shots/mobile/m-operator-logbook.png" width={296} delay={24} tilt={2} />
      <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1, paddingTop: 8 }}>
        <Callout title="Start the shift, stop the shift" desc="Hours run are logged from the operator's phone — the logbook fills itself." tone="brand" delay={dur * 0.08} w={420} />
        <Callout title="Fuel request → owner approval" desc="Every litre requested, approved and reconciled." tone="ok" delay={dur * 0.36} w={420} />
        <Callout title="Breakdown pause" desc="Idle time is recorded as idle — not quietly billed as work." tone="warn" delay={dur * 0.6} w={420} />
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <StatusChip label="FUEL VARIANCE ALERT — JCB-04" tone="warn" delay={dur * 0.72} />
        </div>
      </div>
    </div>
  </AbsoluteFill>
);

/** 7c — Manager mobile + Vendor Partner app */
const Beat7c: React.FC<{ dur: number }> = ({ dur }) => (
  <AbsoluteFill>
    <Head kicker="Approve from the pocket. Dispatch with proof." title="Manager & Vendor Partner Apps" />
    <div style={{ display: "flex", gap: 44, alignItems: "flex-start", padding: "30px 70px 0" }}>
      <Phone file="shots/mobile/m-manager-approvals.png" width={278} delay={4} />
      <Phone file="shots/mobile/m-manager-attendance.png" width={278} delay={12} tilt={-2} />
      <div style={{ width: 30 }} />
      <Phone file="shots/mobile/m-vendor-requests.png" width={278} delay={20} />
      <Phone file="shots/mobile/m-vendor-dispatch-form.png" width={278} delay={28} tilt={2} />
      <Phone file="shots/mobile/m-vendor-history.png" width={278} delay={36} tilt={-2} />
    </div>
    <div style={{ display: "flex", gap: 26, padding: "26px 120px 0" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
        <Callout title="Manager: approvals & attendance" desc="Hazri, tasks and payments decided in seconds, from anywhere." tone="brand" delay={dur * 0.1} w={520} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1.4 }}>
        <Callout title="Vendor: accept → dispatch vehicle, driver, ETA, photos" desc="Your vendor knows exactly what to deliver — and nothing more." tone="ok" delay={dur * 0.42} w={640} />
        <div style={{ display: "flex", gap: 12 }}>
          <StatusChip label="OWN HISTORY ONLY" tone="brand" delay={dur * 0.7} />
          <StatusChip label="NO CROSS-PROJECT VIEW" tone="bad" delay={dur * 0.76} />
        </div>
      </div>
    </div>
  </AbsoluteFill>
);

/** 7d — Analyst / Auditor / Finance walls */
const Beat7d: React.FC<{ dur: number }> = ({ dur }) => {
  const watchers = [
    { icon: "chart", title: "CPM Analyst", desc: "Numbers only — never names, never rates.", chip: "NUMBERS ONLY", tone: "brand" as const },
    { icon: "shield", title: "Auditor", desc: "Strict read-only. Every register, zero edit buttons.", chip: "READ-ONLY", tone: "warn" as const },
    { icon: "wallet", title: "Finance", desc: "Works inside a scoped ledger — firm & project bounds.", chip: "SCOPED LEDGER", tone: "ok" as const },
  ];
  return (
    <AbsoluteFill>
      <Head kicker="Behind the apps, three quiet watchers." title="Analyst · Auditor · Finance" />
      <div style={{ display: "flex", gap: 30, padding: "44px 90px 0" }}>
        {watchers.map((w, i) => (
          <div key={w.title} style={{ flex: 1 }}>
            <In delay={6 + i * 14}>
              <div
                style={{
                  background: C.panel,
                  border: `1px solid ${C.line}`,
                  borderTop: `4px solid ${w.tone === "brand" ? C.brand : w.tone === "warn" ? C.warn : C.ok}`,
                  borderRadius: 18,
                  padding: "30px 32px",
                  minHeight: 240,
                }}
              >
                <div style={{ width: 56, height: 56, borderRadius: 14, background: C.panel2, border: `1px solid ${C.line}`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
                  <Icon name={w.icon} size={28} color={C.brand} />
                </div>
                <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 28, color: C.text }}>{w.title}</div>
                <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 19, color: C.sub, marginTop: 8, lineHeight: 1.4 }}>{w.desc}</div>
                <div style={{ marginTop: 18 }}>
                  <Chip tone={w.tone} delay={20 + i * 14}>{w.chip}</Chip>
                </div>
              </div>
            </In>
          </div>
        ))}
      </div>
      <div style={{ padding: "34px 90px 0" }}>
        <In delay={dur * 0.75}>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 30, color: C.text }}>
            Nine apps. One database. <span style={{ color: C.brand }}>Walls between every role.</span>
          </div>
        </In>
      </div>
    </AbsoluteFill>
  );
};
