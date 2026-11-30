"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, compactMoney, fmtDate, money } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/shell";
import { ArrowDownLeft, Clock, FileText, PiggyBank } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, isAuditorOf, type SectionProps } from "./workbench";

type InvoiceRow = {
  id: string;
  invoiceNo: string;
  projectName: string;
  client: string;
  invoiceDate: string;
  dueDate: string | null;
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
  amountReceived: number;
  tdsAmount: number;
  retentionAmount: number;
  status: string;
  notes?: string | null;
};

type InvoicesResponse = { invoices: InvoiceRow[] };

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  tone?: "good" | "bad";
}) {
  return (
    <div className="bg-card rounded-xl border border-border px-4 py-3 flex items-center gap-3 min-w-44">
      <div
        className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
          tone === "good" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : tone === "bad" ? "bg-red-500/15 text-red-700 dark:text-red-300" : "bg-blue-950 text-white"
        }`}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground truncate">{label}</p>
        <p className={`text-lg font-bold tabular-nums ${tone === "bad" ? "text-red-700 dark:text-red-300" : "text-foreground"}`}>{value}</p>
      </div>
    </div>
  );
}

/** SECTION: RA Bills & Invoices. Left = raise a new bill, right = this project's bill history only.
 *  GST wording appears ONLY for GST firms; NON_GST firms see simple totals with no tax breakup. */
export function ClientInvoicesSection({ session, projectId, taxType }: SectionProps) {
  const t = useT();
  const isGst = taxType === "GST";
  const readOnly = isAuditorOf(session);
  const [data, setData] = useState<InvoicesResponse | null>(null);
  const [busy, setBusy] = useState(false);

  // New RA bill form
  const [invoiceNo, setInvoiceNo] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [baseAmount, setBaseAmount] = useState("");
  const [retentionPct, setRetentionPct] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await api<InvoicesResponse>(`/api/invoices?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error(t("Could not load RA bills"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = data?.invoices ?? [];
  const billed = rows.reduce((a, r) => a + r.totalAmount, 0);
  const received = rows.reduce((a, r) => a + r.amountReceived, 0);
  const outstanding = rows.reduce((a, r) => a + (r.totalAmount - r.amountReceived), 0);
  const retentionHeld = rows.reduce((a, r) => a + r.retentionAmount, 0);

  const base = Number(baseAmount) || 0;
  // Billing API applies tax at 18% of base on issue; preview exactly what will be applied.
  const taxPreview = isGst && base > 0 ? Math.round(base * 0.18 * 100) / 100 : 0;
  const totalPreview = base > 0 ? Math.round((base + (isGst ? taxPreview : 0)) * 100) / 100 : 0;
  const retentionN = Number(retentionPct) || 0;
  const retentionAmt = base > 0 && retentionN > 0 ? Math.round(((base * retentionN) / 100) * 100) / 100 : 0;

  const formValid = invoiceNo.trim().length > 0 && base > 0 && invoiceDate.length === 10;

  async function save() {
    setBusy(true);
    try {
      // TDS / retention are appended to the bill notes so they persist with the invoice record.
      const noteParts: string[] = [];
      if (notes.trim()) noteParts.push(notes.trim());
      if (retentionAmt > 0) noteParts.push(`Retention money held: ${money(retentionAmt)}`);
      await api("/api/invoices", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          invoiceNo: invoiceNo.trim(),
          invoiceDate: new Date(`${invoiceDate}T09:00:00`).toISOString(),
          ...(dueDate ? { dueDate: new Date(`${dueDate}T09:00:00`).toISOString() } : {}),
          baseAmount: base,
          ...(noteParts.length > 0 ? { notes: noteParts.join(" · ") } : {}),
        }),
      });
      toast.success(t("RA bill created"));
      setInvoiceNo("");
      setDueDate("");
      setBaseAmount("");
      setRetentionPct("");
      setNotes("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not create the RA bill"));
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <StatCard icon={FileText} label={isGst ? t("Total billed (incl. tax)") : t("Total billed")} value={compactMoney(billed)} />
        <StatCard icon={ArrowDownLeft} label={t("Received")} value={compactMoney(received)} tone="good" />
        <StatCard icon={Clock} label={t("Outstanding")} value={compactMoney(outstanding)} tone={outstanding > 0 ? "bad" : undefined} />
        <StatCard icon={PiggyBank} label={t("Retention held")} value={compactMoney(retentionHeld)} />
      </div>

      <Workbench
        formTitle={readOnly ? t("RA bill entry (read-only)") : t("New RA bill / invoice")}
        historyTitle={t("RA bills history")}
        historyCount={rows.length}
        form={
          readOnly ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {t("Auditor view: bills are raised by the CEO, Manager or Finance team.")}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Invoice number")}>
                  <Input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder={t("RA-14")} />
                </Field>
                <Field label={t("Bill / invoice date")}>
                  <Input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Base amount (Rs)")}>
                  <Input type="number" value={baseAmount} onChange={(e) => setBaseAmount(e.target.value)} placeholder="0" min="0" />
                </Field>
                <Field label={t("Due date")}>
                  <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </Field>
              </div>
              {isGst ? (
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Tax amount (18%)")}>
                    <Input readOnly value={base > 0 ? money(taxPreview) : "-"} className="bg-muted/50 text-muted-foreground" />
                  </Field>
                  <Field label={t("Bill total (incl. tax)")}>
                    <Input readOnly value={base > 0 ? money(totalPreview) : "-"} className="bg-muted/50 text-muted-foreground" />
                  </Field>
                </div>
              ) : (
                <Field label={t("Bill total")} hint={t("Applied automatically to the base amount — no tax breakup applies.")}>
                  <Input readOnly value={base > 0 ? money(totalPreview) : "-"} className="bg-muted/50 text-muted-foreground" />
                </Field>
              )}
              <Field
                label={t("Retention % (optional)")}
                hint={retentionAmt > 0 ? t("Client will hold back {x} on this bill").replace("{x}", money(retentionAmt)) : t("Clients commonly hold back 5-10% until the defect liability period ends")}
              >
                <Input type="number" value={retentionPct} onChange={(e) => setRetentionPct(e.target.value)} placeholder="0" min="0" max="100" step="0.5" />
              </Field>
              <Field label={t("Notes")} hint={t("Measurement book reference, work done this RA...")}>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder={t("e.g. MB pages 40-46, casting of slab RA-14")} />
              </Field>
              <Button onClick={save} disabled={busy || !formValid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
                {busy ? t("Saving...") : t("Create RA bill")}
              </Button>
            </div>
          )
        }
        history={
          rows.length === 0 ? (
            <div className="p-10 text-center">
              <FileText className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">{t("No RA bills yet for this project. Raise the first running account bill once work starts on site.")}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="tabular-nums min-w-[720px]">
                <TableHeader className="bg-muted/50 sticky top-0 z-10">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-muted-foreground font-medium">{t("Invoice no")}</TableHead>
                    <TableHead className="text-muted-foreground font-medium">{t("Client")}</TableHead>
                    <TableHead className="text-muted-foreground font-medium">{t("Bill date")}</TableHead>
                    <TableHead className="text-muted-foreground font-medium">{t("Due date")}</TableHead>
                    <TableHead className="text-muted-foreground font-medium text-right">{t("Base")}</TableHead>
                    {isGst && <TableHead className="text-muted-foreground font-medium text-right">{t("Tax")}</TableHead>}
                    <TableHead className="text-muted-foreground font-medium text-right">{t("Total")}</TableHead>
                    <TableHead className="text-muted-foreground font-medium text-right">{t("Received")}</TableHead>
                    <TableHead className="text-muted-foreground font-medium">{t("Status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((i) => (
                    <TableRow key={i.id}>
                      <TableCell className="font-medium text-foreground">
                        {i.invoiceNo}
                        {i.notes && <p className="text-[11px] text-muted-foreground/70 font-normal max-w-[220px] truncate">{i.notes}</p>}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{i.client}</TableCell>
                      <TableCell className="text-muted-foreground whitespace-nowrap">{fmtDate(i.invoiceDate)}</TableCell>
                      <TableCell className="text-muted-foreground whitespace-nowrap">{i.dueDate ? fmtDate(i.dueDate) : "-"}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{money(i.baseAmount)}</TableCell>
                      {isGst && <TableCell className="text-right text-muted-foreground">{money(i.gstAmount)}</TableCell>}
                      <TableCell className="text-right font-medium text-foreground">{money(i.totalAmount)}</TableCell>
                      <TableCell className={`text-right ${i.amountReceived >= i.totalAmount ? "text-emerald-700 dark:text-emerald-300" : "text-foreground"}`}>
                        {money(i.amountReceived)}
                      </TableCell>
                      <TableCell><StatusBadge status={i.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )
        }
      />
    </div>
  );
}
