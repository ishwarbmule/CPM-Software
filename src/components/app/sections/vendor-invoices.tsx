"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, compactMoney, fmtDate, money } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/app/shell";
import { BadgeCheck, Receipt } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, canDecide, isAuditorOf, type SectionProps } from "./workbench";

type VendorRow = { id: string; name: string };
type PORow = { id: string; poNumber: string; vendorName: string; materialName: string; status: string };
type GRNRow = { id: string; grnNumber: string; materialName: string };

type VendorInvoiceRow = {
  id: string;
  poId: string | null;
  grnId: string | null;
  vendorName: string;
  invoiceNumber: string;
  invoiceDate: string;
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
  status: string; // PENDING | MATCHED | MISMATCH | APPROVED | PART_PAID | PAID
  matchNote: string | null;
  paidAmount: number;
  notes: string | null;
  createdAt: string;
};

type InvoicesResponse = { vendorInvoices: VendorInvoiceRow[] };
type VendorsResponse = { vendors: VendorRow[] };
type POSResponse = { purchaseOrders: PORow[] };
type GRNResponse = { goodsReceipts: GRNRow[] };

const OTHER = "OTHER";
const NONE = "NONE";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function matchNoteClass(status: string): string {
  if (status === "MISMATCH") return "text-red-700 dark:text-red-300";
  if (status === "MATCHED" || status === "APPROVED") return "text-emerald-700 dark:text-emerald-300";
  return "text-muted-foreground/70";
}

/** SECTION: Vendor Invoices. Left = register a vendor bill, right = bill history with matching + payments. */
export function VendorInvoicesSection({ session, projectId, taxType }: SectionProps) {
  const t = useT();
  const readOnly = isAuditorOf(session);
  const canMoney = canDecide(session); // approve / record payment: CEO & FINANCE only
  const isGst = taxType === "GST";

  const [invoices, setInvoices] = useState<VendorInvoiceRow[] | null>(null);
  const [vendors, setVendors] = useState<VendorRow[]>([]);
  const [pos, setPos] = useState<PORow[]>([]);
  const [grns, setGrns] = useState<GRNRow[]>([]);
  const [busy, setBusy] = useState(false);

  // New invoice form
  const [vendorId, setVendorId] = useState(OTHER);
  const [manualVendor, setManualVendor] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [baseAmount, setBaseAmount] = useState("");
  const [gstPercent, setGstPercent] = useState("");
  const [poId, setPoId] = useState(NONE);
  const [grnId, setGrnId] = useState(NONE);
  const [notes, setNotes] = useState("");

  // Inline record-payment panel
  const [payForId, setPayForId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");
  const [payBusy, setPayBusy] = useState(false);
  const [approveBusyId, setApproveBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [d, v, p, g] = await Promise.all([
        api<InvoicesResponse>(`/api/vendor-invoices?projectId=${projectId}`),
        api<VendorsResponse>("/api/vendors").catch(() => ({ vendors: [] as VendorRow[] })),
        api<POSResponse>(`/api/purchase-orders?projectId=${projectId}`).catch(() => ({ purchaseOrders: [] as PORow[] })),
        api<GRNResponse>(`/api/grn?projectId=${projectId}`).catch(() => ({ goodsReceipts: [] as GRNRow[] })),
      ]);
      setInvoices(d.vendorInvoices);
      setVendors(v.vendors);
      setPos(p.purchaseOrders);
      setGrns(g.goodsReceipts);
    } catch {
      toast.error(t("Could not load vendor bills"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  async function registerInvoice() {
    setBusy(true);
    try {
      const picked = vendors.find((v) => v.id === vendorId);
      await api("/api/vendor-invoices", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          vendorId: picked ? picked.id : undefined,
          vendorName: picked ? picked.name : manualVendor.trim(),
          invoiceNumber,
          invoiceDate: new Date(`${invoiceDate}T12:00:00`).toISOString(),
          baseAmount: Number(baseAmount),
          gstPercent: isGst && gstPercent ? Number(gstPercent) : undefined,
          poId: poId !== NONE ? poId : undefined,
          grnId: grnId !== NONE ? grnId : undefined,
          notes: notes.trim() || undefined,
        }),
      });
      toast.success(t("Vendor bill registered"));
      setVendorId(OTHER);
      setManualVendor("");
      setInvoiceNumber("");
      setBaseAmount("");
      setGstPercent("");
      setPoId(NONE);
      setGrnId(NONE);
      setNotes("");
      load();
    } catch (e) {
      if (e instanceof ApiCallError && e.code === "DUPLICATE_INVOICE") {
        toast.error(e.message);
        return;
      }
      toast.error(e instanceof ApiCallError ? e.message : t("Could not register the bill"));
    } finally {
      setBusy(false);
    }
  }

  async function approve(inv: VendorInvoiceRow) {
    setApproveBusyId(inv.id);
    try {
      await api(`/api/vendor-invoices/${inv.id}`, { method: "PATCH", body: JSON.stringify({ action: "APPROVE" }) });
      toast.success(t("Bill approved"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not approve the bill"));
    } finally {
      setApproveBusyId(null);
    }
  }

  async function recordPayment(inv: VendorInvoiceRow) {
    const num = Number(payAmount);
    const outstanding = round2(inv.totalAmount - inv.paidAmount);
    if (!num || num <= 0) {
      toast.error(t("Enter a payment amount greater than 0"));
      return;
    }
    if (num > outstanding) {
      toast.error(t("Payment exceeds the outstanding balance of {x}").replace("{x}", money(outstanding)));
      return;
    }
    setPayBusy(true);
    try {
      await api(`/api/vendor-invoices/${inv.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "RECORD_PAYMENT", amount: num, note: payNote.trim() || undefined }),
      });
      toast.success(t("Payment recorded and posted to the ledger"));
      setPayForId(null);
      setPayAmount("");
      setPayNote("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not record the payment"));
    } finally {
      setPayBusy(false);
    }
  }

  if (!invoices) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const pickedVendor = vendors.find((v) => v.id === vendorId);
  const vendorNameResolved = pickedVendor ? pickedVendor.name : manualVendor.trim();
  const linkablePOs = pos.filter((p) => p.status === "APPROVED" || p.status === "DELIVERED");
  const poNumberById = new Map(pos.map((p) => [p.id, p.poNumber]));
  const grnNumberById = new Map(grns.map((g) => [g.id, g.grnNumber]));

  const baseNum = Number(baseAmount) || 0;
  const gstPct = Number(gstPercent) || 18;
  const gstAmt = isGst && baseNum > 0 ? round2((baseNum * gstPct) / 100) : 0;
  const billTotal = round2(baseNum + gstAmt);
  const formValid =
    vendorNameResolved.length >= 2 &&
    invoiceNumber.trim().length >= 1 &&
    baseNum > 0 &&
    invoiceDate.length === 10;

  const billed = invoices.reduce((a, r) => a + r.totalAmount, 0);
  const paid = invoices.reduce((a, r) => a + r.paidAmount, 0);
  const outstanding = round2(billed - paid);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="bg-card rounded-xl border border-border px-4 py-3 flex items-center gap-3 min-w-56">
          <div className="h-9 w-9 rounded-lg bg-blue-950 text-white flex items-center justify-center">
            <Receipt className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("Vendor bills (this project)")}</p>
            <p className="text-lg font-bold tabular-nums text-foreground">{invoices.length}</p>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-40">
          <p className="text-xs text-muted-foreground">{t("Billed total")}</p>
          <p className="text-lg font-bold tabular-nums text-foreground">{compactMoney(billed)}</p>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-40">
          <p className="text-xs text-muted-foreground">{t("Outstanding")}</p>
          <p className={`text-lg font-bold tabular-nums ${outstanding > 0 ? "text-red-700 dark:text-red-300" : "text-foreground"}`}>
            {compactMoney(outstanding)}
          </p>
        </div>
      </div>

      <Workbench
        formTitle={t("Register a vendor bill")}
        historyTitle={t("Bill history")}
        historyCount={invoices.length}
        form={
          readOnly ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {t("Auditor view: vendor bills are registered by the site team, CEO or Finance.")}
            </p>
          ) : (
            <div className="space-y-4">
              <Field label={t("Vendor")} hint={t("Pick from the directory, or choose Other for a one-off vendor.")}>
                <Select value={vendorId} onValueChange={setVendorId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t("Select vendor")} />
                  </SelectTrigger>
                  <SelectContent>
                    {vendors.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name}
                      </SelectItem>
                    ))}
                    <SelectItem value={OTHER}>{t("Other (enter name)")}</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              {!pickedVendor && (
                <Field label={t("Vendor name")}>
                  <Input
                    value={manualVendor}
                    onChange={(e) => setManualVendor(e.target.value)}
                    placeholder={t("One-off vendor name")}
                  />
                </Field>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Invoice number")}>
                  <Input
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder={t("Vendor invoice number")}
                  />
                </Field>
                <Field label={t("Invoice date")}>
                  <Input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Base amount (Rs)")}>
                  <Input
                    type="number"
                    value={baseAmount}
                    onChange={(e) => setBaseAmount(e.target.value)}
                    min="0"
                    placeholder="0"
                  />
                </Field>
                {isGst && (
                  <Field label={t("GST % (optional, default 18)")}>
                    <Input
                      type="number"
                      value={gstPercent}
                      onChange={(e) => setGstPercent(e.target.value)}
                      min="0"
                      max="100"
                      placeholder="18"
                    />
                  </Field>
                )}
              </div>
              {isGst && baseNum > 0 && (
                <div className="rounded-lg bg-muted/50 border border-border px-3 py-2 text-xs space-y-1">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>{t("GST Amount")} ({gstPct}%)</span>
                    <span className="tabular-nums">{money(gstAmt)}</span>
                  </div>
                  <div className="flex items-center justify-between font-semibold text-foreground border-t border-border pt-1">
                    <span>{t("Bill total")}</span>
                    <span className="tabular-nums">{money(billTotal)}</span>
                  </div>
                </div>
              )}
              <Field label={t("Against PO (optional)")} hint={t("Linking a PO enables automatic amount matching (0.5% tolerance).")}>
                <Select value={poId} onValueChange={setPoId}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{t("No PO reference")}</SelectItem>
                    {linkablePOs.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.poNumber} &middot; {p.materialName} ({p.vendorName})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("Against GRN (optional)")} hint={t("Linking a GRN upgrades the check to a 3-way match.")}>
                <Select value={grnId} onValueChange={setGrnId}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{t("No GRN reference")}</SelectItem>
                    {grns.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.grnNumber} &middot; {g.materialName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("Notes")}>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("Optional")} rows={2} />
              </Field>
              <Button
                onClick={registerInvoice}
                disabled={busy || !formValid}
                className="w-full h-11 bg-blue-800 hover:bg-blue-900"
              >
                {busy ? t("Saving...") : t("Register bill")}
              </Button>
            </div>
          )
        }
        history={
          invoices.length === 0 ? (
            <div className="p-10 text-center">
              <Receipt className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {t("No vendor bills yet. Register a bill to start the matching and payment flow.")}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {invoices.map((inv) => {
                const outstandingInv = round2(inv.totalAmount - inv.paidAmount);
                return (
                  <li key={inv.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted">
                    <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 bg-muted text-muted-foreground">
                      <Receipt className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-foreground truncate">{inv.invoiceNumber}</p>
                        <p className="text-sm font-semibold tabular-nums shrink-0 text-foreground">
                          {money(inv.totalAmount)}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                        <span>{inv.vendorName}</span>
                        <span className="text-muted-foreground/50">&bull;</span>
                        <span>{fmtDate(inv.invoiceDate)}</span>
                        {inv.poId && (
                          <>
                            <span className="text-muted-foreground/50">&bull;</span>
                            <span>{t("PO {x}").replace("{x}", poNumberById.get(inv.poId) ?? "-")}</span>
                          </>
                        )}
                        {inv.grnId && (
                          <>
                            <span className="text-muted-foreground/50">&bull;</span>
                            <span>{t("GRN {x}").replace("{x}", grnNumberById.get(inv.grnId) ?? "-")}</span>
                          </>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {t("Paid")} {money(inv.paidAmount)}
                        {inv.status !== "PAID" ? ` · ${t("Outstanding")} ${money(outstandingInv)}` : ` · ${t("Settled")}`}
                      </p>
                      {inv.matchNote && (
                        <p
                          className={`text-[11px] font-medium mt-0.5 truncate ${matchNoteClass(inv.status)}`}
                          title={inv.matchNote}
                        >
                          {inv.matchNote}
                        </p>
                      )}
                      {inv.notes && (
                        <p className="text-[11px] text-muted-foreground/70 mt-0.5 truncate" title={inv.notes}>
                          {inv.notes}
                        </p>
                      )}
                      <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                        <StatusBadge status={inv.status} />
                        {canMoney && ["MATCHED", "PENDING", "MISMATCH"].includes(inv.status) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 text-xs"
                            disabled={approveBusyId === inv.id}
                            onClick={() => approve(inv)}
                          >
                            <BadgeCheck className="h-3 w-3" /> Approve
                          </Button>
                        )}
                        {canMoney && ["APPROVED", "PART_PAID"].includes(inv.status) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => {
                              setPayForId(payForId === inv.id ? null : inv.id);
                              setPayAmount("");
                              setPayNote("");
                            }}
                          >
                            {t("Record payment")}
                          </Button>
                        )}
                      </div>
                      {canMoney && payForId === inv.id && (
                        <div className="mt-2 rounded-lg border border-border bg-muted/50 px-3 py-2.5 space-y-2.5">
                          <p className="text-[11px] text-muted-foreground">
                            {t("Outstanding balance:")} <span className="font-semibold text-foreground">{money(outstandingInv)}</span>
                          </p>
                          <Input
                            type="number"
                            value={payAmount}
                            onChange={(e) => setPayAmount(e.target.value)}
                            min="0"
                            placeholder={t("Amount (max {x})").replace("{x}", String(outstandingInv))}
                            aria-label="Payment amount"
                          />
                          <Input
                            value={payNote}
                            onChange={(e) => setPayNote(e.target.value)}
                            placeholder={t("Note (optional, goes on the ledger entry)")}
                            aria-label="Payment note"
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              className="h-8 flex-1 bg-blue-800 hover:bg-blue-900 text-xs"
                              disabled={payBusy || !(Number(payAmount) > 0)}
                              onClick={() => recordPayment(inv)}
                            >
                              {payBusy ? t("Saving...") : t("Confirm payment")}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 text-xs"
                              onClick={() => setPayForId(null)}
                            >
                              {t("Cancel")}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      />
    </div>
  );
}
