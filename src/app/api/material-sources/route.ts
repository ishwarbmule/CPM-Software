import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

/**
 * MATERIAL SOURCING RULES (Requirements & Masters)
 * The admin's answer to "which material is picked from which vendor".
 * GET    -> firm-wide rules + (optionally ?projectId=) rules scoped to one project
 * POST   -> add a rule (material -> vendor, firm-wide or per project)
 * DELETE -> remove a rule (?id=)
 */

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    const projectId = req.nextUrl.searchParams.get("projectId");
    const sources = await db.materialSource.findMany({
      where: {
        firmId: auth.firm.id,
        active: true,
        ...(projectId ? { OR: [{ projectId: null }, { projectId }] } : {}),
      },
      orderBy: [{ materialName: "asc" }],
    });
    return NextResponse.json({ sources });
  } catch (e) {
    return handleError(e);
  }
}

const createSchema = z.object({
  materialName: z.string().min(2, "Material name is required").trim(),
  vendorId: z.string().trim().optional().nullable(),
  vendorName: z.string().trim().optional(),
  projectId: z.string().trim().optional().nullable(), // null / "" = firm-wide
  notes: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER");
    const body = createSchema.parse(await req.json());

    let vendorName = body.vendorName?.trim() ?? "";
    if (body.vendorId) {
      const vendor = await db.vendorMaster.findFirst({ where: { id: body.vendorId, firmId: auth.firm.id } });
      if (!vendor) return err("INVALID_INPUT", "Vendor not found in your firm", 400);
      vendorName = vendor.name;
    }
    if (!vendorName) return err("INVALID_INPUT", "Pick a vendor or type a custom vendor name", 400);

    let projectId: string | null = null;
    if (body.projectId) {
      const project = await db.project.findFirst({ where: { id: body.projectId, firmId: auth.firm.id } });
      if (!project) return err("INVALID_INPUT", "Project not found in your firm", 400);
      projectId = project.id;
    }

    const dupe = await db.materialSource.findFirst({
      where: {
        firmId: auth.firm.id,
        materialName: { equals: body.materialName, mode: "insensitive" },
        vendorName: { equals: vendorName, mode: "insensitive" },
        OR: [{ projectId: null }, { projectId: projectId }],
      },
    });
    if (dupe) return err("CONFLICT", "This material-vendor rule already exists", 409);

    const source = await db.materialSource.create({
      data: {
        firmId: auth.firm.id,
        projectId,
        materialName: body.materialName,
        vendorId: body.vendorId || null,
        vendorName,
        notes: body.notes || null,
        createdById: auth.user.id,
      },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MATERIAL_SOURCE_ADD",
      entityType: "MATERIAL_SOURCE",
      entityId: source.id,
      detail: `${source.materialName} <- ${source.vendorName}${projectId ? " (project rule)" : " (firm-wide)"}`,
    });

    return NextResponse.json({ source }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER");
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return err("INVALID_INPUT", "id is required", 400);

    const source = await db.materialSource.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!source) return err("NOT_FOUND", "Sourcing rule not found", 404);

    await db.materialSource.delete({ where: { id: source.id } });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MATERIAL_SOURCE_DELETE",
      entityType: "MATERIAL_SOURCE",
      entityId: source.id,
      detail: `${source.materialName} <- ${source.vendorName}`,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
