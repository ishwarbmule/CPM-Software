import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAuth, handleError } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuth();
    if (!auth) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required" } }, { status: 401 });
    const notifications = await db.notification.findMany({
      where: { firmId: auth.firm.id, OR: [{ userId: auth.user.id }, { audienceRole: auth.user.role }] },
      orderBy: { createdAt: "desc" },
      take: 40,
    });
    return NextResponse.json({ notifications });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST() {
  try {
    const auth = await getAuth();
    if (!auth) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required" } }, { status: 401 });
    await db.notification.updateMany({
      where: { firmId: auth.firm.id, OR: [{ userId: auth.user.id }, { audienceRole: auth.user.role }], readAt: null },
      data: { readAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
