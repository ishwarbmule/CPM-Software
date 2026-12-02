import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { syncProjectMirror } from "@/lib/mirror";
import { audit, err, handleError, isBlind, requireAuth, visibleProjectIds } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const CATEGORIES = [
  "Residential High-Rise",
  "Residential Villas",
  "Commercial Building",
  "Government Building",
  "Road & Highway",
  "Metro Infrastructure",
  "Bridge & Flyover",
  "Industrial Shed",
  "Warehouse & Logistics",
  "Water Supply & Irrigation",
  "Hospital & Healthcare",
  "School & Institutional",
];

export const projectBody = z.object({
  name: z.string().min(3, "Project name is required").trim(),
  code: z.string().min(2, "Project code is required").trim(),
  category: z.string().min(1, "Category is required"),
  clientName: z.string().min(2, "Client name is required").trim(),
  clientType: z.enum(["GOVERNMENT", "PRIVATE", "NGO"]),
  clientGstin: z.string().trim().optional(),
  clientPan: z.string().trim().optional(),
  contactPerson: z.string().trim().optional(),
  contactPhone: z.string().trim().optional(),
  contractValue: z.coerce.number().positive("Contract value must be greater than 0"),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  siteAddress: z.string().trim().optional(),
  siteLat: z.coerce.number().optional(),
  siteLng: z.coerce.number().optional(),
  description: z.string().trim().optional(),
});

export async function GET() {
  try {
    const auth = await requireAuth();
    const scope = await visibleProjectIds(auth);
    const where = scope === "ALL" ? { firmId: auth.firm.id } : { firmId: auth.firm.id, id: { in: scope } };
    const projects = await db.project.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { milestones: { orderBy: { order: "asc" } } },
    });

    // Per-project summary aggregates (spent / revenue / approvals / requests / latest milestone progress).
    const ids = projects.map((p) => p.id);
    const [spentGroups, revenueGroups, approvalGroups, requestGroups, progressEntries] = await Promise.all([
      db.ledgerEntry.groupBy({
        by: ["projectId"],
        where: { firmId: auth.firm.id, projectId: { in: ids }, type: { in: ["OUTFLOW", "EXPENSE"] } },
        _sum: { amount: true },
      }),
      db.clientInvoice.groupBy({
        by: ["projectId"],
        where: { firmId: auth.firm.id, projectId: { in: ids } },
        _sum: { totalAmount: true },
      }),
      db.approval.groupBy({
        by: ["projectId"],
        where: { firmId: auth.firm.id, projectId: { in: ids }, status: "PENDING" },
        _count: { _all: true },
      }),
      db.materialRequest.groupBy({
        by: ["projectId"],
        where: { firmId: auth.firm.id, projectId: { in: ids }, status: "PENDING" },
        _count: { _all: true },
      }),
      db.progressEntry.findMany({
        where: { firmId: auth.firm.id, projectId: { in: ids }, milestoneId: { not: null } },
        select: { milestoneId: true, percent: true, date: true, createdAt: true },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      }),
    ]);

    const spentBy = new Map<string, number>();
    for (const g of spentGroups) if (g.projectId) spentBy.set(g.projectId, g._sum.amount ?? 0);
    const revenueBy = new Map<string, number>();
    for (const g of revenueGroups) if (g.projectId) revenueBy.set(g.projectId, g._sum.totalAmount ?? 0);
    const approvalsBy = new Map<string, number>();
    for (const g of approvalGroups) if (g.projectId) approvalsBy.set(g.projectId, g._count._all);
    const requestsBy = new Map<string, number>();
    for (const g of requestGroups) if (g.projectId) requestsBy.set(g.projectId, g._count._all);
    // Entries arrive oldest-first, so the last write per milestone is the latest measurement.
    const latestByMilestone = new Map<string, number>();
    for (const pe of progressEntries) {
      if (pe.milestoneId) latestByMilestone.set(pe.milestoneId, pe.percent);
    }

    const blind = isBlind(auth.user.role);
    const nowMs = Date.now();
    const rows = projects.map((p) => {
      const completed = p.milestones.filter((m) => m.status === "COMPLETED").length;
      const weightSum = p.milestones.reduce((a, m) => a + m.weightage, 0) || 0;
      const progress =
        weightSum > 0
          ? Math.round(
              p.milestones.reduce((a, m) => a + (m.status === "COMPLETED" ? m.weightage : 0), 0) / weightSum * 100
            )
          : completed > 0
            ? Math.round((completed / p.milestones.length) * 100)
            : 0;

      const spent = spentBy.get(p.id) ?? 0;
      const revenue = revenueBy.get(p.id) ?? 0;
      const weighted = p.milestones.reduce(
        (a, m) => a + m.weightage * (m.status === "COMPLETED" ? 100 : (latestByMilestone.get(m.id) ?? 0)),
        0
      );
      const progressPercent = weightSum > 0 ? Math.round(weighted / weightSum) : 0;
      const overdueMilestone = p.milestones.some((m) => m.status !== "COMPLETED" && m.targetDate.getTime() < nowMs);
      const endDateWithin60 = p.endDate.getTime() <= nowMs + 60 * 86400000;
      const health =
        spent > revenue || (progressPercent < 25 && endDateWithin60)
          ? "CRITICAL"
          : spent > 0.8 * revenue || overdueMilestone
            ? "WARNING"
            : "GOOD";

      const pendingApprovals = approvalsBy.get(p.id) ?? 0;
      const openRequests = requestsBy.get(p.id) ?? 0;
      const summary = blind
        ? { progressPercent, health, pendingApprovals, openRequests }
        : { spent, revenue, progressPercent, health, pendingApprovals, openRequests };

      const base = {
        id: p.id,
        name: p.name,
        code: p.code,
        category: p.category,
        clientName: p.clientName,
        clientType: p.clientType,
        status: p.status,
        isMirror: p.isMirror,
        startDate: p.startDate,
        endDate: p.endDate,
        siteAddress: p.siteAddress,
        progress,
        milestonesDone: completed,
        milestonesTotal: p.milestones.length,
        summary,
      };
      return blind ? base : { ...base, contractValue: p.contractValue };
    });

    return NextResponse.json({ projects: rows, categories: CATEGORIES });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.user.role !== "CEO") {
      return err("FORBIDDEN", "Only the CEO can create projects", 403);
    }
    const body = projectBody.parse(await req.json());
    if (body.endDate <= body.startDate) {
      return err("INVALID_INPUT", "End date must be after the start date", 400);
    }

    const dupe = await db.project.findFirst({ where: { firmId: auth.firm.id, code: body.code } });
    if (dupe) {
      return err("CONFLICT", "A project with this code already exists in your firm", 409);
    }

    const project = await db.project.create({
      data: {
        firmId: auth.firm.id,
        name: body.name,
        code: body.code,
        category: body.category,
        clientName: body.clientName,
        clientType: body.clientType,
        clientGstin: body.clientGstin ?? null,
        clientPan: body.clientPan ?? null,
        contactPerson: body.contactPerson ?? null,
        contactPhone: body.contactPhone ?? null,
        contractValue: body.contractValue,
        startDate: body.startDate,
        endDate: body.endDate,
        siteAddress: body.siteAddress ?? null,
        siteLat: body.siteLat ?? null,
        siteLng: body.siteLng ?? null,
        description: body.description ?? null,
        createdById: auth.user.id,
      },
    });

    await db.projectAssignment.create({
      data: { firmId: auth.firm.id, userId: auth.user.id, projectId: project.id, assignedById: auth.user.id },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "PROJECT_CREATE",
      entityType: "PROJECT",
      entityId: project.id,
      detail: `${project.name} (${project.code}) created`,
    });

    // One-way mirror: a GST-firm project is automatically reflected in the
    // non-GST firm (details + tasks + materials, without money or GST data).
    await syncProjectMirror(project.id);

    return NextResponse.json({ project }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
