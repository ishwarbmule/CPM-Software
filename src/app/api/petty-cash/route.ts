import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, canAccessProject, err, handleError, notify, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const CATEGORIES = ["Tea & Snacks", "Transport", "Consumables", "Fuel Can", "Repairs", "Stationery", "Labour Tea", "Site Cleaning", "Misc"];

const entrySchema = z.object({
  projectId: z.string().min(1),
  category: z.string().min(1, "Category is required"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  description: z.string().min(3, "Describe the expense in a few words").trim(),
  photoUrl: z.string().optional(),
  date: z.coerce.date().optional(),
});

const refillSchema = z.object({
  projectId: z.string().min(1),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  reason: z.string().min(3, "Reason is required").trim(),
});

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId");
    const scopeWhere: Record<string, unknown> = { firmId: auth.firm.id };
    if (projectId) {
      if (!(await canAccessProject(auth, projectId))) return err("FORBIDDEN", "This project is not assigned to you", 403);
      scopeWhere.projectId = projectId;
    }
    const entries = await db.pettyCashEntry.findMany({
      where: scopeWhere,
      orderBy: { date: "desc" },
      take: 60,
      include: { project: { select: { name: true } } },
    });
    const balance = entries.reduce((a, e) => a + (e.type === "REFILL" ? e.amount : -e.amount), 0);
    return NextResponse.json({ entries, balance: Math.round(balance * 100) / 100, categories: CATEGORIES });
  } catch (e) {
    return handleError(e);
  }
}

/** Expense entry (field staff allowed, photo proof recommended). */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "SITE_ENGINEER", "SUPERVISOR");
    const body = entrySchema.parse(await req.json());
    if (!(await canAccessProject(auth, body.projectId))) {
      return err("FORBIDDEN", "This project is not assigned to you", 403);
    }
    const entry = await db.pettyCashEntry.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        category: body.category,
        amount: body.amount,
        description: body.description,
        photoUrl: body.photoUrl ?? null,
        type: "EXPENSE",
        enteredById: auth.user.id,
        date: body.date ?? new Date(),
      },
    });
    // Petty expenses also land in the firm ledger as OUTFLOW PETTY (refills are internal transfers).
    await db.ledgerEntry.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        date: entry.date,
        accountHead: "Petty Cash",
        type: "OUTFLOW",
        category: "PETTY",
        amount: body.amount,
        narration: `${body.category}: ${body.description}`,
        createdById: auth.user.id,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "PETTY_CASH_EXPENSE",
      entityType: "PETTY_CASH",
      entityId: entry.id,
      detail: `${body.category} ${body.amount}: ${body.description}`,
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

/** Wallet refill request -> goes to the approval engine. */
export async function PUT(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "SITE_ENGINEER", "SUPERVISOR");
    const body = refillSchema.parse(await req.json());
    if (!(await canAccessProject(auth, body.projectId))) {
      return err("FORBIDDEN", "This project is not assigned to you", 403);
    }
    const project = await db.project.findUnique({ where: { id: body.projectId }, select: { name: true } });
    const approval = await db.approval.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        type: "PETTY_CASH_REFILL",
        title: `Petty cash refill ${body.amount} - ${project?.name ?? "project"}`,
        amount: body.amount,
        payload: JSON.stringify({ reason: body.reason, requester: auth.user.name, projectName: project?.name }),
        requestedById: auth.user.id,
        sourceType: "PETTY_CASH_REFILL",
      },
    });
    await notify({
      firmId: auth.firm.id,
      audienceRole: "CEO",
      type: "APPROVAL_REQUEST",
      title: "Petty cash refill needs approval",
      message: `${auth.user.name} requested ${body.amount} refill for ${project?.name}`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "PETTY_CASH_REFILL_REQUEST",
      entityType: "APPROVAL",
      entityId: approval.id,
      detail: approval.title,
    });
    return NextResponse.json({ approvalId: approval.id }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
