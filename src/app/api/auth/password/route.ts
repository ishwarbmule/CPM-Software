import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { audit, err, handleError, requireAuth } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const schema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(4, "New password must be at least 4 characters"),
});

/**
 * Self-service password change. Available to every signed-in account
 * (admin panel Security tab and the main Settings section).
 */
export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAuth();
    const body = schema.parse(await req.json());

    const user = await db.user.findUnique({ where: { id: auth.user.id } });
    if (!user) return err("NOT_FOUND", "Account not found", 404);

    if (!verifyPassword(body.currentPassword, user.passwordHash)) {
      return err("INVALID_INPUT", "The current password you entered is incorrect", 400);
    }
    if (verifyPassword(body.newPassword, user.passwordHash)) {
      return err("INVALID_INPUT", "The new password must be different from the current one", 400);
    }

    await db.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashPassword(body.newPassword),
        failedAttempts: 0,
        lockedUntil: null,
      },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "PASSWORD_CHANGE",
      entityType: "USER",
      entityId: user.id,
      detail: "Self-service password change",
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
