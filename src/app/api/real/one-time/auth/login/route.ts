import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getEditionClient, enterEdition } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createSessionToken, sessionCookieOptions, requestProto } from "@/lib/session";
import { EDITION_COOKIE } from "@/lib/editions";
import { err, handleError } from "@/lib/server";

export const dynamic = "force-dynamic";

/**
 * One-time license edition sign-in (db/one-time.db).
 * Blocked until a license is ACTIVATED; then the buyer's CEO account (and any
 * team accounts they create in the Admin Panel) sign in here.
 */

const bodySchema = z.object({
  username: z.string().min(1, "Username is required").trim(),
  password: z.string().min(1, "Password is required"),
  requireRole: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    enterEdition("one-time");
    const client = getEditionClient("one-time");
    const { username, password, requireRole } = bodySchema.parse(await req.json());

    const license = await client.license.findFirst({ where: { status: "ACTIVATED" } });
    if (!license) {
      return err(
        "LICENSE_NOT_ACTIVATED",
        "This copy of DE-CPM has not been activated yet. Activate it with your license key first.",
        403,
      );
    }

    const candidates = await client.user.findMany({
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
        const lock = attempts >= 5 ? new Date(Date.now() + 15 * 60000) : null;
        await client.user.update({
          where: { id: candidate.id },
          data: { failedAttempts: attempts, lockedUntil: lock },
        });
      }
      return err("INVALID_CREDENTIALS", "Invalid username or password", 401);
    }

    if (requireRole && matched.role !== requireRole) {
      return err(
        "WRONG_PORTAL",
        `This login is reserved for "${requireRole}" accounts. Your account is "${matched.role}" - use the main sign-in instead.`,
        403,
      );
    }

    await client.user.update({
      where: { id: matched.id },
      data: { failedAttempts: 0, lockedUntil: null },
    });

    const token = createSessionToken(matched.id, matched.firmId, matched.role, "one-time");
    const res = NextResponse.json({
      user: {
        id: matched.id,
        name: matched.name,
        role: matched.role,
        username: matched.username,
        firmId: matched.firmId,
      },
      firm: { id: matched.firm.id, name: matched.firm.name, taxType: matched.firm.taxType },
      edition: "one-time",
      token,
    });
    res.cookies.set(EDITION_COOKIE["one-time"], token, sessionCookieOptions(requestProto(req)));
    return res;
  } catch (e) {
    return handleError(e);
  }
}
