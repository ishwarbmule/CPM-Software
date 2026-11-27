import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, canAccessProject, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const progressSchema = z.object({
  projectId: z.string().min(1),
  milestoneId: z.string().optional(),
  percent: z.coerce.number().min(0).max(100, "Percent must be between 0 and 100"),
  workDescription: z.string().min(3, "Describe the work done today").trim(),
  date: z.coerce.date().optional(),
});

const photoSchema = z.object({
  projectId: z.string().min(1),
  url: z.string().min(1),
  category: z.string().default("GENERAL"),
  caption: z.string().max(200).optional(),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId");
    const where: Record<string, unknown> = { firmId: auth.firm.id };
    if (projectId) {
      if (!(await canAccessProject(auth, projectId))) return err("FORBIDDEN", "This project is not assigned to you", 403);
      where.projectId = projectId;
    }
    const [entries, photos] = await Promise.all([
      db.progressEntry.findMany({ where, orderBy: { date: "desc" }, take: 30, include: { milestone: { select: { name: true } }, project: { select: { name: true } } } }),
      db.sitePhoto.findMany({ where, orderBy: { createdAt: "desc" }, take: 30 }),
    ]);
    return NextResponse.json({ entries, photos });
  } catch (e) {
    return handleError(e);
  }
}

/** Progress % entry. Auto-completes a milestone when cumulative weight suggests completion is declared. */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "SITE_ENGINEER", "SUPERVISOR");
    const body = progressSchema.parse(await req.json());
    if (!(await canAccessProject(auth, body.projectId))) {
      return err("FORBIDDEN", "This project is not assigned to you", 403);
    }
    if (body.milestoneId) {
      const milestone = await db.milestone.findFirst({ where: { id: body.milestoneId, firmId: auth.firm.id } });
      if (!milestone || milestone.projectId !== body.projectId) {
        return err("INVALID_INPUT", "Milestone does not belong to this project", 400);
      }
    }
    const entry = await db.progressEntry.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        milestoneId: body.milestoneId ?? null,
        percent: body.percent,
        workDescription: body.workDescription,
        enteredById: auth.user.id,
        date: body.date ?? new Date(),
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "PROGRESS_ENTRY",
      entityType: "PROGRESS",
      entityId: entry.id,
      detail: `${body.percent}% - ${body.workDescription.slice(0, 80)}`,
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

/** Site photo with GPS stamp (best-effort) and category. */
export async function PUT(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "SITE_ENGINEER", "SUPERVISOR");
    const body = photoSchema.parse(await req.json());
    if (!(await canAccessProject(auth, body.projectId))) {
      return err("FORBIDDEN", "This project is not assigned to you", 403);
    }
    const photo = await db.sitePhoto.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        url: body.url,
        category: body.category,
        caption: body.caption ?? null,
        lat: body.lat ?? null,
        lng: body.lng ?? null,
        uploadedById: auth.user.id,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "SITE_PHOTO",
      entityType: "SITE_PHOTO",
      entityId: photo.id,
      detail: `${body.category} photo`,
    });
    return NextResponse.json({ photo }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
