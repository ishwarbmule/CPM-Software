import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { syncProjectMirror } from "@/lib/mirror";
import { audit, err, handleError, notify, parseJson, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const decideSchema = z.object({
  approvalId: z.string().min(1),
  decision: z.enum(["APPROVE", "REJECT"]),
  comment: z.string().trim().max(300).optional(),
});

/** Approve/reject with delegation enforcement (amount cap, project scope, expiry). */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "MANAGER");
    const body = decideSchema.parse(await req.json());

    const approval = await db.approval.findFirst({
      where: { id: body.approvalId, firmId: auth.firm.id },
      include: { project: { select: { id: true, name: true } } },
    });
    if (!approval) return err("NOT_FOUND", "Approval request not found", 404);
    if (approval.status !== "PENDING") {
      return err("CONFLICT", "This request was already decided", 409);
    }

    if (auth.user.role === "MANAGER") {
      const delegations = await db.delegation.findMany({
        where: { firmId: auth.firm.id, managerId: auth.user.id, active: true, expiresAt: { gt: new Date() } },
      });
      const covering = delegations.find((d) =>
        approval.projectId ? parseJson<string[]>(d.projectIds, []).includes(approval.projectId) : false
      );
      if (!covering) {
        return err("FORBIDDEN", "No active delegation covers this project. The CEO must decide.", 403);
      }
      if (approval.amount != null && approval.amount > covering.maxAmount) {
        return err("FORBIDDEN", `This amount exceeds your delegation limit. Requests up to ${covering.maxAmount} are within your authority.`, 403);
      }
    }

    const status = body.decision === "APPROVE" ? "APPROVED" : "REJECTED";
    const updated = await db.approval.update({
      where: { id: approval.id },
      data: {
        status,
        decidedById: auth.user.id,
        decidedAt: new Date(),
        comment: body.comment ?? null,
      },
    });

    // Side effects per source type.
    if (approval.sourceType === "MATERIAL_REQUEST" && approval.sourceId) {
      const materialRequest = await db.materialRequest.findUnique({
        where: { id: approval.sourceId },
        include: {
          vendor: { select: { id: true, name: true } },
          project: { select: { name: true } },
        },
      });
      // With a vendor assigned, approval sends the request straight to the vendor's app.
      const requestStatus =
        body.decision === "APPROVE" && materialRequest?.vendorId ? "SENT_TO_VENDOR" : status;
      await db.materialRequest.update({
        where: { id: approval.sourceId },
        data: { status: requestStatus },
      });
      if (requestStatus === "SENT_TO_VENDOR" && materialRequest?.vendorId) {
        const neededBySuffix = materialRequest.neededBy
          ? ` by ${materialRequest.neededBy.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`
          : "";
        await db.notification.create({
          data: {
            firmId: auth.firm.id,
            vendorId: materialRequest.vendorId,
            projectId: materialRequest.projectId,
            type: "MATERIAL_REQUEST",
            title: "New material delivery request",
            message: `${materialRequest.project.name}: ${materialRequest.qty} ${materialRequest.unit} ${materialRequest.materialName} needed${neededBySuffix}. Accept and dispatch from your Vendor App.`,
            linkSection: "vendor-requests",
          },
        });
      }
      if (materialRequest?.projectId) await syncProjectMirror(materialRequest.projectId);
    }
    if (approval.sourceType === "PURCHASE_ORDER" && approval.sourceId) {
      await db.purchaseOrder.update({
        where: { id: approval.sourceId },
        data: { status },
      });
    }
    if (approval.sourceType === "GATE_PASS_OUT" && approval.sourceId) {
      await db.gatePass.update({
        where: { id: approval.sourceId },
        data: { status, decidedById: auth.user.id, decidedAt: new Date() },
      });
    }
    if (approval.sourceType === "SUBCONTRACTOR_BILL" && approval.sourceId) {
      await db.subcontractorBill.update({
        where: { id: approval.sourceId },
        data: { status, approvedById: body.decision === "APPROVE" ? auth.user.id : null },
      });
    }
    if (approval.sourceType === "SCRAP_SALE" && approval.sourceId) {
      if (body.decision === "APPROVE") {
        const sale = await db.scrapSale.findUnique({ where: { id: approval.sourceId } });
        await db.scrapSale.update({
          where: { id: approval.sourceId },
          data: { status: "APPROVED" },
        });
        if (sale) {
          await db.ledgerEntry.create({
            data: {
              firmId: auth.firm.id,
              projectId: sale.projectId,
              date: new Date(),
              accountHead: "Scrap Income",
              type: "INCOME",
              category: "SCRAP",
              amount: sale.amount,
              narration: `Scrap sale - ${sale.category} to ${sale.buyerName}${sale.invoiceNumber ? ` (${sale.invoiceNumber})` : ""}`,
              voucherNo: sale.invoiceNumber ?? undefined,
              createdById: auth.user.id,
            },
          });
          await db.scrapSale.update({ where: { id: sale.id }, data: { status: "RECORDED" } });
        }
      } else {
        await db.scrapSale.update({
          where: { id: approval.sourceId },
          data: { status: "REJECTED" },
        });
      }
    }
    if (approval.sourceType === "VENDOR_PAYMENT" && approval.sourceId) {
      if (body.decision === "APPROVE") {
        const inv = await db.vendorInvoice.findUnique({ where: { id: approval.sourceId } });
        await db.vendorInvoice.update({
          where: { id: approval.sourceId },
          data: { status: "APPROVED" },
        });
        if (inv && approval.amount) {
          await db.ledgerEntry.create({
            data: {
              firmId: auth.firm.id,
              projectId: inv.projectId,
              date: new Date(),
              accountHead: "Vendor Payment",
              type: "EXPENSE",
              category: "VENDOR_PAYMENT",
              amount: approval.amount,
              narration: `Payment to ${inv.vendorName} against invoice ${inv.invoiceNumber}`,
              createdById: auth.user.id,
            },
          });
        }
      } else {
        await db.vendorInvoice.update({
          where: { id: approval.sourceId },
          data: { status: "MISMATCH", matchNote: body.comment ?? "Payment rejected" },
        });
      }
    }
    if (approval.sourceType === "PETTY_CASH_REFILL" && body.decision === "APPROVE" && approval.projectId && approval.amount) {
      const payload = parseJson<{ reason?: string }>(approval.payload, {});
      await db.pettyCashEntry.create({
        data: {
          firmId: auth.firm.id,
          projectId: approval.projectId,
          category: "Wallet Refill",
          amount: approval.amount,
          description: payload.reason ?? "Wallet refill (approved)",
          type: "REFILL",
          enteredById: auth.user.id,
        },
      });
    }

    await notify({
      firmId: auth.firm.id,
      userId: approval.requestedById,
      type: "APPROVAL_DECIDED",
      title: `Request ${status.toLowerCase()}`,
      message: `${auth.user.name} ${status === "APPROVED" ? "approved" : "rejected"}: ${approval.title}${body.comment ? `. Note: ${body.comment}` : ""}`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: `APPROVAL_${status}`,
      entityType: "APPROVAL",
      entityId: approval.id,
      detail: `${approval.title} by ${auth.user.name} (${auth.user.role})${body.comment ? `. Comment: ${body.comment}` : ""}`,
    });

    return NextResponse.json({ approval: updated });
  } catch (e) {
    return handleError(e);
  }
}
