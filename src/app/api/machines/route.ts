import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

function dayStart(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

const registerSchema = z.object({
  code: z.string().min(1, "Machine code is required").trim(),
  type: z.string().min(2, "Machinery type is required").trim(),
  makeModel: z.string().trim().optional(),
  ownership: z.enum(["OWNED", "RENTED", "HIRED"]).optional(),
  avgFuelPerHour: z.coerce.number().min(0).max(200).optional(),
  operatorId: z.string().trim().optional(),
  currentProjectId: z.string().trim().optional(),
  status: z.enum(["IDLE", "ACTIVE", "MAINTENANCE"]).optional(),
});

/** Register a machine unit in the firm's fleet (CEO / Manager, Requirements & Masters). */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER");
    const body = registerSchema.parse(await req.json());

    const dupe = await db.machine.findFirst({
      where: { firmId: auth.firm.id, code: { equals: body.code, mode: "insensitive" } },
    });
    if (dupe) return err("CONFLICT", `Machine code "${body.code}" already exists in your fleet`, 409);

    if (body.operatorId) {
      const operator = await db.user.findFirst({
        where: { id: body.operatorId, firmId: auth.firm.id, role: "MACHINE_OPERATOR", active: true },
      });
      if (!operator) return err("INVALID_INPUT", "Operator must be an active Machine Operator account in your firm", 400);
    }
    if (body.currentProjectId) {
      const project = await db.project.findFirst({ where: { id: body.currentProjectId, firmId: auth.firm.id } });
      if (!project) return err("INVALID_INPUT", "Project not found in your firm", 400);
    }

    const machine = await db.machine.create({
      data: {
        firmId: auth.firm.id,
        code: body.code,
        type: body.type,
        makeModel: body.makeModel || null,
        ownership: body.ownership ?? "OWNED",
        avgFuelPerHour: body.avgFuelPerHour ?? 5,
        status: body.status ?? "IDLE",
        operatorId: body.operatorId || null,
        currentProjectId: body.currentProjectId || null,
      },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "MACHINE_REGISTER",
      entityType: "MACHINE",
      entityId: machine.id,
      detail: `${machine.code} (${machine.type})`,
    });

    return NextResponse.json({ machine }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

/** Role-aware machine list. Operators only ever see their assigned machine (PRD 17.3 Role 5). */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    const isOperator = auth.user.role === "MACHINE_OPERATOR";
    const projectId = req.nextUrl.searchParams.get("projectId") ?? undefined;
    const machines = await db.machine.findMany({
      where: isOperator
        ? { firmId: auth.firm.id, operatorId: auth.user.id }
        : {
            firmId: auth.firm.id,
            // Project scope: machines currently stationed at the project, plus unassigned units.
            ...(projectId ? { OR: [{ currentProjectId: projectId }, { currentProjectId: null }] } : {}),
          },
      orderBy: { code: "asc" },
    });

    const todayLogs = await db.machineLog.findMany({
      where: { firmId: auth.firm.id, date: { gte: dayStart() } },
    });

    const rows = machines.map((m) => {
      const log = todayLogs.find((l) => l.machineId === m.id && l.status !== "COMPLETED") ??
        todayLogs.find((l) => l.machineId === m.id) ?? null;
      const base = {
        id: m.id,
        code: m.code,
        type: m.type,
        makeModel: m.makeModel,
        ownership: m.ownership,
        status: m.status,
        currentProjectId: m.currentProjectId,
        currentLog: log
          ? {
              id: log.id,
              status: log.status,
              shiftStart: log.shiftStart,
              pausedAt: log.pausedAt,
              pausedMinutes: log.pausedMinutes,
              pauseReason: log.pauseReason,
              totalHours: log.totalHours,
              expectedFuel: log.expectedFuel,
              actualFuel: log.actualFuel,
              variancePercent: log.variancePercent,
              varianceFlag: log.varianceFlag,
              breakdownType: log.breakdownType,
              voiceNoteText: log.voiceNoteText,
            }
          : null,
      };
      // Operators never see fuel economics beyond their own expected-liter guidance (no money).
      if (isOperator) return base;
      const operatorName = m.operatorId; // resolved client-side from users list when needed
      return { ...base, avgFuelPerHour: m.avgFuelPerHour, operatorId: operatorName };
    });

    return NextResponse.json({ machines: rows });
  } catch (e) {
    return handleError(e);
  }
}
