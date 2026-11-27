import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError } from "@/lib/server";
import { requireVendor } from "@/lib/vendor-server";

export const dynamic = "force-dynamic";

/** Notifications targeted at this vendor partner. */
export async function GET() {
  try {
    const { vendor } = await requireVendor();
    const notifications = await db.notification.findMany({
      where: { vendorId: vendor.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    return NextResponse.json({ notifications });
  } catch (e) {
    return handleError(e);
  }
}
