"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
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
import { IndianRupee, Network } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, type SectionProps } from "./workbench";

type SubcontractorRow = {
  id: string;
  name: string;
  trade: string;
  phone: string | null;
  gstin?: string | null;
  pan: string | null;
  tdsRate: number;
  retentionPercent: number;
  active: boolean;
};

type SubBillRow = {
  id: string;
  projectId: string;
  month: string;
  grossWork: number;
  materialDeduction: number;
  machineryDeduction: number;
  advanceDeduction: number;
  tdsAmount: number;
  retentionAmount: number;
  netPayable: number;
  status: string;
  note: string | null;
  createdAt: string;
  subcontractor: { id: string; name: string; trade: string } | null;
  projectName: string | null;
};

type ApprovalRow = { id: string; type: string; status: string; payload: Record<string, unknown> };

const round2 = (n: number) => Math.round(n * 100) / 100;

function formatBillMonth(month: string): string {
  if (/^\d{4}-\d{2}$/.test(month)) {
    const [y, m] = month.split("-");
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric",
    });
  }
  return month;
}

/** Card header/body shared by the four stacked cards in this section (Workbench visual language). */
function SectionCard({
  title,
  dotClass,
  count,
  children,
}: {
  title: string;
  dotClass: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
        <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
          <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
          {title}
          {typeof count === "number" && (
            <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">
              {count}
            </span>
          )}
        </p>
      </div>
      {children}
    </div>
  );
}

/** SECTION: Subcontractors. Left = new subcontractor + new RA bill, right = directory + bill history. */
export function SubcontractorsSection({ session, projectId, taxType }: SectionProps) {
  const t = useT();
  const [subs, setSubs] = useState<SubcontractorRow[] | null>(null);
  const [bills, setBills] = useState<SubBillRow[] | null>(null);
  const [approvals, setApprovals] = useState<ApprovalRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyBillId, setBusyBillId] = useState<string | null>(null);

  // New subcontractor form
  const [subName, setSubName] = useState("");
  const [trade, setTrade] = useState("");
  const [phone, setPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [pan, setPan] = useState("");
  const [tdsRate, setTdsRate] = useState("1");
  const [retentionPercent, setRetentionPercent] = useState("5");

  // New RA bill form
  const [billSubId, setBillSubId] = useState("");
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [grossWork, setGrossWork] = useState("");
  const [materialDeduction, setMaterialDeduction] = useState("");
  const [machineryDeduction, setMachineryDeduction] = useState("");
  const [advanceDeduction, setAdvanceDeduction] = useState("");
  const [note, setNote] = useState("");

  const role = session.user?.role ?? "";
  const canAddSub = role === "CEO" || role === "FINANCE";
  const canAddBill = role === "CEO" || role === "FINANCE" || role === "MANAGER";
  const canApprove = role === "CEO" || role === "FINANCE";

  const loadSubs = useCallback(async () => {
    try {
      const d = await api<{ subcontractors: SubcontractorRow[] }>("/api/subcontractors");
      setSubs(d.subcontractors);
    } catch {
      toast.error(t("Could not load subcontractors"));
      setSubs([]);
    }
  }, []);

  const loadBills = useCallback(async () => {
    try {
      const d = await api<{ bills: SubBillRow[] }>(`/api/subcontractor-bills?projectId=${projectId}`);
      setBills(d.bills);
    } catch {
      toast.error(t("Could not load subcontractor bills"));
      setBills([]);
    }
  }, [projectId]);

  const loadApprovals = useCallback(async () => {
    try {
      const d = await api<{ approvals: ApprovalRow[] }>("/api/approvals");
      setApprovals(d.approvals);
    } catch {
      setApprovals([]);
    }
  }, []);

  useEffect(() => {
    loadSubs();
  }, [loadSubs]);

  useEffect(() => {
    loadBills();
  }, [loadBills]);

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  // Pending approval id per bill (approval payload carries billId for SUBCONTRACTOR_BILL type).
  const pendingApprovalByBill = new Map<string, string>();
  for (const a of approvals ?? []) {
    if (a.type !== "SUBCONTRACTOR_BILL" || a.status !== "PENDING") continue;
    const billId = typeof a.payload.billId === "string" ? a.payload.billId : null;
    if (billId && !pendingApprovalByBill.has(billId)) pendingApprovalByBill.set(billId, a.id);
  }

  async function addSubcontractor() {
    const tds = Number(tdsRate);
    const retention = Number(retentionPercent);
    if (subName.trim().length < 2) { toast.error(t("Subcontractor name is required")); return; }
    if (trade.trim().length < 2) { toast.error(t("Trade is required (e.g. Shuttering, Steel fixing)")); return; }
    if (!Number.isFinite(tds) || tds < 0 || tds > 100) { toast.error(t("TDS rate must be between 0 and 100")); return; }
    if (!Number.isFinite(retention) || retention < 0 || retention > 100) {
      toast.error(t("Retention must be between 0 and 100"));
      return;
    }
    setBusy(true);
    try {
      await api("/api/subcontractors", {
        method: "POST",
        body: JSON.stringify({
          name: subName.trim(),
          trade: trade.trim(),
          phone: phone.trim() || undefined,
          gstin: taxType === "GST" && gstin.trim() ? gstin.trim() : undefined,
          pan: pan.trim() || undefined,
          tdsRate: tds,
          retentionPercent: retention,
        }),
      });
      toast.success(t("Subcontractor added to the directory"));
      setSubName("");
      setTrade("");
      setPhone("");
      setGstin("");
      setPan("");
      setTdsRate("1");
      setRetentionPercent("5");
      loadSubs();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not add the subcontractor"));
    } finally {
      setBusy(false);
    }
  }

  async function createBill() {
    const sub = (subs ?? []).find((s) => s.id === billSubId) ?? null;
    const gross = Number(grossWork);
    const material = Number(materialDeduction) || 0;
    const machinery = Number(machineryDeduction) || 0;
    const advance = Number(advanceDeduction) || 0;
    if (!billSubId) { toast.error(t("Select the subcontractor")); return; }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) { toast.error(t("Month must be in YYYY-MM format")); return; }
    if (!Number.isFinite(gross) || gross <= 0) { toast.error(t("Gross work must be greater than 0")); return; }
    if (material < 0 || machinery < 0 || advance < 0) { toast.error(t("Deductions cannot be negative")); return; }
    if (gross - material - machinery - advance < 0) {
      toast.error(t("Total deductions exceed the gross work amount"));
      return;
    }
    if (!sub) { toast.error(t("Subcontractor not found")); return; }
    setBusy(true);
    try {
      await api("/api/subcontractor-bills", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          subcontractorId: billSubId,
          month,
          grossWork: gross,
          materialDeduction: material,
          machineryDeduction: machinery,
          advanceDeduction: advance,
          note: note.trim() || undefined,
        }),
      });
      toast.success(t("Bill created and sent for approval"));
      setBillSubId("");
      setGrossWork("");
      setMaterialDeduction("");
      setMachineryDeduction("");
      setAdvanceDeduction("");
      setNote("");
      loadBills();
      loadApprovals();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not create the RA bill"));
    } finally {
      setBusy(false);
    }
  }

  async function approveBill(billId: string) {
    const approvalId = pendingApprovalByBill.get(billId);
    if (!approvalId) {
      toast.error(t("No pending approval request found for this bill"));
      return;
    }
    setBusyBillId(billId);
    try {
      await api("/api/approvals/decide", {
        method: "POST",
        body: JSON.stringify({ approvalId, decision: "APPROVE" }),
      });
      toast.success(t("Bill approved"));
      loadBills();
      loadApprovals();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not approve the bill"));
    } finally {
      setBusyBillId(null);
    }
  }

  // Live computed preview for the RA bill form (server recalculates on save).
  const selectedSub = (subs ?? []).find((s) => s.id === billSubId) ?? null;
  const gross = Number(grossWork) || 0;
  const deductions = round2(
    (Number(materialDeduction) || 0) + (Number(machineryDeduction) || 0) + (Number(advanceDeduction) || 0)
  );
  const netWork = round2(gross - deductions);
  const previewTds = selectedSub && netWork > 0 ? round2((netWork * selectedSub.tdsRate) / 100) : 0;
  const previewRetention =
    selectedSub && netWork > 0 ? round2((netWork * selectedSub.retentionPercent) / 100) : 0;
  const previewNet = netWork > 0 ? round2(netWork - previewTds - previewRetention) : 0;

  const billFormValid =
    !!billSubId &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(month) &&
    Number(grossWork) > 0 &&
    netWork >= 0;

  const subFormValid =
    subName.trim().length >= 2 &&
    trade.trim().length >= 2 &&
    Number(tdsRate) >= 0 &&
    Number(tdsRate) <= 100 &&
    Number(retentionPercent) >= 0 &&
    Number(retentionPercent) <= 100;

  return (
    <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)] items-start">
      {/* Left: the two entry forms for THIS section only */}
      <div className="space-y-4">
        <SectionCard title={t("New subcontractor")} dotClass="bg-blue-800">
          <div className="p-4">
            {canAddSub ? (
              <div className="space-y-3">
                <Field label={t("Name")}>
                  <Input
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder={t("Sharma Shuttering Works")}
                  />
                </Field>
                <Field label={t("Trade")}>
                  <Input
                    value={trade}
                    onChange={(e) => setTrade(e.target.value)}
                    placeholder={t("Shuttering / Steel / Masonry")}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Phone")}>
                    <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98xxxxxx01" />
                  </Field>
                  {taxType === "GST" && (
                    <Field label={t("GSTIN (optional)")}>
                      <Input
                        value={gstin}
                        onChange={(e) => setGstin(e.target.value.toUpperCase())}
                        placeholder="27ABCDE1234F1Z5"
                      />
                    </Field>
                  )}
                </div>
                <Field label={t("PAN (optional)")}>
                  <Input value={pan} onChange={(e) => setPan(e.target.value.toUpperCase())} placeholder="ABCDE1234F" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("TDS rate (%)")} hint={t("Default 1% (contractor, 206ABS)")}>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={100}
                      value={tdsRate}
                      onChange={(e) => setTdsRate(e.target.value)}
                    />
                  </Field>
                  <Field label={t("Retention (%)")} hint={t("Held from every RA bill")}>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={100}
                      value={retentionPercent}
                      onChange={(e) => setRetentionPercent(e.target.value)}
                    />
                  </Field>
                </div>
                <Button
                  onClick={addSubcontractor}
                  disabled={busy || !subFormValid}
                  className="w-full h-11 bg-blue-800 hover:bg-blue-900"
                >
                  {busy ? t("Saving...") : t("Add subcontractor")}
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-4 text-center">
                {t("Subcontractors are added by the CEO or Finance.")}
              </p>
            )}
          </div>
        </SectionCard>

        <SectionCard title={t("New RA bill")} dotClass="bg-blue-800">
          <div className="p-4">
            {canAddBill ? (
              <div className="space-y-3">
                <Field label={t("Subcontractor")}>
                  <Select value={billSubId} onValueChange={setBillSubId}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={subs === null ? t("Loading...") : t("Select subcontractor")} />
                    </SelectTrigger>
                    <SelectContent>
                      {(subs ?? []).map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name} ({s.trade})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedSub && (
                    <p className="text-[11px] text-muted-foreground/70">
                      {t("Rates: TDS {tds}% · retention {ret}%").replace("{tds}", String(selectedSub.tdsRate)).replace("{ret}", String(selectedSub.retentionPercent))}
                    </p>
                  )}
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Bill month")}>
                    <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
                  </Field>
                  <Field label={t("Gross work (Rs)")}>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      value={grossWork}
                      onChange={(e) => setGrossWork(e.target.value)}
                      placeholder="0"
                    />
                  </Field>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Field label={t("Material (Rs)")}>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      value={materialDeduction}
                      onChange={(e) => setMaterialDeduction(e.target.value)}
                      placeholder="0"
                    />
                  </Field>
                  <Field label={t("Machinery (Rs)")}>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      value={machineryDeduction}
                      onChange={(e) => setMachineryDeduction(e.target.value)}
                      placeholder="0"
                    />
                  </Field>
                  <Field label={t("Advance (Rs)")}>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      value={advanceDeduction}
                      onChange={(e) => setAdvanceDeduction(e.target.value)}
                      placeholder="0"
                    />
                  </Field>
                </div>
                <Field label={t("Note (optional)")}>
                  <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Short note on the bill")} />
                </Field>

                <div className="rounded-lg bg-muted/50 border border-border px-3 py-2.5 text-xs text-muted-foreground space-y-1">
                  <p className="font-medium text-foreground">{t("Computed (server recalculates on save)")}</p>
                  <p className="flex justify-between">
                    <span>{t("Net work after deductions")}</span>
                    <span className="tabular-nums">{money(netWork)}</span>
                  </p>
                  <p className="flex justify-between">
                    <span>{t("TDS")}{selectedSub ? ` @ ${selectedSub.tdsRate}%` : ""}</span>
                    <span className="tabular-nums">-{money(previewTds)}</span>
                  </p>
                  <p className="flex justify-between">
                    <span>{t("Retention")}{selectedSub ? ` @ ${selectedSub.retentionPercent}%` : ""}</span>
                    <span className="tabular-nums">-{money(previewRetention)}</span>
                  </p>
                  <p className="flex justify-between font-semibold text-foreground border-t border-border pt-1">
                    <span>{t("Net payable")}</span>
                    <span className="tabular-nums">{money(previewNet)}</span>
                  </p>
                </div>

                <Button
                  onClick={createBill}
                  disabled={busy || subs === null || !billFormValid}
                  className="w-full h-11 bg-blue-800 hover:bg-blue-900"
                >
                  {busy ? t("Creating...") : t("Create RA bill")}
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-4 text-center">
                {t("RA bills are raised by the CEO, Finance or Manager.")}
              </p>
            )}
          </div>
        </SectionCard>
      </div>

      {/* Right: the two history lists for THIS section only */}
      <div className="space-y-4 min-w-0">
        <SectionCard title={t("Subcontractor directory")} dotClass="bg-muted-foreground/40" count={subs?.length}>
          <div className="max-h-[24rem] overflow-y-auto scroll-slim">
            {!subs ? (
              <div className="p-4 space-y-3">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            ) : subs.length === 0 ? (
              <div className="p-8 text-center">
                <Network className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  {t("No subcontractors yet. Add the labour contractors and specialised agencies you run RA bills with.")}
                </p>
              </div>
            ) : (
              <table className="w-full text-sm tabular-nums">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="text-left font-medium px-3 py-2">{t("Name")}</th>
                    <th className="text-left font-medium px-3 py-2">{t("Trade")}</th>
                    <th className="text-left font-medium px-3 py-2 hidden sm:table-cell">{t("Phone")}</th>
                    <th className="text-left font-medium px-3 py-2">{t("Status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {subs.map((s) => (
                    <tr key={s.id} className="hover:bg-muted">
                      <td className="px-3 py-2.5 font-medium text-foreground">{s.name}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{s.trade}</td>
                      <td className="px-3 py-2.5 text-muted-foreground hidden sm:table-cell">{s.phone ?? "-"}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={s.active ? "ACTIVE" : "CLOSED"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </SectionCard>

        <SectionCard title={t("RA bill history")} dotClass="bg-muted-foreground/40" count={bills?.length}>
          <div className="max-h-[30rem] overflow-y-auto scroll-slim">
            {!bills ? (
              <div className="p-4 space-y-3">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : bills.length === 0 ? (
              <div className="p-8 text-center">
                <IndianRupee className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  {t("No RA bills yet for this project. Raise the first running-account bill for a subcontractor.")}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {bills.map((b) => {
                  const deductionSum = round2(
                    b.materialDeduction + b.machineryDeduction + b.advanceDeduction
                  );
                  const breakdown = [
                    `${t("Material")} ${compactMoney(b.materialDeduction)}`,
                    `${t("Machinery")} ${compactMoney(b.machineryDeduction)}`,
                    `${t("Advance")} ${compactMoney(b.advanceDeduction)}`,
                  ].join(" \u00B7 ");
                  const pendingApprovalId = pendingApprovalByBill.get(b.id);
                  return (
                    <div key={b.id} className="px-4 py-3 hover:bg-muted">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {b.subcontractor?.name ?? "-"}
                            {b.subcontractor?.trade && (
                              <span className="text-[11px] text-muted-foreground/70 font-normal">
                                {" "}
                                &middot; {b.subcontractor.trade}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {formatBillMonth(b.month)} &middot; {t("raised")} {fmtDate(b.createdAt)}
                            {b.note ? ` \u00B7 ${b.note}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge status={b.status} />
                          {canApprove && b.status === "PENDING" && pendingApprovalId && (
                            <Button
                              size="sm"
                              className="h-8 bg-emerald-600 hover:bg-emerald-700"
                              disabled={busyBillId === b.id}
                              onClick={() => approveBill(b.id)}
                            >
                              {busyBillId === b.id ? t("Approving...") : t("Approve")}
                            </Button>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-x-4 gap-y-1 text-xs tabular-nums">
                        <p className="text-muted-foreground">
                          <span className="text-muted-foreground/70 block">{t("Gross work")}</span>
                          {money(b.grossWork)}
                        </p>
                        <p className="text-muted-foreground">
                          <span className="text-muted-foreground/70 block">{t("Deductions")}</span>
                          -{compactMoney(deductionSum)}
                        </p>
                        <p className="text-muted-foreground">
                          <span className="text-muted-foreground/70 block">{t("TDS")}</span>
                          -{compactMoney(b.tdsAmount)}
                        </p>
                        <p className="text-muted-foreground">
                          <span className="text-muted-foreground/70 block">{t("Retention")}</span>
                          -{compactMoney(b.retentionAmount)}
                        </p>
                        <p className="text-foreground font-bold">
                          <span className="text-muted-foreground/70 block font-normal">{t("Net payable")}</span>
                          {money(b.netPayable)}
                        </p>
                      </div>
                      <p className="text-[10px] text-muted-foreground/70 mt-1 whitespace-nowrap overflow-hidden text-ellipsis">
                        {breakdown}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <p className="px-4 py-2 text-xs text-muted-foreground/70 border-t border-border/60">
            {t("Net = Gross − deductions − TDS − retention. Figures are recomputed on the server from the subcontractor's rates.")}
          </p>
        </SectionCard>
      </div>
    </div>
  );
}
