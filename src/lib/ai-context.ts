import { db } from "@/lib/db";

/**
 * Builds the TODAY-anchored firm context digest used by the DE-CPM AI routes
 * (/api/ai/briefing, /api/ai/command). Reads ONLY real database data — no
 * invented figures. Output is a compact labeled plain-text block (~700 words max).
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function inr(value: number): string {
  return inrFormatter.format(value);
}

/** YYYY-MM-DD in the server's calendar day. */
function fmtDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function num(value: number | null | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

type PettyAgg = { expenses: number; refills: number };
type MachineAgg = { code: string; type: string; hours: number; fuel: number; varianceFlag: boolean };
type MachineInfo = { code: string; type: string };

export async function buildFirmContext(firmId: string): Promise<string> {
  const now = new Date();
  const dayStart = startOfDay(now);
  const dayEnd = endOfDay(now);
  const sevenDaysAgo = new Date(dayStart.getTime() - 7 * DAY_MS);
  const in30Days = new Date(now.getTime() + 30 * DAY_MS);

  const [
    firm,
    projects,
    pendingApprovalCount,
    pendingApprovalsTop,
    attendanceToday,
    machineLogsToday,
    pettyCashToday,
    invoiceCandidates,
    ledgerSums,
    expiringDocs,
    pendingMaterialCount,
    pendingMaterialsTop,
    openDelegations,
  ] = await Promise.all([
    db.firm.findUnique({ where: { id: firmId } }),
    db.project.findMany({
      where: { firmId },
      orderBy: { name: "asc" },
      include: { milestones: true },
    }),
    db.approval.count({ where: { firmId, status: "PENDING" } }),
    db.approval.findMany({
      where: { firmId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { type: true, title: true, amount: true },
    }),
    db.attendanceRecord.findMany({
      where: { firmId, date: { gte: dayStart, lte: dayEnd } },
      select: { projectId: true, totalWorkers: true },
    }),
    db.machineLog.findMany({
      where: { firmId, date: { gte: dayStart, lte: dayEnd } },
      select: { machineId: true, projectId: true, totalHours: true, actualFuel: true, varianceFlag: true },
    }),
    db.pettyCashEntry.findMany({
      where: { firmId, date: { gte: dayStart, lte: dayEnd } },
      select: { projectId: true, type: true, amount: true },
    }),
    db.clientInvoice.findMany({
      where: { firmId, OR: [{ status: "OVERDUE" }, { dueDate: { lt: now } }] },
      select: { projectId: true, invoiceNo: true, totalAmount: true, amountReceived: true, dueDate: true, status: true },
    }),
    db.ledgerEntry.groupBy({
      by: ["type"],
      where: { firmId, date: { gte: sevenDaysAgo, lte: dayEnd } },
      _sum: { amount: true },
    }),
    db.document.findMany({
      where: { firmId, expiryDate: { gte: now, lte: in30Days } },
      orderBy: { expiryDate: "asc" },
      select: { name: true, expiryDate: true },
    }),
    db.materialRequest.count({ where: { firmId, status: "PENDING" } }),
    db.materialRequest.findMany({
      where: { firmId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 2,
      select: { materialName: true, qty: true, unit: true, urgency: true, projectId: true },
    }),
    db.delegation.findMany({
      where: { firmId, active: true, expiresAt: { gt: now } },
      select: { managerId: true, maxAmount: true, expiresAt: true },
    }),
  ]);

  if (!firm) {
    throw new Error("FIRM_NOT_FOUND");
  }

  // Secondary lookups: machine codes + manager names (plain FK columns, no relations in schema).
  const machineIds = Array.from(new Set(machineLogsToday.map((l) => l.machineId)));
  const managerIds = Array.from(new Set(openDelegations.map((d) => d.managerId)));
  const [machines, managers] = await Promise.all([
    machineIds.length > 0
      ? db.machine.findMany({ where: { firmId, id: { in: machineIds } }, select: { id: true, code: true, type: true } })
      : Promise.resolve([] as { id: string; code: string; type: string }[]),
    managerIds.length > 0
      ? db.user.findMany({ where: { firmId, id: { in: managerIds } }, select: { id: true, name: true } })
      : Promise.resolve([] as { id: string; name: string }[]),
  ]);

  const projectMap = new Map<string, string>(projects.map((p): [string, string] => [p.id, p.name]));
  const machineMap = new Map<string, MachineInfo>(
    machines.map((m): [string, MachineInfo] => [m.id, { code: m.code, type: m.type }])
  );
  const userMap = new Map<string, string>(managers.map((u): [string, string] => [u.id, u.name]));
  const projectName = (id: string | null | undefined): string =>
    id ? projectMap.get(id) ?? "Unknown project" : "Firm-wide";

  // ---- Aggregate: labor attendance per project (sum of shifts recorded today) ----
  const laborByProject = new Map<string, number>();
  for (const rec of attendanceToday) {
    laborByProject.set(rec.projectId, (laborByProject.get(rec.projectId) ?? 0) + rec.totalWorkers);
  }

  // ---- Aggregate: machine activity per machine today ----
  const machineAgg = new Map<string, MachineAgg>();
  for (const log of machineLogsToday) {
    const machine = machineMap.get(log.machineId);
    const agg = machineAgg.get(log.machineId) ?? {
      code: machine?.code ?? "unknown",
      type: machine?.type ?? "machine",
      hours: 0,
      fuel: 0,
      varianceFlag: false,
    };
    agg.hours += num(log.totalHours);
    agg.fuel += num(log.actualFuel);
    agg.varianceFlag = agg.varianceFlag || log.varianceFlag;
    machineAgg.set(log.machineId, agg);
  }

  // ---- Aggregate: petty cash per project today ----
  const pettyByProject = new Map<string, PettyAgg>();
  for (const entry of pettyCashToday) {
    const agg = pettyByProject.get(entry.projectId) ?? { expenses: 0, refills: 0 };
    if (entry.type === "REFILL") {
      agg.refills += num(entry.amount);
    } else {
      agg.expenses += num(entry.amount);
    }
    pettyByProject.set(entry.projectId, agg);
  }

  // ---- Filter: overdue receivables (status OVERDUE, or past due with balance) ----
  const overdueInvoices = invoiceCandidates
    .filter(
      (inv) =>
        inv.status === "OVERDUE" ||
        (inv.dueDate !== null && inv.dueDate.getTime() < now.getTime() && inv.amountReceived < inv.totalAmount)
    )
    .sort((a, b) => (a.dueDate?.getTime() ?? 0) - (b.dueDate?.getTime() ?? 0));

  // ---- Ledger sums last 7 days ----
  const inflow7d = ledgerSums.find((s) => s.type === "INFLOW")?._sum.amount ?? null;
  const outflow7d = ledgerSums.find((s) => s.type === "OUTFLOW")?._sum.amount ?? null;

  // ---- Render digest ----
  const lines: string[] = [];
  lines.push("=== DE-CPM LIVE SYSTEM CONTEXT ===");
  lines.push(`Firm: ${firm.name} | Tax type: ${firm.taxType}`);
  lines.push(`Date: ${fmtDate(now)}`);

  lines.push("");
  lines.push("--- PROJECTS ---");
  if (projects.length === 0) {
    lines.push("No projects registered for this firm.");
  } else {
    for (const p of projects) {
      const completed = p.milestones.filter((m) => m.status === "COMPLETED").length;
      const total = p.milestones.length;
      lines.push(
        `- ${p.name}: contract ${inr(p.contractValue)}, status ${p.status}, milestones ${completed}/${total} completed`
      );
    }
  }

  lines.push("");
  lines.push("--- MONEY ---");
  lines.push(`Pending approvals: ${pendingApprovalCount}`);
  if (pendingApprovalsTop.length > 0) {
    pendingApprovalsTop.forEach((a, i) => {
      lines.push(`  ${i + 1}. [${a.type}] ${a.title} — ${a.amount !== null ? inr(a.amount) : "no amount stated"}`);
    });
  }
  lines.push(
    `Ledger last 7 days: INFLOW ${inflow7d !== null ? inr(inflow7d) : "none"} | OUTFLOW ${outflow7d !== null ? inr(outflow7d) : "none"}`
  );
  lines.push(`Overdue receivables: ${overdueInvoices.length}`);
  overdueInvoices.slice(0, 5).forEach((inv, i) => {
    const daysOverdue = inv.dueDate ? Math.max(0, Math.floor((now.getTime() - inv.dueDate.getTime()) / DAY_MS)) : 0;
    lines.push(
      `  ${i + 1}. ${projectName(inv.projectId)} — invoice ${inv.invoiceNo}: ${inr(inv.totalAmount)} total, due ${inv.dueDate ? fmtDate(inv.dueDate) : "no due date"}, ${daysOverdue} days overdue, received ${inr(inv.amountReceived)}`
    );
  });

  lines.push("");
  lines.push("--- SITE ACTIVITY (today) ---");
  if (laborByProject.size === 0) {
    lines.push("No labor attendance recorded today.");
  } else {
    const laborParts = Array.from(laborByProject.entries()).map(
      ([pid, workers]) => `${projectName(pid)}: ${workers} workers`
    );
    lines.push(`Labor: ${laborParts.join("; ")}`);
  }
  if (pettyByProject.size === 0) {
    lines.push("No petty cash entries today.");
  } else {
    for (const [pid, agg] of pettyByProject) {
      lines.push(`Petty cash ${projectName(pid)}: expenses ${inr(agg.expenses)}, refills ${inr(agg.refills)}`);
    }
  }

  lines.push("");
  lines.push("--- MACHINES (today) ---");
  if (machineAgg.size === 0) {
    lines.push("No machine logs recorded today.");
  } else {
    for (const agg of machineAgg.values()) {
      lines.push(
        `- ${agg.code} (${agg.type}): ${agg.hours.toFixed(1)} h, fuel ${agg.fuel.toFixed(1)} L${
          agg.varianceFlag ? ", FUEL VARIANCE FLAGGED" : ", fuel within expected range"
        }`
      );
    }
  }

  lines.push("");
  lines.push("--- RISKS & DEADLINES ---");
  if (expiringDocs.length === 0) {
    lines.push("No documents expiring in the next 30 days.");
  } else {
    lines.push("Documents expiring within 30 days:");
    expiringDocs.slice(0, 5).forEach((doc) => {
      lines.push(`  - ${doc.name}: expires ${doc.expiryDate ? fmtDate(doc.expiryDate) : "unknown date"}`);
    });
  }

  lines.push("");
  lines.push("--- MATERIAL REQUESTS ---");
  lines.push(`Pending material requests: ${pendingMaterialCount}`);
  if (pendingMaterialsTop.length > 0) {
    pendingMaterialsTop.forEach((m, i) => {
      lines.push(`  ${i + 1}. [${m.urgency}] ${m.materialName} — ${m.qty} ${m.unit} — ${projectName(m.projectId)}`);
    });
  }

  lines.push("");
  lines.push("--- OPEN DELEGATIONS ---");
  if (openDelegations.length === 0) {
    lines.push("No active delegations.");
  } else {
    for (const d of openDelegations) {
      lines.push(
        `- ${userMap.get(d.managerId) ?? "Unknown manager"}: approval limit ${inr(d.maxAmount)}, valid till ${fmtDate(d.expiresAt)}`
      );
    }
  }

  return lines.join("\n");
}

/**
 * Builds a TODAY-anchored context digest for ONE project only (used by the
 * Shiv assistant drawer so answers and briefings stay scoped to the selected
 * project). Reads ONLY real database data - no invented figures.
 */
export async function buildProjectContext(firmId: string, projectId: string): Promise<string> {
  const now = new Date();
  const dayStart = startOfDay(now);
  const dayEnd = endOfDay(now);
  const sevenDaysAgo = new Date(dayStart.getTime() - 7 * DAY_MS);
  const in30Days = new Date(now.getTime() + 30 * DAY_MS);

  const [firm, project, pendingApprovals, attendanceToday, machineLogsToday, pettyToday, invoices, materialPending, workbookToday, openTasks, expiringDocs, ledgerSums, scrapPending] =
    await Promise.all([
      db.firm.findUnique({ where: { id: firmId } }),
      db.project.findFirst({ where: { id: projectId, firmId }, include: { milestones: true } }),
      db.approval.findMany({
        where: { firmId, projectId, status: "PENDING" },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: { type: true, title: true, amount: true, createdAt: true },
      }),
      db.attendanceRecord.findMany({
        where: { firmId, projectId, date: { gte: dayStart, lte: dayEnd } },
        select: { totalWorkers: true },
      }),
      db.machineLog.findMany({
        where: { firmId, projectId, date: { gte: dayStart, lte: dayEnd } },
        select: { machineId: true, totalHours: true, actualFuel: true, varianceFlag: true },
      }),
      db.pettyCashEntry.findMany({
        where: { firmId, projectId, date: { gte: dayStart, lte: dayEnd } },
        select: { type: true, amount: true },
      }),
      db.clientInvoice.findMany({
        where: { firmId, projectId },
        select: { invoiceNo: true, totalAmount: true, amountReceived: true, dueDate: true, status: true },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      db.materialRequest.findMany({
        where: { firmId, projectId, status: "PENDING" },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { materialName: true, qty: true, unit: true, urgency: true },
      }),
      db.dailyWorkbookEntry.findMany({
        where: { firmId, projectId, date: { gte: dayStart, lte: dayEnd } },
        include: { user: { select: { name: true, role: true } } },
      }),
      db.broadcastTask.findMany({
        where: { firmId, projectId, status: { not: "COMPLETED" } },
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
        take: 8,
        select: { title: true, priority: true, dueDate: true, status: true, assigneeId: true },
      }),
      db.document.findMany({
        where: { firmId, projectId, expiryDate: { gte: now, lte: in30Days } },
        orderBy: { expiryDate: "asc" },
        take: 5,
        select: { name: true, expiryDate: true },
      }),
      db.ledgerEntry.groupBy({
        by: ["type"],
        where: { firmId, projectId, date: { gte: sevenDaysAgo, lte: dayEnd } },
        _sum: { amount: true },
      }),
      db.scrapSale.count({ where: { firmId, projectId, status: "PENDING" } }),
    ]);

  if (!firm || !project) throw new Error("PROJECT_NOT_FOUND");

  const machineIds = Array.from(new Set(machineLogsToday.map((l) => l.machineId)));
  const assigneeIds = Array.from(new Set(openTasks.map((t) => t.assigneeId).filter((x): x is string => !!x)));
  const [machines, assignees] = await Promise.all([
    machineIds.length > 0
      ? db.machine.findMany({ where: { firmId, id: { in: machineIds } }, select: { id: true, code: true, type: true } })
      : Promise.resolve([] as { id: string; code: string; type: string }[]),
    assigneeIds.length > 0
      ? db.user.findMany({ where: { firmId, id: { in: assigneeIds } }, select: { id: true, name: true } })
      : Promise.resolve([] as { id: string; name: string }[]),
  ]);

  const machineMap = new Map(machines.map((m) => [m.id, m]));
  const userMap = new Map(assignees.map((u) => [u.id, u.name]));

  const workersToday = attendanceToday.reduce((a, r) => a + num(r.totalWorkers), 0);
  const pettyExpenses = pettyToday.filter((p) => p.type !== "REFILL").reduce((a, p) => a + num(p.amount), 0);
  const pettyRefills = pettyToday.filter((p) => p.type === "REFILL").reduce((a, p) => a + num(p.amount), 0);
  const inflow7d = ledgerSums.find((s) => s.type === "INFLOW")?._sum.amount ?? null;
  const outflow7d = ledgerSums.find((s) => s.type === "OUTFLOW")?._sum.amount ?? null;
  const totalBilled = invoices.reduce((a, i) => a + num(i.totalAmount), 0);
  const totalReceived = invoices.reduce((a, i) => a + num(i.amountReceived), 0);
  const completedMs = project.milestones.filter((m) => m.status === "COMPLETED").length;

  const lines: string[] = [];
  lines.push("=== DE-CPM LIVE PROJECT CONTEXT (SHIV ASSISTANT) ===");
  lines.push(`Firm: ${firm.name} | Tax type: ${firm.taxType}`);
  lines.push(`Date: ${fmtDate(now)}`);
  lines.push("");
  lines.push("--- PROJECT ---");
  lines.push(`${project.name} (${project.code}) | client: ${project.clientName} (${project.clientType}) | status ${project.status}`);
  lines.push(`Contract ${inr(project.contractValue)} | start ${fmtDate(project.startDate)} | end ${fmtDate(project.endDate)}`);
  lines.push(`Milestones: ${completedMs}/${project.milestones.length} completed`);
  lines.push("");
  lines.push("--- MONEY (this project) ---");
  lines.push(`Billed to client: ${inr(totalBilled)} | Received: ${inr(totalReceived)} | Outstanding: ${inr(Math.max(0, totalBilled - totalReceived))}`);
  for (const inv of invoices.slice(0, 5)) {
    const overdue = inv.dueDate && inv.dueDate.getTime() < now.getTime() && num(inv.amountReceived) < num(inv.totalAmount);
    lines.push(`  Invoice ${inv.invoiceNo}: ${inr(inv.totalAmount)}, received ${inr(inv.amountReceived)}, due ${inv.dueDate ? fmtDate(inv.dueDate) : "n/a"}${overdue ? " OVERDUE" : ""} [${inv.status}]`);
  }
  lines.push(`Ledger last 7 days: INFLOW ${inflow7d !== null ? inr(inflow7d) : "none"} | OUTFLOW ${outflow7d !== null ? inr(outflow7d) : "none"}`);
  lines.push(`Pending approvals: ${pendingApprovals.length}`);
  pendingApprovals.forEach((a, i) => {
    lines.push(`  ${i + 1}. [${a.type}] ${a.title} - ${a.amount !== null ? inr(a.amount) : "no amount stated"}`);
  });
  lines.push("");
  lines.push("--- SITE ACTIVITY TODAY (this project) ---");
  lines.push(workersToday > 0 ? `Labor: ${workersToday} workers on site today` : "No labor attendance recorded today.");
  if (pettyExpenses > 0 || pettyRefills > 0) {
    lines.push(`Petty cash today: expenses ${inr(pettyExpenses)}, refills ${inr(pettyRefills)}`);
  }
  if (machineLogsToday.length > 0) {
    for (const log of machineLogsToday) {
      const m = machineMap.get(log.machineId);
      lines.push(`- Machine ${m?.code ?? "unknown"} (${m?.type ?? ""}): ${num(log.totalHours).toFixed(1)} h, fuel ${num(log.actualFuel).toFixed(1)} L${log.varianceFlag ? " FUEL VARIANCE FLAGGED" : ""}`);
    }
  } else {
    lines.push("No machine logs recorded today.");
  }
  lines.push("");
  lines.push("--- TEAM WORK TODAY (Daily Workbook) ---");
  if (workbookToday.length === 0) {
    lines.push("No workbook entries recorded today.");
  } else {
    for (const w of workbookToday) {
      lines.push(`- ${w.user.name} (${w.user.role}): ${w.workDone.slice(0, 100)} (${num(w.hoursWorked)}h)`);
    }
  }
  lines.push("");
  lines.push("--- OPEN BROADCAST TASKS ---");
  if (openTasks.length === 0) {
    lines.push("No open broadcast tasks.");
  } else {
    for (const t of openTasks) {
      lines.push(`- [${t.priority}] ${t.title} -> ${t.assigneeId ? userMap.get(t.assigneeId) ?? "member" : "WHOLE TEAM"} | ${t.status}${t.dueDate ? ` | due ${fmtDate(t.dueDate)}` : ""}`);
    }
  }
  lines.push("");
  lines.push("--- MATERIAL REQUESTS PENDING ---");
  if (materialPending.length === 0) {
    lines.push("None pending.");
  } else {
    for (const m of materialPending) {
      lines.push(`- [${m.urgency}] ${m.materialName} - ${m.qty} ${m.unit}`);
    }
  }
  if (scrapPending > 0) lines.push(`Scrap sales awaiting approval: ${scrapPending}`);
  lines.push("");
  lines.push("--- RISKS & DEADLINES ---");
  if (expiringDocs.length === 0) {
    lines.push("No documents expiring in the next 30 days for this project.");
  } else {
    for (const d of expiringDocs) {
      lines.push(`- ${d.name}: expires ${d.expiryDate ? fmtDate(d.expiryDate) : "unknown"}`);
    }
  }

  return lines.join("\n");
}
