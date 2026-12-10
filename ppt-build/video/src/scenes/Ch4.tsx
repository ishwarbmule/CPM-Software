import React from "react";
import { getBeat } from "../data/access";
import { BeatShot } from "../components/beatShot";
import type { Chapter as TChapter } from "../data/access";

const URL = "cpm.domainexpansion.in/admin";

export const SceneCh4: React.FC<{ chapter: TChapter }> = () => {
  const b = (id: string) => getBeat("ch4", id);
  return (
    <>
      <BeatShot
        chapterId="ch4"
        beatId="4a"
        startFrame={b("4a").startFrame}
        durFrames={b("4a").durFrames}
        kicker="Chapter 02 · Daily Site Operations"
        title="Daily Workbook & Task Broadcast"
        url={URL}
        files={["shots/desktop/daily-workbook.png", "shots/desktop/broadcast-tasks.png"]}
        zoom={[1.02, 1.08]}
        focus={[50, 40]}
        callouts={[
          { title: "Assignments with priority & deadline", desc: "Each day's work goes to the right phone, in the right order.", tone: "brand", at: 0.05 },
          { title: "Mandatory completion photo", desc: "No photo, no closure. The site diary finally retires.", tone: "warn", at: 0.45 },
        ]}
        chips={[{ label: "PROOF REQUIRED", tone: "warn", at: 0.6 }, { label: "WHOLE TEAM OR ONE PERSON", tone: "brand", at: 0.68 }]}
        brackets={[{ x: 10, y: 16, w: 80, h: 60, at: 0.25, shot: 0 }, { x: 10, y: 16, w: 80, h: 60, at: 0.55, shot: 1 }]}
      />
      <BeatShot
        chapterId="ch4"
        beatId="4b"
        startFrame={b("4b").startFrame}
        durFrames={b("4b").durFrames}
        kicker="Chapter 02 · Daily Site Operations"
        title="Labor & Mistri Hazri"
        url={URL}
        file="shots/desktop/labor-attendance.png"
        zoom={[1.02, 1.12]}
        focus={[55, 42]}
        callouts={[
          { title: "Counts the way the site works", desc: "By mistri, by gang, by shift — verified, not guessed.", tone: "brand", at: 0.06 },
          { title: "Corrections stay logged, with reasons", desc: "Nobody silently edits yesterday's hazri.", tone: "warn", at: 0.38 },
          { title: "Wage bill flows to accounts", desc: "No re-typing a single number into the ledger.", tone: "ok", at: 0.66 },
        ]}
        chips={[{ label: "NO RE-TYPING", tone: "ok", at: 0.75 }]}
        brackets={[{ x: 16, y: 20, w: 62, h: 52, at: 0.3 }]}
      />
      <BeatShot
        chapterId="ch4"
        beatId="4c"
        startFrame={b("4c").startFrame}
        durFrames={b("4c").durFrames}
        kicker="Chapter 02 · Daily Site Operations"
        title="Machinery Logbook — and the JCB-04 flag"
        url={URL}
        file="shots/desktop/machinery-logbook.png"
        zoom={[1.03, 1.16]}
        focus={[58, 48]}
        callouts={[
          { title: "Hours run · fuel filled · idle time", desc: "Every machine, every shift, in one register.", tone: "brand", at: 0.06 },
          { title: "Fuel variance flags itself", desc: "JCB-04 burning more diesel per hour than its own history opens a flag on its own.", tone: "bad", at: 0.44 },
          { title: "Theft has nowhere to hide", desc: "Variance is visible the same evening, not at audit.", tone: "ok", at: 0.72 },
        ]}
        chips={[{ label: "FUEL VARIANCE — JCB-04", tone: "warn", at: 0.55 }]}
        brackets={[{ x: 30, y: 34, w: 46, h: 34, color: "#F59E0B", at: 0.48 }]}
      />
      <BeatShot
        chapterId="ch4"
        beatId="4d"
        startFrame={b("4d").startFrame}
        durFrames={b("4d").durFrames}
        kicker="Chapter 02 · Daily Site Operations"
        title="Material Receipt & the Gate Log"
        url={URL}
        files={["shots/desktop/material-requests.png", "shots/desktop/gate-register.png"]}
        zoom={[1.02, 1.08]}
        focus={[50, 40]}
        callouts={[
          { title: "Inward pass · gross / tare / net", desc: "Weighbridge numbers captured with photos, at the gate.", tone: "brand", at: 0.05 },
          { title: "Shortage flagged the same day", desc: "Not discovered in March — flagged before the truck leaves the gate.", tone: "bad", at: 0.4 },
          { title: "What entered the gate entered the ledger", desc: "Receipt, issue and stock stay in lockstep.", tone: "ok", at: 0.68 },
        ]}
        chips={[{ label: "SAME-DAY SHORTAGE FLAG", tone: "bad", at: 0.52 }]}
        brackets={[{ x: 12, y: 20, w: 76, h: 56, at: 0.25, shot: 0 }, { x: 12, y: 20, w: 76, h: 56, at: 0.5, shot: 1 }]}
      />
      <BeatShot
        chapterId="ch4"
        beatId="4e"
        startFrame={b("4e").startFrame}
        durFrames={b("4e").durFrames}
        kicker="Chapter 02 · Daily Site Operations"
        title="Site Petty Cash"
        url={URL}
        file="shots/desktop/site-petty-cash.png"
        zoom={[1.02, 1.12]}
        focus={[52, 44]}
        callouts={[
          { title: "Chai to clamps — categorised", desc: "Every small expense lands in a head, with a photo.", tone: "brand", at: 0.08 },
          { title: "Running total on top", desc: "The site always knows what the box holds.", tone: "ok", at: 0.42 },
        ]}
        chips={[{ label: "REFILL REQUEST → APPROVAL", tone: "warn", at: 0.66 }]}
        brackets={[{ x: 20, y: 14, w: 60, h: 30, at: 0.3 }]}
      />
      <BeatShot
        chapterId="ch4"
        beatId="4f"
        startFrame={b("4f").startFrame}
        durFrames={b("4f").durFrames}
        kicker="Chapter 02 · Daily Site Operations"
        title="The Approvals Queue"
        url={URL}
        file="shots/desktop/approvals-queue.png"
        zoom={[1.02, 1.1]}
        focus={[54, 42]}
        callouts={[
          { title: "Every decision in one place", desc: "Fuel, petty cash, material — one central queue with context and photos.", tone: "brand", at: 0.06 },
          { title: "Approve or reject, with a comment", desc: "The trail is permanent. Nothing waits in a WhatsApp thread.", tone: "ok", at: 0.44 },
        ]}
        chips={[{ label: "APPROVE ✓", tone: "ok", at: 0.58 }, { label: "REJECT ✕", tone: "bad", at: 0.62 }, { label: "TRAIL PERMANENT", tone: "brand", at: 0.7 }]}
        brackets={[{ x: 26, y: 22, w: 52, h: 44, at: 0.3 }]}
      />
    </>
  );
};
