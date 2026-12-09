import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { syncProjectMirror } from "@/lib/mirror";
import { audit, canAccessProject, err, handleError, notify, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const uploadUrl = z
  .string()
  .refine(
    (u) => u.startsWith("/uploads/") || /^https:\/\//.test(u),
    "Photos must be uploaded files"
  );

const bodySchema = z
  .object({
    receivedQty: z.coerce.number().positive("Received quantity must be greater than 0").optional(),
    qtyOk: z.boolean().default(true),
    shortageNote: z.string().trim().max(300).optional(),
    unloadPhotos: z.array(uploadUrl).min(1, "At least one unloading photo is required"),
    notes: z.string().trim().max(500).optional(),
  })
  .superRefine((val, ctx) => {
    if (!val.qtyOk && (!val.shortageNote || val.shortageNote.length < 3)) {
      ctx.addIssue({
        code: "custom",
        path: ["shortageNote"],
        message: "Describe the shortage when quantity is not correct",
      });
    }
  });

/**
 * Site confirmation of a vendor delivery. IN_TRANSIT -> RECEIVED_AT_SITE.
 * Carries unloading photos; never carries pricing.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "SITE_ENGINEER", "SUPERVISOR");
    const { id } = await params;
    const body = bodySchema.parse(await req.json());

    const request = await db.materialRequest.findFirst({
      where: { id, firmId: auth.firm.id },
      include: { project: { select: { id: true, name: true } } },
    });
    if (!request) return err("NOT_FOUND", "Material request not found", 404);
    if (!(await canAccessProject(auth, request.projectId))) {
      return err("FORBIDDEN", "This project is not assigned to you", 403);
    }
    if (request.status !== "IN_TRANSIT") {
      return err("CONFLICT", "Only an in-transit vehicle can be received at site", 409);
    }

    const receipt = await db.$transaction(async (tx) => {
      const created = await tx.materialReceipt.create({
        data: {
          firmId: auth.firm.id,
          requestId: request.id,
          receivedById: auth.user.id,
          receivedQty: body.receivedQty ?? null,
          qtyOk: body.qtyOk,
          shortageNote: body.shortageNote ?? null,
          unloadPhotos: JSON.stringify(body.unloadPhotos),
          notes: body.notes ?? null,
        },
      });
      await tx.materialRequest.update({
        where: { id: request.id },
        data: {
          status: "RECEIVED_AT_SITE",
          receivedQty: body.receivedQty ?? null,
          receivedAt: new Date(),
          receivedById: auth.user.id,
        },
      });
      return created;
    });

    const shortageSuffix = body.qtyOk ? "" : " - SHORTAGE reported";
    await notify({
      firmId: auth.firm.id,
      audienceRole: "CEO",
      type: "MATERIAL_RECEIVED",
      title: "Material received at site",
      message: `${auth.user.name} received ${request.materialName} at ${request.project.name}${shortageSuffix}`,
    });
    await notify({
      firmId: auth.firm.id,
      audienceRole: "MANAGER",
      type: "MATERIAL_RECEIVED",
      title: "Material received at site",
      message: `${auth.user.name} received ${request.materialName} at ${request.project.name}${shortageSuffix}`,
    });
    if (request.vendorId) {
      await db.notification.create({
        data: {
          firmId: auth.firm.id,
          vendorId: request.vendorId,
          projectId: request.projectId,
          type: "MATERIAL_RECEIVED",
          title: "Delivery confirmed at site",
          message: `Site confirmed receipt of ${request.materialName} (${request.qty} ${request.unit})`,
        },
      });
    }
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MATERIAL_RECEIVED",
      entityType: "MATERIAL_RECEIPT",
      entityId: receipt.id,
      detail: `${auth.user.name} received ${request.materialName} (${body.receivedQty ?? request.qty} ${request.unit}) at ${request.project.name}${shortageSuffix}`,
    });

    const updated = await db.materialRequest.findUnique({
      where: { id: request.id },
      include: {
        project: { select: { name: true, code: true } },
        vendor: { select: { id: true, name: true, category: true, phone: true } },
        dispatch: true,
        receipt: true,
        requestedBy: { select: { name: true, role: true } },
      },
    });
    await syncProjectMirror(request.projectId);
    return NextResponse.json({ request: updated });
  } catch (e) {
    return handleError(e);
  }
}
