import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isMirrorProject, syncProjectMirror } from "@/lib/mirror";
import { audit, canAccessProject, err, handleError, notify, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(3, "Task title is required").trim(),
  description: z.string().trim().max(500).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "CRITICAL"]).default("NORMAL"),
  deadline: z.coerce.date().optional(),
  assignTo: z.array(z.string()).min(1, "Assign to at least one person"),
  photoProofRequired: z.boolean().default(true),
});

export async function GET() {
  try {
    const auth = await requireAuth();
    const base = { firmId: auth.firm.id };
    const where =
      ["CEO", "MANAGER", "FINANCE", "AUDITOR"].includes(auth.user.role)
        ? base
        : base; // tasks filtered below by assignment for field staff
    const tasks = await db.task.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        project: { select: { name: true } },
        assignments: { include: { user: { select: { id: true, name: true } } } },
      },
    });

    const rows = tasks
      .filter((t) =>
        ["CEO", "MANAGER", "FINANCE", "AUDITOR"].includes(auth.user.role)
          ? true
          : t.assignments.some((a) => a.userId === auth.user.id)
      )
      .map((t) => ({
        id: t.id,
        title: t.title,
        description: t.description,
        priority: t.priority,
        deadline: t.deadline,
        status: t.status,
        photoProofRequired: t.photoProofRequired,
        projectName: t.project.name,
        projectId: t.projectId,
        createdAt: t.createdAt,
        assignments: t.assignments.map((a) => ({
          id: a.id,
          userId: a.userId,
          name: a.user.name,
          status: a.status,
          proofPhotoUrl: a.proofPhotoUrl,
          completedAt: a.completedAt,
        })),
        isMine: t.assignments.some((a) => a.userId === auth.user.id),
      }));
    void err;
    void canAccessProject;
    return NextResponse.json({ tasks: rows });
  } catch (e) {
    return handleError(e);
  }
}

/** Broadcast task creation (PRD P3-6): one instruction, multiple role-specific notifications. */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER");
    const body = createSchema.parse(await req.json());
    if (!(await canAccessProject(auth, body.projectId))) {
      return err("FORBIDDEN", "This project is not assigned to you", 403);
    }
    if (await isMirrorProject(body.projectId)) {
      return err("FORBIDDEN", "This is a mirrored read-only copy of a GST-firm project. Assign tasks from the original project in the GST firm.", 403);
    }
    const users = await db.user.findMany({ where: { id: { in: body.assignTo }, firmId: auth.firm.id, active: true } });
    if (users.length !== body.assignTo.length) {
      return err("NOT_FOUND", "One or more assignees were not found in your firm", 404);
    }

    const task = await db.task.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        title: body.title,
        description: body.description ?? null,
        priority: body.priority,
        deadline: body.deadline ?? null,
        photoProofRequired: body.photoProofRequired,
        createdById: auth.user.id,
        assignments: { create: body.assignTo.map((userId) => ({ firmId: auth.firm.id, userId })) },
      },
      include: { assignments: true },
    });

    for (const u of users) {
      await notify({
        firmId: auth.firm.id,
        userId: u.id,
        type: "TASK_ASSIGNED",
        title: "New task assigned",
        message: `${body.title}${body.deadline ? ` (by ${body.deadline.toLocaleString()})` : ""}`,
      });
    }
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "TASK_CREATE",
      entityType: "TASK",
      entityId: task.id,
      detail: `${body.title} -> ${users.map((u) => u.name).join(", ")}`,
    });
    await syncProjectMirror(body.projectId);
    return NextResponse.json({ task }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
