import React from "react";
import { getBeat } from "../data/access";
import { BeatShot } from "../components/beatShot";
import type { Chapter as TChapter } from "../data/access";

const URL = "cpm.domainexpansion.in/admin";

export const SceneCh6: React.FC<{ chapter: TChapter }> = () => {
  const b = (id: string) => getBeat("ch6", id);
  return (
    <>
      <BeatShot
        chapterId="ch6"
        beatId="6a"
        startFrame={b("6a").startFrame}
        durFrames={b("6a").durFrames}
        kicker="Chapter 04 · Billing & Vasuli"
        title="RA Bills & Invoices — GST Format"
        url={URL}
        files={["shots/desktop/client-invoices.png", "shots/desktop/receivables-aging.png"]}
        zoom={[1.02, 1.08]}
        focus={[50, 40]}
        callouts={[
          { title: "Proper GST format, retention held", desc: "Retention money tracked per contract, automatically.", tone: "brand", at: 0.03 },
          { title: "Who owes what, since when", desc: "Receivables Aging turns follow-ups into facts.", tone: "warn", at: 0.34 },
          { title: "Govt File Movement Tracker", desc: "The bill's journey through the client's departments — visible.", tone: "ok", at: 0.62 },
        ]}
        chips={[{ label: "RETENTION PER CONTRACT", tone: "brand", at: 0.2 }, { label: "RECEIPTS + TDS CERTS", tone: "ok", at: 0.28 }]}
        brackets={[{ x: 12, y: 18, w: 76, h: 58, at: 0.16, shot: 0 }, { x: 12, y: 18, w: 76, h: 58, at: 0.42, shot: 1 }]}
      />
      <BeatShot
        chapterId="ch6"
        beatId="6b"
        startFrame={b("6b").startFrame}
        durFrames={b("6b").durFrames}
        kicker="Chapter 04 · Finance"
        title="Project-wise P&L (ex-GST)"
        url={URL}
        file="shots/desktop/pnl.png"
        zoom={[1.02, 1.12]}
        focus={[54, 44]}
        callouts={[
          { title: "Every rupee, in its head", desc: "Material · Labor · Machinery · Subcontractor · Fuel · Petty Cash.", tone: "brand", at: 0.06 },
          { title: "WIP, advances & EMD accounted", desc: "Not buried in sundry balances — tracked properly.", tone: "warn", at: 0.38 },
          { title: "Which site bleeds, at a glance", desc: "Profitable or leaking — one look, per project.", tone: "bad", at: 0.64 },
        ]}
        chips={[{ label: "EX-GST VIEW", tone: "brand", at: 0.5 }]}
        brackets={[{ x: 18, y: 20, w: 64, h: 56, at: 0.28 }]}
      />
      <BeatShot
        chapterId="ch6"
        beatId="6c"
        startFrame={b("6c").startFrame}
        durFrames={b("6c").durFrames}
        kicker="Chapter 04 · Compliance & Cash"
        title="GST, bank & payroll — same source"
        url={URL}
        files={["shots/desktop/gst-filing.png", "shots/desktop/bank-cash.png", "shots/desktop/payroll.png"]}
        zoom={[1.02, 1.08]}
        focus={[50, 40]}
        callouts={[
          { title: "GSTR-1 · 3B · 9, prepared", desc: "Built from the same entries your site made — no re-entry.", tone: "brand", at: 0.04 },
          { title: "Bank & cash reconciled", desc: "ITC, TDS and tax calendar follow the same truth.", tone: "ok", at: 0.36 },
          { title: "Payroll from approved hazri", desc: "Staff salaries run off verified attendance.", tone: "ok", at: 0.62 },
        ]}
        chips={[{ label: "GSTR-1", tone: "brand", at: 0.16 }, { label: "GSTR-3B", tone: "brand", at: 0.2 }, { label: "GSTR-9", tone: "brand", at: 0.24 }, { label: "ITC REGISTER", tone: "ok", at: 0.28 }, { label: "TDS REGISTER", tone: "ok", at: 0.32 }]}
      />
      <BeatShot
        chapterId="ch6"
        beatId="6d"
        startFrame={b("6d").startFrame}
        durFrames={b("6d").durFrames}
        kicker="Chapter 04 · Owner on the move"
        title="Executive MIS & Export Center"
        url={URL}
        file="shots/desktop/reports-mis.png"
        zoom={[1.02, 1.1]}
        focus={[50, 42]}
        callouts={[
          { title: "Filter by project · period · vendor", desc: "The numbers the board asks for, ready before the meeting.", tone: "brand", at: 0.08 },
          { title: "Board meeting in an hour?", desc: "The deck builds itself — exports match the ledgers exactly.", tone: "ok", at: 0.5 },
        ]}
        chips={[{ label: "EXCEL", tone: "brand", at: 0.6 }, { label: "PDF", tone: "ok", at: 0.64 }, { label: "PPT", tone: "warn", at: 0.68 }]}
        brackets={[{ x: 14, y: 16, w: 72, h: 60, at: 0.24 }]}
      />
    </>
  );
};
