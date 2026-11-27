import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { err, handleError, notify, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const checkSchema = z.object({
  mode: z.enum(["OFFICE", "SITE", "WFH"]),
  action: z.enum(["IN", "OUT"]),
  photoUrl: z.string().optional(),
});

function dayStart(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Manager self attendance (PRD P3-7). Photo optional; used for verification. */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("MANAGER", "CEO");
    const body = checkSchema.parse(await req.json());
    const now = new Date();
    const today = await db.staffAttendance.findFirst({
      where: { firmId: auth.firm.id, userId: auth.user.id, date: { gte: dayStart(now) } },
    });
    if (body.action === "IN" && today?.checkInAt) {
      return err("CONFLICT", "You already checked in today", 409);
    }
    if (body.action === "OUT" && !today?.checkInAt) {
      return err("INVALID_INPUT", "Check in first before checking out", 400);
    }
    const row = today
      ? await db.staffAttendance.update({
          where: { id: today.id },
          data: body.action === "IN" ? { checkInAt: now, mode: body.mode, photoUrl: body.photoUrl ?? null } : { checkOutAt: now },
        })
      : await db.staffAttendance.create({
          data: {
            firmId: auth.firm.id,
            userId: auth.user.id,
            date: now,
            mode: body.mode,
            checkInAt: now,
            photoUrl: body.photoUrl ?? null,
          },
        });
    await notify({
      firmId: auth.firm.id,
      audienceRole: "CEO",
      type: "STAFF_ATTENDANCE",
      title: `${auth.user.name} checked ${body.action === "IN" ? "in" : "out"}`,
      message: `Mode: ${body.mode}`,
    });
    return NextResponse.json({ attendance: row }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function GET() {
  try {
    const auth = await requireAuth();
    const rows = await db.staffAttendance.findMany({
      where: { firmId: auth.firm.id, userId: auth.user.id, date: { gte: dayStart() } },
    });
    return NextResponse.json({ today: rows[0] ?? null });
  } catch (e) {
    return handleError(e);
  }
}
