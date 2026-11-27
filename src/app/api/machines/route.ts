import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError, requireAuth } from "@/lib/server";

export const dynamic = "force-dynamic";

function dayStart(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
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
