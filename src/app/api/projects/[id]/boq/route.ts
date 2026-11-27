import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const addSchema = z.object({
  itemNo: z.string().min(1, "Item number is required").trim(),
  description: z.string().min(3, "Description is required").trim(),
  unit: z.string().min(1, "Unit is required").trim(),
  estQty: z.coerce.number().positive("Quantity must be greater than 0"),
  rate: z.coerce.number().min(0),
  category: z.string().trim().optional(),
});

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO");
    const { id } = await params;
    const project = await db.project.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);
    const body = addSchema.parse(await req.json());

    const item = await db.boqItem.create({
      data: {
        firmId: auth.firm.id,
        projectId: id,
        itemNo: body.itemNo,
        description: body.description,
        unit: body.unit,
        estQty: body.estQty,
        rate: body.rate,
        amount: Math.round(body.estQty * body.rate * 100) / 100,
        category: body.category ?? null,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "BOQ_ADD",
      entityType: "BOQ_ITEM",
      entityId: item.id,
      detail: `${item.itemNo} added to ${project.name}`,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
