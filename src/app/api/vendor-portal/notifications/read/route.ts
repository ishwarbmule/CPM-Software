import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError } from "@/lib/server";
import { requireVendor } from "@/lib/vendor-server";

export const dynamic = "force-dynamic";

/** Mark all of this vendor's notifications as read. */
export async function POST() {
  try {
    const { vendor } = await requireVendor();
    await db.notification.updateMany({
      where: { vendorId: vendor.id, readAt: null },
      data: { readAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
