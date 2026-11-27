import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError, requireRoles, visibleProjectIds } from "@/lib/server";

export const dynamic = "force-dynamic";

/** Project P&L from ledger entries. GST firm: revenue shown ex-GST with tax lines; Non-GST: gross. Optional ?projectId= narrows to one project. */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "AUDITOR");
    const projectId = new URL(req.url).searchParams.get("projectId");
    const scope = await visibleProjectIds(auth);
    const where = {
      firmId: auth.firm.id,
      ...(scope === "ALL" ? {} : { id: { in: scope } }),
      ...(projectId ? { id: projectId } : {}),
    };

    const [projects, ledger, invoices] = await Promise.all([
      db.project.findMany({ where, orderBy: { createdAt: "desc" } }),
      db.ledgerEntry.findMany({ where: { firmId: auth.firm.id }, orderBy: { date: "desc" }, take: 400 }),
      db.clientInvoice.findMany({ where: { firmId: auth.firm.id } }),
    ]);

    const rows = projects.map((p) => {
      const entries = ledger.filter((l) => l.projectId === p.id);
      const outflow = entries.filter((e) => e.type === "OUTFLOW").reduce((a, e) => a + e.amount, 0);
      const inflow = entries.filter((e) => e.type === "INFLOW").reduce((a, e) => a + e.amount, 0);
      const byCategory = entries
        .filter((e) => e.type === "OUTFLOW")
        .reduce<Record<string, number>>((acc, e) => {
          acc[e.category] = (acc[e.category] ?? 0) + e.amount;
          return acc;
        }, {});
      const billed = invoices
        .filter((i) => i.projectId === p.id)
        .reduce((a, i) => a + (auth.firm.taxType === "GST" ? i.baseAmount : i.totalAmount), 0);
      const gstCollected = invoices.filter((i) => i.projectId === p.id).reduce((a, i) => a + i.gstAmount, 0);

      return {
        projectId: p.id,
        name: p.name,
        code: p.code,
        contractValue: p.contractValue,
        status: p.status,
        revenue: auth.firm.taxType === "GST" ? billed : inflow,
        revenueMode: auth.firm.taxType === "GST" ? "BILLED_EX_GST" : "RECEIVED_GROSS",
        expenses: outflow,
        gstCollected: auth.firm.taxType === "GST" ? gstCollected : null,
        profit: (auth.firm.taxType === "GST" ? billed : inflow) - outflow,
        costBreakdown: byCategory,
      };
    });

    const totals = rows.reduce(
      (acc, r) => ({
        revenue: acc.revenue + r.revenue,
        expenses: acc.expenses + r.expenses,
        profit: acc.profit + r.profit,
        gstCollected: acc.gstCollected + (r.gstCollected ?? 0),
      }),
      { revenue: 0, expenses: 0, profit: 0, gstCollected: 0 }
    );

    return NextResponse.json({
      taxType: auth.firm.taxType,
      projects: rows,
      totals,
    });
  } catch (e) {
    return handleError(e);
  }
}
