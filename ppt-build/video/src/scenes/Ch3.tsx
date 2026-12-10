import React from "react";
import { getBeat } from "../data/access";
import { BeatShot } from "../components/beatShot";
import type { Chapter as TChapter } from "../data/access";

const ADMIN_URL = "cpm.domainexpansion.in/admin";

export const SceneCh3: React.FC<{ chapter: TChapter }> = () => {
  const b3a = getBeat("ch3", "3a");
  const b3b = getBeat("ch3", "3b");
  const b3c = getBeat("ch3", "3c");
  const b3d = getBeat("ch3", "3d");
  return (
    <>
      <BeatShot
        chapterId="ch3"
        beatId="3a"
        startFrame={b3a.startFrame}
        durFrames={b3a.durFrames}
        kicker="Chapter 01 · Admin Panel"
        title="The owner's control room"
        url={ADMIN_URL}
        file="shots/desktop/admin-Overview.png"
        zoom={[1, 1.07]}
        focus={[50, 40]}
        callouts={[
          { title: "Every project, one screen", desc: "Six live contracts across GST and private books.", tone: "brand", at: 0.08 },
          { title: "Pending decisions surface here", desc: "Approvals, alerts and compliance — nothing hides.", tone: "warn", at: 0.38 },
          { title: "Run the firm, not just a site", desc: "The Overview is the top floor of the whole system.", at: 0.68 },
        ]}
        chips={[{ label: "47 WORKING SECTIONS", tone: "brand", at: 0.5 }]}
        brackets={[{ x: 4, y: 10, w: 92, h: 78, at: 0.2 }]}
      />
      <BeatShot
        chapterId="ch3"
        beatId="3b"
        startFrame={b3b.startFrame}
        durFrames={b3b.durFrames}
        kicker="Chapter 01 · Admin Panel"
        title="Team Accounts — the first wall"
        url={ADMIN_URL}
        file="shots/desktop/admin-TeamAccounts.png"
        zoom={[1.02, 1.14]}
        focus={[58, 42]}
        callouts={[
          { title: "One account · one role · one project scope", desc: "Each login is created for a person, not shared around.", tone: "brand", at: 0.06 },
          { title: "Hashed passwords · lockout on wrong attempts", desc: "No sticky notes with passwords on the site table.", tone: "ok", at: 0.36 },
          { title: "12-hour signed sessions", desc: "Sessions expire on their own; nothing stays open forever.", tone: "ok", at: 0.62 },
        ]}
        chips={[{ label: "ROLE-WALLED", tone: "brand", at: 0.5 }]}
        brackets={[{ x: 18, y: 24, w: 60, h: 46, at: 0.3 }]}
      />
      <BeatShot
        chapterId="ch3"
        beatId="3c"
        startFrame={b3c.startFrame}
        durFrames={b3c.durFrames}
        kicker="Chapter 01 · Admin Panel"
        title="Vendor Access — in, and only in"
        url={ADMIN_URL}
        file="shots/desktop/admin-VendorAccess.png"
        zoom={[1.02, 1.12]}
        focus={[52, 46]}
        callouts={[
          { title: "Grant · Reset · Revoke", desc: "Vendor app logins issued from here, in one click.", tone: "brand", at: 0.06 },
          { title: "Reset when a supervisor changes", desc: "The old phone stops working the same minute.", tone: "warn", at: 0.34 },
          { title: "Strict data isolation", desc: "Vendors see their orders and dispatches — not your rates, margins or other projects.", tone: "bad", at: 0.62 },
        ]}
        brackets={[{ x: 12, y: 22, w: 66, h: 50, at: 0.28 }]}
      />
      <BeatShot
        chapterId="ch3"
        beatId="3d"
        startFrame={b3d.startFrame}
        durFrames={b3d.durFrames}
        kicker="Chapter 01 · Admin Panel"
        title="Firm identity & the audit trail"
        url={ADMIN_URL}
        files={["shots/desktop/admin-FirmDetails.png", "shots/desktop/admin-Security.png"]}
        zoom={[1.02, 1.08]}
        focus={[50, 42]}
        callouts={[
          { title: "Firm Details: GSTIN · PAN · State · Address", desc: "Printed on every tax invoice and every return.", tone: "brand", at: 0.05 },
          { title: "Security Audit Log remembers everything", desc: "Who logged in, what changed, and when. Disputes end here.", tone: "ok", at: 0.45 },
        ]}
        chips={[{ label: "EVERY ACTION LOGGED", tone: "brand", at: 0.7 }, { label: "FIRM-SCOPED", tone: "ok", at: 0.76 }]}
        brackets={[{ x: 8, y: 18, w: 84, h: 62, at: 0.2, shot: 0 }, { x: 8, y: 18, w: 84, h: 62, at: 0.5, shot: 1 }]}
      />
    </>
  );
};
