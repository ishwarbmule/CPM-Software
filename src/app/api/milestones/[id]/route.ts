import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED"]),
});

/** CEO/admin updates milestone status. Field staff use /api/progress which can complete milestones. */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE");
    const { id } = await params;
    const milestone = await db.milestone.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!milestone) return err("NOT_FOUND", "Milestone not found", 404);
    const { status } = patchSchema.parse(await req.json());
    const updated = await db.milestone.update({
      where: { id },
      data: { status, completionDate: status === "COMPLETED" ? new Date() : null },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MILESTONE_STATUS",
      entityType: "MILESTONE",
      entityId: id,
      detail: `${milestone.name}: -> ${status}`,
    });
    return NextResponse.json({ milestone: updated });
  } catch (e) {
    return handleError(e);
  }
}

/** Mark milestone viewed/complete check for engineer access (read via project detail; this stays admin-only). */
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth();
    const { id } = await params;
    const milestone = await db.milestone.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!milestone) return err("NOT_FOUND", "Milestone not found", 404);
    void milestone;
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
