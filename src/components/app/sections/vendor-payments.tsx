"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
import { Banknote, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, canDecide, isAuditorOf, type SectionProps } from "./workbench";

type VendorRow = { id: string; name: string; category: string };
type InvoiceRow = { id: string; invoiceNumber: string; vendorName: string; totalAmount: number; paidAmount: number; status: string };
type LedgerRow = {
  id: string;
  date: string;
  accountHead: string;
  type: string;
  category: string;
  amount: number;
  narration: string | null;
  voucherNo: string | null;
};

type InvoicesResponse = { vendorInvoices: InvoiceRow[] };
type VendorsResponse = { vendors: VendorRow[] };
type LedgerResponse = { entries: LedgerRow[] };

const NONE = "NONE";

const PAYMENT_MODES = ["Bank transfer", "UPI", "Cheque", "Cash", "Other"] as const;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Vendor payments land in the daybook under this account head (invoice payments and direct ones alike). */
const VENDOR_PAYMENT_HEAD = "Vendor Payment";

function ledgerCategoryFor(vendorCategory: string): string {
  if (vendorCategory === "Material Supplier") return "MATERIAL";
  if (vendorCategory === "Machinery Renter") return "MACHINERY";
  if (vendorCategory === "Labor Contractor") return "LABOR";
  if (vendorCategory === "Sub-Contractor") return "SUBCONTRACTOR";
  return "OTHER";
}

function vendorFromNarration(narration: string | null): string | null {
  if (!narration) return null;
  const m = narration.match(/^Payment to (.+?)(?= against invoice| via | - |$)/i);
  return m ? m[1].trim() : null;
}

/** SECTION: Vendor Payments. Left = record a vendor payment (CEO/FINANCE), right = payment history only. */
export function VendorPaymentsSection({ session, projectId }: SectionProps) {
  const t = useT();
  const readOnly = isAuditorOf(session);
  const canPay = canDecide(session); // recording payments is a money action: CEO & FINANCE only

  const [loaded, setLoaded] = useState(false);
  const [entries, setEntries] = useState<LedgerRow[] | null>(null);
  const [denied, setDenied] = useState(false); // /api/ledger is CEO/FINANCE/AUDITOR; MANAGER sees a restricted view
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [vendors, setVendors] = useState<VendorRow[]>([]);
  const [busy, setBusy] = useState(false);

  // Record-payment form
  const [vendorId, setVendorId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mode, setMode] = useState<string>(PAYMENT_MODES[0]);
  const [narration, setNarration] = useState("");
  const [linkedInvoiceId, setLinkedInvoiceId] = useState(NONE);

  const load = useCallback(async () => {
    const [inv, v] = await Promise.all([
      api<InvoicesResponse>(`/api/vendor-invoices?projectId=${projectId}`).catch(
        () => ({ vendorInvoices: [] as InvoiceRow[] })
      ),
      api<VendorsResponse>("/api/vendors").catch(() => ({ vendors: [] as VendorRow[] })),
    ]);
    setInvoices(inv.vendorInvoices.filter((i) => i.status === "APPROVED" || i.status === "PART_PAID"));
    setVendors(v.vendors);
    try {
      const d = await api<LedgerResponse>(`/api/ledger?projectId=${projectId}`);
      setEntries(d.entries);
      setDenied(false);
    } catch {
      setEntries(null);
      setDenied(true);
    } finally {
      setLoaded(true);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const pickedVendor = vendors.find((v) => v.id === vendorId) ?? null;
  const linkedInvoice = linkedInvoiceId !== NONE ? invoices.find((i) => i.id === linkedInvoiceId) ?? null : null;
  const payableInvoices = pickedVendor
    ? invoices.filter((i) => i.vendorName === pickedVendor.name)
    : invoices;
  const linkedOutstanding = linkedInvoice ? round2(linkedInvoice.totalAmount - linkedInvoice.paidAmount) : 0;

  function pickInvoice(value: string) {
    setLinkedInvoiceId(value);
    if (value !== NONE && !amount) {
      const inv = invoices.find((i) => i.id === value);
      if (inv) setAmount(String(round2(inv.totalAmount - inv.paidAmount)));
    }
  }

  async function savePayment() {
    const num = Number(amount);
    if (!num || num <= 0) {
      toast.error(t("Enter a payment amount greater than 0"));
      return;
    }
    setBusy(true);
    try {
      if (linkedInvoice) {
        if (num > linkedOutstanding) {
          toast.error(t("Payment exceeds the outstanding balance of {x}").replace("{x}", money(linkedOutstanding)));
          setBusy(false);
          return;
        }
        // Settling a vendor bill: updates the bill status and writes the ledger entry server-side.
        await api(`/api/vendor-invoices/${linkedInvoice.id}`, {
          method: "PATCH",
          body: JSON.stringify({ action: "RECORD_PAYMENT", amount: num, note: narration.trim() || undefined }),
        });
      } else {
        if (!pickedVendor) {
          toast.error(t("Select the vendor being paid"));
          setBusy(false);
          return;
        }
        // Direct payment (no bill): an OUTFLOW daybook entry under the Vendor Payment account head.
        await api("/api/ledger", {
          method: "POST",
          body: JSON.stringify({
            projectId,
            date: new Date(`${date}T12:00:00`).toISOString(),
            accountHead: VENDOR_PAYMENT_HEAD,
            type: "OUTFLOW",
            category: ledgerCategoryFor(pickedVendor.category),
            amount: num,
            narration: `Payment to ${pickedVendor.name} via ${mode}${narration.trim() ? ` - ${narration.trim()}` : ""}`,
          }),
        });
      }
      toast.success(t("Vendor payment recorded"));
      setVendorId("");
      setAmount("");
      setNarration("");
      setLinkedInvoiceId(NONE);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not record the payment"));
    } finally {
      setBusy(false);
    }
  }

  const payments = useMemo(
    () => (entries ?? []).filter((e) => e.accountHead === VENDOR_PAYMENT_HEAD),
    [entries]
  );

  const totals = useMemo(() => {
    const now = new Date();
    let thisMonth = 0;
    let total = 0;
    for (const p of payments) {
      total += p.amount;
      const d = new Date(p.date);
      if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) thisMonth += p.amount;
    }
    return { thisMonth: round2(thisMonth), total: round2(total) };
  }, [payments]);

  if (!loaded) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const amountNum = Number(amount) || 0;
  const formValid = linkedInvoice
    ? amountNum > 0 && amountNum <= linkedOutstanding
    : !!pickedVendor && amountNum > 0;

  const leftColumn = canPay ? (
    <div className="space-y-4">
      <Field label={t("Vendor")} hint={t("Pick from the vendor directory.")}>
        <Select value={vendorId} onValueChange={setVendorId}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder={t("Select vendor")} />
          </SelectTrigger>
          <SelectContent>
            {vendors.length === 0 ? (
              <SelectItem value="EMPTY" disabled>
                {t("No vendors in the directory yet")}
              </SelectItem>
            ) : (
              vendors.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.name}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
      </Field>
      <Field
        label={t("Against invoice (optional)")}
        hint={t("Only approved and part-paid bills can be settled; the payment posts at today's date with the standard narration.")}
      >
        <Select value={linkedInvoiceId} onValueChange={pickInvoice}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>{t("No invoice (direct payment)")}</SelectItem>
            {payableInvoices.length === 0 ? (
              <SelectItem value="EMPTY" disabled>
                {pickedVendor ? t("No payable bills for this vendor") : t("No payable bills")}
              </SelectItem>
            ) : (
              payableInvoices.map((i) => (
                <SelectItem key={i.id} value={i.id}>
                  {i.invoiceNumber} &middot; {i.vendorName} ({t("due")} {compactMoney(i.totalAmount - i.paidAmount)})
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Amount (Rs)")}>
          <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} min="0" placeholder="0" />
        </Field>
        <Field label={t("Date")}>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            disabled={!!linkedInvoice}
          />
        </Field>
      </div>
      <Field label={t("Payment mode")}>
        <Select value={mode} onValueChange={setMode} disabled={!!linkedInvoice}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAYMENT_MODES.map((m) => (
              <SelectItem key={m} value={m}>
                {t(m)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label={linkedInvoice ? t("Note (optional)") : t("Narration (optional)")}>
        <Input
          value={narration}
          onChange={(e) => setNarration(e.target.value)}
          placeholder={linkedInvoice ? t("e.g. NEFT ref 123456") : t("e.g. Cement supplier weekly settlement")}
        />
      </Field>
      <Button
        onClick={savePayment}
        disabled={busy || !formValid}
        className="w-full h-11 bg-blue-800 hover:bg-blue-900"
      >
        {busy ? t("Saving...") : t("Record payment")}
      </Button>
    </div>
  ) : (
    <p className="text-sm text-muted-foreground py-6 text-center">
      {readOnly
        ? t("Auditor view: vendor payments are recorded by the CEO or Finance team.")
        : t("Recording payments is a money action reserved for the CEO or Finance team.")}
    </p>
  );

  const historyColumn = denied ? (
    <div className="p-10 text-center">
      <Banknote className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
      <p className="text-sm text-muted-foreground">
        {t("Payment records are visible to the CEO, Finance team and Auditor only.")}
      </p>
    </div>
  ) : payments.length === 0 ? (
    <div className="p-10 text-center">
      <CreditCard className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
      <p className="text-sm text-muted-foreground">
        {t("No vendor payments yet. Settle an approved bill or record a direct payment.")}
      </p>
    </div>
  ) : (
    <ul className="divide-y divide-border/60">
      {payments.map((p) => {
        const vendor = vendorFromNarration(p.narration);
        return (
          <li key={p.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted">
            <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 bg-muted text-muted-foreground">
              <CreditCard className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground truncate">{vendor ?? t("Vendor payment")}</p>
              <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                <span>{fmtDate(p.date)}</span>
                {p.voucherNo && (
                  <>
                    <span className="text-muted-foreground/50">&bull;</span>
                    <span className="font-mono">{p.voucherNo}</span>
                  </>
                )}
              </p>
              {p.narration && (
                <p className="text-xs text-muted-foreground mt-0.5 truncate" title={p.narration}>
                  {p.narration}
                </p>
              )}
            </div>
            <p className="text-sm font-semibold tabular-nums shrink-0 text-foreground">-{money(p.amount)}</p>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-4">
      {!denied && (
        <div className="flex flex-wrap gap-3">
          <div className="bg-card rounded-xl border border-border px-4 py-3 flex items-center gap-3 min-w-56">
            <div className="h-9 w-9 rounded-lg bg-blue-950 text-white flex items-center justify-center">
              <Banknote className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t("Paid this month (this project)")}</p>
              <p className="text-lg font-bold tabular-nums text-foreground">{compactMoney(totals.thisMonth)}</p>
            </div>
          </div>
          <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-40">
            <p className="text-xs text-muted-foreground">{t("Total vendor payments")}</p>
            <p className="text-lg font-bold tabular-nums text-foreground">{compactMoney(totals.total)}</p>
          </div>
        </div>
      )}

      <Workbench
        formTitle={t("Record a vendor payment")}
        historyTitle={t("Payment history")}
        historyCount={denied ? undefined : payments.length}
        form={leftColumn}
        history={historyColumn}
      />
    </div>
  );
}
