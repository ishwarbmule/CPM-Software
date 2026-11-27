import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, notify, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const grantSchema = z.object({
  managerId: z.string().min(1),
  maxAmount: z.coerce.number().positive("Limit must be greater than 0"),
  projectIds: z.array(z.string()).min(1, "Select at least one project"),
  expiresAt: z.coerce.date(),
});

export async function GET() {
  try {
    const auth = await requireRoles("CEO");
    const rows = await db.delegation.findMany({
      where: { firmId: auth.firm.id },
      orderBy: { createdAt: "desc" },
    });
    const managers = await db.user.findMany({
      where: { firmId: auth.firm.id, role: "MANAGER", active: true },
      select: { id: true, name: true },
    });
    const projects = await db.project.findMany({ where: { firmId: auth.firm.id }, select: { id: true, name: true } });
    const managerNames = Object.fromEntries(managers.map((m) => [m.id, m.name]));
    return NextResponse.json({
      delegations: rows.map((d) => ({ ...d, managerName: managerNames[d.managerId] ?? d.managerId, expired: d.expiresAt.getTime() < Date.now() || !d.active })),
      managers,
      projects,
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO");
    const body = grantSchema.parse(await req.json());
    if (body.expiresAt.getTime() <= Date.now()) {
      return err("INVALID_INPUT", "Expiry must be in the future", 400);
    }
    const manager = await db.user.findFirst({ where: { id: body.managerId, firmId: auth.firm.id, role: "MANAGER", active: true } });
    if (!manager) return err("NOT_FOUND", "Manager not found in your firm", 404);

    const delegation = await db.delegation.create({
      data: {
        firmId: auth.firm.id,
        managerId: body.managerId,
        maxAmount: body.maxAmount,
        projectIds: JSON.stringify(body.projectIds),
        expiresAt: body.expiresAt,
        grantedById: auth.user.id,
      },
    });
    await notify({
      firmId: auth.firm.id,
      userId: body.managerId,
      type: "DELEGATION_GRANTED",
      title: "Approval delegation granted",
      message: `You can approve requests up to ${body.maxAmount} until ${body.expiresAt.toDateString()}`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "DELEGATION_GRANT",
      entityType: "DELEGATION",
      entityId: delegation.id,
      detail: `${manager.name}: max ${body.maxAmount}, ${body.projectIds.length} project(s), until ${body.expiresAt.toISOString()}`,
    });
    return NextResponse.json({ delegation }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
