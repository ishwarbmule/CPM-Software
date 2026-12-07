import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

/**
 * VENDOR <-> PROJECT LINKS (All Accounts / project-wise vendor management)
 * GET   ?vendorId= -> project ids the vendor supplies to
 * PATCH { vendorId, projectIds } -> sync the vendor's project assignments
 */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "AUDITOR");
    const vendorId = req.nextUrl.searchParams.get("vendorId");
    if (!vendorId) return err("INVALID_INPUT", "vendorId is required", 400);

    const vendor = await db.vendorMaster.findFirst({ where: { id: vendorId, firmId: auth.firm.id } });
    if (!vendor) return err("NOT_FOUND", "Vendor not found", 404);

    const links = await db.vendorProject.findMany({
      where: { vendorId: vendor.id },
      include: { project: { select: { name: true, code: true } } },
    });
    return NextResponse.json({
      projectIds: links.map((l) => l.projectId),
      projects: links.map((l) => ({ id: l.projectId, name: l.project.name, code: l.project.code })),
    });
  } catch (e) {
    return handleError(e);
  }
}

const syncSchema = z.object({
  vendorId: z.string().min(1),
  projectIds: z.array(z.string()),
});

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO");
    const body = syncSchema.parse(await req.json());

    const vendor = await db.vendorMaster.findFirst({ where: { id: body.vendorId, firmId: auth.firm.id } });
    if (!vendor) return err("NOT_FOUND", "Vendor not found", 404);

    // Every incoming project must belong to this firm.
    if (body.projectIds.length > 0) {
      const count = await db.project.count({ where: { id: { in: body.projectIds }, firmId: auth.firm.id } });
      if (count !== body.projectIds.length) return err("INVALID_INPUT", "One or more projects do not belong to your firm", 400);
    }

    const current = await db.vendorProject.findMany({ where: { vendorId: vendor.id } });
    const currentIds = new Set(current.map((c) => c.projectId));
    const nextIds = new Set(body.projectIds);

    const toAdd = body.projectIds.filter((p) => !currentIds.has(p));
    const toRemove = [...currentIds].filter((p) => !nextIds.has(p));

    await db.$transaction([
      ...toAdd.map((projectId) =>
        db.vendorProject.create({ data: { firmId: auth.firm.id, vendorId: vendor.id, projectId } }),
      ),
      ...toRemove.map((projectId) =>
        db.vendorProject.deleteMany({ where: { vendorId: vendor.id, projectId } }),
      ),
    ]);

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "VENDOR_PROJECTS_SYNC",
      entityType: "VENDOR",
      entityId: vendor.id,
      detail: `${vendor.name}: ${body.projectIds.length} project link(s)`,
    });

    return NextResponse.json({ ok: true, projectIds: body.projectIds });
  } catch (e) {
    return handleError(e);
  }
}
