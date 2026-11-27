import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, HttpError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const round2 = (n: number) => Math.round(n * 100) / 100;

const createSchema = z.object({
  name: z.string().min(2, "Loan name is required").trim(),
  loanType: z.enum(["TERM_LOAN", "EQUIPMENT", "WORKING_CAPITAL", "CASH_CREDIT", "OVERDRAFT", "OTHER"]).default("TERM_LOAN"),
  bankName: z.string().min(2, "Bank name is required").trim(),
  sanctionedAmount: z.coerce.number().positive("Sanctioned amount must be greater than 0"),
  outstanding: z.coerce.number().min(0, "Outstanding cannot be negative").optional(),
  interestRate: z.coerce.number().min(0, "Interest rate cannot be negative").default(0),
  emiAmount: z.coerce.number().positive("EMI amount must be greater than 0"),
  emiDueDay: z.coerce.number().int().min(1, "EMI due day must be 1-28").max(28, "EMI due day must be 1-28").default(5),
  startDate: z.coerce.date(),
  tenureMonths: z.coerce.number().int().min(1, "Tenure must be at least 1 month").max(360, "Tenure cannot exceed 360 months"),
  linkedProjectId: z.string().trim().optional(),
  collateral: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

/** Due date = startDate moved `monthsAhead` months, with day-of-month pinned to the EMI due day. */
function emiDueDate(start: Date, monthsAhead: number, day: number): Date {
  return new Date(start.getFullYear(), start.getMonth() + monthsAhead, day);
}

/** Simple reducing-balance split: interest on remaining outstanding, principal = EMI - interest. */
function buildEmiSchedule(input: {
  startDate: Date;
  tenureMonths: number;
  emiDueDay: number;
  emiAmount: number;
  interestRate: number;
  outstanding: number;
}) {
  const { startDate, tenureMonths, emiDueDay, emiAmount, interestRate, outstanding } = input;
  let remaining = round2(outstanding);
  const rows: {
    emiNumber: number;
    dueDate: Date;
    amount: number;
    principalPart: number;
    interestPart: number;
  }[] = [];
  for (let i = 1; i <= tenureMonths; i++) {
    const interest = round2((remaining * interestRate) / 1200);
    const principal =
      i === tenureMonths
        ? Math.max(0, remaining) // last EMI clears whatever is still outstanding
        : Math.min(Math.max(0, round2(emiAmount - interest)), Math.max(0, remaining));
    const amount = round2(principal + interest);
    rows.push({
      emiNumber: i,
      dueDate: emiDueDate(startDate, i, emiDueDay),
      amount,
      principalPart: round2(principal),
      interestPart: interest,
    });
    remaining = round2(remaining - principal);
  }
  return rows;
}

export async function GET() {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "AUDITOR");
    const loans = await db.loan.findMany({
      where: { firmId: auth.firm.id },
      orderBy: { createdAt: "desc" },
      include: { emis: { orderBy: { emiNumber: "asc" } } },
    });
    const totals = {
      sanctioned: round2(loans.reduce((a, l) => a + l.sanctionedAmount, 0)),
      outstanding: round2(loans.reduce((a, l) => a + l.outstanding, 0)),
      monthlyEmi: round2(loans.filter((l) => l.status === "ACTIVE").reduce((a, l) => a + l.emiAmount, 0)),
    };
    return NextResponse.json({ loans, totals });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE");
    const body = createSchema.parse(await req.json());

    if (body.linkedProjectId) {
      const project = await db.project.findFirst({ where: { id: body.linkedProjectId, firmId: auth.firm.id } });
      if (!project) return err("NOT_FOUND", "Project not found", 404);
    }

    const outstanding = round2(body.outstanding ?? body.sanctionedAmount);
    const emis = buildEmiSchedule({
      startDate: body.startDate,
      tenureMonths: body.tenureMonths,
      emiDueDay: body.emiDueDay,
      emiAmount: body.emiAmount,
      interestRate: body.interestRate,
      outstanding,
    });

    const loan = await db.$transaction(async (tx) => {
      const created = await tx.loan.create({
        data: {
          firmId: auth.firm.id,
          name: body.name,
          loanType: body.loanType,
          bankName: body.bankName,
          linkedProjectId: body.linkedProjectId ?? null,
          sanctionedAmount: body.sanctionedAmount,
          outstanding,
          interestRate: body.interestRate,
          emiAmount: body.emiAmount,
          emiDueDay: body.emiDueDay,
          startDate: body.startDate,
          tenureMonths: body.tenureMonths,
          status: "ACTIVE",
          collateral: body.collateral ?? null,
          notes: body.notes ?? null,
        },
      });
      await tx.loanEmi.createMany({
        data: emis.map((e) => ({
          firmId: auth.firm.id,
          loanId: created.id,
          emiNumber: e.emiNumber,
          dueDate: e.dueDate,
          amount: e.amount,
          principalPart: e.principalPart,
          interestPart: e.interestPart,
        })),
      });
      const full = await tx.loan.findUnique({
        where: { id: created.id },
        include: { emis: { orderBy: { emiNumber: "asc" } } },
      });
      if (!full) throw new HttpError("SERVER_ERROR", "Loan creation failed", 500);
      return full;
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "LOAN_CREATE",
      entityType: "LOAN",
      entityId: loan.id,
      detail: `${loan.name} (${loan.bankName}): sanctioned ${loan.sanctionedAmount}, ${loan.tenureMonths} EMIs @ ${loan.emiAmount}/mo`,
    });
    return NextResponse.json({ loan }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
