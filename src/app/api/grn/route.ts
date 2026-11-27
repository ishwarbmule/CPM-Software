import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().min(1),
  poId: z.string().trim().optional(),
  vendorName: z.string().min(2, "Vendor name is required").trim(),
  materialName: z.string().min(2, "Material name is required").trim(),
  qtyReceived: z.coerce.number().positive("Received quantity must be greater than 0"),
  unit: z.string().min(1, "Unit is required").trim(),
  invoiceNumber: z.string().trim().optional(),
  invoiceAmount: z.coerce.number().nonnegative("Invoice amount cannot be negative").optional(),
  gatePassId: z.string().trim().optional(),
  note: z.string().trim().max(300).optional(),
});

/** Yearly per-firm sequence: GRN-2026-0001 (counts GRNs created since Jan 1 of the current year). */
async function nextGrnNumber(firmId: string): Promise<string> {
  const year = new Date().getFullYear();
  const yearStart = new Date(year, 0, 1);
  const count = await db.goodsReceipt.count({ where: { firmId, createdAt: { gte: yearStart } } });
  return `GRN-${year}-${String(count + 1).padStart(4, "0")}`;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "AUDITOR");
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") ?? undefined;
    const rows = await db.goodsReceipt.findMany({
      where: { firmId: auth.firm.id, ...(projectId ? { projectId } : {}) },
      orderBy: { createdAt: "desc" },
    });
    const projects = await db.project.findMany({ where: { firmId: auth.firm.id }, select: { id: true, name: true } });
    const projectNames = new Map<string, string>(projects.map((p) => [p.id, p.name]));
    return NextResponse.json({
      goodsReceipts: rows.map((grn) => ({ ...grn, projectName: projectNames.get(grn.projectId) ?? null })),
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Records material receipt against the firm (optionally linked to a PO / inward gate pass). */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "MANAGER");
    const body = createSchema.parse(await req.json());
    const project = await db.project.findFirst({ where: { id: body.projectId, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);
    if (body.poId) {
      const po = await db.purchaseOrder.findFirst({ where: { id: body.poId, firmId: auth.firm.id } });
      if (!po) return err("NOT_FOUND", "Purchase order not found", 404);
    }
    if (body.gatePassId) {
      const pass = await db.gatePass.findFirst({ where: { id: body.gatePassId, firmId: auth.firm.id } });
      if (!pass) return err("NOT_FOUND", "Gate pass not found", 404);
    }

    const grnNumber = await nextGrnNumber(auth.firm.id);
    const goodsReceipt = await db.goodsReceipt.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        poId: body.poId ?? null,
        grnNumber,
        vendorName: body.vendorName,
        materialName: body.materialName,
        qtyReceived: body.qtyReceived,
        unit: body.unit,
        invoiceNumber: body.invoiceNumber ?? null,
        invoiceAmount: body.invoiceAmount ?? null,
        gatePassId: body.gatePassId ?? null,
        note: body.note ?? null,
        receivedById: auth.user.id,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "GRN_CREATE",
      entityType: "GOODS_RECEIPT",
      entityId: goodsReceipt.id,
      detail: `${grnNumber} - ${body.materialName} x ${body.qtyReceived} ${body.unit} from ${body.vendorName}`,
    });
    return NextResponse.json({ goodsReceipt }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
