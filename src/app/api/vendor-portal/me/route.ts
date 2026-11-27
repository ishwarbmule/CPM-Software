import { NextResponse } from "next/server";
import { handleError } from "@/lib/server";
import { requireVendor } from "@/lib/vendor-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { vendor } = await requireVendor();
    return NextResponse.json({
      vendor: {
        id: vendor.id,
        name: vendor.name,
        category: vendor.category,
        phone: vendor.phone,
        firmId: vendor.firmId,
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
