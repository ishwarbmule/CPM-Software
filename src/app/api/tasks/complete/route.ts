import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, notify, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const completeSchema = z.object({
  assignmentId: z.string().min(1),
  proofPhotoUrl: z.string().optional(),
  note: z.string().max(300).optional(),
});

/** Task completion with mandatory photo proof (PRD principle 13). */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "SITE_ENGINEER", "SUPERVISOR");
    const body = completeSchema.parse(await req.json());
    const assignment = await db.taskAssignment.findFirst({
      where: { id: body.assignmentId, firmId: auth.firm.id },
      include: { task: true },
    });
    if (!assignment) return err("NOT_FOUND", "Task assignment not found", 404);
    if (assignment.userId !== auth.user.id) {
      return err("FORBIDDEN", "This task is not assigned to you", 403);
    }
    if (assignment.task.photoProofRequired && !body.proofPhotoUrl) {
      return err("INVALID_INPUT", "A proof photo is required to complete this task. Take a photo of the finished work.", 400);
    }
    const updated = await db.taskAssignment.update({
      where: { id: assignment.id },
      data: { status: "COMPLETED", proofPhotoUrl: body.proofPhotoUrl ?? null, completedAt: new Date() },
    });
    const remaining = await db.taskAssignment.count({
      where: { taskId: assignment.taskId, status: { in: ["PENDING", "IN_PROGRESS"] } },
    });
    if (remaining === 0) {
      await db.task.update({ where: { id: assignment.taskId }, data: { status: "COMPLETED" } });
    }
    await notify({
      firmId: auth.firm.id,
      userId: assignment.task.createdById,
      type: "TASK_COMPLETED",
      title: "Task completed",
      message: `${auth.user.name} completed: ${assignment.task.title}`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "TASK_COMPLETE",
      entityType: "TASK_ASSIGNMENT",
      entityId: assignment.id,
      detail: assignment.task.title,
    });
    void updated;
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
