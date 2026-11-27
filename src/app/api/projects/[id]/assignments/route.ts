import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const assignSchema = z.object({ userId: z.string().min(1) });
const unassignSchema = z.object({ userId: z.string().min(1) });

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth();
    const { id } = await params;
    const rows = await db.projectAssignment.findMany({
      where: { projectId: id, firmId: auth.firm.id, active: true },
      include: { user: { select: { id: true, name: true, role: true } } },
    });
    return NextResponse.json({ team: rows.map((r) => ({ userId: r.user.id, name: r.user.name, role: r.user.role, assignedAt: r.createdAt })) });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO");
    const { id } = await params;
    const project = await db.project.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);
    const { userId } = assignSchema.parse(await req.json());
    const target = await db.user.findFirst({ where: { id: userId, firmId: auth.firm.id, active: true } });
    if (!target) return err("NOT_FOUND", "Team member not found in your firm", 404);
    if (["CEO", "AUDITOR"].includes(target.role)) {
      return err("INVALID_INPUT", "CEO and Auditor already see every project; assignment is only needed for operational roles", 400);
    }

    const existing = await db.projectAssignment.findFirst({
      where: { projectId: id, userId, active: true },
    });
    if (existing) return err("CONFLICT", "This member is already assigned to the project", 409);

    await db.projectAssignment.create({
      data: { firmId: auth.firm.id, userId, projectId: id, assignedById: auth.user.id },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "PROJECT_ASSIGN",
      entityType: "PROJECT",
      entityId: id,
      detail: `${target.name} (${target.role}) assigned to ${project.name}`,
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO");
    const { id } = await params;
    const body = unassignSchema.parse(await req.json());
    const project = await db.project.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);
    const row = await db.projectAssignment.findFirst({ where: { projectId: id, userId: body.userId, active: true } });
    if (!row) return err("NOT_FOUND", "Assignment not found", 404);
    await db.projectAssignment.update({ where: { id: row.id }, data: { active: false } });
    const target = await db.user.findUnique({ where: { id: body.userId }, select: { name: true } });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "PROJECT_UNASSIGN",
      entityType: "PROJECT",
      entityId: id,
      detail: `${target?.name ?? body.userId} removed from ${project.name}`,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
