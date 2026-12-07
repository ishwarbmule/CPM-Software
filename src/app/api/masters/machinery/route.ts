import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

/**
 * MACHINERY LIBRARY (Requirements & Masters)
 * GET    -> prebuilt machinery types (firmId = null) + this firm's own entries
 * POST   -> add a firm-owned machinery type / model (type, name, fuel per hour)
 * DELETE -> remove a firm-owned entry (?id=) - prebuilt rows are shared and protected
 */

export async function GET() {
  try {
    const auth = await requireAuth();
    const machinery = await db.machineryMaster.findMany({
      where: { OR: [{ firmId: null }, { firmId: auth.firm.id }] },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    });
    return NextResponse.json({ machinery });
  } catch (e) {
    return handleError(e);
  }
}

const createSchema = z.object({
  type: z.string().min(2, "Machinery type is required").trim(),
  name: z.string().trim().optional(),
  examples: z.string().trim().optional(),
  avgFuelPerHour: z.coerce.number().min(0).max(200).optional(),
  isCustom: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER");
    const body = createSchema.parse(await req.json());

    const clash = await db.machineryMaster.findFirst({
      where: {
        type: { equals: body.type, mode: "insensitive" },
        name: body.name ? { equals: body.name, mode: "insensitive" } : null,
        OR: [{ firmId: null }, { firmId: auth.firm.id }],
      },
    });
    if (clash) return err("CONFLICT", `"${body.name ? `${body.type} - ${body.name}` : body.type}" is already in the machinery library`, 409);

    const machinery = await db.machineryMaster.create({
      data: {
        type: body.type,
        name: body.name || null,
        examples: body.examples || null,
        avgFuelPerHour: body.avgFuelPerHour ?? 0,
        firmId: auth.firm.id,
        isCustom: body.isCustom ?? true,
        createdById: auth.user.id,
      },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MACHINERY_MASTER_ADD",
      entityType: "MACHINERY_MASTER",
      entityId: machinery.id,
      detail: machinery.name ? `${machinery.type} - ${machinery.name}` : machinery.type,
    });

    return NextResponse.json({ machinery }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO");
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return err("INVALID_INPUT", "id is required", 400);

    const machinery = await db.machineryMaster.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!machinery) return err("NOT_FOUND", "Machinery not found (prebuilt library rows are shared and cannot be deleted)", 404);

    await db.machineryMaster.delete({ where: { id: machinery.id } });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MACHINERY_MASTER_DELETE",
      entityType: "MACHINERY_MASTER",
      entityId: machinery.id,
      detail: machinery.name ? `${machinery.type} - ${machinery.name}` : machinery.type,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
