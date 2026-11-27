import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError, requireRoles } from "@/lib/server";

export const dynamic = "force-dynamic";

/** Immutable audit trail, always scoped to the session firm (PRD 16). */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "AUDITOR");
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim();
    const logs = await db.auditLog.findMany({
      where: {
        firmId: auth.firm.id,
        ...(q
          ? {
              OR: [
                { action: { contains: q } },
                { entityType: { contains: q } },
                { detail: { contains: q } },
                { userName: { contains: q } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ logs });
  } catch (e) {
    return handleError(e);
  }
}
