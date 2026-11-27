import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { err, handleError, isBlind, requireRoles, visibleProjectIds } from "@/lib/server";

export const dynamic = "force-dynamic";

function dayStart(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function dayEnd(d = new Date()) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

type DeadlineType = "MILESTONE" | "INVOICE" | "EMI" | "DOCUMENT";
type Deadline = { label: string; date: string; type: DeadlineType };

/** Command-center summary (CEO / FINANCE / AUDITOR / MANAGER). Supports ?projectId= to focus one project. */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "AUDITOR", "MANAGER");
    const scope = await visibleProjectIds(auth);

    // Optional project focus: must belong to the firm and be visible to the caller.
    const url = new URL(req.url);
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

    const pWhere = projectId
      ? { firmId: auth.firm.id, id: projectId }
      : scope === "ALL"
        ? { firmId: auth.firm.id }
        : { firmId: auth.firm.id, id: { in: scope } };
    const scopeWhere = projectId
      ? { firmId: auth.firm.id, projectId }
      : scope === "ALL"
        ? { firmId: auth.firm.id }
        : { firmId: auth.firm.id, projectId: { in: scope } };
    // Original sections were firm-wide; they narrow to the selected project only when one is given.
    const sectionWhere = { firmId: auth.firm.id, ...(projectId ? { projectId } : {}) };

    const now = new Date();
    const in30 = new Date(now.getTime() + 30 * 86400000);
    const weekAgo = new Date(now.getTime() - 7 * 86400000);

    const [
      projects,
      pendingApprovals,
      attendanceToday,
      machineLogsToday,
      ledger7,
      overdueInvoices,
      docsExpiring,
      requestsPending,
      allClientInvoices,
      vendorInvoices,
      machines,
      varianceLogs7,
      bankAgg,
      loans,
    ] = await Promise.all([
      db.project.findMany({
        where: pWhere,
        orderBy: { createdAt: "desc" },
        include: { milestones: { orderBy: { order: "asc" } } },
      }),
      db.approval.count({ where: { ...scopeWhere, ...(projectId ? { projectId } : {}), status: "PENDING" } }),
      db.attendanceRecord.findMany({
        where: { ...sectionWhere, date: { gte: dayStart(), lte: dayEnd() } },
        select: { projectId: true, totalWorkers: true },
      }),
      db.machineLog.findMany({
        where: {
          ...sectionWhere,
          date: { gte: dayStart(), lte: dayEnd() },
          status: { in: ["ACTIVE", "PAUSED", "COMPLETED"] },
        },
        select: { totalHours: true, varianceFlag: true, machineId: true, projectId: true },
      }),
      db.ledgerEntry.groupBy({
        by: ["type"],
        where: { ...sectionWhere, date: { gte: weekAgo } },
        _sum: { amount: true },
      }),
      db.clientInvoice.findMany({
        where: {
          ...sectionWhere,
          OR: [
            { status: "OVERDUE" },
            { dueDate: { lt: new Date() }, amountReceived: { lt: 999999999999 } },
          ],
        },
        include: { project: { select: { name: true } } },
      }),
      db.document.findMany({
        where: {
          ...sectionWhere,
          expiryDate: { not: null, gte: new Date(), lte: in30 },
        },
        select: { name: true, expiryDate: true, projectId: true, project: { select: { name: true } } },
      }),
      db.materialRequest.count({ where: { ...sectionWhere, status: "PENDING" } }),
      // ---- additive: cash flow / deadlines inputs ----
      db.clientInvoice.findMany({
        where: sectionWhere,
        select: {
          invoiceNo: true,
          dueDate: true,
          totalAmount: true,
          amountReceived: true,
          project: { select: { name: true } },
        },
      }),
      db.vendorInvoice.findMany({
        where: sectionWhere,
        select: { totalAmount: true, paidAmount: true, status: true },
      }),
      db.machine.findMany({
        where: {
          firmId: auth.firm.id,
          ...(projectId ? { currentProjectId: projectId } : {}),
        },
        select: { status: true },
      }),
      db.machineLog.count({
        where: {
          firmId: auth.firm.id,
          varianceFlag: true,
          date: { gte: weekAgo },
          ...(projectId ? { projectId } : {}),
        },
      }),
      // Bank balance is always firm-level (cash is not per-project).
      db.bankAccount.aggregate({ where: { firmId: auth.firm.id }, _sum: { currentBalance: true } }),
      db.loan.findMany({
        where: {
          firmId: auth.firm.id,
          ...(projectId ? { linkedProjectId: projectId } : {}),
        },
        select: {
          name: true,
          emis: {
            where: { isPaid: false, dueDate: { gte: dayStart(now), lte: in30 } },
            select: { emiNumber: true, dueDate: true },
            orderBy: { dueDate: "asc" },
          },
        },
      }),
    ]);

    const blind = isBlind(auth.user.role);
    const portfolioValue = projects.reduce((a, p) => a + p.contractValue, 0);
    const outstanding = overdueInvoices.reduce((a, i) => a + (i.totalAmount - i.amountReceived), 0);
    const workersToday = attendanceToday.reduce((a, r) => a + r.totalWorkers, 0);
    const hoursToday = machineLogsToday.reduce((a, l) => a + (l.totalHours ?? 0), 0);
    const varianceFlags = machineLogsToday.filter((l) => l.varianceFlag).length;
    const inflow7 = ledger7.find((l) => l.type === "INFLOW")?._sum.amount ?? 0;
    const outflow7 = ledger7.find((l) => l.type === "OUTFLOW")?._sum.amount ?? 0;

    const projectRows = projects.map((p) => {
      const done = p.milestones.filter((m) => m.status === "COMPLETED");
      const weight = p.milestones.reduce((a, m) => a + m.weightage, 0);
      const progress = weight > 0 ? Math.round((done.reduce((a, m) => a + m.weightage, 0) / weight) * 100) : 0;
      const overdueEnd = p.endDate.getTime() < Date.now();
      const row: Record<string, unknown> = {
        id: p.id,
        name: p.name,
        code: p.code,
        category: p.category,
        clientName: p.clientName,
        status: p.status,
        progress,
        milestonesDone: done.length,
        milestonesTotal: p.milestones.length,
        atRisk: overdueEnd && p.status === "ACTIVE",
      };
      if (!blind) {
        row.contractValue = p.contractValue;
        row.receivableOutstanding = overdueInvoices
          .filter((i) => i.projectId === p.id)
          .reduce((a, i) => a + (i.totalAmount - i.amountReceived), 0);
      }
      return row;
    });

    // ---- additive: cash flow ----
    const bankBalance = bankAgg._sum.currentBalance ?? 0;
    const receivables = allClientInvoices.reduce(
      (a, i) => a + Math.max(0, i.totalAmount - i.amountReceived),
      0
    );
    const payables = vendorInvoices
      .filter((v) => v.status !== "PAID")
      .reduce((a, v) => a + Math.max(0, v.totalAmount - v.paidAmount), 0);
    const cashFlow = {
      bankBalance,
      receivables,
      payables,
      // Net position: bank cash plus what is still collectible minus what is still owed.
      freeCash: bankBalance + receivables - payables,
    };

    // ---- additive: machine fleet status ----
    const machineStatus: { running: number; idle: number; maintenance: number; inTransit?: number; varianceFlags: number } = {
      running: machines.filter((m) => m.status === "ACTIVE" || m.status === "RUNNING").length,
      idle: machines.filter((m) => m.status === "IDLE").length,
      maintenance: machines.filter((m) => m.status === "MAINTENANCE").length,
      varianceFlags: varianceLogs7,
    };
    const inTransit = machines.filter((m) => m.status === "IN_TRANSIT" || m.status === "TRANSIT").length;
    if (inTransit > 0) machineStatus.inTransit = inTransit;

    // ---- additive: next 30 days deadlines ----
    const deadlines: Deadline[] = [];
    for (const p of projects) {
      for (const m of p.milestones) {
        if (m.status === "PENDING" && m.targetDate >= dayStart(now) && m.targetDate <= in30) {
          deadlines.push({ label: `${m.name} - ${p.name}`, date: m.targetDate.toISOString(), type: "MILESTONE" });
        }
      }
    }
    for (const i of allClientInvoices) {
      if (i.dueDate && i.amountReceived < i.totalAmount && i.dueDate >= dayStart(now) && i.dueDate <= in30) {
        deadlines.push({
          label: `Invoice ${i.invoiceNo} - ${i.project.name}`,
          date: i.dueDate.toISOString(),
          type: "INVOICE",
        });
      }
    }
    for (const loan of loans) {
      for (const emi of loan.emis) {
        deadlines.push({ label: `${loan.name} EMI #${emi.emiNumber}`, date: emi.dueDate.toISOString(), type: "EMI" });
      }
    }
    for (const d of docsExpiring) {
      if (d.expiryDate) {
        deadlines.push({ label: `${d.name} - ${d.project.name}`, date: d.expiryDate.toISOString(), type: "DOCUMENT" });
      }
    }
    deadlines.sort((a, b) => a.date.localeCompare(b.date));

    return NextResponse.json({
      kpis: blind
        ? { workersToday, hoursToday: Math.round(hoursToday * 10) / 10, varianceFlags, pendingApprovals, projectsActive: projects.filter((p) => p.status === "ACTIVE").length }
        : {
            portfolioValue,
            projectsActive: projects.filter((p) => p.status === "ACTIVE").length,
            workersToday,
            hoursToday: Math.round(hoursToday * 10) / 10,
            varianceFlags,
            pendingApprovals,
            requestsPending,
            outstanding,
            inflow7,
            outflow7,
          },
      projects: projectRows,
      alerts: {
        overdueInvoices: overdueInvoices.map((i) => ({
          invoiceNo: i.invoiceNo,
          project: i.project.name,
          dueDate: i.dueDate,
          daysOverdue: i.dueDate ? Math.floor((Date.now() - i.dueDate.getTime()) / 86400000) : 0,
          ...(blind ? {} : { outstanding: i.totalAmount - i.amountReceived }),
        })),
        docsExpiring: docsExpiring.map((d) => ({ name: d.name, project: d.project.name, expiryDate: d.expiryDate })),
      },
      cashFlow,
      machineStatus,
      deadlines: deadlines.slice(0, 12),
    });
  } catch (e) {
    return handleError(e);
  }
}
