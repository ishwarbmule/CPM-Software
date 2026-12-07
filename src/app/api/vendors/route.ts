import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(2, "Vendor name is required").trim(),
  category: z.string().min(2, "Category is required").trim(),
  gstin: z.string().trim().optional(),
  pan: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  contactPerson: z.string().trim().optional(),
  paymentTerms: z.string().trim().optional(),
  bankDetails: z.string().trim().optional(),
  portalUsername: z.string().trim().optional(), // optional Vendor App login, granted right at creation
  portalPassword: z.string().min(4).optional(),
});

export async function GET() {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "AUDITOR");
    const vendors = await db.vendorMaster.findMany({
      where: { firmId: auth.firm.id },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({
      taxType: auth.firm.taxType,
      vendors: vendors.map((v) => (auth.firm.taxType === "NON_GST" ? { ...v, gstin: undefined } : v)),
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE");
    const body = createSchema.parse(await req.json());

    // Optional Vendor App login created together with the vendor account.
    let portalUsername: string | null = null;
    let portalPassword: string | null = null;
    if (body.portalUsername && body.portalPassword) {
      const clash = await db.vendorMaster.findFirst({ where: { portalUsername: body.portalUsername } });
      if (clash) return err("CONFLICT", "This portal username is already used by another vendor", 409);
      portalUsername = body.portalUsername;
      portalPassword = hashPassword(body.portalPassword);
    }

    const vendor = await db.vendorMaster.create({
      data: {
        firmId: auth.firm.id,
        name: body.name,
        category: body.category,
        gstin: body.gstin ?? null,
        pan: body.pan ?? null,
        phone: body.phone ?? null,
        contactPerson: body.contactPerson ?? null,
        paymentTerms: body.paymentTerms ?? null,
        bankDetails: body.bankDetails ?? null,
        portalUsername,
        portalPassword,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "VENDOR_CREATE",
      entityType: "VENDOR",
      entityId: vendor.id,
      detail: `${vendor.name} (${vendor.category})${portalUsername ? ` · portal @${portalUsername}` : ""}`,
    });
    return NextResponse.json({ vendor }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

const editSchema = z.object({
  vendorId: z.string().min(1),
  name: z.string().min(2).trim().optional(),
  category: z.string().min(2).trim().optional(),
  gstin: z.string().trim().optional(),
  pan: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  contactPerson: z.string().trim().optional(),
  paymentTerms: z.string().trim().optional(),
  bankDetails: z.string().trim().optional(),
  active: z.boolean().optional(),
});

/** PATCH: edit a vendor account (CEO / Finance) - profile fields, or deactivate/reactivate. */
export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE");
    const body = editSchema.parse(await req.json());
    const vendor = await db.vendorMaster.findFirst({ where: { id: body.vendorId, firmId: auth.firm.id } });
    if (!vendor) return err("NOT_FOUND", "Vendor not found", 404);

    const data: Record<string, unknown> = {};
    for (const key of ["name", "category", "gstin", "pan", "phone", "contactPerson", "paymentTerms", "bankDetails"] as const) {
      const value = body[key];
      if (value !== undefined) data[key] = key === "gstin" && auth.firm.taxType === "NON_GST" ? null : value || null;
    }
    if (body.active !== undefined) data.active = body.active;

    const updated = await db.vendorMaster.update({ where: { id: vendor.id }, data });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: body.active === undefined ? "VENDOR_UPDATE" : body.active ? "VENDOR_ACTIVATE" : "VENDOR_DEACTIVATE",
      entityType: "VENDOR",
      entityId: vendor.id,
      detail: updated.name,
    });
    return NextResponse.json({ vendor: updated });
  } catch (e) {
    return handleError(e);
  }
}

/** DELETE: remove a vendor account (CEO only). Blocked when material requests reference it. */
export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO");
    const vendorId = req.nextUrl.searchParams.get("vendorId");
    if (!vendorId) return err("INVALID_INPUT", "vendorId is required", 400);

    const vendor = await db.vendorMaster.findFirst({ where: { id: vendorId, firmId: auth.firm.id } });
    if (!vendor) return err("NOT_FOUND", "Vendor not found", 404);

    const linkedRequests = await db.materialRequest.count({ where: { vendorId: vendor.id } });
    if (linkedRequests > 0) {
      return err(
        "CONSTRAINT",
        `${vendor.name} has ${linkedRequests} material request(s) linked. Deactivate the account instead of deleting it.`,
        409,
      );
    }

    await db.vendorProject.deleteMany({ where: { vendorId: vendor.id } });
    await db.vendorMaster.delete({ where: { id: vendor.id } });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "VENDOR_DELETE",
      entityType: "VENDOR",
      entityId: vendor.id,
      detail: `${vendor.name} removed`,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
