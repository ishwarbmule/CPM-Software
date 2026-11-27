import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  action: z.enum(["MARK_DELIVERED", "MARK_CLOSED"]),
});

/** Delivery lifecycle: APPROVED -> DELIVERED -> CLOSED. Approval decisions sync via /api/approvals/decide. */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "MANAGER");
    const { id } = await params;
    const purchaseOrder = await db.purchaseOrder.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!purchaseOrder) return err("NOT_FOUND", "Purchase order not found", 404);
    const { action } = patchSchema.parse(await req.json());

    if (action === "MARK_DELIVERED" && purchaseOrder.status !== "APPROVED") {
      return err("CONFLICT", "Only an approved purchase order can be marked delivered", 409);
    }
    if (action === "MARK_CLOSED" && purchaseOrder.status !== "DELIVERED") {
      return err("CONFLICT", "Only a delivered purchase order can be marked closed", 409);
    }

    const status = action === "MARK_DELIVERED" ? "DELIVERED" : "CLOSED";
    const updated = await db.purchaseOrder.update({ where: { id }, data: { status } });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action,
      entityType: "PURCHASE_ORDER",
      entityId: id,
      detail: `${purchaseOrder.poNumber}: ${purchaseOrder.status} -> ${status}`,
    });
    return NextResponse.json({ purchaseOrder: updated });
  } catch (e) {
    return handleError(e);
  }
}
