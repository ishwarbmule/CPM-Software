import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireAuth, requireRoles, visibleProjectIds } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().optional(),
  date: z.coerce.date().optional(),
  accountHead: z.string().min(2, "Account head is required").trim(),
  type: z.enum(["INFLOW", "OUTFLOW"]),
  category: z.enum(["MATERIAL", "LABOR", "MACHINERY", "FUEL", "PETTY", "SUBCONTRACTOR", "OFFICE", "CLIENT_RECEIPT", "SCRAP", "OTHER"]),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  narration: z.string().trim().max(300).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "AUDITOR");
    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId");
    const scope = await visibleProjectIds(auth);
    const firmScope = scope === "ALL" ? {} : { projectId: { in: scope } };
    const where = {
      firmId: auth.firm.id,
      ...firmScope,
      ...(projectId ? { projectId } : {}),
    };
    const entries = await db.ledgerEntry.findMany({
      where,
      orderBy: { date: "desc" },
      take: 100,
      include: { project: { select: { name: true } } },
    });
    return NextResponse.json({ entries });
  } catch (e) {
    return handleError(e);
  }
}

/** Daybook entry (CEO/FINANCE). Immutable by policy: corrections are reversal entries, not edits. */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE");
    const body = createSchema.parse(await req.json());
    const today = await db.ledgerEntry.count({ where: { firmId: auth.firm.id, date: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } });
    const entry = await db.ledgerEntry.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId ?? null,
        date: body.date ?? new Date(),
        accountHead: body.accountHead,
        type: body.type,
        category: body.category,
        amount: body.amount,
        narration: body.narration ?? null,
        voucherNo: `${body.type === "INFLOW" ? "RCT" : "PAY"}-${new Date().getFullYear()}-${String(today + 1).padStart(4, "0")}`,
        createdById: auth.user.id,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "LEDGER_ENTRY",
      entityType: "LEDGER",
      entityId: entry.id,
      detail: `${entry.voucherNo} ${body.type} ${body.amount} ${body.accountHead}`,
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
