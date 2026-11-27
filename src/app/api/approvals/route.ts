import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError, parseJson, requireRoles } from "@/lib/server";

export const dynamic = "force-dynamic";

export type DelegationCheck = { allowed: boolean; maxAmount: number; projectIds: string[]; expiresAt: Date };

/**
 * Approvals queue. CEO/FINANCE see all (both may decide). Manager sees queue for
 * assigned projects with canDecide = valid, unexpired delegation covering the
 * project and amount cap. AUDITOR read-only. Optional ?projectId= scope filter.
 */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "AUDITOR");
    const now = new Date();
    const projectId = req.nextUrl.searchParams.get("projectId") ?? undefined;

    const delegations = await db.delegation.findMany({
      where: { firmId: auth.firm.id, active: true, expiresAt: { gt: now } },
    });

    let canDecideForProjects = new Set<string>();
    let myDelegation: { maxAmount: number; projectIds: string[]; expiresAt: Date } | null = null;

    if (auth.user.role === "CEO" || auth.user.role === "FINANCE") {
      const allProjects = await db.project.findMany({ where: { firmId: auth.firm.id }, select: { id: true } });
      canDecideForProjects = new Set(allProjects.map((p) => p.id));
    } else if (auth.user.role === "MANAGER") {
      const mine = delegations.filter((d) => d.managerId === auth.user.id);
      canDecideForProjects = new Set(mine.flatMap((d) => parseJson<string[]>(d.projectIds, [])));
      if (mine.length > 0) {
        const cap = Math.max(...mine.map((d) => d.maxAmount));
        const coversAll = mine.length === 1;
        myDelegation = {
          maxAmount: cap,
          projectIds: mine.flatMap((d) => parseJson<string[]>(d.projectIds, [])),
          expiresAt: coversAll ? mine[0].expiresAt : mine.sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime())[0].expiresAt,
        };
      }
    }

    const rows = await db.approval.findMany({
      where: { firmId: auth.firm.id, ...(projectId ? { projectId } : {}) },
      orderBy: [{ status: "desc" }, { createdAt: "desc" }],
      take: 60,
      include: {
        project: { select: { name: true } },
        requestedBy: { select: { name: true, role: true } },
        decidedBy: { select: { name: true, role: true } },
      },
    });

    const visible =
      auth.user.role === "CEO" || auth.user.role === "FINANCE" || auth.user.role === "AUDITOR"
        ? rows
        : rows.filter((r) => !r.projectId || canDecideForProjects.has(r.projectId) || r.requestedById === auth.user.id);

    return NextResponse.json({
      approvals: visible.map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        amount: r.amount,
        status: r.status,
        payload: parseJson<Record<string, unknown>>(r.payload, {}),
        projectId: r.projectId,
        projectName: r.project?.name ?? null,
        requestedBy: r.requestedBy.name,
        requestedByRole: r.requestedBy.role,
        decidedByName: r.decidedBy?.name ?? null,
        requestedAt: r.createdAt,
        decidedAt: r.decidedAt,
        comment: r.comment,
        canDecide: r.status === "PENDING" && canDecideForProjects.has(r.projectId ?? ""),
      })),
      delegation: auth.user.role === "MANAGER" ? myDelegation : null,
    });
  } catch (e) {
    return handleError(e);
  }
}
