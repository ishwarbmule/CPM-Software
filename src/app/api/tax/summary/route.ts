import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError, requireRoles } from "@/lib/server";

export const dynamic = "force-dynamic";

const round2 = (n: number) => Math.round(n * 100) / 100;

type TaxObligation = { label: string; dueDate: string; category: string };

/** Upcoming statutory due dates within the next 90 days (today inclusive), sorted, max 12. Non-GST firms also get ITR filing dates. */
function buildComplianceCalendar(taxType: "GST" | "NON_GST"): TaxObligation[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const horizon = new Date(today);
  horizon.setDate(horizon.getDate() + 90);
  const inWindow = (d: Date) => d >= today && d <= horizon;

  const items: TaxObligation[] = [];

  // Monthly obligations - scan enough months ahead to cover the 90-day window.
  for (let m = 0; m <= 3; m++) {
    const tds = new Date(today.getFullYear(), today.getMonth() + m, 7);
    if (inWindow(tds)) items.push({ label: "TDS deposit (Challan ITNS-281)", dueDate: tds.toISOString(), category: "TDS" });
    const pfEsi = new Date(today.getFullYear(), today.getMonth() + m, 15);
    if (inWindow(pfEsi)) items.push({ label: "PF & ESI payment", dueDate: pfEsi.toISOString(), category: "PF_ESI" });
    if (taxType === "GST") {
      const gstr1 = new Date(today.getFullYear(), today.getMonth() + m, 11);
      if (inWindow(gstr1)) items.push({ label: "GSTR-1 filing", dueDate: gstr1.toISOString(), category: "GST" });
      const gstr3b = new Date(today.getFullYear(), today.getMonth() + m, 20);
      if (inWindow(gstr3b)) items.push({ label: "GSTR-3B filing", dueDate: gstr3b.toISOString(), category: "GST" });
    }
  }

  // Quarterly advance tax instalments: Jun 15 / Sep 15 / Dec 15 / Mar 15.
  for (const yearOffset of [0, 1]) {
    for (const month of [2, 5, 8, 11]) {
      const d = new Date(today.getFullYear() + yearOffset, month, 15);
      if (inWindow(d)) items.push({ label: "Advance tax instalment", dueDate: d.toISOString(), category: "ADVANCE_TAX" });
    }
  }

  // Income-tax return filing dates (non-GST firms): Jul 31 without audit, Oct 31 with audit.
  if (taxType === "NON_GST") {
    for (const yearOffset of [0, 1]) {
      const itrNonAudit = new Date(today.getFullYear() + yearOffset, 6, 31);
      if (inWindow(itrNonAudit)) items.push({ label: "ITR filing (non-audit cases)", dueDate: itrNonAudit.toISOString(), category: "ITR" });
      const itrAudit = new Date(today.getFullYear() + yearOffset, 9, 31);
      if (inWindow(itrAudit)) items.push({ label: "ITR filing (audit cases)", dueDate: itrAudit.toISOString(), category: "ITR" });
    }
  }

  return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 12);
}

/** Firm-scoped tax cockpit: TDS receivable/payable, GST position (GST firms only), compliance calendar. Optional ?projectId= narrows TDS items to one project. */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "AUDITOR");
    const firmId = auth.firm.id;
    const projectId = new URL(req.url).searchParams.get("projectId");

    const [invoices, bills, projects] = await Promise.all([
      db.clientInvoice.findMany({
        where: { firmId, ...(projectId ? { projectId } : {}) },
        orderBy: { invoiceDate: "desc" },
      }),
      db.subcontractorBill.findMany({
        where: { firmId, status: { in: ["APPROVED", "PAID"] }, ...(projectId ? { projectId } : {}) },
        orderBy: { createdAt: "desc" },
      }),
      db.project.findMany({ where: { firmId }, select: { id: true, name: true } }),
    ]);
    const projectNameMap = new Map(projects.map((p) => [p.id, p.name]));

    const tdsReceivable = {
      total: round2(invoices.reduce((a, i) => a + i.tdsAmount, 0)),
      items: invoices
        .filter((i) => i.tdsAmount > 0)
        .slice(0, 50)
        .map((i) => ({
          invoiceNo: i.invoiceNo,
          projectName: projectNameMap.get(i.projectId) ?? null,
          tdsAmount: i.tdsAmount,
          invoiceDate: i.invoiceDate,
          status: i.status,
        })),
    };

    const subcontractorIds = [...new Set(bills.map((b) => b.subcontractorId))];
    const subcontractors = await db.subcontractor.findMany({
      where: { firmId, id: { in: subcontractorIds } },
      select: { id: true, name: true },
    });
    const subcontractorNameMap = new Map(subcontractors.map((s) => [s.id, s.name]));
    const tdsPayable = {
      total: round2(bills.reduce((a, b) => a + b.tdsAmount, 0)),
      items: bills.map((b) => ({
        month: b.month,
        subcontractorName: subcontractorNameMap.get(b.subcontractorId) ?? null,
        tdsAmount: b.tdsAmount,
        netPayable: b.netPayable,
        status: b.status,
      })),
    };

    // GST vocabulary rule: the gst block is omitted entirely for NON_GST firms.
    let gst: { outputTax: number; inputTax: number; netPayable: number; recentItems: { invoiceNo: string; projectName: string | null; baseAmount: number; gstAmount: number }[] } | undefined;
    if (auth.firm.taxType === "GST") {
      const vendorWhere = { firmId, ...(projectId ? { projectId } : {}) };
      const vendorInvoices = await db.vendorInvoice.findMany({ where: vendorWhere, select: { gstAmount: true } });
      const outputTax = round2(invoices.reduce((a, i) => a + i.gstAmount, 0));
      const inputTax = round2(vendorInvoices.reduce((a, v) => a + v.gstAmount, 0));
      gst = {
        outputTax,
        inputTax,
        netPayable: round2(outputTax - inputTax),
        recentItems: invoices.slice(0, 10).map((i) => ({
          invoiceNo: i.invoiceNo,
          projectName: projectNameMap.get(i.projectId) ?? null,
          baseAmount: i.baseAmount,
          gstAmount: i.gstAmount,
        })),
      };
    }

    return NextResponse.json({
      taxType: auth.firm.taxType,
      tdsReceivable,
      tdsPayable,
      ...(gst ? { gst } : {}),
      calendar: buildComplianceCalendar(auth.firm.taxType),
    });
  } catch (e) {
    return handleError(e);
  }
}
