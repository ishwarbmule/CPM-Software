import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireAuth } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "COMPLETED"]),
  completionNote: z.string().trim().max(500).optional(),
});

/** PATCH /api/broadcast-tasks/[id] — move a broadcast task's status (assignee, CEO or MANAGER). */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth();
    const { id } = await params;
    const body = patchSchema.parse(await req.json().catch(() => ({})));

    const task = await db.broadcastTask.findFirst({
      where: { id, firmId: auth.firm.id },
      include: { project: { select: { name: true } } },
    });
    if (!task) return err("NOT_FOUND", "Task not found", 404);

    const isAdmin = auth.user.role === "CEO" || auth.user.role === "MANAGER";
    if (!isAdmin && task.assigneeId !== auth.user.id) {
      return err("FORBIDDEN", "Only the assignee, manager or CEO can update this task", 403);
    }

    const updated = await db.broadcastTask.update({
      where: { id: task.id },
      data: {
        status: body.status,
        completedAt: body.status === "COMPLETED" ? new Date() : null,
        completionNote: body.completionNote ?? (body.status === "COMPLETED" ? task.completionNote : null),
      },
      include: {
        assignee: { select: { name: true, role: true } },
        createdBy: { select: { name: true, role: true } },
        project: { select: { name: true, code: true } },
      },
    });

    if (body.status === "COMPLETED" && task.createdById !== auth.user.id) {
      await db.notification.create({
        data: {
          firmId: auth.firm.id,
          userId: task.createdById,
          type: "TASK_COMPLETED",
          title: `Task completed: ${task.title}`,
          message: `${auth.user.name} completed "${task.title}" on ${task.project.name}${body.completionNote ? ` - ${body.completionNote.slice(0, 120)}` : ""}.`,
        },
      });
    }

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "TASK_STATUS",
      entityType: "BROADCAST_TASK",
      entityId: task.id,
      detail: `${task.title}: ${task.status} -> ${body.status}`,
    });

    return NextResponse.json({ task: updated });
  } catch (e) {
    return handleError(e);
  }
}

/** DELETE /api/broadcast-tasks/[id] — creator, CEO or MANAGER withdraws a task. */
export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth();
    const { id } = await params;
    const task = await db.broadcastTask.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!task) return err("NOT_FOUND", "Task not found", 404);
    const isAdmin = auth.user.role === "CEO" || auth.user.role === "MANAGER";
    if (!isAdmin && task.createdById !== auth.user.id) {
      return err("FORBIDDEN", "Only the creator, manager or CEO can delete this task", 403);
    }
    await db.broadcastTask.delete({ where: { id: task.id } });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "TASK_DELETE",
      entityType: "BROADCAST_TASK",
      entityId: task.id,
      detail: `Deleted task "${task.title}"`,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
