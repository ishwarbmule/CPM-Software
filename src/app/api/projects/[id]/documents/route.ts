import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, canAccessProject, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const addSchema = z.object({
  name: z.string().min(2, "Document name is required").trim(),
  folder: z.string().trim().default("General"),
  url: z.string().min(1),
  mimeType: z.string().optional(),
  sizeBytes: z.coerce.number().optional(),
  expiryDate: z.coerce.date().optional(),
});

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth();
    const { id } = await params;
    if (!(await canAccessProject(auth, id))) return err("FORBIDDEN", "This project is not assigned to you", 403);
    const docs = await db.document.findMany({ where: { projectId: id, firmId: auth.firm.id }, orderBy: { createdAt: "desc" } });
    return NextResponse.json({ documents: docs });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth();
    const { id } = await params;
    if (auth.user.role === "MACHINE_OPERATOR" || auth.user.role === "SITE_ENGINEER" || auth.user.role === "SUPERVISOR") {
      return err("FORBIDDEN", "Field staff cannot upload project documents", 403);
    }
    if (!(await canAccessProject(auth, id))) return err("FORBIDDEN", "This project is not assigned to you", 403);
    const project = await db.project.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);
    const body = addSchema.parse(await req.json());

    const existingCount = await db.document.count({ where: { projectId: id, name: body.name } });
    const doc = await db.document.create({
      data: {
        firmId: auth.firm.id,
        projectId: id,
        name: body.name,
        folder: body.folder || "General",
        version: existingCount + 1,
        url: body.url,
        mimeType: body.mimeType ?? null,
        sizeBytes: body.sizeBytes ?? null,
        expiryDate: body.expiryDate ?? null,
        uploadedById: auth.user.id,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "DOCUMENT_UPLOAD",
      entityType: "DOCUMENT",
      entityId: doc.id,
      detail: `${body.name} (v${doc.version}) uploaded to ${project.name}`,
    });
    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO");
    const { id } = await params;
    const url = new URL(req.url);
    const docId = url.searchParams.get("docId");
    if (!docId) return err("INVALID_INPUT", "docId query parameter is required", 400);
    const doc = await db.document.findFirst({ where: { id: docId, projectId: id, firmId: auth.firm.id } });
    if (!doc) return err("NOT_FOUND", "Document not found", 404);
    await db.document.delete({ where: { id: docId } });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "DOCUMENT_DELETE",
      entityType: "DOCUMENT",
      entityId: docId,
      detail: doc.name,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
