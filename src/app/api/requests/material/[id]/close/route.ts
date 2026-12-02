import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { syncProjectMirror } from "@/lib/mirror";
import { audit, err, handleError, notify, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  note: z.string().trim().max(300).optional(),
});

/**
 * Final admin sign-off on a received vendor delivery. RECEIVED_AT_SITE -> CLOSED.
 * Creates the GRN, auto-matches the vendor's invoice (if any) and posts the expense to the ledger.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireRoles("CEO", "FINANCE");
    const { id } = await params;
    const body = bodySchema.parse(await req.json().catch(() => ({})));

    const request = await db.materialRequest.findFirst({
      where: { id, firmId: auth.firm.id },
      include: {
        vendor: { select: { id: true, name: true } },
        dispatch: true,
        receipt: true,
        project: { select: { name: true } },
      },
    });
    if (!request) return err("NOT_FOUND", "Material request not found", 404);
    if (request.status !== "RECEIVED_AT_SITE") {
      return err("CONFLICT", "Only material received at site can be closed and posted", 409);
    }

    const vendorName = request.vendor?.name ?? "Direct purchase";
    const invoiceAmount = request.dispatch?.invoiceAmount ?? null;
    const postedToLedger = !!(invoiceAmount && invoiceAmount > 0);

    const result = await db.$transaction(async (tx) => {
      const grn = await tx.goodsReceipt.create({
        data: {
          firmId: auth.firm.id,
          projectId: request.projectId,
          grnNumber: `GRN-${Date.now().toString().slice(-8)}`,
          vendorName,
          materialName: request.materialName,
          qtyReceived: request.receipt?.receivedQty ?? request.qty,
          unit: request.unit,
          invoiceNumber: request.dispatch?.invoiceNumber ?? null,
          invoiceAmount: invoiceAmount ?? null,
          note: body.note ?? null,
          receivedById: request.receivedById ?? auth.user.id,
        },
      });

      if (postedToLedger && request.dispatch) {
        const dispatch = request.dispatch;
        await tx.vendorInvoice.create({
          data: {
            firmId: auth.firm.id,
            projectId: request.projectId,
            vendorName,
            invoiceNumber: dispatch.invoiceNumber || `AUTO-${Date.now().toString().slice(-6)}`,
            invoiceDate: new Date(),
            baseAmount: invoiceAmount!,
            gstAmount: 0,
            totalAmount: invoiceAmount!,
            status: "APPROVED",
            matchNote: "Auto-matched from vendor delivery confirmation",
            createdById: auth.user.id,
          },
        });
        await tx.ledgerEntry.create({
          data: {
            firmId: auth.firm.id,
            projectId: request.projectId,
            date: new Date(),
            accountHead: "Material Purchase",
            type: "EXPENSE",
            category: "MATERIAL",
            amount: invoiceAmount!,
            narration: `Material received at site - ${request.materialName} ${request.qty} ${request.unit} via ${vendorName}${dispatch.invoiceNumber ? ` (Inv ${dispatch.invoiceNumber})` : ""}`,
            voucherNo: dispatch.invoiceNumber ?? undefined,
            createdById: auth.user.id,
          },
        });
      }

      await tx.materialRequest.update({
        where: { id: request.id },
        data: { status: "CLOSED", closedAt: new Date(), closedById: auth.user.id },
      });

      return { grnNumber: grn.grnNumber };
    });

    if (request.vendorId) {
      await db.notification.create({
        data: {
          firmId: auth.firm.id,
          vendorId: request.vendorId,
          projectId: request.projectId,
          type: "MATERIAL_CLOSED",
          title: "Delivery completed & posted to accounts",
          message: `${request.materialName} (${request.qty} ${request.unit}) delivered to ${request.project.name} is closed. GRN ${result.grnNumber} recorded.`,
        },
      });
    }
    await notify({
      firmId: auth.firm.id,
      userId: request.requestedById,
      type: "MATERIAL_CLOSED",
      title: "Material request closed",
      message: `${request.materialName} (${request.qty} ${request.unit}) for ${request.project.name} is closed. GRN ${result.grnNumber} recorded${postedToLedger ? " and posted to the ledger" : ""}.`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MATERIAL_CLOSED",
      entityType: "MATERIAL_REQUEST",
      entityId: request.id,
      detail: `${request.materialName} closed with ${result.grnNumber}${postedToLedger ? `; ledger posted (Inv ${request.dispatch?.invoiceNumber ?? "auto"})` : "; no vendor invoice to post"}`,
    });

    await syncProjectMirror(request.projectId);
    return NextResponse.json({ ok: true, grnNumber: result.grnNumber, postedToLedger });
  } catch (e) {
    return handleError(e);
  }
}
