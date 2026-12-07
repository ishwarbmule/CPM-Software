import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

/**
 * VENDOR APP ACCESS (admin panel -> Vendor Access; CEO only)
 * Vendors sign in at /login/vendor with the credentials set here.
 * GET    -> directory of vendors + who has portal access
 * POST   -> grant / update portal credentials for a vendor
 * DELETE -> revoke portal access (?vendorId=...)
 */
export async function GET() {
  try {
    const auth = await requireRoles("CEO");
    const vendors = await db.vendorMaster.findMany({
      where: { firmId: auth.firm.id },
      orderBy: { name: "asc" },
      select: {
        id: true, name: true, category: true, phone: true, contactPerson: true, active: true,
        portalUsername: true, portalPassword: true, createdAt: true,
      },
    });
    return NextResponse.json({
      vendors: vendors.map((v) => ({
        id: v.id,
        name: v.name,
        category: v.category,
        phone: v.phone,
        contactPerson: v.contactPerson,
        active: v.active,
        portalUsername: v.portalUsername,
        hasPortalAccess: !!v.portalUsername && !!v.portalPassword,
        createdAt: v.createdAt,
      })),
    });
  } catch (e) {
    return handleError(e);
  }
}

const grantSchema = z.object({
  vendorId: z.string().min(1),
  username: z.string().min(3, "Username must be at least 3 characters").trim(),
  password: z.string().min(4, "Password must be at least 4 characters"),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO");
    const body = grantSchema.parse(await req.json());

    const vendor = await db.vendorMaster.findFirst({ where: { id: body.vendorId, firmId: auth.firm.id } });
    if (!vendor) return err("NOT_FOUND", "Vendor not found", 404);

    // The username must stay unique across the whole Vendor App.
    const clash = await db.vendorMaster.findFirst({
      where: { portalUsername: body.username, id: { not: vendor.id } },
    });
    if (clash) return err("CONFLICT", "This username is already used by another vendor", 409);

    const updated = await db.vendorMaster.update({
      where: { id: vendor.id },
      data: { portalUsername: body.username, portalPassword: hashPassword(body.password) },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "VENDOR_ACCESS_GRANT",
      entityType: "VENDOR",
      entityId: vendor.id,
      detail: `${vendor.name}: portal access for @${body.username}`,
    });

    return NextResponse.json({
      vendor: { id: updated.id, name: updated.name, portalUsername: updated.portalUsername, hasPortalAccess: true },
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO");
    const vendorId = req.nextUrl.searchParams.get("vendorId");
    if (!vendorId) return err("INVALID_INPUT", "vendorId is required", 400);

    const vendor = await db.vendorMaster.findFirst({ where: { id: vendorId, firmId: auth.firm.id } });
    if (!vendor) return err("NOT_FOUND", "Vendor not found", 404);
    if (!vendor.portalUsername) return err("INVALID_INPUT", "This vendor has no portal access to revoke", 400);

    await db.vendorMaster.update({
      where: { id: vendor.id },
      data: { portalUsername: null, portalPassword: null },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "VENDOR_ACCESS_REVOKE",
      entityType: "VENDOR",
      entityId: vendor.id,
      detail: `${vendor.name}: portal access revoked`,
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
