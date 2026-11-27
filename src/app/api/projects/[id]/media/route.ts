import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, canAccessProject, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const addSchema = z.object({
  kind: z.enum(["LOGO", "IMAGE", "DOCUMENT"]),
  name: z.string().min(1, "Media name is required").trim(),
  url: z.string().startsWith("/uploads/", "URL must point at /uploads/"),
  mimeType: z.string().optional(),
  sizeBytes: z.number().int().optional(),
  caption: z.string().max(200, "Caption must be 200 characters or fewer").optional(),
});

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth();
    const { id } = await params;
    if (!(await canAccessProject(auth, id))) return err("FORBIDDEN", "This project is not assigned to you", 403);
    const rows = await db.projectMedia.findMany({
      where: { projectId: id, firmId: auth.firm.id },
      orderBy: { createdAt: "desc" },
    });
    // takenById is a plain column (no Prisma relation), so resolve the capture-user names manually.
    const takenIds = [...new Set(rows.map((r) => r.takenById).filter((v): v is string => Boolean(v)))];
    const users = takenIds.length
      ? await db.user.findMany({ where: { id: { in: takenIds } }, select: { id: true, name: true } })
      : [];
    const nameById = new Map(users.map((u) => [u.id, u.name]));
    const media = rows.map((r) => ({
      ...r,
      takenBy: r.takenById ? { name: nameById.get(r.takenById) ?? "Unknown" } : null,
    }));
    return NextResponse.json({ media });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "SITE_ENGINEER", "SUPERVISOR");
    const { id } = await params;
    if (!(await canAccessProject(auth, id))) return err("FORBIDDEN", "This project is not assigned to you", 403);
    const project = await db.project.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);
    const body = addSchema.parse(await req.json());

    // For IMAGE rows the capturing user defaults to the uploader (site engineer / visitor).
    const takenById = body.kind === "IMAGE" ? auth.user.id : null;

    const row = await db.$transaction(async (tx) => {
      if (body.kind === "LOGO") {
        // Newest logo wins: demote older LOGO rows to plain site images and point the project at the new file.
        await tx.projectMedia.updateMany({
          where: { projectId: id, firmId: auth.firm.id, kind: "LOGO" },
          data: { kind: "IMAGE" },
        });
        await tx.project.update({ where: { id }, data: { logoUrl: body.url } });
      }
      return tx.projectMedia.create({
        data: {
          firmId: auth.firm.id,
          projectId: id,
          kind: body.kind,
          name: body.name,
          url: body.url,
          mimeType: body.mimeType ?? null,
          sizeBytes: body.sizeBytes ?? null,
          caption: body.caption ?? null,
          takenById,
        },
      });
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "PROJECT_MEDIA_ADD",
      entityType: "PROJECT_MEDIA",
      entityId: row.id,
      detail: `${body.kind} "${body.name}" added to ${project.name}`,
    });

    return NextResponse.json({ media: row }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
