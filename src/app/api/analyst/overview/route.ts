import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError, requireRoles } from "@/lib/server";

export const dynamic = "force-dynamic";

/**
 * ANALYST CONSOLE DATA
 * Read-only monetary analysis for the firm's analyst (login: /login/analyst).
 * Supports single-project, multi-project or firm-wide aggregation. The analyst
 * can see money but cannot mutate anything, and never sees other firms' data.
 */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("ANALYST");

    // Scope: ?projects=id1,id2,...  |  ?projects=all (default)
    const raw = req.nextUrl.searchParams.get("projects")?.trim();
    const allProjects = await db.project.findMany({
      where: { firmId: auth.firm.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true, name: true, code: true, status: true, category: true,
        clientName: true, contractValue: true, startDate: true, endDate: true,
      },
    });

    let selected = allProjects;
    if (raw && raw !== "all") {
      const ids = raw.split(",").map((s) => s.trim()).filter(Boolean);
      selected = allProjects.filter((p) => ids.includes(p.id));
    }
    const ids = selected.map((p) => p.id);

    // Empty firm / empty selection -> empty payload, charts render zero-state.
    if (ids.length === 0) {
      return NextResponse.json({
        firm: auth.firm,
        projects: allProjects,
        selectedIds: [],
        perProject: [],
        totals: emptyTotals(),
        monthly: [],
        expenseByCategory: [],
        incomeByCategory: [],
      });
    }

    const [invoices, vendorInvoices, pos, ledger, petty] = await Promise.all([
      db.clientInvoice.groupBy({
        by: ["projectId"],
        where: { firmId: auth.firm.id, projectId: { in: ids } },
        _sum: { totalAmount: true, amountReceived: true, baseAmount: true, gstAmount: true, tdsAmount: true, retentionAmount: true },
        _count: true,
      }),
      db.vendorInvoice.groupBy({
        by: ["projectId"],
        where: { firmId: auth.firm.id, projectId: { in: ids } },
        _sum: { totalAmount: true, paidAmount: true, baseAmount: true, gstAmount: true },
        _count: true,
      }),
      db.purchaseOrder.groupBy({
        by: ["projectId"],
        where: { firmId: auth.firm.id, projectId: { in: ids }, status: { notIn: ["DRAFT", "REJECTED"] } },
        _sum: { totalAmount: true },
        _count: true,
      }),
      db.ledgerEntry.groupBy({
        by: ["projectId", "type", "category"],
        where: { firmId: auth.firm.id, projectId: { in: ids } },
        _sum: { amount: true },
      }),
      db.pettyCashEntry.groupBy({
        by: ["projectId"],
        where: { firmId: auth.firm.id, projectId: { in: ids }, type: "SPEND" },
        _sum: { amount: true },
      }),
    ]);

    type SumRow = { projectId: string; _sum: Record<string, number | null>; _count?: number };
    const mapOf = <T extends SumRow>(rows: T[]) => new Map(rows.map((r) => [r.projectId, r]));
    const invMap = mapOf(invoices);
    const vInvMap = mapOf(vendorInvoices);
    const poMap = mapOf(pos);
    const pettyMap = mapOf(petty);

    // Ledger split per project: income vs expense + categories.
    const ledgerByProject = new Map<string, { income: number; expense: number }>();
    const expenseCat = new Map<string, number>();
    const incomeCat = new Map<string, number>();
    for (const row of ledger) {
      const amount = row._sum.amount ?? 0;
      const pid = row.projectId as string;
      const acc = ledgerByProject.get(pid) ?? { income: 0, expense: 0 };
      if (row.type === "INCOME") {
        acc.income += amount;
        incomeCat.set(row.category, (incomeCat.get(row.category) ?? 0) + amount);
      } else {
        acc.expense += amount;
        expenseCat.set(row.category, (expenseCat.get(row.category) ?? 0) + amount);
      }
      ledgerByProject.set(pid, acc);
    }

    const perProject = selected.map((p) => {
      const inv = invMap.get(p.id);
      const vInv = vInvMap.get(p.id);
      const po = poMap.get(p.id);
      const led = ledgerByProject.get(p.id) ?? { income: 0, expense: 0 };
      const billed = inv?._sum.totalAmount ?? 0;
      const received = inv?._sum.amountReceived ?? 0;
      const vendorBilled = vInv?._sum.totalAmount ?? 0;
      const vendorPaid = vInv?._sum.paidAmount ?? 0;
      const poCommitted = po?._sum.totalAmount ?? 0;
      return {
        id: p.id,
        name: p.name,
        code: p.code,
        status: p.status,
        clientName: p.clientName,
        contractValue: p.contractValue,
        billed,
        received,
        outstanding: Math.max(0, billed - received),
        vendorBilled,
        vendorPaid,
        vendorOutstanding: Math.max(0, vendorBilled - vendorPaid),
        poCommitted,
        ledgerIncome: led.income,
        ledgerExpense: led.expense,
        netPosition: led.income - led.expense,
        pettySpend: pettyMap.get(p.id)?._sum.amount ?? 0,
        invoiceCount: inv?._count ?? 0,
        vendorInvoiceCount: vInv?._count ?? 0,
        poCount: po?._count ?? 0,
      };
    });

    const totals = perProject.reduce(
      (acc, p) => ({
        contractValue: acc.contractValue + p.contractValue,
        billed: acc.billed + p.billed,
        received: acc.received + p.received,
        outstanding: acc.outstanding + p.outstanding,
        vendorBilled: acc.vendorBilled + p.vendorBilled,
        vendorPaid: acc.vendorPaid + p.vendorPaid,
        vendorOutstanding: acc.vendorOutstanding + p.vendorOutstanding,
        poCommitted: acc.poCommitted + p.poCommitted,
        ledgerIncome: acc.ledgerIncome + p.ledgerIncome,
        ledgerExpense: acc.ledgerExpense + p.ledgerExpense,
        netPosition: acc.netPosition + p.netPosition,
        pettySpend: acc.pettySpend + p.pettySpend,
      }),
      emptyTotals(),
    );

    // Monthly trend (last 12 months) for the selected scope.
    const since = new Date();
    since.setMonth(since.getMonth() - 11);
    since.setDate(1);
    since.setHours(0, 0, 0, 0);
    const trendRows = await db.ledgerEntry.findMany({
      where: { firmId: auth.firm.id, projectId: { in: ids }, date: { gte: since } },
      select: { date: true, type: true, amount: true },
    });
    const monthlyMap = new Map<string, { month: string; income: number; expense: number }>();
    for (const r of trendRows) {
      const d = new Date(r.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      const acc = monthlyMap.get(key) ?? { month: label, income: 0, expense: 0 };
      if (r.type === "INCOME") acc.income += r.amount;
      else acc.expense += r.amount;
      monthlyMap.set(key, acc);
    }
    const monthly = [...monthlyMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);

    const toList = (m: Map<string, number>) =>
      [...m.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);

    return NextResponse.json({
      firm: auth.firm,
      projects: allProjects,
      selectedIds: ids,
      perProject,
      totals,
      monthly,
      expenseByCategory: toList(expenseCat).slice(0, 10),
      incomeByCategory: toList(incomeCat).slice(0, 10),
    });
  } catch (e) {
    return handleError(e);
  }
}

function emptyTotals() {
  return {
    contractValue: 0, billed: 0, received: 0, outstanding: 0,
    vendorBilled: 0, vendorPaid: 0, vendorOutstanding: 0, poCommitted: 0,
    ledgerIncome: 0, ledgerExpense: 0, netPosition: 0, pettySpend: 0,
  };
}
