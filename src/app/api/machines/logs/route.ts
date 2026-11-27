import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, notify, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
function dayStart(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

const actionSchema = z.object({
  machineId: z.string().min(1),
  action: z.enum(["START", "PAUSE", "RESUME", "STOP", "FUEL_REQUEST", "BREAKDOWN", "ADMIN_LOG"]),
  reason: z.enum(["Break", "Fuel", "Breakdown", "Other"]).optional(),
  actualFuel: z.coerce.number().positive().optional(),
  liters: z.coerce.number().positive().optional(),
  breakdownType: z.enum(["Engine", "Hydraulic", "Tire", "Electrical", "Other"]).optional(),
  breakdownPhotoUrl: z.string().optional(),
  voiceNoteUrl: z.string().optional(),
  voiceNoteText: z.string().max(500).optional(),
  note: z.string().max(300).optional(),
  // ADMIN_LOG: admin-side direct logbook entry (CEO / MANAGER)
  totalHours: z.coerce.number().min(0).max(24, "Hours cannot exceed 24").optional(),
  projectId: z.string().trim().optional(),
  date: z.coerce.date().optional(),
});

/** Operator machine log actions: START / PAUSE / RESUME / STOP (diesel) / FUEL_REQUEST / BREAKDOWN. */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("MACHINE_OPERATOR", "CEO", "MANAGER", "SITE_ENGINEER", "SUPERVISOR");
    const body = actionSchema.parse(await req.json());

    const machine = await db.machine.findFirst({ where: { id: body.machineId, firmId: auth.firm.id } });
    if (!machine) return err("NOT_FOUND", "Machine not found", 404);
    if (auth.user.role === "MACHINE_OPERATOR" && machine.operatorId !== auth.user.id) {
      return err("FORBIDDEN", "You can operate only your assigned machine", 403);
    }

    const todayLog = await db.machineLog.findFirst({
      where: { machineId: machine.id, date: { gte: dayStart() }, status: { in: ["ACTIVE", "PAUSED"] } },
    });

    switch (body.action) {
      case "START": {
        if (todayLog) return err("CONFLICT", "A shift is already running for this machine today", 409);
        const log = await db.machineLog.create({
          data: {
            firmId: auth.firm.id,
            machineId: machine.id,
            operatorId: auth.user.id,
            projectId: machine.currentProjectId,
            shiftStart: new Date(),
            status: "ACTIVE",
            note: body.note ?? null,
          },
        });
        await db.machine.update({ where: { id: machine.id }, data: { status: "ACTIVE", operatorId: auth.user.id } });
        await notify({
          firmId: auth.firm.id,
          audienceRole: "CEO",
          type: "MACHINE_START",
          title: `${machine.code} started`,
          message: `${machine.code} STARTED by ${auth.user.name}`,
        });
        await audit({
          firmId: auth.firm.id,
          userId: auth.user.id,
          userName: auth.user.name,
          action: "MACHINE_START",
          entityType: "MACHINE",
          entityId: machine.id,
          detail: `${machine.code} started`,
        });
        return NextResponse.json({ log }, { status: 201 });
      }

      case "PAUSE": {
        if (!todayLog || todayLog.status !== "ACTIVE") return err("CONFLICT", "No active shift to pause", 409);
        const log = await db.machineLog.update({
          where: { id: todayLog.id },
          data: { status: "PAUSED", pausedAt: new Date(), pauseReason: body.reason ?? "Other" },
        });
        await db.machine.update({ where: { id: machine.id }, data: { status: "PAUSED" } });
        return NextResponse.json({ log });
      }

      case "RESUME": {
        if (!todayLog || todayLog.status !== "PAUSED") return err("CONFLICT", "No paused shift to resume", 409);
        const pausedMin = todayLog.pausedAt ? (Date.now() - todayLog.pausedAt.getTime()) / 60000 : 0;
        const log = await db.machineLog.update({
          where: { id: todayLog.id },
          data: {
            status: "ACTIVE",
            pausedAt: null,
            pausedMinutes: round2(todayLog.pausedMinutes + Math.max(0, pausedMin)),
            pauseReason: null,
          },
        });
        await db.machine.update({ where: { id: machine.id }, data: { status: "ACTIVE" } });
        return NextResponse.json({ log });
      }

      case "STOP": {
        if (!todayLog) return err("CONFLICT", "No running shift for this machine today", 409);
        if (!body.actualFuel) {
          return err("INVALID_INPUT", "Enter the diesel filled today before stopping the shift", 400);
        }
        const now = new Date();
        const pausedExtra = todayLog.status === "PAUSED" && todayLog.pausedAt
          ? (now.getTime() - todayLog.pausedAt.getTime()) / 60000
          : 0;
        const activeMinutes = Math.max(
          0,
          (now.getTime() - (todayLog.shiftStart?.getTime() ?? now.getTime())) / 60000 - todayLog.pausedMinutes - pausedExtra
        );
        const totalHours = round2(activeMinutes / 60);
        const expectedFuel = round2(totalHours * machine.avgFuelPerHour);
        const variancePercent =
          expectedFuel > 0 ? round2(((body.actualFuel - expectedFuel) / expectedFuel) * 100) : null;
        const varianceFlag = variancePercent != null && Math.abs(variancePercent) > 10;

        const log = await db.machineLog.update({
          where: { id: todayLog.id },
          data: {
            status: "COMPLETED",
            shiftEnd: now,
            totalHours,
            expectedFuel,
            actualFuel: body.actualFuel,
            variancePercent,
            varianceFlag,
            pausedAt: null,
            pauseReason: null,
          },
        });
        await db.machine.update({ where: { id: machine.id }, data: { status: "IDLE" } });

        const summary = `${machine.code} STOPPED. ${totalHours} hrs. Expected ${expectedFuel}L, logged ${body.actualFuel}L${varianceFlag ? `, VARIANCE ${variancePercent}%` : ""}`;
        await notify({
          firmId: auth.firm.id,
          audienceRole: "CEO",
          type: varianceFlag ? "FUEL_VARIANCE" : "MACHINE_STOP",
          title: varianceFlag ? `Fuel variance flagged: ${machine.code}` : `${machine.code} stopped`,
          message: summary,
        });
        await audit({
          firmId: auth.firm.id,
          userId: auth.user.id,
          userName: auth.user.name,
          action: "MACHINE_STOP",
          entityType: "MACHINE_LOG",
          entityId: log.id,
          detail: summary,
        });
        return NextResponse.json({ log, varianceFlag, variancePercent, expectedFuel, totalHours });
      }

      case "FUEL_REQUEST": {
        if (!body.liters) return err("INVALID_INPUT", "Enter how many liters are needed", 400);
        const approval = await db.approval.create({
          data: {
            firmId: auth.firm.id,
            projectId: machine.currentProjectId,
            type: "FUEL_REQUEST",
            title: `Diesel refill ${body.liters}L - ${machine.code}`,
            payload: JSON.stringify({ machineCode: machine.code, liters: body.liters, requester: auth.user.name }),
            requestedById: auth.user.id,
          },
        });
        await notify({
          firmId: auth.firm.id,
          audienceRole: "CEO",
          type: "FUEL_REQUEST",
          title: "Fuel request waiting",
          message: `${auth.user.name} requested ${body.liters}L diesel for ${machine.code}`,
        });
        return NextResponse.json({ approvalId: approval.id }, { status: 201 });
      }

      case "BREAKDOWN": {
        if (!body.breakdownType) return err("INVALID_INPUT", "Select the problem area (Engine/Hydraulic/Tire/Electrical/Other)", 400);
        let log = todayLog;
        if (log && log.status === "ACTIVE") {
          log = await db.machineLog.update({
            where: { id: log.id },
            data: {
              status: "PAUSED",
              pausedAt: new Date(),
              pauseReason: "Breakdown",
              breakdownType: body.breakdownType,
              breakdownPhotoUrl: body.breakdownPhotoUrl ?? null,
              voiceNoteUrl: body.voiceNoteUrl ?? null,
              voiceNoteText: body.voiceNoteText ?? null,
            },
          });
        } else if (!log) {
          log = await db.machineLog.create({
            data: {
              firmId: auth.firm.id,
              machineId: machine.id,
              operatorId: auth.user.id,
              projectId: machine.currentProjectId,
              shiftStart: null,
              status: "PAUSED",
              pausedAt: new Date(),
              pauseReason: "Breakdown",
              breakdownType: body.breakdownType,
              breakdownPhotoUrl: body.breakdownPhotoUrl ?? null,
              voiceNoteUrl: body.voiceNoteUrl ?? null,
              voiceNoteText: body.voiceNoteText ?? null,
            },
          });
        }
        await db.machine.update({ where: { id: machine.id }, data: { status: "MAINTENANCE" } });
        await notify({
          firmId: auth.firm.id,
          audienceRole: "CEO",
          type: "MACHINE_BREAKDOWN",
          title: `Breakdown: ${machine.code}`,
          message: `${auth.user.name} reported ${body.breakdownType} problem on ${machine.code}. Timer paused.`,
        });
        await audit({
          firmId: auth.firm.id,
          userId: auth.user.id,
          userName: auth.user.name,
          action: "MACHINE_BREAKDOWN",
          entityType: "MACHINE",
          entityId: machine.id,
          detail: `${body.breakdownType}${body.voiceNoteText ? `. Note: ${body.voiceNoteText}` : ""}`,
        });
        return NextResponse.json({ log }, { status: 201 });
      }

      case "ADMIN_LOG": {
        // Admin-side direct logbook entry: no live shift needed, expected fuel + variance computed on save.
        if (!(["CEO", "MANAGER"].includes(auth.user.role))) {
          return err("FORBIDDEN", "Only the CEO or Manager can add logbook entries", 403);
        }
        if (!body.totalHours || body.totalHours <= 0) {
          return err("INVALID_INPUT", "Enter the total running hours", 400);
        }
        if (!body.actualFuel) {
          return err("INVALID_INPUT", "Enter the actual diesel used", 400);
        }
        const adminTotalHours = round2(body.totalHours);
        const adminExpectedFuel = round2(adminTotalHours * machine.avgFuelPerHour);
        const adminVariancePercent =
          adminExpectedFuel > 0 ? round2(((body.actualFuel - adminExpectedFuel) / adminExpectedFuel) * 100) : null;
        const adminVarianceFlag = adminVariancePercent != null && Math.abs(adminVariancePercent) > 10;

        const log = await db.machineLog.create({
          data: {
            firmId: auth.firm.id,
            machineId: machine.id,
            operatorId: auth.user.id,
            projectId: body.projectId ?? machine.currentProjectId,
            date: body.date ?? new Date(),
            status: "COMPLETED",
            totalHours: adminTotalHours,
            expectedFuel: adminExpectedFuel,
            actualFuel: body.actualFuel,
            variancePercent: adminVariancePercent,
            varianceFlag: adminVarianceFlag,
            note: body.note ?? null,
          },
        });

        if (adminVarianceFlag) {
          await notify({
            firmId: auth.firm.id,
            audienceRole: "CEO",
            type: "FUEL_VARIANCE",
            title: `Fuel variance flagged: ${machine.code}`,
            message: `${auth.user.name} logged ${body.actualFuel}L for ${machine.code} (${adminTotalHours} hrs) - expected ${adminExpectedFuel}L, variance ${adminVariancePercent}%.`,
          });
        }
        await audit({
          firmId: auth.firm.id,
          userId: auth.user.id,
          userName: auth.user.name,
          action: "MACHINE_LOG",
          entityType: "MACHINE_LOG",
          entityId: log.id,
          detail: `${machine.code} admin log: ${adminTotalHours} hrs, ${body.actualFuel}L${adminVarianceFlag ? `, VARIANCE ${adminVariancePercent}%` : ""}`,
        });
        return NextResponse.json({ log }, { status: 201 });
      }

      default:
        return err("INVALID_INPUT", "Unknown action", 400);
    }
  } catch (e) {
    return handleError(e);
  }
}

/** Machine log history (admin view). Filterable by machine and project. */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "AUDITOR");
    const url = new URL(req.url);
    const machineId = url.searchParams.get("machineId");
    const projectId = url.searchParams.get("projectId");
    const logs = await db.machineLog.findMany({
      where: {
        firmId: auth.firm.id,
        ...(machineId ? { machineId } : {}),
        ...(projectId ? { projectId } : {}),
      },
      orderBy: { date: "desc" },
      take: 50,
      include: { machine: { select: { code: true, type: true } } },
    });
    return NextResponse.json({ logs });
  } catch (e) {
    return handleError(e);
  }
}
