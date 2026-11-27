import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("APPROVE") }),
  z.object({
    action: z.literal("RECORD_PAYMENT"),
    amount: z.coerce.number().positive("Payment amount must be greater than 0"),
    note: z.string().trim().max(200).optional(),
  }),
]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Approve a matched bill or record a payment (updates paidAmount/status and writes the ledger expense). */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO", "FINANCE");
    const { id } = await params;
    const vendorInvoice = await db.vendorInvoice.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!vendorInvoice) return err("NOT_FOUND", "Vendor invoice not found", 404);
    const body = patchSchema.parse(await req.json());

    if (body.action === "APPROVE") {
      if (!["MATCHED", "PENDING", "MISMATCH"].includes(vendorInvoice.status)) {
        return err("CONFLICT", `Invoice in status ${vendorInvoice.status} cannot be approved`, 409);
      }
      const updated = await db.vendorInvoice.update({
        where: { id },
        data: { status: "APPROVED", matchNote: vendorInvoice.matchNote },
      });
      await audit({
        firmId: auth.firm.id,
        userId: auth.user.id,
        userName: auth.user.name,
        action: "VENDOR_INVOICE_APPROVE",
        entityType: "VENDOR_INVOICE",
        entityId: id,
        detail: `${vendorInvoice.vendorName} invoice ${vendorInvoice.invoiceNumber} approved (${round2(vendorInvoice.totalAmount)})`,
      });
      return NextResponse.json({ vendorInvoice: updated });
    }

    // RECORD_PAYMENT
    const outstanding = round2(vendorInvoice.totalAmount - vendorInvoice.paidAmount);
    if (body.amount > outstanding) {
      return err("INVALID_AMOUNT", `Payment exceeds outstanding balance of ${outstanding}`, 400);
    }
    const paidAmount = round2(vendorInvoice.paidAmount + body.amount);
    const status = paidAmount >= vendorInvoice.totalAmount ? "PAID" : "PART_PAID";
    const updated = await db.vendorInvoice.update({
      where: { id },
      data: { paidAmount, status },
    });
    await db.ledgerEntry.create({
      data: {
        firmId: auth.firm.id,
        projectId: vendorInvoice.projectId,
        date: new Date(),
        accountHead: "Vendor Payment",
        type: "EXPENSE",
        category: "VENDOR_PAYMENT",
        amount: body.amount,
        narration: `Payment to ${vendorInvoice.vendorName} against invoice ${vendorInvoice.invoiceNumber}${body.note ? ` - ${body.note}` : ""}`,
        createdById: auth.user.id,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "VENDOR_INVOICE_PAYMENT",
      entityType: "VENDOR_INVOICE",
      entityId: id,
      detail: `Paid ${body.amount} to ${vendorInvoice.vendorName} against invoice ${vendorInvoice.invoiceNumber} (status ${status})`,
    });
    return NextResponse.json({ vendorInvoice: updated });
  } catch (e) {
    return handleError(e);
  }
}
