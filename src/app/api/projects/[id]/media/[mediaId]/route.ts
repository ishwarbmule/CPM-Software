import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, canAccessProject, err, handleError, requireRoles } from "@/lib/server";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string; mediaId: string }> };

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO", "MANAGER");
    const { id, mediaId } = await params;
    if (!(await canAccessProject(auth, id))) return err("FORBIDDEN", "This project is not assigned to you", 403);
    const row = await db.projectMedia.findFirst({ where: { id: mediaId, projectId: id, firmId: auth.firm.id } });
    if (!row) return err("NOT_FOUND", "Media item not found", 404);

    await db.projectMedia.delete({ where: { id: mediaId } });

    // If the deleted row was the active logo, clear the project pointer so the PPT falls back to initials.
    if (row.kind === "LOGO") {
      const project = await db.project.findFirst({ where: { id, firmId: auth.firm.id } });
      if (project?.logoUrl === row.url) {
        await db.project.update({ where: { id }, data: { logoUrl: null } });
      }
    }

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "PROJECT_MEDIA_DELETE",
      entityType: "PROJECT_MEDIA",
      entityId: mediaId,
      detail: `${row.kind} "${row.name}" removed`,
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
