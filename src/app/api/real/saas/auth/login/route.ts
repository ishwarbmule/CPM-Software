import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getEditionClient, enterEdition } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createSessionToken, sessionCookieOptions, requestProto } from "@/lib/session";
import { EDITION_COOKIE } from "@/lib/editions";
import { err, handleError } from "@/lib/server";

export const dynamic = "force-dynamic";

/**
 * DE-CPM Cloud (subscription edition) sign-in (db/saas.db).
 * Tenant firms are provisioned by the super admin at /real/saas/super; the
 * login is gated on the firm's Subscription: TRIAL or ACTIVE with a future
 * expiresAt. Expired / suspended / revoked firms get a clear refusal.
 */

const bodySchema = z.object({
  username: z.string().min(1, "Username is required").trim(),
  password: z.string().min(1, "Password is required"),
  requireRole: z.string().optional(),
});

const STATUS_MESSAGES: Record<string, string> = {
  EXPIRED: "Your DE-CPM Cloud subscription has expired. Renew with your account manager to regain access.",
  SUSPENDED: "Your DE-CPM Cloud subscription is suspended. Contact DE-CPM support to restore access.",
  REVOKED: "Your DE-CPM Cloud subscription has been revoked. Contact DE-CPM support.",
  NO_SUBSCRIPTION: "No subscription is linked to this account yet. Contact DE-CPM support.",
};

export async function POST(req: NextRequest) {
  try {
    enterEdition("saas");
    const client = getEditionClient("saas");
    const { username, password, requireRole } = bodySchema.parse(await req.json());

    const candidates = await client.user.findMany({
      where: { username, active: true },
      include: { firm: { select: { id: true, name: true, taxType: true } } },
    });

    if (candidates.length === 0) {
      return err("INVALID_CREDENTIALS", "Invalid username or password", 401);
    }

    // Subscription gate BEFORE the password check so blocked tenants get the
    // billing message (and no lockout counter increments for the wrong reason).
    const sub = await client.subscription.findUnique({
      where: { firmId: candidates[0].firmId },
    });
    const expiredByDate = sub?.expiresAt ? sub.expiresAt.getTime() <= Date.now() : false;
    if (!sub) {
      return err("NO_SUBSCRIPTION", STATUS_MESSAGES.NO_SUBSCRIPTION, 403);
    }
    if (sub.status === "SUSPENDED" || sub.status === "REVOKED") {
      return err(`SUBSCRIPTION_${sub.status}`, STATUS_MESSAGES[sub.status], 403);
    }
    if (sub.status === "EXPIRED" || (sub.status !== "TRIAL" && sub.status !== "ACTIVE") || expiredByDate) {
      return err("SUBSCRIPTION_EXPIRED", STATUS_MESSAGES.EXPIRED, 403);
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

    const token = createSessionToken(matched.id, matched.firmId, matched.role, "saas");
    const res = NextResponse.json({
      user: {
        id: matched.id,
        name: matched.name,
        role: matched.role,
        username: matched.username,
        firmId: matched.firmId,
      },
      firm: { id: matched.firm.id, name: matched.firm.name, taxType: matched.firm.taxType },
      edition: "saas",
      subscription: { plan: sub.plan, status: sub.status, expiresAt: sub.expiresAt },
      token,
    });
    res.cookies.set(EDITION_COOKIE.saas, token, sessionCookieOptions(requestProto(req)));
    return res;
  } catch (e) {
    return handleError(e);
  }
}
