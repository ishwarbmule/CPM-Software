import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { syncProjectMirror } from "@/lib/mirror";
import {
  audit,
  canAccessProject,
  err,
  handleError,
  isBlind,
  parseJson,
  requireAuth,
} from "@/lib/server";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth();
    const { id } = await params;
    if (!(await canAccessProject(auth, id))) {
      return err("FORBIDDEN", "This project is not assigned to you", 403);
    }
    const project = await db.project.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);

    const [milestones, boq, team, docs, photos, tasks, requests, attendance, petty, machines, progress] =
      await Promise.all([
        db.milestone.findMany({ where: { projectId: id }, orderBy: { order: "asc" } }),
        db.boqItem.findMany({ where: { projectId: id }, orderBy: { itemNo: "asc" } }),
        db.projectAssignment.findMany({
          where: { projectId: id, active: true },
          include: { user: { select: { id: true, name: true, role: true } } },
        }),
        db.document.findMany({ where: { projectId: id }, orderBy: { createdAt: "desc" } }),
        db.sitePhoto.findMany({ where: { projectId: id }, orderBy: { createdAt: "desc" }, take: 24 }),
        db.task.findMany({ where: { projectId: id }, orderBy: { createdAt: "desc" }, include: { assignments: { include: { user: { select: { name: true } } } } } }),
        db.materialRequest.findMany({ where: { projectId: id }, orderBy: { createdAt: "desc" }, take: 50 }),
        db.attendanceRecord.findMany({ where: { projectId: id }, orderBy: { date: "desc" }, take: 14 }),
        db.pettyCashEntry.findMany({ where: { projectId: id }, orderBy: { date: "desc" }, take: 30 }),
        db.machine.findMany({ where: { firmId: auth.firm.id, OR: [{ currentProjectId: id }, { currentProjectId: null }] } }),
        db.progressEntry.findMany({ where: { projectId: id }, orderBy: { date: "desc" }, take: 20 }),
      ]);

    const blind = isBlind(auth.user.role);
    const pettyBalance = petty.reduce((a, e) => a + (e.type === "REFILL" ? e.amount : -e.amount), 0);

    const payload = {
      project: blind
        ? {
            id: project.id,
            name: project.name,
            code: project.code,
            category: project.category,
            clientName: project.clientName,
            clientType: project.clientType,
            status: project.status,
            startDate: project.startDate,
            endDate: project.endDate,
            siteAddress: project.siteAddress,
            description: project.description,
          }
        : project,
      milestones,
      boq: blind ? boq.map((b) => ({ id: b.id, itemNo: b.itemNo, description: b.description, unit: b.unit, estQty: b.estQty, executedQty: b.executedQty, status: b.status })) : boq,
      team: team.map((t) => ({ userId: t.user.id, name: t.user.name, role: t.user.role })),
      documents: docs,
      photos,
      tasks: tasks.map((t) => ({ ...t, assignments: t.assignments.map((a) => ({ userId: a.userId, name: a.user.name, status: a.status, proofPhotoUrl: a.proofPhotoUrl })) })),
      requests,
      attendance,
      pettyCash: blind ? { entries: petty.map((e) => ({ id: e.id, date: e.date, category: e.category, description: e.description, type: e.type })), balance: null } : { entries: petty, balance: pettyBalance },
      machines: machines.map((m) => ({ id: m.id, code: m.code, type: m.type, status: m.status, ownership: m.ownership })),
      progress,
    };
    void parseJson; // util kept for future payload decoding
    return NextResponse.json(payload);
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth();
    if (auth.user.role !== "CEO") return err("FORBIDDEN", "Only the CEO can edit projects", 403);
    const { id } = await params;
    const project = await db.project.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);
    if (project.isMirror) {
      return err("FORBIDDEN", "This is a mirrored read-only copy of a GST-firm project. It updates automatically from the GST firm.", 403);
    }

    const body = (await req.json()) as {
      status?: string;
      name?: string;
      clientName?: string;
      clientType?: string;
      contactPerson?: string;
      contactPhone?: string;
      contractValue?: number;
      startDate?: string;
      endDate?: string;
      siteAddress?: string;
      description?: string;
      category?: string;
      logoUrl?: string;
    };

    const data: Record<string, unknown> = {};

    // Status-only change (used by the status dropdown in the project list).
    if (body.status !== undefined && Object.keys(body).length === 1) {
      const allowed = ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"];
      if (!allowed.includes(body.status)) {
        return err("INVALID_INPUT", "Status must be one of: " + allowed.join(", "), 400);
      }
      const updated = await db.project.update({ where: { id }, data: { status: body.status } });
      await audit({
        firmId: auth.firm.id,
        userId: auth.user.id,
        userName: auth.user.name,
        action: "PROJECT_STATUS_CHANGE",
        entityType: "PROJECT",
        entityId: id,
        detail: `${updated.name}: ${project.status} -> ${body.status}`,
      });
      return NextResponse.json({ project: updated });
    }

    // Full detail edit (admin panel -> Project Details).
    if (body.name !== undefined) {
      if (!body.name.trim() || body.name.trim().length < 3) return err("INVALID_INPUT", "Project name must be at least 3 characters", 400);
      data.name = body.name.trim();
    }
    if (body.clientName !== undefined) {
      if (!body.clientName.trim()) return err("INVALID_INPUT", "Client name is required", 400);
      data.clientName = body.clientName.trim();
    }
    if (body.clientType !== undefined) {
      if (!["GOVERNMENT", "PRIVATE", "NGO"].includes(body.clientType)) return err("INVALID_INPUT", "Client type must be GOVERNMENT, PRIVATE or NGO", 400);
      data.clientType = body.clientType;
    }
    if (body.category !== undefined && body.category.trim()) data.category = body.category.trim();
    if (body.contactPerson !== undefined) data.contactPerson = body.contactPerson.trim() || null;
    if (body.contactPhone !== undefined) data.contactPhone = body.contactPhone.trim() || null;
    if (body.contractValue !== undefined) {
      if (!Number.isFinite(body.contractValue) || body.contractValue < 0) return err("INVALID_INPUT", "Contract value must be a positive number", 400);
      data.contractValue = body.contractValue;
    }
    if (body.startDate !== undefined) {
      const d = new Date(body.startDate);
      if (Number.isNaN(d.getTime())) return err("INVALID_INPUT", "Start date is invalid", 400);
      data.startDate = d;
    }
    if (body.endDate !== undefined) {
      const d = new Date(body.endDate);
      if (Number.isNaN(d.getTime())) return err("INVALID_INPUT", "End date is invalid", 400);
      data.endDate = d;
    }
    if (data.startDate && data.endDate && new Date(data.startDate as string) > new Date(data.endDate as string)) {
      return err("INVALID_INPUT", "The start date must come before the end date", 400);
    }
    if (body.siteAddress !== undefined) data.siteAddress = body.siteAddress.trim() || null;
    if (body.description !== undefined) data.description = body.description.trim() || null;
    if (body.logoUrl !== undefined) data.logoUrl = body.logoUrl.trim() || null;

    if (Object.keys(data).length === 0) {
      return err("INVALID_INPUT", "Nothing to update - send at least one field", 400);
    }

    const updated = await db.project.update({ where: { id }, data });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "PROJECT_UPDATE",
      entityType: "PROJECT",
      entityId: id,
      detail: `${updated.name}: details edited`,
    });
    await syncProjectMirror(id);
    return NextResponse.json({ project: updated });
  } catch (e) {
    return handleError(e);
  }
}
