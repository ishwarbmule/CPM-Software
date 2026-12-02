import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { syncProjectMirror } from "@/lib/mirror";
import { audit, err, handleError, notify } from "@/lib/server";
import { requireVendor } from "@/lib/vendor-server";

export const dynamic = "force-dynamic";

/** Vendor accepts a delivery request sent to them. SENT_TO_VENDOR -> ACCEPTED_BY_VENDOR. */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { vendor } = await requireVendor();

    const request = await db.materialRequest.findFirst({
      where: { id, vendorId: vendor.id, firmId: vendor.firmId },
      include: { project: { select: { name: true } } },
    });
    if (!request) return err("NOT_FOUND", "Delivery request not found", 404);
    if (request.status !== "SENT_TO_VENDOR") {
      return err("CONFLICT", "This request is not awaiting vendor acceptance", 409);
    }

    const updated = await db.materialRequest.update({
      where: { id: request.id },
      data: { status: "ACCEPTED_BY_VENDOR" },
    });

    await notify({
      firmId: vendor.firmId,
      audienceRole: "CEO",
      type: "MATERIAL_ACCEPTED",
      title: "Vendor accepted delivery request",
      message: `${vendor.name} accepted: ${request.qty} ${request.unit} ${request.materialName} for ${request.project.name}`,
    });
    await notify({
      firmId: vendor.firmId,
      audienceRole: "MANAGER",
      type: "MATERIAL_ACCEPTED",
      title: "Vendor accepted delivery request",
      message: `${vendor.name} accepted: ${request.qty} ${request.unit} ${request.materialName} for ${request.project.name}`,
    });
    await audit({
      firmId: vendor.firmId,
      action: "MATERIAL_ACCEPTED",
      entityType: "MATERIAL_REQUEST",
      entityId: request.id,
      detail: `${vendor.name} accepted ${request.qty} ${request.unit} ${request.materialName} for ${request.project.name}`,
    });

    await syncProjectMirror(request.projectId);
    return NextResponse.json({ request: updated });
  } catch (e) {
    return handleError(e);
  }
}
