import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isMirrorProject, syncProjectMirror } from "@/lib/mirror";
import { audit, canAccessProject, err, handleError, isBlind, notify, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().min(1),
  materialName: z.string().min(2, "Material name is required").trim(),
  qty: z.coerce.number().positive("Quantity must be greater than 0"),
  unit: z.string().min(1, "Unit is required"),
  urgency: z.enum(["NORMAL", "URGENT", "CRITICAL"]).default("NORMAL"),
  neededBy: z.coerce.date().optional(),
  remark: z.string().trim().max(300).optional(),
  vendorId: z.string().min(1).optional(),
});

type RequestRow = {
  id: string;
  receivedById: string | null;
  dispatch: { invoiceAmount: number | null; invoiceNumber: string | null; invoicePhotos: string; [k: string]: unknown } | null;
  [k: string]: unknown;
};

/** Financial blindness: strip vendor invoice pricing from field-role rows at the server edge. */
function stripPricing<T extends RequestRow>(rows: T[]): T[] {
  return rows.map((r) => {
    if (!r.dispatch) return r;
    const { invoiceAmount: _a, invoiceNumber: _n, invoicePhotos: _p, ...rest } = r.dispatch;
    return { ...r, dispatch: rest };
  });
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    const projectId = req.nextUrl.searchParams.get("projectId") ?? undefined;
    const scope = req.nextUrl.searchParams.get("scope") ?? undefined;
    const seesAll = ["CEO", "MANAGER", "FINANCE", "AUDITOR"].includes(auth.user.role);
    const blind = isBlind(auth.user.role);

    const include = {
      requestedBy: { select: { name: true, role: true } },
      project: { select: { id: true, name: true, code: true, siteAddress: true } },
      vendor: { select: { id: true, name: true, category: true, phone: true } },
      dispatch: true,
      receipt: true,
    } as const;

    let rows;
    if (!seesAll && scope === "deliveries") {
      // Field roles: every delivery-flow request on their assigned projects (not only their own).
      const assignments = await db.projectAssignment.findMany({
        where: { firmId: auth.firm.id, userId: auth.user.id, active: true },
        select: { projectId: true },
      });
      rows = await db.materialRequest.findMany({
        where: {
          firmId: auth.firm.id,
          projectId: { in: assignments.map((a) => a.projectId) },
          status: { in: ["IN_TRANSIT", "SENT_TO_VENDOR", "ACCEPTED_BY_VENDOR", "RECEIVED_AT_SITE", "CLOSED"] },
        },
        orderBy: { createdAt: "desc" },
        take: 80,
        include,
      });
    } else {
      // Admin-side roles see the project's full request history; field roles only see their own.
      const where = {
        firmId: auth.firm.id,
        ...(projectId ? { projectId } : {}),
        ...(seesAll ? {} : { requestedById: auth.user.id }),
      };
      rows = await db.materialRequest.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 80,
        include,
      });
    }

    // Attach receiver display names (receipt card + engineer deliveries card).
    const receiverIds: string[] = [];
    for (const r of rows) {
      if (r.receivedById) receiverIds.push(r.receivedById);
    }
    const uniqueReceiverIds = [...new Set(receiverIds)];
    const receivers = uniqueReceiverIds.length
      ? await db.user.findMany({ where: { id: { in: uniqueReceiverIds } }, select: { id: true, name: true } })
      : [];
    const nameById = new Map(receivers.map((u) => [u.id, u.name]));
    let payload = rows.map((r) => ({
      ...r,
      receivedByName: r.receivedById ? nameById.get(r.receivedById) ?? null : null,
    }));

    if (blind) payload = stripPricing(payload);
    return NextResponse.json({ requests: payload });
  } catch (e) {
    return handleError(e);
  }
}

/** Field staff raise quantity-only requests. No price fields exist anywhere in this flow. */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "SITE_ENGINEER", "SUPERVISOR");
    const body = createSchema.parse(await req.json());
    if (!(await canAccessProject(auth, body.projectId))) {
      return err("FORBIDDEN", "This project is not assigned to you", 403);
    }
    if (await isMirrorProject(body.projectId)) {
      return err("FORBIDDEN", "This is a mirrored read-only copy of a GST-firm project. Raise material requests from the original project in the GST firm.", 403);
    }

    // Only CEO/MANAGER may route a request to a vendor; the vendor must belong to this firm.
    let vendorName: string | null = null;
    if (body.vendorId) {
      if (!["CEO", "MANAGER"].includes(auth.user.role)) {
        return err("FORBIDDEN", "Only the CEO or Manager can assign a vendor", 403);
      }
      const vendor = await db.vendorMaster.findFirst({ where: { id: body.vendorId, firmId: auth.firm.id } });
      if (!vendor) return err("INVALID_INPUT", "Selected vendor does not exist in your firm", 400);
      vendorName = vendor.name;
    }

    const request = await db.materialRequest.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        requestedById: auth.user.id,
        vendorId: body.vendorId ?? null,
        materialName: body.materialName,
        qty: body.qty,
        unit: body.unit,
        urgency: body.urgency,
        neededBy: body.neededBy ?? null,
        remark: body.remark ?? null,
      },
    });
    const approval = await db.approval.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        type: "MATERIAL_REQUEST",
        title: `${body.materialName} - ${body.qty} ${body.unit}`,
        payload: JSON.stringify({
          materialName: body.materialName,
          qty: body.qty,
          unit: body.unit,
          urgency: body.urgency,
          requester: auth.user.name,
          remark: body.remark ?? null,
          ...(vendorName ? { vendorId: body.vendorId, vendorName } : {}),
        }),
        requestedById: auth.user.id,
        sourceType: "MATERIAL_REQUEST",
        sourceId: request.id,
      },
    });
    await notify({
      firmId: auth.firm.id,
      audienceRole: "CEO",
      type: "APPROVAL_REQUEST",
      title: "Material request needs approval",
      message: `${auth.user.name} requested ${body.qty} ${body.unit} ${body.materialName} (${body.urgency})`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MATERIAL_REQUEST",
      entityType: "MATERIAL_REQUEST",
      entityId: request.id,
      detail: approval.title,
    });
    await syncProjectMirror(body.projectId);
    return NextResponse.json({ request, approvalId: approval.id }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
