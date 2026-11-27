import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, notify, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().min(1),
  vendorId: z.string().trim().optional(),
  vendorName: z.string().min(2, "Vendor name is required").trim(),
  materialName: z.string().min(2, "Material name is required").trim(),
  qty: z.coerce.number().positive("Quantity must be greater than 0"),
  unit: z.string().min(1, "Unit is required").trim(),
  rate: z.coerce.number().positive("Rate must be greater than 0"),
  gstPercent: z
    .coerce.number()
    .min(0, "GST percent cannot be negative")
    .max(100, "GST percent cannot exceed 100")
    .optional(),
  expectedDate: z.coerce.date().optional(),
  notes: z.string().trim().max(300).optional(),
});

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Yearly per-firm sequence: PO-2026-0001 (counts POs created since Jan 1 of the current year). */
async function nextPoNumber(firmId: string): Promise<string> {
  const year = new Date().getFullYear();
  const yearStart = new Date(year, 0, 1);
  const count = await db.purchaseOrder.count({ where: { firmId, createdAt: { gte: yearStart } } });
  return `PO-${year}-${String(count + 1).padStart(4, "0")}`;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "AUDITOR");
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const rows = await db.purchaseOrder.findMany({
      where: { firmId: auth.firm.id, ...(projectId ? { projectId } : {}), ...(status ? { status } : {}) },
      orderBy: { createdAt: "desc" },
    });
    const projects = await db.project.findMany({ where: { firmId: auth.firm.id }, select: { id: true, name: true } });
    const projectNames = new Map<string, string>(projects.map((p) => [p.id, p.name]));
    return NextResponse.json({
      purchaseOrders: rows.map((po) => ({ ...po, projectName: projectNames.get(po.projectId) ?? null })),
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Creates a PENDING purchase order + matching approval row (decision sync handled by /api/approvals/decide). */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "MANAGER");
    const body = createSchema.parse(await req.json());
    const project = await db.project.findFirst({ where: { id: body.projectId, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);
    if (body.vendorId) {
      const vendor = await db.vendorMaster.findFirst({ where: { id: body.vendorId, firmId: auth.firm.id } });
      if (!vendor) return err("NOT_FOUND", "Vendor not found", 404);
    }

    const isGst = auth.firm.taxType === "GST";
    const totalAmount = round2(body.qty * body.rate);
    const gstAmount = isGst ? round2((totalAmount * (body.gstPercent ?? 18)) / 100) : 0;
    const approvalAmount = round2(totalAmount + gstAmount);

    const poNumber = await nextPoNumber(auth.firm.id);
    const purchaseOrder = await db.purchaseOrder.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        poNumber,
        vendorId: body.vendorId ?? null,
        vendorName: body.vendorName,
        materialName: body.materialName,
        qty: body.qty,
        unit: body.unit,
        rate: body.rate,
        totalAmount,
        gstAmount,
        status: "PENDING",
        expectedDate: body.expectedDate ?? null,
        notes: body.notes ?? null,
        createdById: auth.user.id,
      },
    });
    await db.approval.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        type: "PURCHASE_ORDER",
        title: `PO ${poNumber} - ${body.materialName} (${body.vendorName})`,
        amount: approvalAmount,
        status: "PENDING",
        requestedById: auth.user.id,
        sourceType: "PURCHASE_ORDER",
        sourceId: purchaseOrder.id,
      },
    });
    await notify({
      firmId: auth.firm.id,
      audienceRole: "CEO",
      type: "APPROVAL_REQUEST",
      title: "Purchase order needs approval",
      message: `${auth.user.name} raised ${poNumber} - ${body.materialName} (${body.vendorName}) worth ${approvalAmount}`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "PO_CREATE",
      entityType: "PURCHASE_ORDER",
      entityId: purchaseOrder.id,
      detail: `${poNumber} - ${body.materialName} x ${body.qty} ${body.unit} from ${body.vendorName} (${approvalAmount})`,
    });
    return NextResponse.json({ purchaseOrder }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
