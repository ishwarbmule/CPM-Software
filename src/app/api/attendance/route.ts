import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, canAccessProject, err, handleError, notify, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().min(1),
  date: z.coerce.date().optional(),
  shift: z.enum(["DAY", "NIGHT"]).default("DAY"),
  counts: z.record(z.string(), z.coerce.number().int().min(0)),
  // Photo is mandatory from the field app; admin-side workbench entries may omit it.
  groupPhotoUrl: z.string().trim().optional(),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  note: z.string().trim().max(300).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId");
    const where: Record<string, unknown> = { firmId: auth.firm.id };
    if (projectId) {
      if (!(await canAccessProject(auth, projectId))) return err("FORBIDDEN", "This project is not assigned to you", 403);
      where.projectId = projectId;
    } else if (auth.user.role === "SITE_ENGINEER" || auth.user.role === "SUPERVISOR") {
      where.enteredById = auth.user.id;
    }
    const rows = await db.attendanceRecord.findMany({
      where,
      orderBy: { date: "desc" },
      take: 40,
      include: { project: { select: { name: true } } },
    });
    return NextResponse.json({
      records: rows.map((r) => ({
        id: r.id,
        date: r.date,
        shift: r.shift,
        counts: (() => {
          try {
            return JSON.parse(r.countsJson) as Record<string, number>;
          } catch {
            return {};
          }
        })(),
        totalWorkers: r.totalWorkers,
        groupPhotoUrl: r.groupPhotoUrl,
        note: r.note,
        projectName: r.project.name,
        enteredById: r.enteredById,
      })),
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Labor attendance with mandatory group photo (PRD P2-4). */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "SITE_ENGINEER", "SUPERVISOR", "MANAGER");
    const body = createSchema.parse(await req.json());
    if (!(await canAccessProject(auth, body.projectId))) {
      return err("FORBIDDEN", "This project is not assigned to you", 403);
    }
    const total = Object.values(body.counts).reduce((a, b) => a + b, 0);
    if (total === 0) {
      return err("INVALID_INPUT", "Enter at least one worker headcount", 400);
    }
    const record = await db.attendanceRecord.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        date: body.date ?? new Date(),
        shift: body.shift,
        countsJson: JSON.stringify(body.counts),
        totalWorkers: total,
        groupPhotoUrl: body.groupPhotoUrl ?? "",
        lat: body.lat ?? null,
        lng: body.lng ?? null,
        note: body.note ?? null,
        enteredById: auth.user.id,
      },
    });
    await notify({
      firmId: auth.firm.id,
      audienceRole: "CEO",
      type: "ATTENDANCE_LOGGED",
      title: "Attendance logged",
      message: `${auth.user.name} logged ${total} workers at the project site`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "ATTENDANCE_CREATE",
      entityType: "ATTENDANCE",
      entityId: record.id,
      detail: `${total} workers`,
    });
    return NextResponse.json({ record: { id: record.id, totalWorkers: record.totalWorkers } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
