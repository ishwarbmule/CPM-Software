import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError } from "@/lib/server";
import { requireVendor } from "@/lib/vendor-server";

export const dynamic = "force-dynamic";

const PIPELINE_STATUSES = ["SENT_TO_VENDOR", "ACCEPTED_BY_VENDOR", "IN_TRANSIT", "RECEIVED_AT_SITE", "CLOSED"];

/** All delivery-flow requests assigned to this vendor. Vendor sees only their own rows. */
export async function GET() {
  try {
    const { vendor } = await requireVendor();
    const rows = await db.materialRequest.findMany({
      where: { vendorId: vendor.id, firmId: vendor.firmId, status: { in: PIPELINE_STATUSES } },
      orderBy: { createdAt: "desc" },
      take: 80,
      include: {
        project: { select: { name: true, code: true, siteAddress: true } },
        dispatch: true,
        receipt: true,
        requestedBy: { select: { name: true } },
      },
    });

    // Attach receiver names for the vendor's delivery history.
    const receiverIds = [...new Set(rows.map((r) => r.receivedById).filter((x): x is string => !!x))];
    const receivers = receiverIds.length
      ? await db.user.findMany({ where: { id: { in: receiverIds } }, select: { id: true, name: true } })
      : [];
    const nameById = new Map(receivers.map((u) => [u.id, u.name]));

    return NextResponse.json({
      requests: rows.map((r) => ({ ...r, receivedByName: r.receivedById ? nameById.get(r.receivedById) ?? null : null })),
    });
  } catch (e) {
    return handleError(e);
  }
}
