/* eslint-disable react-hooks/set-state-in-effect -- data loads asynchronously on mount and on project switch; setFailed only fires from the async catch continuation */
"use client";

import { useCallback, useEffect, useState } from "react";
import { api, compactMoney, fmtDate, money } from "@/lib/client";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/app/shell";
import { ArrowDownLeft, Info, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { isManagerOf, type SectionProps } from "./workbench";

type ReceivableRow = {
  id: string;
  invoiceNo: string;
  client: string;
  invoiceDate: string;
  retention: number;
  status: string;
};

type Receivables = { invoices: ReceivableRow[]; totalOutstanding: number };

type PettyEntry = {
  id: string;
  date: string;
  category: string;
  amount: number;
  description: string;
  type: string; // EXPENSE | REFILL
  project: { name: string };
};

/** SECTION: Advances, EMD & Deposits. Single view: retention held on invoices + cash advances issued to the site wallet. */
export function AdvancesEmdSection({ session, projectId }: SectionProps) {
  const t = useT();
  const [rec, setRec] = useState<Receivables | null>(null);
  const [refills, setRefills] = useState<PettyEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const [r, petty] = await Promise.all([
        api<Receivables>(`/api/finance/receivables?projectId=${projectId}`),
        api<{ entries: PettyEntry[]; balance: number }>(`/api/petty-cash?projectId=${projectId}`),
      ]);
      setRec(r);
      setRefills(petty.entries.filter((e) => e.type === "REFILL"));
    } catch {
      setFailed(true);
      toast.error(t("Could not load advances data"));
    }
  }, [projectId, t]);

  useEffect(() => {
    load();
  }, [load]);

  if (isManagerOf(session)) {
    return (
      <p className="text-sm text-muted-foreground bg-card rounded-xl border border-border px-4 py-6 text-center">
        {t("The finance module is not part of the manager permission set.")}
      </p>
    );
  }

  if (failed && !rec) {
    return (
      <div className="bg-card rounded-xl border border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {t("Advances data could not be loaded. Try refreshing the page.")}
      </div>
    );
  }
  if (!rec || !refills) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const retentionRows = rec.invoices.filter((i) => i.retention > 0);
  const totalRetention = retentionRows.reduce((a, r) => a + r.retention, 0);
  const refillTotal = refills.reduce((a, e) => a + e.amount, 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Retention held")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{compactMoney(totalRetention)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">{t("Deducted on client invoices")}</p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Site advances issued")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{compactMoney(refillTotal)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">{t("Approved wallet refills for this site")}</p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Invoices with retention")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{retentionRows.length}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">{rec.invoices.length} {rec.invoices.length === 1 ? t("invoice on record") : t("invoices on record")}</p>
        </div>
      </div>

      <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 flex items-start gap-2.5 text-sm text-blue-800 dark:text-blue-200">
        <Info className="h-4 w-4 mt-0.5 shrink-0" />
        <p>
          <span className="font-semibold">{t("Mobilization advances, EMD & security deposits follow each contract's terms")}</span> {t("and are not separate ledger accounts here. What the system tracks today is shown below: retention money deducted on client invoices, and cash advances issued to the site wallet (petty-cash refills).")}
        </p>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("Retention money held")}
            <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">{retentionRows.length}</span>
          </p>
        </div>
        {retentionRows.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            {t("No retention deducted on client invoices yet for this project.")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="text-left font-medium px-4 py-2.5">{t("Invoice")}</th>
                  <th className="text-left font-medium px-4 py-2.5 hidden sm:table-cell">{t("Client")}</th>
                  <th className="text-left font-medium px-4 py-2.5 hidden md:table-cell">{t("Invoice date")}</th>
                  <th className="text-right font-medium px-4 py-2.5">{t("Retention held")}</th>
                  <th className="text-left font-medium px-4 py-2.5">{t("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {retentionRows.map((r) => (
                  <tr key={r.id} className="hover:bg-muted">
                    <td className="px-4 py-2.5 font-medium text-foreground">{r.invoiceNo}</td>
                    <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell">{r.client}</td>
                    <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell">{fmtDate(r.invoiceDate)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{money(r.retention)}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-muted/50 border-t border-border font-semibold">
                  <td colSpan={3} className="px-4 py-2.5 text-right text-muted-foreground">{t("Total retention")}</td>
                  <td className="px-4 py-2.5 text-right">{money(totalRetention)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            {t("Site advances issued — wallet refills")}
            <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">{refills.length}</span>
          </p>
        </div>
        <div className="max-h-96 overflow-y-auto scroll-slim divide-y divide-border/60">
          {refills.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              {t("No wallet refills recorded yet. Approved refill requests appear here as advances issued.")}
            </p>
          ) : (
            refills.map((e) => (
              <div key={e.id} className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-muted">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="h-8 w-8 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <ArrowDownLeft className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{e.description || e.category}</p>
                    <p className="text-xs text-muted-foreground">
                      {t("Issued")} {fmtDate(e.date)}
                    </p>
                  </div>
                </div>
                <p className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 shrink-0">+{money(e.amount)}</p>
              </div>
            ))
          )}
        </div>
        <p className="px-4 py-2.5 border-t border-border/60 text-xs text-muted-foreground/70 flex items-start gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          {t("Wallet refills are the cash advanced to sites; they are approved through the approval engine before issue.")}
        </p>
      </div>
    </div>
  );
}
