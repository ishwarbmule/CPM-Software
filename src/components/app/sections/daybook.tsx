"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, fmtDate, money } from "@/lib/client";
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
import { TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Field, Workbench, canDecide, isAuditorOf, isManagerOf, type SectionProps } from "./workbench";

type LedgerRow = {
  id: string;
  date: string;
  accountHead: string;
  type: string; // INFLOW | OUTFLOW
  category: string;
  amount: number;
  narration: string | null;
  voucherNo: string | null;
};

const CAT_LABELS: Record<string, string> = {
  MATERIAL: "Material",
  LABOR: "Labor",
  MACHINERY: "Machinery",
  FUEL: "Fuel",
  PETTY: "Petty cash",
  SUBCONTRACTOR: "Subcontractor",
  OFFICE: "Office",
  CLIENT_RECEIPT: "Client receipt",
  SCRAP: "Scrap sale",
  OTHER: "Other",
};

function TypeChip({ type }: { type: string }) {
  const inflow = type === "INFLOW";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
        inflow ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" : "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30"
      }`}
    >
      {inflow ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {inflow ? "INFLOW" : "OUTFLOW"}
    </span>
  );
}

/** SECTION: Daybook. Left = new journal entry, right = this project's daybook history grouped by date. */
export function DaybookSection({ session, projectId }: SectionProps) {
  const readOnly = isAuditorOf(session);
  const canCreate = canDecide(session) && !readOnly;
  const [rows, setRows] = useState<LedgerRow[] | null>(null);
  const [busy, setBusy] = useState(false);

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [type, setType] = useState("OUTFLOW");
  const [category, setCategory] = useState("MATERIAL");
  const [accountHead, setAccountHead] = useState("");
  const [amount, setAmount] = useState("");
  const [narration, setNarration] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await api<{ entries: LedgerRow[] }>(`/api/ledger?projectId=${projectId}`);
      setRows(d.entries);
    } catch {
      toast.error("Could not load the daybook");
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    setBusy(true);
    try {
      await api("/api/ledger", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          date: new Date(`${date}T09:00:00`).toISOString(),
          accountHead,
          type,
          category,
          amount: Number(amount),
          narration: narration.trim() || undefined,
        }),
      });
      toast.success("Daybook entry saved");
      setAccountHead("");
      setAmount("");
      setNarration("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : "Could not save the entry");
    } finally {
      setBusy(false);
    }
  }

  if (isManagerOf(session)) {
    return (
      <p className="text-sm text-muted-foreground bg-card rounded-xl border border-border px-4 py-6 text-center">
        The finance module is not part of the manager permission set.
      </p>
    );
  }

  if (!rows) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const inflowTotal = rows.filter((r) => r.type === "INFLOW").reduce((a, r) => a + r.amount, 0);
  const outflowTotal = rows.filter((r) => r.type === "OUTFLOW").reduce((a, r) => a + r.amount, 0);

  // Group entries by calendar date (entries arrive newest-first from the API).
  const groups: Array<{ day: string; items: LedgerRow[] }> = [];
  for (const r of rows) {
    const day = r.date.slice(0, 10);
    const g = groups.find((x) => x.day === day);
    if (g) g.items.push(r);
    else groups.push({ day, items: [r] });
  }

  const valid = accountHead.trim().length >= 2 && Number(amount) > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-44">
          <p className="text-xs text-muted-foreground">Inflows (this project)</p>
          <p className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{money(inflowTotal)}</p>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-44">
          <p className="text-xs text-muted-foreground">Outflows (this project)</p>
          <p className="text-lg font-bold tabular-nums text-red-700 dark:text-red-300">{money(outflowTotal)}</p>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-44">
          <p className="text-xs text-muted-foreground">Net position</p>
          <p className={`text-lg font-bold tabular-nums ${inflowTotal - outflowTotal >= 0 ? "text-foreground" : "text-red-700 dark:text-red-300"}`}>
            {money(inflowTotal - outflowTotal)}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-32">
          <p className="text-xs text-muted-foreground">Entries on record</p>
          <p className="text-lg font-bold tabular-nums text-foreground">{rows.length}</p>
        </div>
      </div>

      <Workbench
        formTitle="New journal entry"
        historyTitle="Daybook history"
        historyCount={rows.length}
        form={
          canCreate ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date">
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
                <Field label="Type">
                  <Select value={type} onValueChange={setType}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="OUTFLOW">Outflow (expense)</SelectItem>
                      <SelectItem value="INFLOW">Inflow (receipt)</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <Field label="Category">
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CAT_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Account head" hint="e.g. Cement purchase - Bhor Agency">
                <Input
                  value={accountHead}
                  onChange={(e) => setAccountHead(e.target.value)}
                  placeholder="What is this entry for?"
                />
              </Field>
              <Field label="Amount (Rs)">
                <Input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  min="0"
                />
              </Field>
              <Field label="Narration (optional)">
                <Input
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  placeholder="Short note"
                />
              </Field>
              <Button
                onClick={save}
                disabled={busy || !valid}
                className="w-full h-11 bg-blue-800 hover:bg-blue-900"
              >
                {busy ? "Saving..." : "Save entry"}
              </Button>
              <p className="text-[11px] text-muted-foreground/70">
                The entry is booked against this project. Voucher numbers are auto-generated (RCT- / PAY- series). Financial entries are
                immutable — mistakes are corrected with reversal entries, never edits or deletes.
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {readOnly
                ? "Auditor view: daybook entries are recorded by the CEO or Finance."
                : "Daybook entries are recorded by the CEO or Finance."}
            </p>
          )
        }
        history={
          rows.length === 0 ? (
            <div className="p-10 text-center">
              <TrendingUp className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No daybook entries yet for this project.</p>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {groups.map((g) => {
                const dayIn = g.items.filter((r) => r.type === "INFLOW").reduce((a, r) => a + r.amount, 0);
                const dayOut = g.items.filter((r) => r.type === "OUTFLOW").reduce((a, r) => a + r.amount, 0);
                return (
                  <div key={g.day}>
                    <div className="px-4 py-2 bg-muted/50/80 flex items-center justify-between gap-2 sticky top-0">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{fmtDate(g.day)}</p>
                      <p className="text-[11px] tabular-nums text-muted-foreground">
                        {dayIn > 0 && <span className="text-emerald-700 dark:text-emerald-300 font-medium">+{money(dayIn)}</span>}
                        {dayIn > 0 && dayOut > 0 && <span className="text-muted-foreground/50 mx-1">/</span>}
                        {dayOut > 0 && <span className="text-red-700 dark:text-red-300 font-medium">-{money(dayOut)}</span>}
                      </p>
                    </div>
                    <ul className="divide-y divide-border/60">
                      {g.items.map((r) => (
                        <li key={r.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted">
                          <div
                            className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                              r.type === "INFLOW" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {r.type === "INFLOW" ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-medium text-foreground truncate">{r.accountHead}</p>
                              <p
                                className={`text-sm font-semibold tabular-nums shrink-0 ${
                                  r.type === "INFLOW" ? "text-emerald-700 dark:text-emerald-300" : "text-foreground"
                                }`}
                              >
                                {r.type === "INFLOW" ? "+" : "-"}
                                {money(r.amount)}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                              <TypeChip type={r.type} />
                              <span className="text-xs text-muted-foreground">{CAT_LABELS[r.category] ?? r.category}</span>
                              {r.voucherNo && (
                                <>
                                  <span className="text-muted-foreground/50">&bull;</span>
                                  <span className="text-xs text-muted-foreground/70">{r.voucherNo}</span>
                                </>
                              )}
                            </div>
                            {r.narration && <p className="text-[11px] text-muted-foreground/70 mt-0.5 truncate">{r.narration}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
              <div className="px-4 py-3 bg-muted/50 border-t border-border flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-muted-foreground">
                  Totals — {rows.length} entr{rows.length === 1 ? "y" : "ies"}
                </span>
                <span className="tabular-nums">
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">{money(inflowTotal)}</span>
                  <span className="text-muted-foreground/70 mx-1.5">in</span>
                  <span className="text-red-700 dark:text-red-300 font-semibold">{money(outflowTotal)}</span>
                  <span className="text-muted-foreground/70 mx-1.5">out</span>
                  <span className="font-semibold text-foreground">net {money(inflowTotal - outflowTotal)}</span>
                </span>
              </div>
            </div>
          )
        }
      />
    </div>
  );
}
