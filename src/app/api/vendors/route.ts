import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(2, "Vendor name is required").trim(),
  category: z.string().min(2, "Category is required").trim(),
  gstin: z.string().trim().optional(),
  pan: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  paymentTerms: z.string().trim().optional(),
  bankDetails: z.string().trim().optional(),
});

export async function GET() {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "AUDITOR");
    const vendors = await db.vendorMaster.findMany({ where: { firmId: auth.firm.id }, orderBy: { name: "asc" } });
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
    const vendor = await db.vendorMaster.create({
      data: {
        firmId: auth.firm.id,
        name: body.name,
        category: body.category,
        gstin: body.gstin ?? null,
        pan: body.pan ?? null,
        phone: body.phone ?? null,
        paymentTerms: body.paymentTerms ?? null,
        bankDetails: body.bankDetails ?? null,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "VENDOR_CREATE",
      entityType: "VENDOR",
      entityId: vendor.id,
      detail: `${vendor.name} (${vendor.category})`,
    });
    return NextResponse.json({ vendor }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
