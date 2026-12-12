// =============================================================================
// Decpm9Roles — "9 apps, एक control room"
// Hook: owner phone = control room → 2x2 role-app grid fills as each role's
// VO line plays → Admin Panel (1:1:1 rule + vendor grant/revoke) → security
// posture card + approvals queue → close echoes the hook phone for the loop.
// One persistent canvas; every scene layer's opacity = enter * (1 - exit).
// All anchors derived from vo.gen.ts word timings.
// =============================================================================
import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { VO } from './vo.gen';
import {
  DE, DEBackdrop, HindiCaptions, SectionTag, BigTitle, Kicker, Wordmark,
  BrowserFrame, PhoneFrame, CheckRow, Stamp, ProgressDots, prog, EASE_OUT,
} from '../../lib/decpm';

export const compositionConfig = {
  id: 'Decpm9Roles',
  durationInSeconds: 120,
  fps: 30,
  width: 1080,
  height: 1920,
};

// ------------------------------------------------------------- VO anchors
const S = {
  hook: 0,
  appsIntro: VO[1]?.start ?? 8,                    // "हर इंसान का अपना app"
  engineer: VO[2]?.words?.[1]?.start ?? 16.0,      // "engineer"
  operator: VO[2]?.words?.[10]?.start ?? 20.5,     // "Operator"
  vendor: VO[3]?.words?.[0]?.start ?? 23.1,        // "Vendor"
  manager: VO[4]?.words?.[0]?.start ?? 30.6,       // "Manager"
  boundary: VO[1]?.words?.[10]?.start ?? 12.1,     // "इससे ज़्यादा — इजाज़त नहीं"
  adminTag: VO[5]?.start ?? 38,                    // "Team Accounts…"
  rule: VO[5]?.words?.[7]?.start ?? 40.6,          // "एक account, एक role…"
  vendorAccess: VO[6]?.start ?? 54,                // "Vendor access दो बटन में"
  grantRevoke: VO[6]?.words?.[6]?.start ?? 56.2,   // "grant"
  revoked: VO[6]?.words?.[19]?.start ?? 61.4,      // "…access भी दूर."
  sec1: VO[7]?.start ?? 70,                        // "Security की कवायद"
  pw: VO[7]?.words?.[5]?.start ?? 72,              // "passwords hashed"
  sess: VO[7]?.words?.[11]?.start ?? 75,           // "Sessions HMAC-signed"
  lock: VO[8]?.words?.[0]?.start ?? 78.8,          // "पाँच गलत पासवर्ड"
  audit: VO[8]?.words?.[6]?.start ?? 82.5,         // "हर बदलाव immutable audit trail"
  appr: VO[9]?.start ?? 87.33,                     // "Approvals Queue से गुजरता है"
  queue: VO[9]?.words?.[3]?.start ?? 88.2,         // "Approvals"
  noFinal: VO[9]?.words?.[9]?.start ?? 90.5,       // "बिना approval — कुछ final नहीं"
  close1: VO[10]?.start ?? 96,                     // "नौ apps, एक control room"
  close2: VO[11]?.start ?? 108,                    // "अगली बार — पूरा tour"
};

// ------------------------------------------------------------- real screenshots
const SHOTS = {
  manager: staticFile('projects/assets/manager-home.png'),
  engineer: staticFile('projects/assets/engineer-home.png'),
  operator: staticFile('projects/assets/operator-logbook.png'),
  vendor: staticFile('projects/assets/vendor-dispatch.png'),
  teamAccounts: staticFile('projects/assets/admin-TeamAccounts.png'),
  vendorAccess: staticFile('projects/assets/admin-VendorAccess.png'),
  security: staticFile('projects/assets/admin-Security.png'),
  approvals: staticFile('projects/assets/approvals-queue.png'),
};

// ------------------------------------------------------------- role grid geometry
const COL = [295, 785]; // column centers
const ROW = [440, 930]; // row tops
const PHONE_H = 430;
const PHONE_W = PHONE_H * 0.505; // ≈217

type Role = {
  name: string;
  src: string;
  color: string;
  at: number;
  col: number;
  row: number;
};

const ROLES: Role[] = [
  { name: 'Engineer · Field', src: SHOTS.engineer, color: DE.blueHi, at: S.engineer, col: 0, row: 0 },
  { name: 'Operator · Logbook', src: SHOTS.operator, color: DE.teal, at: S.operator, col: 1, row: 0 },
  { name: 'Vendor · Portal', src: SHOTS.vendor, color: DE.violet, at: S.vendor, col: 0, row: 1 },
  { name: 'Manager · P&L', src: SHOTS.manager, color: DE.amber, at: S.manager, col: 1, row: 1 },
];

const roleAt = (i: number) => ROLES[i]?.at ?? S.adminTag;

// ------------------------------------------------------------- grid mini phone
const MiniPhone: React.FC<{
  src: string;
  at: number;
  x: number;
  y: number;
  h: number;
  label: string;
  color: string;
  lit: boolean;
}> = ({ src, at, x, y, h, label, color, lit }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.45));
  if (t < at) return null;
  const w = h * 0.505;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        opacity: enter,
        transform: `translateY(${(1 - enter) * 36}px) scale(${lit ? 1.045 : 1})`,
        transformOrigin: 'center top',
      }}
    >
      <div
        style={{
          height: h,
          borderRadius: 30,
          border: `8px solid ${lit ? color : '#262b34'}`,
          background: '#000',
          overflow: 'hidden',
          boxShadow: lit
            ? `0 0 44px ${color}55, 0 26px 60px rgba(0,0,0,0.55)`
            : '0 26px 60px rgba(0,0,0,0.5)',
          position: 'relative',
        }}
      >
        <img
          src={src}
          alt={label}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'top center',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 8,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 84,
            height: 18,
            background: '#000',
            borderRadius: 10,
          }}
        />
      </div>
      <div
        style={{
          marginTop: 12,
          textAlign: 'center',
          fontFamily: 'Space Grotesk, sans-serif',
          fontWeight: 600,
          fontSize: 22,
          whiteSpace: 'nowrap',
          color: lit ? color : DE.sub,
          background: lit ? `${color}1f` : DE.panel,
          border: `1px solid ${lit ? `${color}55` : DE.line}`,
          borderRadius: 999,
          padding: '8px 8px',
        }}
      >
        {label}
      </div>
    </div>
  );
};

// ------------------------------------------------------------- empty grid slot
const GridSlot: React.FC<{
  x: number;
  y: number;
  name: string;
  index: number;
  at: number;
  gone: number;
}> = ({ x, y, name, index, at, gone }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.3));
  const out = prog(t, gone, gone + 0.2);
  const op = enter * (1 - out);
  if (op <= 0.01) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 250,
        height: PHONE_H + 56,
        borderRadius: 26,
        border: `2px dashed ${DE.line}`,
        background: `${DE.panel}66`,
        opacity: op,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
      }}
    >
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 20, fontWeight: 700, letterSpacing: 3, color: DE.sub }}>
        ROLE 0{index + 1}
      </div>
      <div style={{ fontFamily: 'Noto Sans Devanagari, sans-serif', fontSize: 28, fontWeight: 600, color: DE.text }}>
        {name}
      </div>
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 16, color: DE.sub, opacity: 0.7 }}>
        app · loading
      </div>
    </div>
  );
};

// ------------------------------------------------------------- 1:1:1 rule card
const RuleCard: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.45));
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 996,
        display: 'flex',
        justifyContent: 'center',
        opacity: enter,
        transform: `translateY(${(1 - enter) * 18}px)`,
      }}
    >
      <div
        style={{
          background: `${DE.blue}14`,
          border: `1.5px solid ${DE.blueHi}`,
          borderRadius: 18,
          padding: '20px 34px',
          fontFamily: 'JetBrains Mono, monospace',
          fontWeight: 700,
          fontSize: 30,
          color: DE.text,
          boxShadow: `0 0 44px ${DE.blue}22`,
          whiteSpace: 'nowrap',
        }}
      >
        एक account · एक role · एक project domain
      </div>
    </div>
  );
};

// pill button (GRANT / REVOKE)
const Pill: React.FC<{ text: string; color: string; at: number }> = ({ text, color, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.35));
  return (
    <div
      style={{
        fontFamily: 'JetBrains Mono, monospace',
        fontWeight: 700,
        fontSize: 28,
        letterSpacing: 3,
        color,
        background: `${color}14`,
        border: `1.5px solid ${color}`,
        borderRadius: 999,
        padding: '14px 42px',
        opacity: enter,
        transform: `scale(${0.9 + 0.1 * enter})`,
      }}
    >
      {text}
    </div>
  );
};

// ------------------------------------------------------------- security row
const SecRow: React.FC<{ text: string; at: number }> = ({ text, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = EASE_OUT(prog(t, at, at + 0.4));
  if (t < at) return null;
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        background: DE.panel2,
        border: `1px solid ${DE.line}`,
        borderRadius: 12,
        padding: '12px 16px',
        opacity: enter,
        transform: `translateX(${(1 - enter) * 26}px)`,
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          background: `${DE.green}22`,
          color: DE.green,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 22,
          fontWeight: 700,
          fontFamily: 'Noto Sans Devanagari, sans-serif',
          flexShrink: 0,
        }}
      >
        ✓
      </div>
      <div style={{ fontFamily: 'Noto Sans Devanagari, sans-serif', fontSize: 27, fontWeight: 600, color: DE.text, whiteSpace: 'nowrap' }}>
        {text}
      </div>
    </div>
  );
};

// =====================================================================
const Decpm9Roles: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // scene layer opacities — every scene enters AND exits
  const hookOp = 1 - prog(t, S.appsIntro - 0.3, S.appsIntro + 0.3);
  const appsOp = prog(t, S.appsIntro - 0.2, S.appsIntro + 0.4) * (1 - prog(t, S.adminTag - 0.3, S.adminTag + 0.3));
  const adminOp = prog(t, S.adminTag - 0.2, S.adminTag + 0.4) * (1 - prog(t, S.sec1 - 0.3, S.sec1 + 0.3));
  const secOp = prog(t, S.sec1 - 0.2, S.sec1 + 0.4) * (1 - prog(t, S.close1 - 0.45, S.close1 - 0.05));
  const closeOp = prog(t, S.close1 - 0.5, S.close1 + 0.1); // dissolve completes just after S.close1
  const loopOut = prog(t, 117.3, 117.95); // close hero fades out first…
  const loopIn = prog(t, 117.7, 118.3); // …then the hook phone echoes back
  const closeVis = closeOp * (1 - loopOut);

  // admin sub-stages
  const stageAOp = 1 - prog(t, S.vendorAccess, S.vendorAccess + 0.4);
  const stageBOp = prog(t, S.vendorAccess - 0.1, S.vendorAccess + 0.4);
  // security sub-stages
  const browserOp = 1 - prog(t, S.appr, S.appr + 0.4);
  const apprOp = prog(t, S.appr - 0.05, S.appr + 0.35);

  return (
    <AbsoluteFill style={{ backgroundColor: DE.bg }}>
      <DEBackdrop accentPhase={0.4} />

      {/* ---------- HOOK: owner phone = control room ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: hookOp }}>
        <Kicker text="Control Room" at={-0.6} top={172} />
        <BigTitle text="हर role का अपना app" size={74} hi={['अपना app']} at={-0.6} top={272} />
        <PhoneFrame src={SHOTS.manager} at={-0.5} x="center" y={480} height={720} label="Owner app" />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 1300,
            display: 'flex',
            justifyContent: 'center',
            opacity: EASE_OUT(prog(t, 4.45, 4.95)), // lands when VO says "नौ apps"
          }}
        >
          <div
            style={{
              fontFamily: 'JetBrains Mono, monospace',
              fontWeight: 700,
              fontSize: 22,
              letterSpacing: 3,
              color: DE.blueHi,
              background: `${DE.blue}14`,
              border: `1.5px solid ${DE.blueHi}55`,
              borderRadius: 999,
              padding: '12px 30px',
            }}
          >
            9 APPS · 1 CONTROL ROOM
          </div>
        </div>
      </div>

      {/* ---------- APPS: 2x2 role grid fills on its VO lines ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: appsOp }}>
        <SectionTag label="नौ role apps — हर role का अपना दायरा" at={S.appsIntro} exit={S.adminTag} top={200} />

        {/* empty slots (the नक्शा) — each fades out as its real phone lands */}
        {ROLES.map((r, i) => (
          <GridSlot
            key={i}
            x={COL[r.col] - 125}
            y={ROW[r.row]}
            name={r.name.split(' ')[0]}
            index={i}
            at={S.appsIntro + 0.15 + i * 0.15}
            gone={roleAt(i)}
          />
        ))}

        {/* real phones, staggered on their VO lines */}
        {ROLES.map((r, i) => {
          const next = roleAt(i + 1);
          const lit = t >= r.at && t < next;
          return (
            <MiniPhone
              key={i}
              src={r.src}
              at={r.at}
              x={COL[r.col] - PHONE_W / 2}
              y={ROW[r.row]}
              h={PHONE_H}
              label={r.name}
              color={r.color}
              lit={lit}
            />
          );
        })}

        {/* boundary line under the grid */}
        <div
          style={{
            position: 'absolute',
            left: 80,
            right: 80,
            top: 1420,
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            opacity: EASE_OUT(prog(t, S.boundary, S.boundary + 0.4)),
          }}
        >
          <div style={{ flex: 1, height: 2, background: `linear-gradient(90deg, transparent, ${DE.line} 65%, ${DE.amber}55)` }} />
          <div style={{ fontFamily: 'Noto Sans Devanagari, sans-serif', fontWeight: 600, fontSize: 27, color: DE.sub, whiteSpace: 'nowrap' }}>
            इससे ज़्यादा — <span style={{ color: DE.amber }}>इजाज़त नहीं</span>
          </div>
          <div style={{ flex: 1, height: 2, background: `linear-gradient(270deg, transparent, ${DE.line} 65%, ${DE.amber}55)` }} />
        </div>
      </div>

      {/* ---------- ADMIN: Team Accounts rule + vendor grant/revoke ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: adminOp }}>
        <SectionTag label="Admin Panel — सबके ऊपर" at={S.adminTag} exit={S.sec1} top={200} />

        {/* stage A — the 1:1:1 rule */}
        <div style={{ position: 'absolute', inset: 0, opacity: stageAOp }}>
          <BrowserFrame src={SHOTS.teamAccounts} at={S.adminTag + 0.2} y={396} width={920} label="Admin Panel · Team Accounts" />
          <RuleCard at={S.rule} />
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 1094,
              textAlign: 'center',
              fontFamily: 'Noto Sans Devanagari, sans-serif',
              fontSize: 26,
              fontWeight: 500,
              color: DE.sub,
              opacity: EASE_OUT(prog(t, S.rule + 1.2, S.rule + 1.7)),
            }}
          >
            नियम टस-से-मस — बदलता नहीं
          </div>
        </div>

        {/* stage B — vendor access: grant / revoke */}
        <div style={{ position: 'absolute', inset: 0, opacity: stageBOp }}>
          <div style={{ position: 'absolute', left: 70, right: 70, top: 420 }}>
            <CheckRow text="Vendor access — grant / revoke" at={S.vendorAccess + 0.1} />
          </div>
          <BrowserFrame src={SHOTS.vendorAccess} at={S.vendorAccess + 0.3} y={530} width={860} label="Admin Panel · Vendor Access" />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 1100, display: 'flex', justifyContent: 'center', gap: 26 }}>
            <Pill text="GRANT" color={DE.green} at={S.grantRevoke} />
            <Pill text="REVOKE" color={DE.red} at={S.grantRevoke + 0.7} />
          </div>
          <Stamp text="REVOKED" at={S.revoked + 0.5} color={DE.red} rotate={-7} />
        </div>
      </div>

      {/* ---------- SECURITY: posture card + approvals queue ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: secOp }}>
        <SectionTag label="Security — control room का ताला" at={S.sec1} exit={S.close1 - 0.5} top={200} />

        {/* posture card — rows light up on their VO words */}
        <div
          style={{
            position: 'absolute',
            left: 60,
            right: 60,
            top: 366,
            background: DE.panel,
            border: `1px solid ${DE.line}`,
            borderRadius: 22,
            padding: '24px 28px',
            opacity: EASE_OUT(prog(t, S.sec1 + 0.1, S.sec1 + 0.5)),
            boxShadow: '0 24px 70px rgba(0,0,0,0.45)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 12, height: 12, borderRadius: 4, background: DE.green, boxShadow: `0 0 16px ${DE.green}` }} />
              <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 20, fontWeight: 700, letterSpacing: 3, color: DE.sub }}>
                SECURITY POSTURE
              </div>
            </div>
            <div
              style={{
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: 2,
                color: DE.green,
                border: `1px solid ${DE.green}55`,
                background: `${DE.green}14`,
                borderRadius: 999,
                padding: '6px 16px',
              }}
            >
              LOCKED
            </div>
          </div>
          <SecRow text="Passwords — hashed (plain text कहीं नहीं)" at={S.pw} />
          <div style={{ height: 12 }} />
          <SecRow text="Sessions — HMAC-signed, 12 घंटे" at={S.sess} />
          <div style={{ height: 12 }} />
          <SecRow text="5 गलत पासवर्ड — 15 मिनट lock" at={S.lock} />
          <div style={{ height: 12 }} />
          <SecRow text="हर बदलाव — immutable audit trail" at={S.audit} />
        </div>

        {/* security page screenshot */}
        <div style={{ position: 'absolute', inset: 0, opacity: browserOp }}>
          <BrowserFrame src={SHOTS.security} at={S.sec1 + 0.5} y={796} width={900} label="Security" />
        </div>

        {/* approvals queue sub-stage */}
        <div style={{ position: 'absolute', inset: 0, opacity: apprOp }}>
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 780,
              display: 'flex',
              justifyContent: 'center',
              opacity: EASE_OUT(prog(t, S.queue, S.queue + 0.35)),
            }}
          >
            <div
              style={{
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: 3,
                color: DE.amber,
                background: `${DE.amber}14`,
                border: `1.5px solid ${DE.amber}55`,
                borderRadius: 999,
                padding: '10px 26px',
              }}
            >
              APPROVALS QUEUE
            </div>
          </div>
          <BrowserFrame src={SHOTS.approvals} at={S.queue + 0.2} y={852} width={640} label="Admin Panel · Approvals" />
          <div style={{ position: 'absolute', left: 70, right: 70, top: 1290 }}>
            <CheckRow text="बिना approval — कुछ final नहीं" at={S.noFinal} color={DE.amber} />
          </div>
        </div>
      </div>

      {/* ---------- CLOSE: wordmark + line + follow CTA ---------- */}
      <div style={{ position: 'absolute', inset: 0, opacity: closeVis }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 520, display: 'flex', justifyContent: 'center' }}>
          <Wordmark scale={1.35} />
        </div>

        {/* 9 app tiles — the नक्शा motif */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 748, display: 'flex', justifyContent: 'center', gap: 14 }}>
          {Array.from({ length: 9 }).map((_, i) => {
            const at = S.close1 + 0.6 + i * 0.06;
            const enter = EASE_OUT(prog(t, at, at + 0.3));
            const owner = i === 0;
            return (
              <div
                key={i}
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 12,
                  background: owner ? `${DE.blueHi}1f` : DE.panel,
                  border: `1.5px solid ${owner ? DE.blueHi : DE.line}`,
                  color: owner ? DE.blueHi : DE.sub,
                  fontFamily: 'JetBrains Mono, monospace',
                  fontWeight: 700,
                  fontSize: 20,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: enter,
                  transform: `scale(${0.8 + 0.2 * enter})`,
                }}
              >
                {i + 1}
              </div>
            );
          })}
        </div>

        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 856,
            textAlign: 'center',
            fontFamily: 'Noto Sans Devanagari, sans-serif',
            fontWeight: 700,
            fontSize: 48,
            color: DE.text,
            opacity: EASE_OUT(prog(t, S.close1 + 0.2, S.close1 + 0.7)),
          }}
        >
          9 apps — <span style={{ color: DE.blueHi }}>एक control room</span>
        </div>

        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 950,
            textAlign: 'center',
            fontFamily: 'Noto Sans Devanagari, sans-serif',
            fontWeight: 500,
            fontSize: 30,
            color: DE.sub,
            opacity: EASE_OUT(prog(t, S.close1 + 2.7, S.close1 + 3.2)),
          }}
        >
          जिसकी चाबी owner के पास है
        </div>

        <div
          style={{
            position: 'absolute',
            left: 30,
            right: 30,
            top: 1054,
            textAlign: 'center',
            fontFamily: 'Noto Sans Devanagari, sans-serif',
            fontWeight: 700,
            fontSize: 36,
            color: DE.amber,
            opacity: EASE_OUT(prog(t, S.close2 + 0.35, S.close2 + 0.85)),
          }}
        >
          Follow DE-CPM — अगली reel: पूरा tour
        </div>
      </div>

      {/* loop echo — the owner phone returns for the final ~2s */}
      <div style={{ position: 'absolute', inset: 0, opacity: loopIn }}>
        <Kicker text="Control Room" at={117.7} top={470} />
        <PhoneFrame src={SHOTS.manager} at={117.75} x="center" y={560} height={600} label="Owner app" />
      </div>

      <ProgressDots
        total={5}
        active={t < S.appsIntro ? 0 : t < S.adminTag ? 1 : t < S.sec1 ? 2 : t < S.close1 ? 3 : 4}
      />

      <HindiCaptions lines={VO} y={1560} />
    </AbsoluteFill>
  );
};

export default Decpm9Roles;
