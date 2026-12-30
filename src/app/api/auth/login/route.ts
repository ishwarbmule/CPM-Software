import { NextRequest, NextResponse } from "next/server";
import { db, enterEdition } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createSessionToken, sessionCookieOptions, SESSION_COOKIE, requestProto } from "@/lib/session";
import { audit, err, handleError } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  username: z.string().min(1, "Username is required").trim(),
  password: z.string().min(1, "Password is required"),
  // Portal gating: dedicated login URLs (admin panel, analyst console, team
  // logins) pass the role they serve. Credentials that match a different role
  // are rejected with WRONG_PORTAL - no lockout penalty, the password was right.
  requireRole: z.string().optional(),
});

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export async function POST(req: NextRequest) {
  try {
    // Demo edition sign-in: pin this request (and the issued token) to the demo (public) schema.
    enterEdition("demo");
    const { username, password, requireRole } = bodySchema.parse(await req.json());

    const candidates = await db.user.findMany({
      where: { username, active: true },
      include: { firm: { select: { id: true, name: true, taxType: true } } },
    });

    if (candidates.length === 0) {
      return err("INVALID_CREDENTIALS", "Invalid username or password", 401);
    }

    const locked = candidates.find((c) => c.lockedUntil && c.lockedUntil.getTime() > Date.now());
    if (locked) {
      const mins = Math.max(1, Math.ceil((locked.lockedUntil!.getTime() - Date.now()) / 60000));
      return err("ACCOUNT_LOCKED", `Account locked after too many failed attempts. Try again in ${mins} min.`, 423);
    }

    type Candidate = (typeof candidates)[number];
    let matched: Candidate | null = null;
    for (const candidate of candidates) {
      if (verifyPassword(password, candidate.passwordHash)) {
        matched = candidate;
        break;
      }
    }

    if (!matched) {
      for (const candidate of candidates) {
        const attempts = candidate.failedAttempts + 1;
        const lock = attempts >= MAX_ATTEMPTS ? new Date(Date.now() + LOCK_MINUTES * 60000) : null;
        await db.user.update({
          where: { id: candidate.id },
          data: { failedAttempts: attempts, lockedUntil: lock },
        });
        if (lock) {
          await audit({
            firmId: candidate.firmId,
            userId: candidate.id,
            action: "ACCOUNT_LOCKED",
            entityType: "USER",
            entityId: candidate.id,
            detail: `${MAX_ATTEMPTS} failed login attempts; locked for ${LOCK_MINUTES} minutes`,
          });
        }
      }
      return err("INVALID_CREDENTIALS", "Invalid username or password", 401);
    }

    // Dedicated portal URL (admin panel / analyst console / team logins):
    // the account exists and the password is correct, but it belongs to a
    // different team. Point the person to the right login - no lockout.
    if (requireRole && matched.role !== requireRole) {
      return err(
        "WRONG_PORTAL",
        `This login is reserved for "${requireRole}" accounts. Your account is "${matched.role}" - use the main sign-in instead.`,
        403,
      );
    }

    await db.user.update({
      where: { id: matched.id },
      data: { failedAttempts: 0, lockedUntil: null },
    });
    await audit({
      firmId: matched.firmId,
      userId: matched.id,
      userName: matched.name,
      action: "LOGIN",
      entityType: "USER",
      entityId: matched.id,
      detail: `Signed in to firm ${matched.firm.name}`,
    });

    const token = createSessionToken(matched.id, matched.firmId, matched.role, "demo");
    const res = NextResponse.json({
      user: {
        id: matched.id,
        name: matched.name,
        role: matched.role,
        username: matched.username,
        firmId: matched.firmId,
      },
      firm: { id: matched.firm.id, name: matched.firm.name, taxType: matched.firm.taxType },
      // Token lets embedded previews keep the session when cookies are blocked.
      token,
    });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(requestProto(req)));
    return res;
  } catch (e) {
    return handleError(e);
  }
}
