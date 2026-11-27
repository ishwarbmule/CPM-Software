import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const round2 = (n: number) => Math.round(n * 100) / 100;

const createSchema = z.object({
  bankName: z.string().min(2, "Bank name is required").trim(),
  accountNumber: z.string().min(4, "Account number is required").trim(),
  ifsc: z.string().min(6, "IFSC code is required").trim(),
  accountType: z.enum(["CURRENT", "SAVINGS", "OVERDRAFT", "CASH_CREDIT"]).default("CURRENT"),
  openingBalance: z.coerce.number().min(0, "Opening balance cannot be negative").default(0),
  currentBalance: z.coerce.number().min(0, "Current balance cannot be negative").optional(),
});

export async function GET() {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "AUDITOR");
    const bankAccounts = await db.bankAccount.findMany({
      where: { firmId: auth.firm.id },
      orderBy: { createdAt: "desc" },
    });
    const totalBalance = round2(bankAccounts.reduce((a, b) => a + b.currentBalance, 0));
    return NextResponse.json({ bankAccounts, totalBalance });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE");
    const body = createSchema.parse(await req.json());
    const bankAccount = await db.bankAccount.create({
      data: {
        firmId: auth.firm.id,
        bankName: body.bankName,
        accountNumber: body.accountNumber,
        ifsc: body.ifsc,
        accountType: body.accountType,
        openingBalance: body.openingBalance,
        // A new account starts at its opening balance unless an explicit current balance is given.
        currentBalance: body.currentBalance ?? body.openingBalance,
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "BANK_ACCOUNT_CREATE",
      entityType: "BANK_ACCOUNT",
      entityId: bankAccount.id,
      detail: `${bankAccount.bankName} a/c ****${bankAccount.accountNumber.slice(-4)} (${bankAccount.accountType})`,
    });
    return NextResponse.json({ bankAccount }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
