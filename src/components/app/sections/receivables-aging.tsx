"use client";

import { useCallback, useEffect, useState } from "react";
import { api, compactMoney, fmtDate, money } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/shell";
import { BarChart3, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import type { SectionProps } from "./workbench";

type ReceivableRow = {
  id: string;
  invoiceNo: string;
  client: string;
  dueDate: string | null;
  total: number;
  received: number;
  outstanding: number;
  daysOverdue: number;
  status: string;
};

type Aging = { current: number; d1_30: number; d31_60: number; d61_90: number; d90plus: number };

type ReceivablesResponse = { invoices: ReceivableRow[]; aging: Aging; totalOutstanding: number };

function bucketChip(r: ReceivableRow): { label: string; cls: string } {
  if (r.outstanding <= 0) return { label: "Settled", cls: "bg-muted text-muted-foreground border border-border" };
  if (r.daysOverdue <= 0) return { label: "Not due", cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30" };
  if (r.daysOverdue <= 30) return { label: "1-30 days", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30" };
  if (r.daysOverdue <= 60) return { label: "31-60 days", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30" };
  if (r.daysOverdue <= 90) return { label: "61-90 days", cls: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30" };
  return { label: "90+ days", cls: "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30" };
}

function BucketCard({ label, value, tone }: { label: string; value: string; tone?: "warn" | "bad" }) {
  const cls =
    tone === "bad"
      ? "bg-red-500/10 border-red-500/30"
      : tone === "warn"
        ? "bg-amber-500/10 border-amber-500/30"
        : "bg-card border-border";
  return (
    <div className={`rounded-lg border px-4 py-3 ${cls}`}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{value}</p>
    </div>
  );
}

/** SECTION: Receivables Aging — single report view (no entry form). Buckets run from each bill's due date.
 *  The /api/finance/receivables endpoint is open to exactly the roles that can open this section
 *  (CEO / FINANCE / AUDITOR per the sidebar permission matrix). */
export function ReceivablesAgingSection({ projectId }: SectionProps) {
  const t = useT();
  const [data, setData] = useState<ReceivablesResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<ReceivablesResponse>(`/api/finance/receivables?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error(t("Could not load receivables"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    try {
      const d = await api<ReceivablesResponse>(`/api/finance/receivables?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error(t("Could not refresh receivables"));
    } finally {
      setRefreshing(false);
    }
  }

  if (!data) {
    return <Skeleton className="h-96 rounded-xl" />;
  }

  const rows = data.invoices;
  const buckets = data.aging;
  const totalOutstanding = data.totalOutstanding;

  const bucketCards: Array<{ label: string; value: number; tone?: "warn" | "bad" }> = [
    { label: "Not due yet", value: buckets.current },
    { label: "1-30 days overdue", value: buckets.d1_30, tone: "warn" },
    { label: "31-60 days overdue", value: buckets.d31_60, tone: "warn" },
    { label: "61-90 days overdue", value: buckets.d61_90, tone: "warn" },
    { label: "90+ days overdue", value: buckets.d90plus, tone: "bad" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-lg border border-border bg-card px-4 py-3 col-span-2 sm:col-span-1">
          <p className="text-xs text-muted-foreground">{t("Total outstanding")}</p>
          <p className={`mt-1 text-lg font-bold tabular-nums ${totalOutstanding > 0 ? "text-red-700 dark:text-red-300" : "text-foreground"}`}>
            {compactMoney(totalOutstanding)}
          </p>
          <p className="text-[11px] text-muted-foreground/70 mt-0.5">{t("{n} open bills").replace("{n}", String(rows.filter((r) => r.outstanding > 0).length))}</p>
        </div>
        {bucketCards.map((c) => (
          <BucketCard key={c.label} label={t(c.label)} value={compactMoney(c.value)} tone={c.value > 0 ? c.tone : undefined} />
        ))}
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            Bills aging
            <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">{rows.length}</span>
          </p>
          <p className="text-xs text-muted-foreground/70 hidden sm:block">{t("Buckets run from each bill's due date")}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refresh()}
            disabled={refreshing}
            className="h-8 gap-1.5 text-xs shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? t("Refreshing...") : t("Refresh")}
          </Button>
        </div>
        {rows.length === 0 ? (
          <div className="p-10 text-center">
            <BarChart3 className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{t("No client bills in this project yet, so there is nothing to collect.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="tabular-nums min-w-[760px]">
              <TableHeader className="bg-muted/50 sticky top-0 z-10">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-muted-foreground font-medium">{t("Invoice")}</TableHead>
                  <TableHead className="text-muted-foreground font-medium">{t("Client")}</TableHead>
                  <TableHead className="text-muted-foreground font-medium text-right">{t("Amount")}</TableHead>
                  <TableHead className="text-muted-foreground font-medium text-right">{t("Received")}</TableHead>
                  <TableHead className="text-muted-foreground font-medium text-right">{t("Balance")}</TableHead>
                  <TableHead className="text-muted-foreground font-medium">{t("Due date")}</TableHead>
                  <TableHead className="text-muted-foreground font-medium text-right">{t("Days overdue")}</TableHead>
                  <TableHead className="text-muted-foreground font-medium">{t("Bucket")}</TableHead>
                  <TableHead className="text-muted-foreground font-medium">{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const chip = bucketChip(r);
                  const is90 = r.outstanding > 0 && r.daysOverdue > 90;
                  return (
                    <TableRow key={r.id} className={is90 ? "bg-red-500/10/60" : undefined}>
                      <TableCell className="font-medium text-foreground">{r.invoiceNo}</TableCell>
                      <TableCell className="text-muted-foreground">{r.client}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{money(r.total)}</TableCell>
                      <TableCell className="text-right text-foreground">{money(r.received)}</TableCell>
                      <TableCell className={`text-right font-medium ${r.outstanding > 0 ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300"}`}>
                        {money(r.outstanding)}
                      </TableCell>
                      <TableCell className="text-muted-foreground whitespace-nowrap">{r.dueDate ? fmtDate(r.dueDate) : "-"}</TableCell>
                      <TableCell className={`text-right ${r.outstanding > 0 && r.daysOverdue > 0 ? "text-red-700 dark:text-red-300 font-medium" : "text-muted-foreground"}`}>
                        {r.outstanding > 0 ? r.daysOverdue : "-"}
                      </TableCell>
                      <TableCell>
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${chip.cls}`}>{t(chip.label)}</span>
                      </TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground/70">{t("Bills 90+ days overdue are highlighted red — escalate collection before they turn into bad debts.")}</p>
    </div>
  );
}
