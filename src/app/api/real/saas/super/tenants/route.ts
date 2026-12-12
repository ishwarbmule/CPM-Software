import { NextRequest, NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { getEditionClient, enterEdition } from "@/lib/db";
import { verifySuperToken, SAAS_SUPER_COOKIE } from "@/lib/session";
import { hashPassword } from "@/lib/password";
import { err, handleError, HttpError } from "@/lib/server";

export const dynamic = "force-dynamic";

/**
 * Super admin tenant management (db/saas.db).
 *
 * GET  /api/real/saas/super/tenants
 *      -> all firms with subscription, admin user and usage counters
 *
 * POST /api/real/saas/super/tenants
 *      { firmName, adminName, adminUsername, adminPassword, plan, trialDays? }
 *      -> provisions Firm + CEO + Subscription (TRIAL for trialDays or ACTIVE)
 *
 * Only the super admin operator (decpm_saas_super_session) may call these.
 */

async function requireOperator() {
  // Super admin token: Authorization bearer header (embedded previews) or cookie.
  const store = await cookies();
  const h = await headers();
  const authHeader = h.get("authorization");
  const bearer = authHeader?.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : null;
  const session = verifySuperToken(bearer ?? store.get(SAAS_SUPER_COOKIE)?.value);
  if (!session) throw new HttpError("UNAUTHORIZED", "Super admin sign in required", 401);
  enterEdition("saas");
  const client = getEditionClient("saas");
  const operator = await client.saasOperator.findUnique({ where: { id: session.oid } });
  if (!operator || !operator.active) throw new HttpError("UNAUTHORIZED", "Super admin sign in required", 401);
  return client;
}

export async function GET() {
  try {
    const client = await requireOperator();

    const firms = await client.firm.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        subscription: true,
        users: { select: { id: true, name: true, role: true, username: true, active: true } },
        projects: { select: { id: true } },
      },
    });

    const tenants = firms.map((f) => ({
      id: f.id,
      name: f.name,
      createdAt: f.createdAt,
      admin:
        f.users.find((u) => u.role === "CEO" && u.active) ??
        f.users.find((u) => u.role === "CEO") ??
        null,
      userCount: f.users.filter((u) => u.active).length,
      projectCount: f.projects.length,
      subscription: f.subscription
        ? {
            plan: f.subscription.plan,
            status: f.subscription.status,
            startsAt: f.subscription.startsAt,
            expiresAt: f.subscription.expiresAt,
            notes: f.subscription.notes,
          }
        : null,
    }));

    return NextResponse.json({ tenants });
  } catch (e) {
    return handleError(e);
  }
}

const createSchema = z.object({
  firmName: z.string().min(2).max(80).trim(),
  adminName: z.string().min(2).max(60).trim(),
  adminUsername: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9._-]+$/, "Username can contain letters, numbers, dot, dash, underscore only"),
  adminPassword: z.string().min(8, "Password needs at least 8 characters").max(72),
  plan: z.enum(["BASIC", "PRO", "ENTERPRISE"]),
  status: z.enum(["TRIAL", "ACTIVE"]).default("TRIAL"),
  trialDays: z.number().int().min(1).max(90).default(14),
  months: z.number().int().min(1).max(36).optional(),
  notes: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const client = await requireOperator();
    const input = createSchema.parse(await req.json());

    const existingFirm = await client.firm.findFirst({ where: { name: input.firmName } });
    if (existingFirm) {
      return err("FIRM_EXISTS", "A tenant with that name already exists.", 409);
    }

    const expiresAt =
      input.status === "TRIAL"
        ? new Date(Date.now() + input.trialDays * 24 * 60 * 60 * 1000)
        : new Date(Date.now() + (input.months ?? 12) * 30 * 24 * 60 * 60 * 1000);

    const result = await client.$transaction(async (tx) => {
      const firm = await tx.firm.create({ data: { name: input.firmName, taxType: "GST" } });
      const admin = await tx.user.create({
        data: {
          firmId: firm.id,
          username: input.adminUsername,
          passwordHash: hashPassword(input.adminPassword),
          name: input.adminName,
          role: "CEO",
        },
      });
      const subscription = await tx.subscription.create({
        data: {
          firmId: firm.id,
          plan: input.plan,
          status: input.status,
          expiresAt,
          notes: input.notes ?? null,
        },
      });
      return { firm, admin, subscription };
    });

    return NextResponse.json({
      ok: true,
      tenant: {
        id: result.firm.id,
        name: result.firm.name,
        admin: { id: result.admin.id, username: result.admin.username, name: result.admin.name },
        subscription: {
          plan: result.subscription.plan,
          status: result.subscription.status,
          expiresAt: result.subscription.expiresAt,
        },
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
