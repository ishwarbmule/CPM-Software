import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(2, "Subcontractor name is required").trim(),
  trade: z.string().min(2, "Trade is required").trim(),
  phone: z.string().trim().optional(),
  gstin: z.string().trim().optional(),
  pan: z.string().trim().optional(),
  tdsRate: z.coerce.number().min(0, "TDS rate cannot be negative").max(100, "TDS rate cannot exceed 100").default(1),
  retentionPercent: z.coerce
    .number()
    .min(0, "Retention cannot be negative")
    .max(100, "Retention cannot exceed 100")
    .default(5),
});

/** GST vocabulary rule: non-GST firms never see GST data. */
function stripGst<T extends { gstin?: string | null }>(row: T, taxType: string): T {
  return taxType === "NON_GST" ? { ...row, gstin: undefined } : row;
}

export async function GET() {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "AUDITOR");
    const subcontractors = await db.subcontractor.findMany({
      where: { firmId: auth.firm.id },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({
      subcontractors: subcontractors.map((s) => stripGst(s, auth.firm.taxType)),
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE");
    const body = createSchema.parse(await req.json());
    const subcontractor = await db.subcontractor.create({
      data: {
        firmId: auth.firm.id,
        name: body.name,
        trade: body.trade,
        phone: body.phone ?? null,
        gstin: body.gstin ?? null,
        pan: body.pan ?? null,
        tdsRate: body.tdsRate,
        retentionPercent: body.retentionPercent,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "SUBCONTRACTOR_CREATE",
      entityType: "SUBCONTRACTOR",
      entityId: subcontractor.id,
      detail: `${subcontractor.name} (${subcontractor.trade}), TDS ${subcontractor.tdsRate}%, retention ${subcontractor.retentionPercent}%`,
    });
    return NextResponse.json({ subcontractor: stripGst(subcontractor, auth.firm.taxType) }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
