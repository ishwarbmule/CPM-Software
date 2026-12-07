import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError, requireRoles } from "@/lib/server";

export const dynamic = "force-dynamic";

/**
 * MACHINE OPERATOR DIRECTORY (Requirements & Masters -> machine allocation)
 * Active Machine Operator accounts of the firm - used to allocate
 * "which machine is for which operator". Managers can read this list so they
 * can run allocations without seeing the full account directory.
 */
export async function GET() {
  try {
    const auth = await requireRoles("CEO", "MANAGER");
    const operators = await db.user.findMany({
      where: { firmId: auth.firm.id, role: "MACHINE_OPERATOR", active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, username: true, phone: true, role: true },
    });
    return NextResponse.json({ operators });
  } catch (e) {
    return handleError(e);
  }
}
