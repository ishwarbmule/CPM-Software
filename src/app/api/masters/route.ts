import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleError, requireAuth } from "@/lib/server";

export const dynamic = "force-dynamic";

/** Shared masters: materials, labor categories, machinery types. No rates exist here, safe for all roles. */
export async function GET() {
  try {
    await requireAuth();
    const [materials, labor, machinery] = await Promise.all([
      db.materialMaster.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
      db.laborCategoryMaster.findMany({ orderBy: { name: "asc" } }),
      db.machineryMaster.findMany({ orderBy: { type: "asc" } }),
    ]);
    return NextResponse.json({ materials, labor, machinery });
  } catch (e) {
    return handleError(e);
  }
}
