import { NextRequest, NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { getEditionClient, enterEdition } from "@/lib/db";
import { verifySuperToken, SAAS_SUPER_COOKIE } from "@/lib/session";
import { hashPassword } from "@/lib/password";
import { err, handleError, HttpError } from "@/lib/server";

export const dynamic = "force-dynamic";

/**
 * Super admin tenant actions (db/saas.db).
 * PATCH /api/real/saas/super/tenants/[id]  { action, ...payload }
 *
 *   activate        { months? }  -> ACTIVE + extends expiry (default 12 months)
 *   extend          { months }   -> push expiresAt out, keep status
 *   expire                       -> EXPIRED now
 *   suspend                      -> SUSPENDED (blocks login, keeps data)
 *   resume                        -> back to ACTIVE
 *   revoke                        -> REVOKED (terminal, login refused)
 *   set-plan        { plan }     -> BASIC | PRO | ENTERPRISE
 *   reset-password  { password } -> new password for the tenant's CEO
 */

const actionSchema = z.object({
  action: z.enum(["activate", "extend", "expire", "suspend", "resume", "revoke", "set-plan", "reset-password"]),
  months: z.number().int().min(1).max(36).optional(),
  plan: z.enum(["BASIC", "PRO", "ENTERPRISE"]).optional(),
  password: z.string().min(8, "Password needs at least 8 characters").max(72).optional(),
});

async function requireOperator() {
  // Super admin token: Authorization bearer header (embedded previews) or cookie.
  const store = await cookies();
  const h = await headers();
  const authHeader = h.get("authorization");
  const bearer = authHeader?.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : null;
  const session = verifySuperToken(bearer ?? store.get(SAAS_SUPER_COOKIE)?.value);
  if (!session) throw new HttpError("UNAUTHORIZED", "Super admin sign in required", 401);
  enterEdition("saas");
  return getEditionClient("saas");
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const client = await requireOperator();
    const { id } = await ctx.params;
    const input = actionSchema.parse(await req.json());

    const firm = await client.firm.findUnique({
      where: { id },
      include: { subscription: true, users: { where: { role: "CEO" }, orderBy: { createdAt: "asc" } } },
    });
    if (!firm) return err("NOT_FOUND", "Tenant not found", 404);

    const now = new Date();

    switch (input.action) {
      case "activate": {
        const months = input.months ?? 12;
        const base =
          firm.subscription?.expiresAt && firm.subscription.expiresAt > now
            ? firm.subscription.expiresAt
            : now;
        await client.subscription.upsert({
          where: { firmId: firm.id },
          create: {
            firmId: firm.id,
            plan: input.plan ?? firm.subscription?.plan ?? "BASIC",
            status: "ACTIVE",
            expiresAt: new Date(base.getTime() + months * 30 * 24 * 60 * 60 * 1000),
          },
          update: {
            status: "ACTIVE",
            ...(input.plan ? { plan: input.plan } : {}),
            expiresAt: new Date(base.getTime() + months * 30 * 24 * 60 * 60 * 1000),
          },
        });
        break;
      }
      case "extend": {
        if (!input.months) return err("INVALID_INPUT", "months is required for extend", 400);
        if (!firm.subscription) return err("NO_SUBSCRIPTION", "No subscription on this tenant", 409);
        const base = firm.subscription.expiresAt && firm.subscription.expiresAt > now ? firm.subscription.expiresAt : now;
        await client.subscription.update({
          where: { firmId: firm.id },
          data: { expiresAt: new Date(base.getTime() + input.months * 30 * 24 * 60 * 60 * 1000) },
        });
        break;
      }
      case "expire": {
        if (!firm.subscription) return err("NO_SUBSCRIPTION", "No subscription on this tenant", 409);
        await client.subscription.update({
          where: { firmId: firm.id },
          data: { status: "EXPIRED", expiresAt: now },
        });
        break;
      }
      case "suspend": {
        if (!firm.subscription) return err("NO_SUBSCRIPTION", "No subscription on this tenant", 409);
        await client.subscription.update({ where: { firmId: firm.id }, data: { status: "SUSPENDED" } });
        break;
      }
      case "resume": {
        if (!firm.subscription) return err("NO_SUBSCRIPTION", "No subscription on this tenant", 409);
        const stillValid = firm.subscription.expiresAt && firm.subscription.expiresAt > now;
        await client.subscription.update({
          where: { firmId: firm.id },
          data: { status: stillValid ? "ACTIVE" : "EXPIRED" },
        });
        break;
      }
      case "revoke": {
        if (!firm.subscription) return err("NO_SUBSCRIPTION", "No subscription on this tenant", 409);
        await client.subscription.update({ where: { firmId: firm.id }, data: { status: "REVOKED" } });
        break;
      }
      case "set-plan": {
        if (!input.plan) return err("INVALID_INPUT", "plan is required for set-plan", 400);
        await client.subscription.upsert({
          where: { firmId: firm.id },
          create: { firmId: firm.id, plan: input.plan, status: "TRIAL", expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) },
          update: { plan: input.plan },
        });
        break;
      }
      case "reset-password": {
        if (!input.password) return err("INVALID_INPUT", "password is required for reset-password", 400);
        const ceo = firm.users[0];
        if (!ceo) return err("NO_ADMIN", "This tenant has no CEO account to reset", 409);
        await client.user.update({
          where: { id: ceo.id },
          data: { passwordHash: hashPassword(input.password), failedAttempts: 0, lockedUntil: null },
        });
        break;
      }
    }

    const updated = await client.firm.findUnique({
      where: { id: firm.id },
      include: { subscription: true },
    });

    return NextResponse.json({
      ok: true,
      subscription: updated?.subscription
        ? {
            plan: updated.subscription.plan,
            status: updated.subscription.status,
            startsAt: updated.subscription.startsAt,
            expiresAt: updated.subscription.expiresAt,
          }
        : null,
    });
  } catch (e) {
    return handleError(e);
  }
}
