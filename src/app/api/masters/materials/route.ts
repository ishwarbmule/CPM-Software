import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

/**
 * MATERIAL LIBRARY (Requirements & Masters)
 * GET    -> prebuilt catalogue (firmId = null) + this firm's own entries
 * POST   -> add a firm-owned material (name, category, unit, optional weight)
 * DELETE -> remove a firm-owned entry (?id=) - prebuilt rows are shared and protected
 */

export async function GET() {
  try {
    const auth = await requireAuth();
    const materials = await db.materialMaster.findMany({
      where: { OR: [{ firmId: null }, { firmId: auth.firm.id }] },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
    return NextResponse.json({ materials });
  } catch (e) {
    return handleError(e);
  }
}

const createSchema = z.object({
  name: z.string().min(2, "Material name is required").trim(),
  category: z.string().min(2, "Category is required").trim(),
  primaryUom: z.string().min(1, "Unit of measure is required").trim(),
  secondaryUom: z.string().trim().optional(),
  hsnCode: z.string().trim().optional(),
  weightPerUnit: z.coerce.number().positive("Weight must be greater than zero").optional(),
  weightUnit: z.string().trim().optional(),
  isCustom: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER");
    const body = createSchema.parse(await req.json());

    // One material name per firm (prebuilt + own entries).
    const clash = await db.materialMaster.findFirst({
      where: {
        name: { equals: body.name, mode: "insensitive" },
        OR: [{ firmId: null }, { firmId: auth.firm.id }],
      },
    });
    if (clash) return err("CONFLICT", `"${body.name}" is already in the material library`, 409);

    const material = await db.materialMaster.create({
      data: {
        name: body.name,
        category: body.category,
        primaryUom: body.primaryUom,
        secondaryUom: body.secondaryUom || null,
        hsnCode: body.hsnCode || null,
        weightPerUnit: body.weightPerUnit ?? null,
        weightUnit: body.weightUnit || null,
        firmId: auth.firm.id,
        isCustom: body.isCustom ?? true,
        createdById: auth.user.id,
      },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MATERIAL_MASTER_ADD",
      entityType: "MATERIAL_MASTER",
      entityId: material.id,
      detail: `${material.name} (${material.primaryUom})`,
    });

    return NextResponse.json({ material }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO");
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return err("INVALID_INPUT", "id is required", 400);

    const material = await db.materialMaster.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!material) return err("NOT_FOUND", "Material not found (prebuilt library rows are shared and cannot be deleted)", 404);

    await db.materialMaster.delete({ where: { id: material.id } });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MATERIAL_MASTER_DELETE",
      entityType: "MATERIAL_MASTER",
      entityId: material.id,
      detail: material.name,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
