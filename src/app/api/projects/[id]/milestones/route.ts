import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, canAccessProject, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const addSchema = z.object({
  name: z.string().min(2, "Milestone name is required").trim(),
  targetDate: z.coerce.date(),
  weightage: z.coerce.number().min(0).max(100).default(10),
  order: z.coerce.number().int().min(0).optional(),
});

/** Milestone list for one project (section reads, workbench milestone picker). */
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth();
    const { id } = await params;
    if (!(await canAccessProject(auth, id))) {
      return err("FORBIDDEN", "This project is not assigned to you", 403);
    }
    const project = await db.project.findFirst({
      where: { id, firmId: auth.firm.id },
      select: { id: true, name: true },
    });
    if (!project) return err("NOT_FOUND", "Project not found", 404);
    const milestones = await db.milestone.findMany({
      where: { projectId: id },
      orderBy: { order: "asc" },
    });
    return NextResponse.json({ milestones, projectName: project.name });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO");
    const { id } = await params;
    const project = await db.project.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);
    const body = addSchema.parse(await req.json());

    const count = await db.milestone.count({ where: { projectId: id } });
    const milestone = await db.milestone.create({
      data: {
        firmId: auth.firm.id,
        projectId: id,
        name: body.name,
        targetDate: body.targetDate,
        weightage: body.weightage,
        order: body.order ?? count,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MILESTONE_ADD",
      entityType: "MILESTONE",
      entityId: milestone.id,
      detail: `${body.name} added to ${project.name}`,
    });
    return NextResponse.json({ milestone }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
