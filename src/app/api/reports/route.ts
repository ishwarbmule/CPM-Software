import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { err, handleError, requireRoles, visibleProjectIds } from "@/lib/server";

export const dynamic = "force-dynamic";

const DAY = 86400000;

type ReportRow = Record<string, string | number | null>;
type ReportTotals = Record<string, number>;
type ReportResult = { rows: ReportRow[]; totals: ReportTotals };

/** Scope carried into every builder. Queries are ALWAYS firm-scoped; projectId narrows further. */
type Ctx = { firmId: string; projectId: string | null; scope: string[] | "ALL" };

type ExpenseBucket = "Material" | "Labor" | "Machinery" | "Overhead" | "Other";

const REPORTS: Record<string, { label: string; managerAllowed: boolean }> = {
  cost_sheet: { label: "Cost Sheet", managerAllowed: false },
  budget_vs_actual: { label: "Budget vs Actual", managerAllowed: false },
  vendor_spend: { label: "Vendor Spend", managerAllowed: false },
  labor_cost: { label: "Labor Cost", managerAllowed: false },
  receivables_aging: { label: "Receivables Aging", managerAllowed: false },
  payables_aging: { label: "Payables Aging", managerAllowed: false },
  attendance_summary: { label: "Attendance Summary", managerAllowed: true },
  petty_cash: { label: "Petty Cash", managerAllowed: true },
  gate_pass_register: { label: "Gate Pass Register", managerAllowed: false },
  subcontractor_ledger: { label: "Subcontractor Ledger", managerAllowed: false },
  scrap_income: { label: "Scrap Income", managerAllowed: false },
  fuel_analysis: { label: "Fuel Analysis", managerAllowed: true },
  project_progress: { label: "Project Progress", managerAllowed: true },
  approval_pending: { label: "Pending Approvals", managerAllowed: false },
};

/** Where for the Project table itself. */
function pw(ctx: Ctx) {
  return ctx.projectId
    ? { firmId: ctx.firmId, id: ctx.projectId }
    : ctx.scope === "ALL"
      ? { firmId: ctx.firmId }
      : { firmId: ctx.firmId, id: { in: ctx.scope } };
}

/** Where for data tables that carry a projectId. */
function dw(ctx: Ctx) {
  return ctx.projectId
    ? { firmId: ctx.firmId, projectId: ctx.projectId }
    : ctx.scope === "ALL"
      ? { firmId: ctx.firmId }
      : { firmId: ctx.firmId, projectId: { in: ctx.scope } };
}

function r1(n: number) {
  return Math.round(n * 10) / 10;
}
function r2(n: number) {
  return Math.round(n * 100) / 100;
}
function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function isExpenseType(type: string) {
  return type === "OUTFLOW" || type === "EXPENSE";
}
/** Ledger accountHead -> cost sheet column (case-insensitive, matches "Labour"/"Wages" spellings too). */
function expenseBucket(accountHead: string): ExpenseBucket {
  const h = accountHead.toLowerCase();
  if (h.includes("material")) return "Material";
  if (h.includes("labor") || h.includes("labour") || h.includes("wage")) return "Labor";
  if (h.includes("machinery") || h.includes("machine") || h.includes("fuel")) return "Machinery";
  if (h.includes("petty") || h.includes("site") || h.includes("office")) return "Overhead";
  return "Other";
}
function isLaborHead(category: string, accountHead: string) {
  return category === "LABOR" || /labor|labour|wage/i.test(accountHead);
}
/** Aging bucket label from days past due (not-yet-due falls into "0-30"). */
function agingBucket(base: Date | null): string {
  if (!base) return "0-30";
  const days = Math.floor((Date.now() - base.getTime()) / DAY);
  if (days <= 30) return "0-30";
  if (days <= 60) return "31-60";
  if (days <= 90) return "61-90";
  return "90+";
}
/** Vendor payments are logged with narration "Payment to <vendor> against invoice <no>" (see approvals flow). */
function vendorFromNarration(narration: string | null): string {
  const text = (narration ?? "").trim();
  if (!text) return "Unattributed";
  const m = /^payment to\s+(.+?)(?:\s+against invoice.*)?$/i.exec(text);
  const name = m?.[1]?.trim();
  return name ? name : text;
}
function sumColumns(rows: ReportRow[], columns: string[]): ReportTotals {
  const out: ReportTotals = {};
  for (const col of columns) {
    out[col] = r2(rows.reduce((a, row) => a + (typeof row[col] === "number" ? (row[col] as number) : 0), 0));
  }
  return out;
}

/** GET /api/reports?type=<TYPE>&projectId=<optional> — CSV-ready tabular reports, firm-scoped. */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "AUDITOR", "MANAGER");
    const url = new URL(req.url);
    const type = (url.searchParams.get("type") ?? "").trim();
    const meta = REPORTS[type];
    if (!meta) {
      return err("INVALID_TYPE", `Unknown report type "${type}". Valid types: ${Object.keys(REPORTS).join(", ")}`, 400);
    }
    if (auth.user.role === "MANAGER" && !meta.managerAllowed) {
      return err("FORBIDDEN", "Managers may only run attendance summary, project progress, fuel analysis and petty cash reports", 403);
    }

    const scope = await visibleProjectIds(auth);
    const projectIdParam = url.searchParams.get("projectId");
    let projectId: string | null = null;
    if (projectIdParam) {
      const project = await db.project.findFirst({
        where: { id: projectIdParam, firmId: auth.firm.id },
        select: { id: true },
      });
      if (!project || (scope !== "ALL" && !scope.includes(projectIdParam))) {
        return err("FORBIDDEN", "Project not found in your firm", 403);
      }
      projectId = projectIdParam;
    }

    const ctx: Ctx = { firmId: auth.firm.id, projectId, scope };
    const result = await buildReport(type, ctx);
    return NextResponse.json({
      type,
      label: meta.label,
      generatedAt: new Date().toISOString(),
      rows: result.rows,
      totals: result.totals,
    });
  } catch (e) {
    return handleError(e);
  }
}

async function buildReport(type: string, ctx: Ctx): Promise<ReportResult> {
  switch (type) {
    case "cost_sheet":
      return costSheet(ctx);
    case "budget_vs_actual":
      return budgetVsActual(ctx);
    case "vendor_spend":
      return vendorSpend(ctx);
    case "labor_cost":
      return laborCost(ctx);
    case "receivables_aging":
      return receivablesAging(ctx);
    case "payables_aging":
      return payablesAging(ctx);
    case "attendance_summary":
      return attendanceSummary(ctx);
    case "petty_cash":
      return pettyCash(ctx);
    case "gate_pass_register":
      return gatePassRegister(ctx);
    case "subcontractor_ledger":
      return subcontractorLedger(ctx);
    case "scrap_income":
      return scrapIncome(ctx);
    case "fuel_analysis":
      return fuelAnalysis(ctx);
    case "project_progress":
      return projectProgress(ctx);
    case "approval_pending":
      return approvalPending(ctx);
    default:
      return { rows: [], totals: {} };
  }
}

/** Cost Sheet: per project revenue vs expenses grouped by account-head buckets. */
async function costSheet(ctx: Ctx): Promise<ReportResult> {
  const [projects, invoiceGroups, entries] = await Promise.all([
    db.project.findMany({ where: pw(ctx), orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.clientInvoice.groupBy({ by: ["projectId"], where: dw(ctx), _sum: { totalAmount: true } }),
    db.ledgerEntry.findMany({
      where: dw(ctx),
      select: { projectId: true, type: true, accountHead: true, amount: true },
    }),
  ]);

  const revenueBy = new Map<string, number>();
  for (const g of invoiceGroups) if (g.projectId) revenueBy.set(g.projectId, g._sum.totalAmount ?? 0);

  const buckets = new Map<string, Record<ExpenseBucket, number>>();
  const emptyBucket = (): Record<ExpenseBucket, number> => ({ Material: 0, Labor: 0, Machinery: 0, Overhead: 0, Other: 0 });
  const unallocated = emptyBucket();
  let hasUnallocated = false;
  for (const e of entries) {
    if (!isExpenseType(e.type)) continue;
    if (e.projectId) {
      const b = buckets.get(e.projectId) ?? emptyBucket();
      b[expenseBucket(e.accountHead)] += e.amount;
      buckets.set(e.projectId, b);
    } else if (!ctx.projectId) {
      unallocated[expenseBucket(e.accountHead)] += e.amount;
      hasUnallocated = true;
    }
  }

  const rows: ReportRow[] = projects.map((p) => {
    const b = buckets.get(p.id) ?? emptyBucket();
    const revenue = revenueBy.get(p.id) ?? 0;
    const totalExpenses = b.Material + b.Labor + b.Machinery + b.Overhead + b.Other;
    return {
      Project: p.name,
      Revenue: r2(revenue),
      Material: r2(b.Material),
      Labor: r2(b.Labor),
      Machinery: r2(b.Machinery),
      Overhead: r2(b.Overhead),
      Other: r2(b.Other),
      "Total Expenses": r2(totalExpenses),
      Profit: r2(revenue - totalExpenses),
    };
  });
  if (hasUnallocated) {
    const totalExpenses = unallocated.Material + unallocated.Labor + unallocated.Machinery + unallocated.Overhead + unallocated.Other;
    rows.push({
      Project: "Unallocated / Head Office",
      Revenue: 0,
      Material: r2(unallocated.Material),
      Labor: r2(unallocated.Labor),
      Machinery: r2(unallocated.Machinery),
      Overhead: r2(unallocated.Overhead),
      Other: r2(unallocated.Other),
      "Total Expenses": r2(totalExpenses),
      Profit: r2(-totalExpenses),
    });
  }
  return {
    rows,
    totals: sumColumns(rows, ["Revenue", "Material", "Labor", "Machinery", "Overhead", "Other", "Total Expenses", "Profit"]),
  };
}

/** Budget vs Actual: BOQ estimated vs executed, grouped by BOQ category. */
async function budgetVsActual(ctx: Ctx): Promise<ReportResult> {
  const items = await db.boqItem.findMany({
    where: dw(ctx),
    select: { category: true, amount: true, rate: true, executedQty: true },
  });
  const groups = new Map<string, { estimated: number; executed: number }>();
  for (const it of items) {
    const key = it.category?.trim() || "Uncategorized";
    const g = groups.get(key) ?? { estimated: 0, executed: 0 };
    g.estimated += it.amount;
    g.executed += it.executedQty * it.rate;
    groups.set(key, g);
  }
  const rows: ReportRow[] = [...groups.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([category, g]) => ({
      Category: category,
      "Estimated Amount": r2(g.estimated),
      "Executed Amount": r2(g.executed),
      Variance: r2(g.estimated - g.executed),
      "Utilization %": g.estimated > 0 ? r1((g.executed / g.estimated) * 100) : null,
    }));
  const estimated = rows.reduce((a, row) => a + (typeof row["Estimated Amount"] === "number" ? (row["Estimated Amount"] as number) : 0), 0);
  const executed = rows.reduce((a, row) => a + (typeof row["Executed Amount"] === "number" ? (row["Executed Amount"] as number) : 0), 0);
  return {
    rows,
    totals: {
      "Estimated Amount": r2(estimated),
      "Executed Amount": r2(executed),
      Variance: r2(estimated - executed),
      "Utilization %": estimated > 0 ? r1((executed / estimated) * 100) : 0,
    },
  };
}

/** Vendor Spend: ledger vendor payments + unpaid vendor invoices, grouped by vendor name. */
async function vendorSpend(ctx: Ctx): Promise<ReportResult> {
  const [payments, invoices] = await Promise.all([
    db.ledgerEntry.findMany({
      where: { ...dw(ctx), category: "VENDOR_PAYMENT" },
      select: { narration: true, amount: true },
    }),
    db.vendorInvoice.findMany({
      where: dw(ctx),
      select: { vendorName: true, totalAmount: true, paidAmount: true, status: true },
    }),
  ]);

  const paymentsBy = new Map<string, number>();
  for (const p of payments) {
    const vendor = vendorFromNarration(p.narration);
    paymentsBy.set(vendor, (paymentsBy.get(vendor) ?? 0) + p.amount);
  }
  const outstandingBy = new Map<string, number>();
  for (const inv of invoices) {
    if (inv.status === "PAID") continue;
    const outstanding = Math.max(0, inv.totalAmount - inv.paidAmount);
    outstandingBy.set(inv.vendorName, (outstandingBy.get(inv.vendorName) ?? 0) + outstanding);
  }

  const vendors = [...new Set([...paymentsBy.keys(), ...outstandingBy.keys()])].sort((a, b) => a.localeCompare(b));
  const rows: ReportRow[] = vendors.map((vendor) => {
    const paid = r2(paymentsBy.get(vendor) ?? 0);
    const outstanding = r2(outstandingBy.get(vendor) ?? 0);
    return { Vendor: vendor, Payments: paid, Outstanding: outstanding, Total: r2(paid + outstanding) };
  });
  return { rows, totals: sumColumns(rows, ["Payments", "Outstanding", "Total"]) };
}

/** Labor Cost: labor-flagged ledger entries grouped by project + month. */
async function laborCost(ctx: Ctx): Promise<ReportResult> {
  const entries = await db.ledgerEntry.findMany({
    where: dw(ctx),
    select: {
      projectId: true,
      date: true,
      type: true,
      category: true,
      accountHead: true,
      amount: true,
      project: { select: { name: true } },
    },
  });
  const groups = new Map<string, { project: string; month: string; amount: number }>();
  for (const e of entries) {
    if (!isExpenseType(e.type) || !isLaborHead(e.category, e.accountHead)) continue;
    const project = e.project?.name ?? "Unallocated / Head Office";
    const month = monthKey(e.date);
    const key = `${project}|${month}`;
    const g = groups.get(key) ?? { project, month, amount: 0 };
    g.amount += e.amount;
    groups.set(key, g);
  }
  const rows: ReportRow[] = [...groups.values()]
    .sort((a, b) => a.project.localeCompare(b.project) || a.month.localeCompare(b.month))
    .map((g) => ({ Project: g.project, Month: g.month, Amount: r2(g.amount) }));
  return { rows, totals: sumColumns(rows, ["Amount"]) };
}

/** Receivables Aging: client invoices with outstanding > 0, bucketed by days past due. */
async function receivablesAging(ctx: Ctx): Promise<ReportResult> {
  const invoices = await db.clientInvoice.findMany({
    where: dw(ctx),
    orderBy: { invoiceDate: "asc" },
    select: {
      invoiceNo: true,
      invoiceDate: true,
      dueDate: true,
      totalAmount: true,
      amountReceived: true,
      project: { select: { name: true } },
    },
  });
  const rows: ReportRow[] = invoices
    .filter((i) => i.totalAmount - i.amountReceived > 0)
    .map((i) => ({
      "Invoice No": i.invoiceNo,
      Project: i.project.name,
      "Client Invoice Date": i.invoiceDate.toISOString(),
      "Due Date": i.dueDate ? i.dueDate.toISOString() : null,
      Outstanding: r2(i.totalAmount - i.amountReceived),
      Bucket: agingBucket(i.dueDate ?? i.invoiceDate),
    }));
  return { rows, totals: sumColumns(rows, ["Outstanding"]) };
}

/** Payables Aging: vendor invoices with outstanding > 0, bucketed from invoice date. */
async function payablesAging(ctx: Ctx): Promise<ReportResult> {
  const [invoices, projects] = await Promise.all([
    db.vendorInvoice.findMany({
      where: dw(ctx),
      orderBy: { invoiceDate: "asc" },
      select: {
        projectId: true,
        invoiceNumber: true,
        vendorName: true,
        invoiceDate: true,
        totalAmount: true,
        paidAmount: true,
      },
    }),
    db.project.findMany({ where: { firmId: ctx.firmId }, select: { id: true, name: true } }),
  ]);
  const projectNameById = new Map(projects.map((p) => [p.id, p.name]));
  const rows: ReportRow[] = invoices
    .filter((i) => i.totalAmount - i.paidAmount > 0)
    .map((i) => ({
      "Invoice No": i.invoiceNumber,
      Vendor: i.vendorName,
      Project: projectNameById.get(i.projectId) ?? "Unknown Project",
      "Invoice Date": i.invoiceDate.toISOString(),
      Outstanding: r2(i.totalAmount - i.paidAmount),
      Bucket: agingBucket(i.invoiceDate),
    }));
  return { rows, totals: sumColumns(rows, ["Outstanding"]) };
}

/** Attendance Summary: last 30 days grouped by project. */
async function attendanceSummary(ctx: Ctx): Promise<ReportResult> {
  const records = await db.attendanceRecord.findMany({
    where: { ...dw(ctx), date: { gte: new Date(Date.now() - 30 * DAY) } },
    select: {
      projectId: true,
      date: true,
      totalWorkers: true,
      groupPhotoUrl: true,
      project: { select: { name: true } },
    },
  });
  const groups = new Map<string, { name: string; days: Set<string>; workers: number; photos: number }>();
  for (const r of records) {
    const g = groups.get(r.projectId) ?? { name: r.project.name, days: new Set<string>(), workers: 0, photos: 0 };
    g.days.add(r.date.toISOString().slice(0, 10));
    g.workers += r.totalWorkers;
    if (r.groupPhotoUrl) g.photos += 1;
    groups.set(r.projectId, g);
  }
  const rows: ReportRow[] = [...groups.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((g) => ({
      Project: g.name,
      "Days Recorded": g.days.size,
      "Total Worker-Days": g.workers,
      "Avg Daily Workers": g.days.size > 0 ? r1(g.workers / g.days.size) : 0,
      "Group Photos": g.photos,
    }));
  const workerDays = rows.reduce((a, row) => a + (typeof row["Total Worker-Days"] === "number" ? (row["Total Worker-Days"] as number) : 0), 0);
  const photos = rows.reduce((a, row) => a + (typeof row["Group Photos"] === "number" ? (row["Group Photos"] as number) : 0), 0);
  return { rows, totals: { Projects: rows.length, "Total Worker-Days": workerDays, "Group Photos": photos } };
}

/** Petty Cash: entries grouped by category. */
async function pettyCash(ctx: Ctx): Promise<ReportResult> {
  const entries = await db.pettyCashEntry.findMany({
    where: dw(ctx),
    select: { category: true, amount: true },
  });
  const groups = new Map<string, { entries: number; amount: number }>();
  let totalAmount = 0;
  for (const e of entries) {
    const g = groups.get(e.category) ?? { entries: 0, amount: 0 };
    g.entries += 1;
    g.amount += e.amount;
    groups.set(e.category, g);
    totalAmount += e.amount;
  }
  const rows: ReportRow[] = [...groups.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([category, g]) => ({ Category: category, Entries: g.entries, "Total Amount": r2(g.amount) }));
  return { rows, totals: { totalAmount: r2(totalAmount) } };
}

/** Gate Pass Register: chronological register of inward/outward gate passes. */
async function gatePassRegister(ctx: Ctx): Promise<ReportResult> {
  const [passes, projects] = await Promise.all([
    db.gatePass.findMany({
      where: dw(ctx),
      orderBy: { createdAt: "desc" },
      select: {
        projectId: true,
        passNumber: true,
        type: true,
        vehicleNumber: true,
        party: true,
        material: true,
        netWeight: true,
        status: true,
        createdAt: true,
      },
    }),
    db.project.findMany({ where: { firmId: ctx.firmId }, select: { id: true, name: true } }),
  ]);
  const projectNameById = new Map(projects.map((p) => [p.id, p.name]));
  const rows: ReportRow[] = passes.map((p) => ({
    "Pass No": p.passNumber,
    Type: p.type,
    Project: projectNameById.get(p.projectId) ?? "Unknown Project",
    Vehicle: p.vehicleNumber,
    Party: p.party,
    Material: p.material,
    "Net Weight": p.netWeight ?? null,
    Status: p.status,
    Date: p.createdAt.toISOString(),
  }));
  const netWeight = passes.reduce((a, p) => a + (p.netWeight ?? 0), 0);
  return { rows, totals: { Count: rows.length, "Net Weight": r2(netWeight) } };
}

/** Subcontractor Ledger: bills grouped by subcontractor with deductions and net payable. */
async function subcontractorLedger(ctx: Ctx): Promise<ReportResult> {
  const [bills, subs] = await Promise.all([
    db.subcontractorBill.findMany({ where: dw(ctx) }),
    db.subcontractor.findMany({ where: { firmId: ctx.firmId }, select: { id: true, name: true, trade: true } }),
  ]);
  const subById = new Map(subs.map((s) => [s.id, s]));
  const groups = new Map<string, { bills: number; gross: number; deductions: number; tds: number; retention: number; net: number }>();
  for (const b of bills) {
    const g = groups.get(b.subcontractorId) ?? { bills: 0, gross: 0, deductions: 0, tds: 0, retention: 0, net: 0 };
    g.bills += 1;
    g.gross += b.grossWork;
    g.deductions += b.materialDeduction + b.machineryDeduction + b.advanceDeduction;
    g.tds += b.tdsAmount;
    g.retention += b.retentionAmount;
    g.net += b.netPayable;
    groups.set(b.subcontractorId, g);
  }
  const rows: ReportRow[] = [...groups.entries()]
    .map(([subId, g]) => {
      const sub = subById.get(subId);
      return {
        Subcontractor: sub?.name ?? "Unknown Subcontractor",
        Trade: sub?.trade ?? "-",
        Bills: g.bills,
        "Gross Work": r2(g.gross),
        Deductions: r2(g.deductions),
        TDS: r2(g.tds),
        Retention: r2(g.retention),
        "Net Payable": r2(g.net),
      };
    })
    .sort((a, b) => String(a.Subcontractor).localeCompare(String(b.Subcontractor)));
  return {
    rows,
    totals: sumColumns(rows, ["Bills", "Gross Work", "Deductions", "TDS", "Retention", "Net Payable"]),
  };
}

/** Scrap Income: scrap sale register; totals count only APPROVED/RECORDED income. */
async function scrapIncome(ctx: Ctx): Promise<ReportResult> {
  const sales = await db.scrapSale.findMany({
    where: dw(ctx),
    orderBy: { saleDate: "desc" },
  });
  const rows: ReportRow[] = sales.map((s) => ({
    Month: monthKey(s.saleDate),
    Category: s.category,
    Buyer: s.buyerName,
    Amount: r2(s.amount),
    Status: s.status,
  }));
  const totalIncome = sales
    .filter((s) => s.status === "APPROVED" || s.status === "RECORDED")
    .reduce((a, s) => a + s.amount, 0);
  return { rows, totals: { totalIncome: r2(totalIncome) } };
}

/** Fuel Analysis: machine logs with hours vs expected fuel, flagged on variance. */
async function fuelAnalysis(ctx: Ctx): Promise<ReportResult> {
  const logs = await db.machineLog.findMany({
    where: { ...dw(ctx), totalHours: { not: null } },
    orderBy: { date: "desc" },
    select: {
      date: true,
      totalHours: true,
      expectedFuel: true,
      actualFuel: true,
      variancePercent: true,
      varianceFlag: true,
      machine: { select: { code: true } },
    },
  });
  const rows: ReportRow[] = logs.map((l) => ({
    Machine: l.machine.code,
    Date: l.date.toISOString(),
    Hours: r2(l.totalHours ?? 0),
    "Expected Fuel": l.expectedFuel != null ? r2(l.expectedFuel) : null,
    "Actual Fuel": l.actualFuel != null ? r2(l.actualFuel) : null,
    "Variance %": l.variancePercent != null ? r1(l.variancePercent) : null,
    Flag: l.varianceFlag ? "VARIANCE" : "OK",
  }));
  const totalHours = logs.reduce((a, l) => a + (l.totalHours ?? 0), 0);
  const expectedFuel = logs.reduce((a, l) => a + (l.expectedFuel ?? 0), 0);
  const actualFuel = logs.reduce((a, l) => a + (l.actualFuel ?? 0), 0);
  return { rows, totals: { totalHours: r2(totalHours), expectedFuel: r2(expectedFuel), actualFuel: r2(actualFuel) } };
}

/** Project Progress: weightage-weighted physical progress using latest progress entry per milestone. */
async function projectProgress(ctx: Ctx): Promise<ReportResult> {
  const [projects, progressEntries] = await Promise.all([
    db.project.findMany({
      where: pw(ctx),
      orderBy: { name: "asc" },
      include: { milestones: { orderBy: { order: "asc" } } },
    }),
    db.progressEntry.findMany({
      where: dw(ctx),
      select: { milestoneId: true, percent: true, date: true, createdAt: true },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
  ]);
  // Entries arrive oldest-first, so the last write per milestone is the latest measurement.
  const latestByMilestone = new Map<string, number>();
  for (const pe of progressEntries) {
    if (pe.milestoneId) latestByMilestone.set(pe.milestoneId, pe.percent);
  }

  let weightedSum = 0;
  let weightAll = 0;
  let completedTotal = 0;
  let milestonesTotal = 0;
  const rows: ReportRow[] = projects.map((p) => {
    const weightSum = p.milestones.reduce((a, m) => a + m.weightage, 0);
    const weighted = p.milestones.reduce(
      (a, m) => a + m.weightage * (m.status === "COMPLETED" ? 100 : (latestByMilestone.get(m.id) ?? 0)),
      0
    );
    const completed = p.milestones.filter((m) => m.status === "COMPLETED").length;
    weightedSum += weighted;
    weightAll += weightSum;
    completedTotal += completed;
    milestonesTotal += p.milestones.length;
    return {
      Project: p.name,
      "Physical Progress %": weightSum > 0 ? r1(weighted / weightSum) : 0,
      "Milestones Completed": completed,
      "Milestones Total": p.milestones.length,
    };
  });
  return {
    rows,
    totals: {
      "Physical Progress %": weightAll > 0 ? r1(weightedSum / weightAll) : 0,
      "Milestones Completed": completedTotal,
      "Milestones Total": milestonesTotal,
    },
  };
}

/** Pending Approvals: queue with days waiting. */
async function approvalPending(ctx: Ctx): Promise<ReportResult> {
  const approvals = await db.approval.findMany({
    where: { ...dw(ctx), status: "PENDING" },
    orderBy: { createdAt: "asc" },
    select: {
      type: true,
      title: true,
      amount: true,
      createdAt: true,
      project: { select: { name: true } },
      requestedBy: { select: { name: true } },
    },
  });
  const rows: ReportRow[] = approvals.map((a) => ({
    Type: a.type,
    Title: a.title,
    Project: a.project?.name ?? "-",
    Amount: a.amount ?? null,
    "Requested By": a.requestedBy.name,
    "Days Pending": Math.floor((Date.now() - a.createdAt.getTime()) / DAY),
  }));
  const amount = approvals.reduce((a, ap) => a + (ap.amount ?? 0), 0);
  return { rows, totals: { count: rows.length, amount: r2(amount) } };
}
