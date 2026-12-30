import { NextResponse } from "next/server";
import { db, getEditionClient } from "@/lib/db";
import { getAuth, handleError } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuth();
    if (!auth) return NextResponse.json({ authenticated: false });

    // Subscription gate for the DE-CPM Cloud edition: an expired, suspended
    // or revoked tenant is signed out on the next me() poll, with a reason
    // the login screen can show. Explicit edition client - never resolves
    // against another edition's database.
    if (auth.edition === "saas") {
      const saasDb = getEditionClient("saas");
      const sub = await saasDb.subscription.findUnique({ where: { firmId: auth.firm.id } });
      const valid =
        sub &&
        (sub.status === "TRIAL" || sub.status === "ACTIVE") &&
        (!sub.expiresAt || sub.expiresAt.getTime() > Date.now());
      if (!valid) {
        return NextResponse.json({
          authenticated: false,
          reason: sub?.status ?? "NO_SUBSCRIPTION",
          edition: "saas",
        });
      }
    }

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
      edition: auth.edition,
      user: { id: auth.user.id, name: auth.user.name, role: auth.user.role, username: auth.user.username },
      firm: { id: auth.firm.id, name: auth.firm.name, taxType: auth.firm.taxType },
      assignedProjectIds: assignedProjects.map((p) => p.projectId),
      unreadNotifications: unread,
    });
  } catch (e) {
    return handleError(e);
  }
}
