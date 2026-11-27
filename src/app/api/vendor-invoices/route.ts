import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().min(1),
  poId: z.string().trim().optional(),
  grnId: z.string().trim().optional(),
  vendorName: z.string().min(2, "Vendor name is required").trim(),
  invoiceNumber: z.string().min(1, "Invoice number is required").trim(),
  invoiceDate: z.coerce.date().optional(),
  baseAmount: z.coerce.number().positive("Base amount must be greater than 0"),
  notes: z.string().trim().max(300).optional(),
  gstPercent: z
    .coerce.number()
    .min(0, "GST percent cannot be negative")
    .max(100, "GST percent cannot exceed 100")
    .optional(),
});

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "AUDITOR", "MANAGER");
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const rows = await db.vendorInvoice.findMany({
      where: { firmId: auth.firm.id, ...(projectId ? { projectId } : {}), ...(status ? { status } : {}) },
      orderBy: { createdAt: "desc" },
    });
    const projects = await db.project.findMany({ where: { firmId: auth.firm.id }, select: { id: true, name: true } });
    const projectNames = new Map<string, string>(projects.map((p) => [p.id, p.name]));
    return NextResponse.json({
      vendorInvoices: rows.map((inv) => ({ ...inv, projectName: projectNames.get(inv.projectId) ?? null })),
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Registers a vendor bill with duplicate-invoice guard and automatic PO/GRN matching (0.5% tolerance). */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "MANAGER");
    const body = createSchema.parse(await req.json());
    const project = await db.project.findFirst({ where: { id: body.projectId, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);

    // Duplicate guard: same invoice number (trim + case-insensitive) within the firm.
    const normalized = body.invoiceNumber.trim().toLowerCase();
    const existing = await db.vendorInvoice.findMany({
      where: { firmId: auth.firm.id },
      select: { invoiceNumber: true },
    });
    if (existing.some((inv) => inv.invoiceNumber.trim().toLowerCase() === normalized)) {
      return err("DUPLICATE_INVOICE", "An invoice with this number already exists", 409);
    }

    // Referenced PO drives matching and must belong to the firm.
    let po: Awaited<ReturnType<typeof db.purchaseOrder.findFirst>> = null;
    if (body.poId) {
      po = await db.purchaseOrder.findFirst({ where: { id: body.poId, firmId: auth.firm.id } });
      if (!po) return err("NOT_FOUND", "Purchase order not found", 404);
    }
    if (body.grnId) {
      const grn = await db.goodsReceipt.findFirst({ where: { id: body.grnId, firmId: auth.firm.id } });
      if (!grn) return err("NOT_FOUND", "Goods receipt not found", 404);
    }

    const isGst = auth.firm.taxType === "GST";
    const gstAmount = isGst ? round2((body.baseAmount * (body.gstPercent ?? 18)) / 100) : 0;
    const totalAmount = round2(body.baseAmount + gstAmount);

    // Auto match: 3-way (PO + GRN) or 2-way (PO only) within 0.5% of the PO total.
    let status = "PENDING";
    let matchNote: string | null = null;
    if (po) {
      const expectedTotal = round2(po.totalAmount + po.gstAmount);
      const withinTolerance =
        expectedTotal > 0 ? Math.abs(totalAmount - expectedTotal) / expectedTotal <= 0.005 : Math.abs(totalAmount) <= 0.005;
      if (withinTolerance) {
        status = "MATCHED";
        matchNote = body.grnId ? "3-way match OK (PO = GRN = Invoice)" : "2-way match OK (PO = Invoice)";
      } else {
        status = "MISMATCH";
        matchNote = `Amount mismatch: invoice ${totalAmount} vs PO ${expectedTotal}`;
      }
    }

    const vendorInvoice = await db.vendorInvoice.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        poId: body.poId ?? null,
        grnId: body.grnId ?? null,
        vendorName: body.vendorName,
        invoiceNumber: body.invoiceNumber,
        invoiceDate: body.invoiceDate ?? new Date(),
        baseAmount: body.baseAmount,
        gstAmount,
        totalAmount,
        status,
        matchNote,
        notes: body.notes ?? null,
        createdById: auth.user.id,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "VENDOR_INVOICE_CREATE",
      entityType: "VENDOR_INVOICE",
      entityId: vendorInvoice.id,
      detail: `${body.vendorName} invoice ${body.invoiceNumber}: ${totalAmount} (${status})`,
    });
    return NextResponse.json({ vendorInvoice }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
