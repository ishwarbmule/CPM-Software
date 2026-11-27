import { cookies, headers } from "next/headers";
import { db } from "./db";
import { verifyVendorToken, VENDOR_COOKIE, type VendorSessionPayload } from "./session";
import { HttpError } from "./server";

/**
 * Vendor partner auth (separate from team-user auth).
 * Token arrives as the VENDOR_COOKIE cookie or an Authorization: Bearer header
 * (bearer keeps vendor sessions alive in embedded contexts where cookies are blocked).
 */
export type VendorRow = NonNullable<Awaited<ReturnType<typeof db.vendorMaster.findUnique>>>;

export type VendorAuthContext = {
  session: VendorSessionPayload;
  vendor: VendorRow;
};

export async function getVendorAuth(): Promise<VendorAuthContext | null> {
  const store = await cookies();
  const h = await headers();
  const authHeader = h.get("authorization");
  const bearer = authHeader?.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : null;
  const session = verifyVendorToken(bearer ?? store.get(VENDOR_COOKIE)?.value);
  if (!session) return null;
  const vendor = await db.vendorMaster.findUnique({ where: { id: session.vid } });
  if (!vendor || vendor.firmId !== session.fid) return null;
  if (!vendor.portalUsername) return null; // portal accounts only
  return { session, vendor };
}

export async function requireVendor(): Promise<VendorAuthContext> {
  const auth = await getVendorAuth();
  if (!auth) throw new HttpError("UNAUTHORIZED", "Vendor sign in required", 401);
  return auth;
}
