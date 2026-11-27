import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError, requireRoles } from "@/lib/server";

export const dynamic = "force-dynamic";

/** Receivables aging: who owes us money (PRD p6-5). Supports ?projectId=<optional> for project-scoped views. */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "AUDITOR");
    const projectId = new URL(req.url).searchParams.get("projectId");
    const invoices = await db.clientInvoice.findMany({
      where: { firmId: auth.firm.id, ...(projectId ? { projectId } : {}) },
      orderBy: { dueDate: "asc" },
      include: { project: { select: { name: true, clientName: true } } },
    });

    const now = Date.now();
    const buckets = { current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90plus: 0 };
    const rows = invoices.map((i) => {
      const outstanding = i.totalAmount - i.amountReceived;
      const daysOverdue = i.dueDate && outstanding > 0 ? Math.floor((now - i.dueDate.getTime()) / 86400000) : 0;
      if (outstanding > 0) {
        if (daysOverdue <= 0) buckets.current += outstanding;
        else if (daysOverdue <= 30) buckets.d1_30 += outstanding;
        else if (daysOverdue <= 60) buckets.d31_60 += outstanding;
        else if (daysOverdue <= 90) buckets.d61_90 += outstanding;
        else buckets.d90plus += outstanding;
      }
      return {
        id: i.id,
        invoiceNo: i.invoiceNo,
        project: i.project.name,
        client: i.project.clientName,
        invoiceDate: i.invoiceDate,
        dueDate: i.dueDate,
        total: i.totalAmount,
        received: i.amountReceived,
        outstanding,
        tds: i.tdsAmount,
        retention: i.retentionAmount,
        daysOverdue: Math.max(0, daysOverdue),
        status: outstanding <= 0 ? "PAID" : daysOverdue > 0 ? "OVERDUE" : i.status,
      };
    });

    return NextResponse.json({
      invoices: rows,
      aging: buckets,
      totalOutstanding: rows.reduce((a, r) => a + r.outstanding, 0),
    });
  } catch (e) {
    return handleError(e);
  }
}
