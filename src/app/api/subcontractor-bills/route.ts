import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, notify, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const round2 = (n: number) => Math.round(n * 100) / 100;

const createSchema = z.object({
  projectId: z.string().min(1),
  subcontractorId: z.string().min(1),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must be in YYYY-MM format"),
  grossWork: z.coerce.number().positive("Gross work must be greater than 0"),
  materialDeduction: z.coerce.number().min(0, "Deduction cannot be negative").default(0),
  machineryDeduction: z.coerce.number().min(0, "Deduction cannot be negative").default(0),
  advanceDeduction: z.coerce.number().min(0, "Deduction cannot be negative").default(0),
  note: z.string().trim().max(300, "Note must be 300 characters or fewer").optional(),
});

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "AUDITOR");
    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId");
    const status = url.searchParams.get("status");
    const where: Record<string, unknown> = { firmId: auth.firm.id };
    if (projectId) where.projectId = projectId;
    if (status) where.status = status;

    const bills = await db.subcontractorBill.findMany({ where, orderBy: { createdAt: "desc" } });

    // No Prisma relations on SubcontractorBill - resolve names with firm-scoped lookups.
    const subcontractorIds = [...new Set(bills.map((b) => b.subcontractorId))];
    const projectIds = [...new Set(bills.map((b) => b.projectId))];
    const [subcontractors, projects] = await Promise.all([
      db.subcontractor.findMany({
        where: { firmId: auth.firm.id, id: { in: subcontractorIds } },
        select: { id: true, name: true, trade: true },
      }),
      db.project.findMany({ where: { firmId: auth.firm.id, id: { in: projectIds } }, select: { id: true, name: true } }),
    ]);
    const subcontractorMap = new Map(subcontractors.map((s) => [s.id, s]));
    const projectNameMap = new Map(projects.map((p) => [p.id, p.name]));

    return NextResponse.json({
      bills: bills.map((b) => ({
        ...b,
        subcontractor: subcontractorMap.get(b.subcontractorId) ?? null,
        projectName: projectNameMap.get(b.projectId) ?? null,
      })),
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "MANAGER");
    const body = createSchema.parse(await req.json());

    const project = await db.project.findFirst({ where: { id: body.projectId, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);
    const subcontractor = await db.subcontractor.findFirst({
      where: { id: body.subcontractorId, firmId: auth.firm.id },
    });
    if (!subcontractor) return err("NOT_FOUND", "Subcontractor not found", 404);

    const netWork = round2(body.grossWork - body.materialDeduction - body.machineryDeduction - body.advanceDeduction);
    if (netWork < 0) return err("INVALID_INPUT", "Total deductions exceed the gross work amount", 400);
    const tdsAmount = round2((netWork * subcontractor.tdsRate) / 100);
    const retentionAmount = round2((netWork * subcontractor.retentionPercent) / 100);
    const netPayable = round2(netWork - tdsAmount - retentionAmount);

    const bill = await db.subcontractorBill.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        subcontractorId: body.subcontractorId,
        month: body.month,
        grossWork: body.grossWork,
        materialDeduction: body.materialDeduction,
        machineryDeduction: body.machineryDeduction,
        advanceDeduction: body.advanceDeduction,
        tdsAmount,
        retentionAmount,
        netPayable,
        status: "PENDING",
        note: body.note ?? null,
      },
    });
    const approval = await db.approval.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        type: "SUBCONTRACTOR_BILL",
        title: `Subcontractor bill ${body.month} - ${subcontractor.name}`,
        amount: netPayable,
        payload: JSON.stringify({
          billId: bill.id,
          subcontractor: subcontractor.name,
          month: body.month,
          grossWork: body.grossWork,
          netWork,
          tdsAmount,
          retentionAmount,
          netPayable,
          requester: auth.user.name,
        }),
        requestedById: auth.user.id,
        sourceType: "SUBCONTRACTOR_BILL",
        sourceId: bill.id,
      },
    });
    await notify({
      firmId: auth.firm.id,
      audienceRole: "CEO",
      type: "APPROVAL_REQUEST",
      title: "Subcontractor bill needs approval",
      message: `${auth.user.name} raised a ${body.month} bill of ${netPayable} for ${subcontractor.name} (${project.name})`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "SUBCONTRACTOR_BILL_CREATE",
      entityType: "SUBCONTRACTOR_BILL",
      entityId: bill.id,
      detail: `${subcontractor.name} ${body.month}: gross ${body.grossWork}, TDS ${tdsAmount}, retention ${retentionAmount}, payable ${netPayable}`,
    });
    return NextResponse.json({ bill, approvalId: approval.id }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
