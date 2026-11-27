import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, requireAuth, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().min(1),
  invoiceNo: z.string().min(1, "Invoice number is required").trim(),
  invoiceDate: z.coerce.date(),
  dueDate: z.coerce.date().optional(),
  baseAmount: z.coerce.number().positive("Amount must be greater than 0"),
  notes: z.string().trim().max(300).optional(),
});

const receiptSchema = z.object({
  invoiceId: z.string().min(1, "Invoice is required"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  date: z.coerce.date().optional(),
  tdsCertNo: z.string().trim().max(80).optional(),
});

/** Receipt narration written by PATCH below — GET parses it back into structured receipt rows. */
function parseReceiptNarration(narration: string | null): { invoiceNo: string | null; tdsCertNo: string | null } {
  if (!narration) return { invoiceNo: null, tdsCertNo: null };
  const against = /Against\s+([^·]+?)(?:\s*·|$)/i.exec(narration);
  const cert = /TDS certificate:\s*(.+)$/i.exec(narration);
  return {
    invoiceNo: against ? against[1].trim() : null,
    tdsCertNo: cert ? cert[1].trim() : null,
  };
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId");

    const where = {
      firmId: auth.firm.id,
      ...(projectId ? { projectId } : {}),
    };

    const [invoices, receiptsRaw] = await Promise.all([
      db.clientInvoice.findMany({
        where,
        orderBy: { invoiceDate: "desc" },
        include: { project: { select: { name: true, clientName: true } } },
      }),
      // Money receipts recorded against client invoices (ledger INFLOW / CLIENT_RECEIPT entries).
      db.ledgerEntry.findMany({
        where: { firmId: auth.firm.id, category: "CLIENT_RECEIPT", ...(projectId ? { projectId } : {}) },
        orderBy: { date: "desc" },
        take: 100,
      }),
    ]);

    return NextResponse.json({
      taxType: auth.firm.taxType,
      invoices: invoices.map((i) => ({
        id: i.id,
        invoiceNo: i.invoiceNo,
        projectName: i.project.name,
        client: i.project.clientName,
        invoiceDate: i.invoiceDate,
        dueDate: i.dueDate,
        baseAmount: i.baseAmount,
        gstAmount: i.gstAmount,
        totalAmount: i.totalAmount,
        amountReceived: i.amountReceived,
        tdsAmount: i.tdsAmount,
        retentionAmount: i.retentionAmount,
        status: i.status,
        notes: i.notes,
      })),
      receipts: receiptsRaw.map((r) => {
        const parsed = parseReceiptNarration(r.narration);
        return {
          id: r.id,
          date: r.date,
          amount: r.amount,
          voucherNo: r.voucherNo,
          invoiceNo: parsed.invoiceNo,
          tdsCertNo: parsed.tdsCertNo,
        };
      }),
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Create invoice. GST firm: tax invoice with CGST/SGST breakup (18% default); Non-GST: plain invoice with exemption note. */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "MANAGER");
    const body = createSchema.parse(await req.json());
    const project = await db.project.findFirst({ where: { id: body.projectId, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);

    const isGst = auth.firm.taxType === "GST";
    const gstAmount = isGst ? Math.round(body.baseAmount * 0.18 * 100) / 100 : 0;
    const totalAmount = Math.round((body.baseAmount + gstAmount) * 100) / 100;

    const invoice = await db.clientInvoice.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        invoiceNo: body.invoiceNo,
        invoiceDate: body.invoiceDate,
        dueDate: body.dueDate ?? null,
        baseAmount: body.baseAmount,
        gstAmount,
        totalAmount,
        notes: body.notes ?? null,
        status: "ISSUED",
      },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "INVOICE_CREATE",
      entityType: "INVOICE",
      entityId: invoice.id,
      detail: `${invoice.invoiceNo} for ${project.name}: ${totalAmount}`,
    });
    return NextResponse.json({ invoice }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

/** Record a money receipt against a client invoice (CEO/FINANCE only — managers cannot record receipts).
 *  Updates the invoice's received amount + status and writes an INFLOW / CLIENT_RECEIPT daybook entry atomically. */
export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE");
    const body = receiptSchema.parse(await req.json());

    const invoice = await db.clientInvoice.findFirst({ where: { id: body.invoiceId, firmId: auth.firm.id } });
    if (!invoice) return err("NOT_FOUND", "Invoice not found", 404);

    const outstanding = Math.round((invoice.totalAmount - invoice.amountReceived) * 100) / 100;
    if (outstanding <= 0) return err("ALREADY_PAID", "This bill is already fully received", 400);
    if (body.amount > outstanding + 0.01) {
      return err("INVALID_INPUT", `Amount exceeds the outstanding balance of ${outstanding.toFixed(2)}`, 400);
    }

    const when = body.date ?? new Date();
    const newReceived = Math.round((invoice.amountReceived + body.amount) * 100) / 100;
    const newStatus = newReceived >= invoice.totalAmount - 0.01 ? "PAID" : "PART_PAID";

    const noteParts: string[] = [];
    if (invoice.notes) noteParts.push(invoice.notes);
    noteParts.push(`Receipt ${when.toISOString().slice(0, 10)}: INR ${body.amount.toFixed(2)} received`);
    if (body.tdsCertNo) noteParts.push(`TDS certificate: ${body.tdsCertNo}`);

    const todayCount = await db.ledgerEntry.count({
      where: { firmId: auth.firm.id, date: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
    });

    const narrationParts = [`Against ${invoice.invoiceNo}`];
    if (body.tdsCertNo) narrationParts.push(`TDS certificate: ${body.tdsCertNo}`);

    const [updated] = await db.$transaction([
      db.clientInvoice.update({
        where: { id: invoice.id },
        data: {
          amountReceived: newReceived,
          status: newStatus,
          notes: noteParts.join(" · ").slice(0, 300),
        },
      }),
      db.ledgerEntry.create({
        data: {
          firmId: auth.firm.id,
          projectId: invoice.projectId,
          date: when,
          accountHead: "Client Receipt",
          type: "INFLOW",
          category: "CLIENT_RECEIPT",
          amount: body.amount,
          narration: narrationParts.join(" · "),
          voucherNo: `RCT-${new Date().getFullYear()}-${String(todayCount + 1).padStart(4, "0")}`,
          createdById: auth.user.id,
        },
      }),
    ]);

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "INVOICE_RECEIPT",
      entityType: "INVOICE",
      entityId: invoice.id,
      detail: `${invoice.invoiceNo}: receipt ${body.amount.toFixed(2)} (total received ${newReceived.toFixed(2)})`,
    });

    return NextResponse.json({ invoice: updated });
  } catch (e) {
    return handleError(e);
  }
}
