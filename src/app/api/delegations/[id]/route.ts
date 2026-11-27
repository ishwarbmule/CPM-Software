import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, notify, requireRoles } from "@/lib/server";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** Revoke a delegation. */
export async function PATCH(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO");
    const { id } = await params;
    const delegation = await db.delegation.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!delegation) return err("NOT_FOUND", "Delegation not found", 404);
    if (!delegation.active) return err("CONFLICT", "Delegation already revoked", 409);

    await db.delegation.update({ where: { id }, data: { active: false, revokedAt: new Date() } });
    await notify({
      firmId: auth.firm.id,
      userId: delegation.managerId,
      type: "DELEGATION_REVOKED",
      title: "Approval delegation revoked",
      message: "Your delegated approval authority was revoked by the CEO",
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "DELEGATION_REVOKE",
      entityType: "DELEGATION",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
