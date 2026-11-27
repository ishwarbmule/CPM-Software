import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const editSchema = z.object({
  name: z.string().min(2).trim().optional(),
  phone: z.string().trim().optional(),
  role: z.enum(["CEO", "MANAGER", "SITE_ENGINEER", "SUPERVISOR", "MACHINE_OPERATOR", "FINANCE", "AUDITOR"]).optional(),
  password: z.string().min(4, "Password must be at least 4 characters").optional(),
  active: z.boolean().optional(),
});

/** DELETE: remove a team account (CEO only). The firm's single CEO account is protected. */
export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO");
    const { id } = await params;
    const user = await db.user.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!user) return err("NOT_FOUND", "User not found", 404);
    if (user.role === "CEO") return err("INVALID_INPUT", "The CEO account cannot be deleted. Deactivate it instead via a successor handover.", 400);
    if (user.id === auth.user.id) return err("INVALID_INPUT", "You cannot delete your own account", 400);

    // Detach assignments first (foreign keys), then remove the account.
    await db.projectAssignment.updateMany({ where: { userId: user.id }, data: { active: false } });
    try {
      await db.user.delete({ where: { id: user.id } });
    } catch (e) {
      // Members who created ledger entries, approvals, requests etc. are referenced
      // by those records - offer deactivation instead of a hard delete.
      if (typeof e === "object" && e && "code" in e && (e as { code?: string }).code === "P2003") {
        return err(
          "CONSTRAINT",
          `${user.name} has linked work records (ledger entries, approvals, requests). Deactivate the account instead of deleting it.`,
          409,
        );
      }
      throw e;
    }

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "USER_DELETE",
      entityType: "USER",
      entityId: id,
      detail: `${user.name} (${user.role}) removed`,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}

/** PATCH: edit a team account - profile fields, role (access level), password reset, activation. */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO");
    const { id } = await params;
    const body = editSchema.parse(await req.json());
    const user = await db.user.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!user) return err("NOT_FOUND", "User not found", 404);

    // Role change guards: the firm keeps exactly one CEO, and a CEO cannot lock themselves out.
    if (body.role && body.role !== user.role) {
      if (user.role === "CEO") return err("INVALID_INPUT", "The firm's CEO role cannot be changed. Delete and recreate is blocked too - the account stays.", 400);
      if (body.role === "CEO") return err("INVALID_INPUT", "The firm can have only one CEO account", 400);
    }
    if (user.id === auth.user.id && body.active === false) {
      return err("INVALID_INPUT", "You cannot deactivate your own account", 400);
    }

    const data: Record<string, unknown> = {};
    if (body.name !== undefined) data.name = body.name;
    if (body.phone !== undefined) data.phone = body.phone || null;
    if (body.role !== undefined && body.role !== user.role) data.role = body.role;
    if (body.active !== undefined) data.active = body.active;
    if (body.password) data.passwordHash = hashPassword(body.password);
    if (body.password) data.failedAttempts = 0; // password reset clears any lockout

    const updated = await db.user.update({
      where: { id: user.id },
      data,
      select: { id: true, username: true, name: true, role: true, phone: true, active: true },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: body.password ? "USER_PASSWORD_RESET" : "USER_UPDATE",
      entityType: "USER",
      entityId: user.id,
      detail: `${updated.name} (${updated.role})`,
    });
    return NextResponse.json({ user: updated });
  } catch (e) {
    return handleError(e);
  }
}
