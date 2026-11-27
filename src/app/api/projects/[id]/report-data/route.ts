import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { canAccessProject, err, handleError, isBlind, requireAuth } from "@/lib/server";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/**
 * Aggregated payload that powers the PPT report studio.
 * Financial data is stripped at the server edge for blind roles
 * (SITE_ENGINEER / SUPERVISOR / MACHINE_OPERATOR) — pricing never reaches them.
 * Material data carries NO amounts for anyone: the PPT delivery slide is quantity-only.
 */
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth();
    const { id } = await params;
    if (!(await canAccessProject(auth, id))) return err("FORBIDDEN", "This project is not assigned to you", 403);
    const firmId = auth.firm.id;

    const project = await db.project.findFirst({ where: { id, firmId } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);

    const includeFinancial = !isBlind(auth.user.role);

    const [milestones, progressEntries, sitePhotos, mediaRows, documents, teamCount, materialRows, workbookCount, ledgerRows, invoiceRows] =
      await Promise.all([
        db.milestone.findMany({
          where: { projectId: id, firmId },
          orderBy: { order: "asc" },
          include: { progressEntries: { orderBy: { date: "desc" }, take: 3, select: { id: true, date: true, percent: true, workDescription: true } } },
        }),
        db.progressEntry.findMany({
          where: { projectId: id, firmId },
          orderBy: { date: "desc" },
          take: 40,
          select: { id: true, date: true, percent: true, workDescription: true, enteredBy: { select: { name: true } } },
        }),
        db.sitePhoto.findMany({
          where: { projectId: id, firmId },
          orderBy: { createdAt: "desc" },
          take: 30,
          select: { id: true, url: true, category: true, caption: true, createdAt: true, uploadedBy: { select: { name: true } } },
        }),
        db.projectMedia.findMany({
          where: { projectId: id, firmId },
          orderBy: { createdAt: "desc" },
        }),
        db.document.findMany({
          where: { projectId: id, firmId },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: { id: true, name: true, folder: true, url: true, createdAt: true, uploadedBy: { select: { name: true } } },
        }),
        db.projectAssignment.count({ where: { projectId: id, firmId, active: true } }),
        db.materialRequest.findMany({
          where: { projectId: id, firmId },
          orderBy: { createdAt: "desc" },
          select: { status: true, materialName: true, qty: true, unit: true, vendor: { select: { name: true } } },
        }),
        db.dailyWorkbookEntry.count({ where: { projectId: id, firmId } }),
        includeFinancial
          ? db.ledgerEntry.findMany({ where: { projectId: id, firmId }, select: { type: true, amount: true, accountHead: true } })
          : Promise.resolve([] as Array<{ type: string; amount: number; accountHead: string }>),
        includeFinancial
          ? db.clientInvoice.findMany({ where: { projectId: id, firmId }, select: { totalAmount: true, amountReceived: true } })
          : Promise.resolve([] as Array<{ totalAmount: number; amountReceived: number }>),
      ]);

    // takenById is a plain column (no Prisma relation) — resolve capture-user names manually.
    const takenIds = [...new Set(mediaRows.map((r) => r.takenById).filter((v): v is string => Boolean(v)))];
    const takenUsers = takenIds.length
      ? await db.user.findMany({ where: { id: { in: takenIds } }, select: { id: true, name: true } })
      : [];
    const takenNameById = new Map(takenUsers.map((u) => [u.id, u.name]));
    const media = mediaRows.map((r) => ({
      id: r.id,
      kind: r.kind,
      name: r.name,
      url: r.url,
      mimeType: r.mimeType,
      sizeBytes: r.sizeBytes,
      caption: r.caption,
      createdAt: r.createdAt,
      takenBy: r.takenById ? { name: takenNameById.get(r.takenById) ?? "Unknown" } : null,
    }));

    // Material stats + a small quantity-only list of recent deliveries for the PPT (no pricing anywhere).
    let closed = 0;
    let inTransit = 0;
    for (const m of materialRows) {
      if (m.status === "CLOSED") closed += 1;
      if (m.status === "IN_TRANSIT") inTransit += 1;
    }
    const materialRecent = materialRows
      .filter((m) => m.status === "IN_TRANSIT" || m.status === "CLOSED" || m.status === "RECEIVED_AT_SITE")
      .slice(0, 8)
      .map((m) => ({ materialName: m.materialName, qty: m.qty, unit: m.unit, status: m.status, vendorName: m.vendor?.name ?? null }));

    let financial: {
      contractValue: number;
      ledgerTotals: { income: number; expense: number };
      billing: { invoiced: number; received: number; outstanding: number };
      expenseByHead: Array<{ head: string; amount: number }>;
    } | null = null;

    if (includeFinancial) {
      const ledgerTotals = ledgerRows.reduce(
        (acc, row) => {
          if (row.type === "INCOME") acc.income += row.amount;
          else if (row.type === "EXPENSE") acc.expense += row.amount;
          return acc;
        },
        { income: 0, expense: 0 },
      );
      const invoiced = invoiceRows.reduce((sum, r) => sum + r.totalAmount, 0);
      const received = invoiceRows.reduce((sum, r) => sum + r.amountReceived, 0);

      const byHead = new Map<string, number>();
      for (const row of ledgerRows) {
        if (row.type !== "EXPENSE") continue;
        byHead.set(row.accountHead, (byHead.get(row.accountHead) ?? 0) + row.amount);
      }
      const expenseByHead = [...byHead.entries()]
        .map(([head, amount]) => ({ head, amount }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 6);

      financial = {
        contractValue: project.contractValue,
        ledgerTotals,
        billing: { invoiced, received, outstanding: invoiced - received },
        expenseByHead,
      };
    }

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      project: {
        id: project.id,
        name: project.name,
        code: project.code,
        category: project.category,
        clientName: project.clientName,
        clientType: project.clientType,
        clientGstin: project.clientGstin,
        status: project.status,
        contractValue: project.contractValue,
        startDate: project.startDate,
        endDate: project.endDate,
        siteAddress: project.siteAddress,
        description: project.description,
        logoUrl: project.logoUrl,
      },
      milestones: milestones.map((m) => ({
        id: m.id,
        name: m.name,
        targetDate: m.targetDate,
        weightage: m.weightage,
        status: m.status,
        completionDate: m.completionDate,
        order: m.order,
        progressEntries: m.progressEntries,
      })),
      progressEntries,
      sitePhotos,
      media,
      documents,
      teamCount,
      materialStats: { total: materialRows.length, closed, inTransit },
      materialRecent,
      workbookCount,
      financial,
    });
  } catch (e) {
    return handleError(e);
  }
}
