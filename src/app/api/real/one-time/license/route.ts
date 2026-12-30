import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getEditionClient, enterEdition } from "@/lib/db";
import { err, handleError } from "@/lib/server";
import { hashPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

/**
 * One-time license edition - activation endpoint (runs against the "one_time" Postgres schema).
 *
 * GET  /api/real/one-time/license
 *      -> { activated, company?, activatedAt? }
 *
 * POST /api/real/one-time/license
 *      { licenseKey, companyName, adminName, adminUsername, adminPassword }
 *      -> validates an UNACTIVATED key, provisions the firm + its first CEO
 *         account in one transaction, marks the license ACTIVATED.
 */

export async function GET() {
  try {
    const client = getEditionClient("one-time");
    const activated = await client.license.findFirst({ where: { status: "ACTIVATED" } });
    return NextResponse.json({
      activated: Boolean(activated),
      company: activated?.company ?? null,
      activatedAt: activated?.activatedAt ?? null,
    });
  } catch (e) {
    return handleError(e);
  }
}

const activateSchema = z.object({
  licenseKey: z
    .string()
    .trim()
    .regex(/^DECPM-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/, "License key must look like DECPM-XXXX-XXXX-XXXX"),
  companyName: z.string().min(2, "Company name is required").trim().max(80),
  adminName: z.string().min(2, "Admin name is required").trim().max(60),
  adminUsername: z
    .string()
    .trim()
    .min(3, "Username needs at least 3 characters")
    .max(30)
    .regex(/^[a-zA-Z0-9._-]+$/, "Username can contain letters, numbers, dot, dash, underscore only"),
  adminPassword: z.string().min(8, "Password needs at least 8 characters").max(72),
});

export async function POST(req: NextRequest) {
  try {
    enterEdition("one-time");
    const input = activateSchema.parse(await req.json());
    const client = getEditionClient("one-time");

    const license = await client.license.findUnique({ where: { key: input.licenseKey.toUpperCase() } });
    if (!license) {
      return err("LICENSE_INVALID", "This license key does not exist. Check the key you received.", 404);
    }
    if (license.status === "ACTIVATED") {
      return err("LICENSE_USED", "This license has already been activated. Sign in instead.", 409);
    }
    if (license.status === "REVOKED") {
      return err("LICENSE_REVOKED", "This license has been revoked. Contact DE-CPM support.", 403);
    }

    const result = await client.$transaction(async (tx) => {
      const firm = await tx.firm.create({
        data: {
          name: input.companyName,
          taxType: "GST",
        },
      });
      const admin = await tx.user.create({
        data: {
          firmId: firm.id,
          username: input.adminUsername,
          passwordHash: hashPassword(input.adminPassword),
          name: input.adminName,
          role: "CEO",
        },
      });
      const updatedLicense = await tx.license.update({
        where: { id: license.id },
        data: { status: "ACTIVATED", company: input.companyName, activatedAt: new Date() },
      });
      return { firm, admin, license: updatedLicense };
    });

    return NextResponse.json({
      ok: true,
      company: result.firm.name,
      username: result.admin.username,
      activatedAt: result.license.activatedAt,
    });
  } catch (e) {
    return handleError(e);
  }
}
