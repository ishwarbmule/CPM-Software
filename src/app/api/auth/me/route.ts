import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAuth, handleError } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuth();
    if (!auth) return NextResponse.json({ authenticated: false });

    const [assignedProjects, unread] = await Promise.all([
      db.projectAssignment.findMany({
        where: { firmId: auth.firm.id, userId: auth.user.id, active: true },
        select: { projectId: true },
      }),
      db.notification.count({
        where: {
          firmId: auth.firm.id,
          OR: [{ userId: auth.user.id }, { audienceRole: auth.user.role }],
          readAt: null,
        },
      }),
    ]);

    return NextResponse.json({
      authenticated: true,
      user: { id: auth.user.id, name: auth.user.name, role: auth.user.role, username: auth.user.username },
      firm: { id: auth.firm.id, name: auth.firm.name, taxType: auth.firm.taxType },
      assignedProjectIds: assignedProjects.map((p) => p.projectId),
      unreadNotifications: unread,
    });
  } catch (e) {
    return handleError(e);
  }
}
