import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, canAccessProject, handleError, isBlind, requireAuth, type Role } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const WORK_TYPES = ["SITE_WORK", "PLANNING", "SUPERVISION", "MACHINE_WORK", "BILLING", "OTHER"] as const;

const createSchema = z.object({
  projectId: z.string().min(1, "Project is required"),
  userId: z.string().trim().optional(), // who did the work; admin-side roles may log on behalf of a member
  date: z.coerce.date(),
  workType: z.enum(WORK_TYPES).default("SITE_WORK"),
  hoursWorked: z.coerce.number().min(0.5, "Minimum 0.5 hours").max(24, "Hours cannot exceed 24").default(8),
  workDone: z.string().min(3, "Describe the work done (min 3 characters)").trim(),
  location: z.string().trim().optional(),
  remarks: z.string().trim().optional(),
});

const ADMIN_ROLES: Role[] = ["CEO", "MANAGER", "FINANCE", "AUDITOR"];

/**
 * GET /api/daily-workbook?projectId=...&userId=...&date=YYYY-MM-DD&mine=1
 * Team members (SITE_ENGINEER / SUPERVISOR / MACHINE_OPERATOR) always see only
 * their own entries. Admin-side roles can filter by project / member / date.
 */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    const sp = req.nextUrl.searchParams;
    const mine = sp.get("mine") === "1" || !ADMIN_ROLES.includes(auth.user.role);
    const projectId = sp.get("projectId") ?? undefined;
    const userId = sp.get("userId") ?? undefined;
    const date = sp.get("date") ?? undefined;
    const take = Math.min(Number(sp.get("limit") ?? 200), 500);

    if (mine) {
      const where = {
        firmId: auth.firm.id,
        userId: auth.user.id,
        ...(projectId ? { projectId } : {}),
        ...(date ? { date: new Date(`${date}T00:00:00`) } : {}),
      };
      const entries = await db.dailyWorkbookEntry.findMany({
        where,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take,
        include: { user: { select: { name: true, role: true } }, project: { select: { name: true, code: true } } },
      });
      return NextResponse.json({ entries, totals: summarize(entries) });
    }

    if (projectId) {
      const ok = await canAccessProject(auth, projectId);
      if (!ok) return NextResponse.json({ error: { code: "FORBIDDEN", message: "You do not have access to this project" } }, { status: 403 });
    }

    const entries = await db.dailyWorkbookEntry.findMany({
      where: {
        firmId: auth.firm.id,
        ...(projectId ? { projectId } : {}),
        ...(userId ? { userId } : {}),
        ...(date ? { date: new Date(`${date}T00:00:00`) } : {}),
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take,
      include: { user: { select: { name: true, role: true } }, project: { select: { name: true, code: true } } },
    });
    return NextResponse.json({ entries, totals: summarize(entries) });
  } catch (e) {
    return handleError(e);
  }
}

function summarize(entries: Array<{ date: Date; hoursWorked: number; userId: string }>) {
  const daySet = new Set(entries.map((e) => new Date(e.date).toDateString()));
  const memberSet = new Set(entries.map((e) => e.userId));
  const todayStr = new Date().toDateString();
  const todayHours = entries
    .filter((e) => new Date(e.date).toDateString() === todayStr)
    .reduce((a, e) => a + e.hoursWorked, 0);
  return {
    hours: Math.round(entries.reduce((a, e) => a + e.hoursWorked, 0) * 10) / 10,
    days: daySet.size,
    members: memberSet.size,
    todayHours: Math.round(todayHours * 10) / 10,
  };
}

/** POST /api/daily-workbook — log what a team member did on a date. */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth();
    const body = createSchema.parse(await req.json());

    const project = await db.project.findFirst({ where: { id: body.projectId, firmId: auth.firm.id } });
    if (!project) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Project not found" } }, { status: 404 });
    const allowed = await canAccessProject(auth, project.id);
    if (!allowed) return NextResponse.json({ error: { code: "FORBIDDEN", message: "You are not assigned to this project" } }, { status: 403 });

    // Blind (field) roles always log their own work; admin-side roles may log on behalf of a member.
    const isField = isBlind(auth.user.role);
    let entryUserId = auth.user.id;
    if (!isField && body.userId) {
      const member = await db.user.findFirst({ where: { id: body.userId, firmId: auth.firm.id, active: true } });
      if (!member) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Team member not found" } }, { status: 404 });
      entryUserId = member.id;
    }

    const dateOnly = new Date(body.date);
    dateOnly.setHours(0, 0, 0, 0);

    const entry = await db.dailyWorkbookEntry.create({
      data: {
        firmId: auth.firm.id,
        projectId: project.id,
        userId: entryUserId,
        date: dateOnly,
        workType: body.workType,
        hoursWorked: body.hoursWorked,
        workDone: body.workDone,
        location: body.location ?? null,
        remarks: body.remarks ?? null,
      },
      include: { user: { select: { name: true, role: true } }, project: { select: { name: true, code: true } } },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "WORKBOOK_ENTRY",
      entityType: "DAILY_WORKBOOK",
      entityId: entry.id,
      detail: `${entry.user.name}: ${body.workDone.slice(0, 80)} (${body.hoursWorked}h)`,
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
