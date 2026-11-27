import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, canAccessProject, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;

const createSchema = z.object({
  projectId: z.string().min(1, "Project is required"),
  title: z.string().min(3, "Task title is required (min 3 characters)").trim(),
  description: z.string().trim().optional(),
  priority: z.enum(PRIORITIES).default("NORMAL"),
  assigneeId: z.string().trim().optional(), // omit or empty = broadcast to the whole project team
  dueDate: z.coerce.date().optional(),
});

/**
 * GET /api/broadcast-tasks?projectId=...&mine=1&status=OPEN
 * - mine=1 (or field roles): tasks assigned to me OR broadcast to the whole project team.
 * - Admin roles with projectId: every broadcast task of that project.
 */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    const sp = req.nextUrl.searchParams;
    const projectId = sp.get("projectId") ?? undefined;
    const status = sp.get("status") ?? undefined;
    const ADMIN_ROLES = ["CEO", "MANAGER", "FINANCE", "AUDITOR"];
    const mine = sp.get("mine") === "1" || !ADMIN_ROLES.includes(auth.user.role);

    if (mine) {
      // Tasks visible to a field member: individually assigned to them, or team-wide broadcasts
      // of projects they are assigned to.
      const assignments = await db.projectAssignment.findMany({
        where: { firmId: auth.firm.id, userId: auth.user.id, active: true },
        select: { projectId: true },
      });
      const myProjectIds = assignments.map((a) => a.projectId);
      const tasks = await db.broadcastTask.findMany({
        where: {
          firmId: auth.firm.id,
          OR: [{ assigneeId: auth.user.id }, { assigneeId: null, projectId: { in: myProjectIds } }],
          ...(projectId ? { projectId } : {}),
          ...(status ? { status } : {}),
        },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        take: 300,
        include: {
          assignee: { select: { name: true, role: true } },
          createdBy: { select: { name: true, role: true } },
          project: { select: { name: true, code: true } },
        },
      });
      return NextResponse.json({ tasks, counts: taskCounts(tasks) });
    }

    if (projectId) {
      const ok = await canAccessProject(auth, projectId);
      if (!ok) return NextResponse.json({ error: { code: "FORBIDDEN", message: "You do not have access to this project" } }, { status: 403 });
    }

    const tasks = await db.broadcastTask.findMany({
      where: {
        firmId: auth.firm.id,
        ...(projectId ? { projectId } : {}),
        ...(status ? { status } : {}),
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 300,
      include: {
        assignee: { select: { name: true, role: true } },
        createdBy: { select: { name: true, role: true } },
        project: { select: { name: true, code: true } },
      },
    });
    return NextResponse.json({ tasks, counts: taskCounts(tasks) });
  } catch (e) {
    return handleError(e);
  }
}

function taskCounts(tasks: Array<{ status: string; priority: string; dueDate: Date | string | null }>) {
  const todayStr = new Date().toDateString();
  return {
    total: tasks.length,
    open: tasks.filter((t) => t.status === "OPEN").length,
    inProgress: tasks.filter((t) => t.status === "IN_PROGRESS").length,
    completed: tasks.filter((t) => t.status === "COMPLETED").length,
    urgent: tasks.filter((t) => t.priority === "URGENT" && t.status !== "COMPLETED").length,
    overdue: tasks.filter(
      (t) => t.status !== "COMPLETED" && t.dueDate !== null && new Date(t.dueDate).getTime() < Date.now() && new Date(t.dueDate).toDateString() !== todayStr
    ).length,
  };
}

/** POST /api/broadcast-tasks — CEO / MANAGER broadcasts a task to one member or the whole project team. */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER");
    const body = createSchema.parse(await req.json());

    const project = await db.project.findFirst({ where: { id: body.projectId, firmId: auth.firm.id } });
    if (!project) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Project not found" } }, { status: 404 });
    const allowed = await canAccessProject(auth, project.id);
    if (!allowed) return NextResponse.json({ error: { code: "FORBIDDEN", message: "You are not assigned to this project" } }, { status: 403 });

    let assigneeId: string | null = null;
    let assigneeName: string | null = null;
    if (body.assigneeId) {
      const member = await db.user.findFirst({ where: { id: body.assigneeId, firmId: auth.firm.id, active: true } });
      if (!member) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Team member not found" } }, { status: 404 });
      assigneeId = member.id;
      assigneeName = member.name;
    }

    const task = await db.broadcastTask.create({
      data: {
        firmId: auth.firm.id,
        projectId: project.id,
        title: body.title,
        description: body.description ?? null,
        priority: body.priority,
        assigneeId,
        dueDate: body.dueDate ?? null,
        status: "OPEN",
        createdById: auth.user.id,
      },
      include: {
        assignee: { select: { name: true, role: true } },
        createdBy: { select: { name: true, role: true } },
        project: { select: { name: true, code: true } },
      },
    });

    // Notify: individually assigned member, or every active member assigned to the project.
    const recipients = assigneeId
      ? [assigneeId]
      : (
          await db.projectAssignment.findMany({
            where: { firmId: auth.firm.id, projectId: project.id, active: true },
            select: { userId: true },
          })
        ).map((a) => a.userId);
    const dueTxt = body.dueDate ? ` by ${new Date(body.dueDate).toLocaleDateString("en-IN")}` : "";
    const unique = Array.from(new Set(recipients.filter((id) => id !== auth.user.id)));
    await db.notification.createMany({
      data: unique.map((userId) => ({
        firmId: auth.firm.id,
        userId,
        type: "TASK_BROADCAST",
        title: assigneeName ? `New task: ${body.title}` : `Team broadcast: ${body.title}`,
        message: `${auth.user.name} assigned${assigneeName ? " you" : " the team"} "${body.title}" on ${project.name}${dueTxt}.`,
      })),
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "TASK_BROADCAST",
      entityType: "BROADCAST_TASK",
      entityId: task.id,
      detail: `${body.title} -> ${assigneeName ?? "WHOLE TEAM"} (${project.name})`,
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
