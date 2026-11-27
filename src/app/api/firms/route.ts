import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { audit, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

/** Session firm profile (for Settings). */
export async function GET() {
  try {
    const auth = await requireAuth();
    const firm = await db.firm.findUnique({ where: { id: auth.firm.id } });
    if (!firm) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Firm not found" } }, { status: 404 });
    return NextResponse.json({ firm });
  } catch (e) {
    return handleError(e);
  }
}

const bodySchema = z.object({
  name: z.string().min(2).trim(),
  taxType: z.enum(["GST", "NON_GST"]),
  gstin: z.string().trim().optional(),
  pan: z.string().trim().optional(),
  state: z.string().trim().optional(),
  exemptionReason: z.string().trim().optional(),
  exemptionReference: z.string().trim().optional(),
  address: z.string().trim().optional(),
  adminUsername: z.string().min(3).trim(),
  adminPassword: z.string().min(4),
  adminName: z.string().min(2).trim(),
});

/** Create a new firm with its first CEO account (login page "Create New Firm"). */
export async function POST(req: NextRequest) {
  try {
    const body = bodySchema.parse(await req.json());
    if (body.taxType === "GST" && !body.gstin) {
      return NextResponse.json({ error: { code: "INVALID_INPUT", message: "GSTIN is required for a GST firm" } }, { status: 400 });
    }
    if (body.taxType === "NON_GST" && !body.exemptionReason) {
      return NextResponse.json({ error: { code: "INVALID_INPUT", message: "Exemption reason is required for a non-GST firm" } }, { status: 400 });
    }

    const existing = await db.user.findFirst({
      where: { username: body.adminUsername, firm: { taxType: body.taxType } },
    });
    if (existing) {
      return NextResponse.json({ error: { code: "CONFLICT", message: "This username already exists in a firm with the same tax type" } }, { status: 409 });
    }

    const firm = await db.firm.create({
      data: {
        name: body.name,
        taxType: body.taxType,
        gstin: body.gstin ?? null,
        pan: body.pan ?? null,
        state: body.state ?? null,
        exemptionReason: body.exemptionReason ?? null,
        exemptionReference: body.exemptionReference ?? null,
        address: body.address ?? null,
        users: {
          create: {
            username: body.adminUsername,
            passwordHash: hashPassword(body.adminPassword),
            name: body.adminName,
            role: "CEO",
          },
        },
      },
      include: { users: true },
    });

    const ceo = firm.users[0];
    await audit({
      firmId: firm.id,
      userId: ceo.id,
      userName: ceo.name,
      action: "FIRM_CREATE",
      entityType: "FIRM",
      entityId: firm.id,
      detail: `Firm ${firm.name} (${firm.taxType}) created`,
    });

    return NextResponse.json({ firm: { id: firm.id, name: firm.name, taxType: firm.taxType } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

const patchSchema = z.object({
  name: z.string().min(2, "Firm name is required").trim().optional(),
  gstin: z.string().trim().optional(),
  pan: z.string().trim().optional(),
  state: z.string().trim().optional(),
  exemptionReason: z.string().trim().optional(),
  exemptionReference: z.string().trim().optional(),
  address: z.string().trim().optional(),
});

/**
 * PATCH: edit firm details (admin panel -> Firm Details; CEO only).
 * The tax treatment (GST / Non-GST) is fixed at registration - every record in
 * the ledger depends on it - so it is deliberately not editable here.
 */
export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO");
    const body = patchSchema.parse(await req.json());
    const firm = await db.firm.findUnique({ where: { id: auth.firm.id } });
    if (!firm) return err("NOT_FOUND", "Firm not found", 404);

    const data: Record<string, unknown> = {};
    if (body.name !== undefined) data.name = body.name;
    if (body.gstin !== undefined) data.gstin = body.gstin || null;
    if (body.pan !== undefined) data.pan = body.pan || null;
    if (body.state !== undefined) data.state = body.state || null;
    if (body.exemptionReason !== undefined) data.exemptionReason = body.exemptionReason || null;
    if (body.exemptionReference !== undefined) data.exemptionReference = body.exemptionReference || null;
    if (body.address !== undefined) data.address = body.address || null;

    const updated = await db.firm.update({ where: { id: firm.id }, data });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "FIRM_UPDATE",
      entityType: "FIRM",
      entityId: firm.id,
      detail: `Firm details updated: ${updated.name}`,
    });

    return NextResponse.json({ firm: updated });
  } catch (e) {
    return handleError(e);
  }
}
