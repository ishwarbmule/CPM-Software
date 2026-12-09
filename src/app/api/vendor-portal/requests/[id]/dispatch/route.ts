import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { syncProjectMirror } from "@/lib/mirror";
import { audit, err, handleError, notify } from "@/lib/server";
import { requireVendor } from "@/lib/vendor-server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const uploadUrl = z
  .string()
  .refine(
    (u) => u.startsWith("/uploads/") || /^https:\/\//.test(u),
    "Photos must be uploaded files"
  );

const bodySchema = z.object({
  driverName: z.string().min(2, "Driver name is required").trim(),
  driverPhone: z.string().trim().optional(),
  vehicleNumber: z.string().min(3, "Vehicle number is required").trim(),
  fromLocation: z.string().trim().optional(),
  etaNote: z.string().trim().optional(),
  vehiclePhotos: z.array(uploadUrl).min(1, "At least one vehicle photo is required"),
  materialPhotos: z.array(uploadUrl).min(1, "At least one material photo is required"),
  invoicePhotos: z.array(uploadUrl).optional(),
  invoiceNumber: z.string().trim().optional(),
  invoiceAmount: z.coerce.number().nonnegative().optional(),
  notes: z.string().trim().max(500).optional(),
});

/**
 * Vendor dispatches a vehicle. ACCEPTED_BY_VENDOR -> IN_TRANSIT.
 * Creates the MaterialDispatch journey record and notifies office + site engineers.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { vendor } = await requireVendor();
    const body = bodySchema.parse(await req.json());

    const request = await db.materialRequest.findFirst({
      where: { id, vendorId: vendor.id, firmId: vendor.firmId },
      include: { project: { select: { id: true, name: true } } },
    });
    if (!request) return err("NOT_FOUND", "Delivery request not found", 404);
    if (request.status !== "ACCEPTED_BY_VENDOR") {
      return err("CONFLICT", "Accept the request before starting the vehicle journey", 409);
    }

    const dispatch = await db.$transaction(async (tx) => {
      const created = await tx.materialDispatch.create({
        data: {
          firmId: vendor.firmId,
          requestId: request.id,
          driverName: body.driverName,
          driverPhone: body.driverPhone ?? null,
          vehicleNumber: body.vehicleNumber,
          fromLocation: body.fromLocation ?? null,
          etaNote: body.etaNote ?? null,
          vehiclePhotos: JSON.stringify(body.vehiclePhotos),
          materialPhotos: JSON.stringify(body.materialPhotos),
          invoicePhotos: JSON.stringify(body.invoicePhotos ?? []),
          invoiceNumber: body.invoiceNumber ?? null,
          invoiceAmount: body.invoiceAmount ?? null,
          notes: body.notes ?? null,
        },
      });
      await tx.materialRequest.update({
        where: { id: request.id },
        data: { status: "IN_TRANSIT" },
      });
      return created;
    });

    const phoneSuffix = body.driverPhone ? `, ${body.driverPhone}` : "";
    const etaSuffix = body.etaNote ? ` - ETA: ${body.etaNote}` : "";
    const officeMessage = `${vendor.name} dispatched vehicle ${body.vehicleNumber} (driver ${body.driverName}${phoneSuffix}) with ${request.qty} ${request.unit} ${request.materialName} for ${request.project.name}${etaSuffix}`;

    await notify({
      firmId: vendor.firmId,
      audienceRole: "CEO",
      type: "MATERIAL_DISPATCHED",
      title: "Vehicle dispatched to site",
      message: officeMessage,
    });
    await notify({
      firmId: vendor.firmId,
      audienceRole: "MANAGER",
      type: "MATERIAL_DISPATCHED",
      title: "Vehicle dispatched to site",
      message: officeMessage,
    });

    // Site engineers assigned to this project get a heads-up on their app.
    const engineers = await db.projectAssignment.findMany({
      where: {
        projectId: request.projectId,
        active: true,
        user: { role: "SITE_ENGINEER" },
      },
      select: { userId: true },
    });
    const engineerMessage = `${request.materialName} (${request.qty} ${request.unit}) from ${vendor.name}, vehicle ${body.vehicleNumber}, driver ${body.driverName} ${body.driverPhone ?? ""}`;
    const targets = [...engineers.map((e) => e.userId)];
    if (request.requestedById && !targets.includes(request.requestedById)) targets.push(request.requestedById);
    for (const userId of targets) {
      await db.notification.create({
        data: {
          firmId: vendor.firmId,
          userId,
          projectId: request.projectId,
          type: "MATERIAL_DISPATCHED",
          title: "Material vehicle heading to your site",
          message: engineerMessage,
          linkSection: "material-requests",
        },
      });
    }

    await audit({
      firmId: vendor.firmId,
      action: "DISPATCH",
      entityType: "MATERIAL_DISPATCH",
      entityId: dispatch.id,
      detail: `${vendor.name} dispatched ${body.vehicleNumber} (driver ${body.driverName}) with ${request.qty} ${request.unit} ${request.materialName} for ${request.project.name}`,
    });

    await syncProjectMirror(request.projectId);
    return NextResponse.json({ dispatch }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
