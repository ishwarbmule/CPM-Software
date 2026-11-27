import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const round2 = (n: number) => Math.round(n * 100) / 100;

const patchSchema = z.object({
  action: z.literal("PAY_EMI"),
  emiId: z.string().min(1, "EMI id is required"),
});

/** Record an EMI payment: mark paid, reduce outstanding by the principal part, close loan when fully paid. */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO", "FINANCE");
    const { id } = await params;
    const body = patchSchema.parse(await req.json().catch(() => ({})));

    const loan = await db.loan.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!loan) return err("NOT_FOUND", "Loan not found", 404);

    const emi = await db.loanEmi.findFirst({ where: { id: body.emiId, loanId: loan.id, firmId: auth.firm.id } });
    if (!emi) return err("NOT_FOUND", "EMI not found for this loan", 404);
    if (emi.isPaid) return err("CONFLICT", "This EMI is already paid", 409);

    const updated = await db.$transaction(async (tx) => {
      await tx.loanEmi.update({
        where: { id: emi.id },
        data: { isPaid: true, paidDate: new Date() },
      });
      const outstanding = Math.max(0, round2(loan.outstanding - emi.principalPart));
      const unpaidCount = await tx.loanEmi.count({ where: { loanId: loan.id, isPaid: false } });
      return tx.loan.update({
        where: { id: loan.id },
        data: { outstanding, ...(unpaidCount === 0 ? { status: "CLOSED" } : {}) },
        include: { emis: { orderBy: { emiNumber: "asc" } } },
      });
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "LOAN_EMI_PAY",
      entityType: "LOAN",
      entityId: loan.id,
      detail: `EMI #${emi.emiNumber} of ${loan.name} paid (principal ${emi.principalPart}, interest ${emi.interestPart}). Outstanding now ${updated.outstanding}${updated.status === "CLOSED" ? " - loan CLOSED" : ""}`,
    });
    return NextResponse.json({ loan: updated });
  } catch (e) {
    return handleError(e);
  }
}
