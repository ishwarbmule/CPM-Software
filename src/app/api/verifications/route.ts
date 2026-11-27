import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, canAccessProject, err, handleError, notify, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().min(1),
  assignedToId: z.string().min(1),
  question: z.string().min(5, "Describe what needs verification").trim().max(300),
});

const respondSchema = z.object({
  requestId: z.string().min(1),
  responseText: z.string().min(2, "Write your response").trim().max(500),
  responsePhotoUrl: z.string().optional(),
});

export async function GET() {
  try {
    const auth = await requireAuth();
    const mine = { firmId: auth.firm.id, OR: [{ assignedToId: auth.user.id }, { requestedById: auth.user.id }] };
    const rows = await db.verificationRequest.findMany({
      where: ["CEO", "MANAGER", "FINANCE", "AUDITOR"].includes(auth.user.role)
        ? { firmId: auth.firm.id }
        : mine,
      orderBy: { createdAt: "desc" },
      take: 40,
      include: {
        project: { select: { name: true } },
        assignedTo: { select: { name: true } },
        requestedBy: { select: { name: true } },
      },
    });
    return NextResponse.json({
      verifications: rows.map((r) => ({
        id: r.id,
        question: r.question,
        status: r.status,
        projectName: r.project.name,
        projectId: r.projectId,
        assignedTo: r.assignedTo.name,
        assignedToId: r.assignedToId,
        requestedBy: r.requestedBy.name,
        requestedById: r.requestedById,
        responseText: r.responseText,
        responsePhotoUrl: r.responsePhotoUrl,
        respondedAt: r.respondedAt,
        createdAt: r.createdAt,
      })),
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Verification request (CEO/Manager -> Engineer). */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER");
    const body = createSchema.parse(await req.json());
    if (!(await canAccessProject(auth, body.projectId))) {
      return err("FORBIDDEN", "This project is not assigned to you", 403);
    }
    const target = await db.user.findFirst({ where: { id: body.assignedToId, firmId: auth.firm.id, active: true } });
    if (!target) return err("NOT_FOUND", "Assignee not found in your firm", 404);
    if (!["SITE_ENGINEER", "SUPERVISOR"].includes(target.role)) {
      return err("INVALID_INPUT", "Verification requests go to Site Engineers or Supervisors", 400);
    }
    const request = await db.verificationRequest.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        requestedById: auth.user.id,
        assignedToId: body.assignedToId,
        question: body.question,
      },
    });
    await notify({
      firmId: auth.firm.id,
      userId: body.assignedToId,
      type: "VERIFICATION_REQUEST",
      title: "Verification requested",
      message: `${auth.user.name} asked: ${body.question.slice(0, 120)}`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "VERIFICATION_REQUEST",
      entityType: "VERIFICATION",
      entityId: request.id,
      detail: body.question.slice(0, 120),
    });
    return NextResponse.json({ request }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

/** Engineer/Supervisor response with photo + data. */
export async function PUT(req: NextRequest) {
  try {
    const auth = await requireRoles("SITE_ENGINEER", "SUPERVISOR", "CEO", "MANAGER");
    const body = respondSchema.parse(await req.json());
    const request = await db.verificationRequest.findFirst({
      where: { id: body.requestId, firmId: auth.firm.id },
    });
    if (!request) return err("NOT_FOUND", "Verification request not found", 404);
    if (request.status === "RESPONDED") return err("CONFLICT", "This request is already answered", 409);
    if (request.assignedToId !== auth.user.id) {
      return err("FORBIDDEN", "This verification was assigned to someone else", 403);
    }
    await db.verificationRequest.update({
      where: { id: request.id },
      data: {
        status: "RESPONDED",
        responseText: body.responseText,
        responsePhotoUrl: body.responsePhotoUrl ?? null,
        respondedAt: new Date(),
      },
    });
    await notify({
      firmId: auth.firm.id,
      userId: request.requestedById,
      type: "VERIFICATION_RESPONSE",
      title: "Verification answered",
      message: `${auth.user.name}: ${body.responseText.slice(0, 140)}`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "VERIFICATION_RESPONSE",
      entityType: "VERIFICATION",
      entityId: request.id,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
