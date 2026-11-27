import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, notify, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const round2 = (n: number) => Math.round(n * 100) / 100;

const createSchema = z.object({
  projectId: z.string().min(1),
  category: z.string().min(2, "Scrap category is required").trim(),
  buyerName: z.string().min(2, "Buyer name is required").trim(),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  invoiceNumber: z.string().trim().optional(),
  saleDate: z.coerce.date().optional(),
  note: z.string().trim().optional(),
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

    const scrapSales = await db.scrapSale.findMany({ where, orderBy: { saleDate: "desc" } });
    const totalIncome = round2(
      (
        await db.scrapSale.findMany({
          where: { ...where, status: { in: ["APPROVED", "RECORDED"] } },
          select: { amount: true },
        })
      ).reduce((a, s) => a + s.amount, 0)
    );

    // No Prisma relation on ScrapSale - resolve project names with a firm-scoped lookup.
    const projectIds = [...new Set(scrapSales.map((s) => s.projectId))];
    const projects = await db.project.findMany({
      where: { firmId: auth.firm.id, id: { in: projectIds } },
      select: { id: true, name: true },
    });
    const projectNameMap = new Map(projects.map((p) => [p.id, p.name]));

    return NextResponse.json({
      scrapSales: scrapSales.map((s) => ({ ...s, projectName: projectNameMap.get(s.projectId) ?? null })),
      totalIncome,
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

    const scrapSale = await db.scrapSale.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        category: body.category,
        buyerName: body.buyerName,
        amount: body.amount,
        invoiceNumber: body.invoiceNumber ?? null,
        saleDate: body.saleDate ?? new Date(),
        note: body.note ?? null,
        status: "PENDING",
        createdById: auth.user.id,
      },
    });
    const approval = await db.approval.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        type: "SCRAP_SALE",
        title: `Scrap sale - ${body.category} to ${body.buyerName}`,
        amount: body.amount,
        payload: JSON.stringify({
          saleId: scrapSale.id,
          category: body.category,
          buyerName: body.buyerName,
          amount: body.amount,
          projectName: project.name,
          requester: auth.user.name,
        }),
        requestedById: auth.user.id,
        sourceType: "SCRAP_SALE",
        sourceId: scrapSale.id,
      },
    });
    await notify({
      firmId: auth.firm.id,
      audienceRole: "CEO",
      type: "APPROVAL_REQUEST",
      title: "Scrap sale needs approval",
      message: `${auth.user.name} recorded a scrap sale of ${body.amount} (${body.category} to ${body.buyerName}) at ${project.name}`,
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "SCRAP_SALE_CREATE",
      entityType: "SCRAP_SALE",
      entityId: scrapSale.id,
      detail: `${body.category} to ${body.buyerName}: ${body.amount} (${project.name})`,
    });
    return NextResponse.json({ scrapSale, approvalId: approval.id }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
