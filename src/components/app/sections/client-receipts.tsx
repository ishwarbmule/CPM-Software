"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, compactMoney, fmtDate, money } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/app/shell";
import { ArrowDownLeft, BadgeCheck, Clock, FileWarning } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, canDecide, type SectionProps } from "./workbench";

type InvoiceRow = {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  totalAmount: number;
  amountReceived: number;
  tdsAmount: number;
  status: string;
};

type ReceiptRow = {
  id: string;
  date: string;
  amount: number;
  voucherNo: string | null;
  invoiceNo: string | null;
  tdsCertNo: string | null;
};

type InvoicesResponse = { invoices: InvoiceRow[]; receipts: ReceiptRow[] };

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
  tone?: "good" | "warn";
}) {
  return (
    <div className="bg-card rounded-xl border border-border px-4 py-3 flex items-center gap-3 min-w-44">
      <div
        className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
          tone === "good" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : tone === "warn" ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-blue-950 text-white"
        }`}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground truncate">{label}</p>
        <p className="text-lg font-bold tabular-nums text-foreground">{value}</p>
        {sub && <p className="text-[11px] text-muted-foreground/70 truncate">{sub}</p>}
      </div>
    </div>
  );
}

/** SECTION: Client Receipts & TDS Certificates. Left (CEO/FINANCE) = record money received against an
 *  unpaid bill; right = receipt history with TDS certificate references. TDS wording applies to both
 *  firm types; GST vocabulary never appears here. */
export function ClientReceiptsSection({ session, projectId }: SectionProps) {
  const t = useT();
  const canRecord = canDecide(session); // money receipts: CEO / FINANCE only — never Manager, never Auditor
  const [data, setData] = useState<InvoicesResponse | null>(null);
  const [busy, setBusy] = useState(false);

  // Record receipt form
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [tdsCertNo, setTdsCertNo] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await api<InvoicesResponse>(`/api/invoices?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error(t("Could not load client receipts"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const invoices = data.invoices;
  const receipts = data.receipts ?? [];
  const unpaid = invoices.filter((i) => i.totalAmount - i.amountReceived > 0.01);
  const selected = unpaid.find((i) => i.id === invoiceId) ?? null;
  const outstanding = selected ? Math.round((selected.totalAmount - selected.amountReceived) * 100) / 100 : 0;
  const amt = Number(amount) || 0;

  const receivedToDate = receipts.reduce((a, r) => a + r.amount, 0);
  const pendingCerts = invoices.filter((i) => i.tdsAmount > 0 && i.status !== "PAID");
  const tdsTotal = invoices.reduce((a, r) => a + r.tdsAmount, 0);

  const formValid = !!selected && amt > 0 && amt <= outstanding + 0.01 && date.length === 10;

  async function save() {
    if (!selected) return;
    setBusy(true);
    try {
      await api("/api/invoices", {
        method: "PATCH",
        body: JSON.stringify({
          invoiceId: selected.id,
          amount: amt,
          date: new Date(`${date}T09:00:00`).toISOString(),
          ...(tdsCertNo.trim() ? { tdsCertNo: tdsCertNo.trim() } : {}),
        }),
      });
      toast.success(t("Receipt recorded against {x}").replace("{x}", selected.invoiceNo));
      setInvoiceId("");
      setAmount("");
      setTdsCertNo("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not record the receipt"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <StatCard icon={ArrowDownLeft} label={t("Received to date (this project)")} value={compactMoney(receivedToDate)} tone="good" />
        <StatCard
          icon={FileWarning}
          label={t("TDS certificates pending")}
          value={String(pendingCerts.length)}
          sub={pendingCerts.length > 0 ? t("Collect certificates from the client") : t("All clear")}
          tone={pendingCerts.length > 0 ? "warn" : undefined}
        />
        <StatCard icon={Clock} label={t("TDS deducted by clients")} value={compactMoney(tdsTotal)} />
      </div>

      <Workbench
        formTitle={canRecord ? t("Record client receipt") : t("Record receipt (restricted)")}
        historyTitle={t("Receipt history")}
        historyCount={receipts.length}
        form={
          canRecord ? (
            unpaid.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                {t("Every bill in this project is fully received — nothing left to record. Raise a new RA bill first.")}
              </p>
            ) : (
              <div className="space-y-4">
                <Field label={t("Against bill (unpaid only)")}>
                  <Select value={invoiceId} onValueChange={setInvoiceId}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={t("Pick an unpaid bill")} />
                    </SelectTrigger>
                    <SelectContent>
                      {unpaid.map((i) => (
                        <SelectItem key={i.id} value={i.id}>
                          {i.invoiceNo} · {t("balance")} {compactMoney(i.totalAmount - i.amountReceived)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                {selected && (
                  <div className="rounded-lg bg-muted/50 border border-border px-3 py-2 text-xs text-muted-foreground space-y-0.5">
                    <p>
                      {t("Bill total")} <span className="font-medium text-foreground">{money(selected.totalAmount)}</span> · {t("received")}{" "}
                      <span className="font-medium text-emerald-700 dark:text-emerald-300">{money(selected.amountReceived)}</span>
                    </p>
                    <p>
                      {t("Outstanding now")} <span className="font-medium text-foreground">{money(outstanding)}</span> · {t("status")}{" "}
                      <StatusBadge status={selected.status} />
                    </p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Amount received (Rs)")} hint={selected ? t("Maximum {x}").replace("{x}", money(outstanding)) : undefined}>
                    <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" min="0" />
                  </Field>
                  <Field label={t("Received on")}>
                    <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                  </Field>
                </div>
                <Field label={t("TDS certificate no (optional)")} hint={t("Enter it when the client shares Form 16A / 26AS evidence.")}>
                  <Input value={tdsCertNo} onChange={(e) => setTdsCertNo(e.target.value)} placeholder={t("e.g. DEL-2025-00421")} />
                </Field>
                <Button onClick={save} disabled={busy || !formValid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
                  {busy ? t("Saving...") : t("Record receipt")}
                </Button>
                <p className="text-[11px] text-muted-foreground/70">
                  {t("The receipt also lands in the daybook as a client inflow, and the bill status moves to Part paid / Paid automatically.")}
                </p>
              </div>
            )
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {t("Money receipts are recorded by the CEO or Finance team. You can follow the receipt history on the right.")}
            </p>
          )
        }
        history={
          receipts.length === 0 ? (
            <div className="p-10 text-center">
              <ArrowDownLeft className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">{t("No receipts recorded yet for this project — payments will appear here as money comes in.")}</p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {receipts.map((r) => (
                <li key={r.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted">
                  <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    <ArrowDownLeft className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground truncate">{r.invoiceNo ?? t("Client receipt")}</p>
                      <p className="text-sm font-semibold tabular-nums shrink-0 text-emerald-700 dark:text-emerald-300">+{money(r.amount)}</p>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>{fmtDate(r.date)}</span>
                      <span className="text-muted-foreground/50">&bull;</span>
                      {r.voucherNo && <span className="tabular-nums">{t("Voucher")} {r.voucherNo}</span>}
                      {r.tdsCertNo ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          <BadgeCheck className="h-3 w-3" /> {t("TDS certificate:")} {r.tdsCertNo}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                          {t("Certificate pending")}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      />
    </div>
  );
}
