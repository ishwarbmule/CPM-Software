import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  operatorId: z.string().nullable().optional(), // null clears the operator
  currentProjectId: z.string().nullable().optional(), // null un-stations the machine
  status: z.enum(["IDLE", "ACTIVE", "MAINTENANCE"]).optional(),
  makeModel: z.string().trim().optional(),
  avgFuelPerHour: z.coerce.number().min(0).max(200).optional(),
  ownership: z.enum(["OWNED", "RENTED", "HIRED"]).optional(),
});

/**
 * MACHINE ALLOCATION (Requirements & Masters)
 * PATCH  -> assign / change the operator, station the machine at a project,
 *           update status or specs. This is the "which machine for which
 *           operator" allocation the admin sets; operators immediately see
 *           their machine in the Operator App.
 * DELETE -> remove a machine unit (CEO only; blocked when logbook rows exist).
 */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO", "MANAGER");
    const { id } = await params;
    const body = patchSchema.parse(await req.json());

    const machine = await db.machine.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!machine) return err("NOT_FOUND", "Machine not found", 404);

    const data: Record<string, unknown> = {};

    if (body.operatorId !== undefined) {
      if (body.operatorId === null || body.operatorId === "") {
        data.operatorId = null;
      } else {
        const operator = await db.user.findFirst({
          where: { id: body.operatorId, firmId: auth.firm.id, role: "MACHINE_OPERATOR", active: true },
        });
        if (!operator) return err("INVALID_INPUT", "Operator must be an active Machine Operator account in your firm", 400);
        data.operatorId = operator.id;
        // An allocated machine is working unless maintenance was explicitly set.
        if (body.status === undefined && machine.status === "IDLE") data.status = "ACTIVE";
      }
    }

    if (body.currentProjectId !== undefined) {
      if (body.currentProjectId === null || body.currentProjectId === "") {
        data.currentProjectId = null;
      } else {
        const project = await db.project.findFirst({ where: { id: body.currentProjectId, firmId: auth.firm.id } });
        if (!project) return err("INVALID_INPUT", "Project not found in your firm", 400);
        data.currentProjectId = project.id;
      }
    }

    if (body.status !== undefined) data.status = body.status;
    if (body.makeModel !== undefined) data.makeModel = body.makeModel || null;
    if (body.avgFuelPerHour !== undefined) data.avgFuelPerHour = body.avgFuelPerHour;
    if (body.ownership !== undefined) data.ownership = body.ownership;

    const updated = await db.machine.update({ where: { id: machine.id }, data });

    // Let the assigned operator know their machine allocation changed.
    if (data.operatorId !== undefined && data.operatorId) {
      await db.notification.create({
        data: {
          firmId: auth.firm.id,
          userId: String(data.operatorId),
          type: "MACHINE_ALLOCATED",
          title: "Machine allocated to you",
          message: `${updated.code} (${updated.type}) has been assigned to you by ${auth.user.name}.`,
        },
      });
    }

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MACHINE_UPDATE",
      entityType: "MACHINE",
      entityId: machine.id,
      detail: `${machine.code}: operator/project/status allocation updated`,
    });

    return NextResponse.json({ machine: updated });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO");
    const { id } = await params;
    const machine = await db.machine.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!machine) return err("NOT_FOUND", "Machine not found", 404);

    try {
      await db.machine.delete({ where: { id: machine.id } });
    } catch (e) {
      if (typeof e === "object" && e && "code" in e && (e as { code?: string }).code === "P2003") {
        return err(
          "CONSTRAINT",
          `${machine.code} has logbook entries linked to it. Set it to Maintenance instead of deleting.`,
          409,
        );
      }
      throw e;
    }

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MACHINE_DELETE",
      entityType: "MACHINE",
      entityId: machine.id,
      detail: `${machine.code} (${machine.type}) removed`,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
