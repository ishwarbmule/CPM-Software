import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createVendorToken, sessionCookieOptions, requestProto, VENDOR_COOKIE } from "@/lib/session";
import { audit, err, handleError } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  username: z.string().min(1, "Username is required").trim(),
  password: z.string().min(1, "Password is required"),
});

/** Vendor partner login (VendorMaster.portalUsername + hashed portalPassword). */
export async function POST(req: NextRequest) {
  try {
    const { username, password } = bodySchema.parse(await req.json());

    const vendor = await db.vendorMaster.findUnique({ where: { portalUsername: username } });
    if (!vendor || !vendor.portalPassword || !verifyPassword(password, vendor.portalPassword)) {
      return err("INVALID_CREDENTIALS", "Invalid vendor username or password", 401);
    }

    await audit({
      firmId: vendor.firmId,
      action: "LOGIN",
      entityType: "VENDOR",
      entityId: vendor.id,
      detail: `Vendor portal sign in: ${vendor.name} (${vendor.category})`,
    });

    const token = createVendorToken(vendor.id, vendor.firmId);
    const res = NextResponse.json({
      vendor: {
        id: vendor.id,
        name: vendor.name,
        category: vendor.category,
        phone: vendor.phone,
        firmId: vendor.firmId,
      },
      // Token lets embedded previews keep the vendor session when cookies are blocked.
      token,
    });
    res.cookies.set(VENDOR_COOKIE, token, sessionCookieOptions(requestProto(req)));
    return res;
  } catch (e) {
    return handleError(e);
  }
}
