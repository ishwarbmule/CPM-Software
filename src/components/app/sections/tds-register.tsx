"use client";

import { useEffect, useState } from "react";
import { api, compactMoney, fmtDate, money } from "@/lib/client";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/app/shell";
import { Info } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { isManagerOf, type SectionProps } from "./workbench";

type TdsReceivableItem = {
  invoiceNo: string;
  projectName: string | null;
  tdsAmount: number;
  invoiceDate: string;
  status: string;
};

type TdsPayableItem = {
  month: string;
  subcontractorName: string | null;
  tdsAmount: number;
  netPayable: number;
  status: string;
};

type TaxSummary = {
  taxType: "GST" | "NON_GST";
  tdsReceivable: { total: number; items: TdsReceivableItem[] };
  tdsPayable: { total: number; items: TdsPayableItem[] };
};

function formatBillMonth(month: string): string {
  if (/^\d{4}-\d{2}$/.test(month)) {
    const [y, m] = month.split("-");
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  }
  return month;
}

/** SECTION: TDS Register (both firm types). Single view: TDS deducted by clients on our bills and by us on subcontractor bills. */
export function TdsRegisterSection({ session, projectId }: SectionProps) {
  const t = useT();
  const [summary, setSummary] = useState<TaxSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<TaxSummary>(`/api/tax/summary?projectId=${projectId}`)
      .then(setSummary)
      .catch(() => {
        setFailed(true);
        toast.error(t("Could not load the TDS register"));
      });
  }, [projectId]);

  if (isManagerOf(session)) {
    return (
      <p className="text-sm text-muted-foreground bg-card rounded-xl border border-border px-4 py-6 text-center">
        {t("The tax module is not part of the manager permission set.")}
      </p>
    );
  }

  if (failed && !summary) {
    return (
      <div className="bg-card rounded-xl border border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {t("The TDS register could not be loaded. Try refreshing the page.")}
      </div>
    );
  }
  if (!summary) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const net = summary.tdsReceivable.total - summary.tdsPayable.total;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("TDS receivable (deducted by clients on our bills)")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{compactMoney(summary.tdsReceivable.total)}</p>
        </div>
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("TDS payable (deducted by us on subcontractor bills)")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{compactMoney(summary.tdsPayable.total)}</p>
        </div>
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Net TDS position (receivable − payable)")}</p>
          <p className={`mt-1 text-xl font-bold tabular-nums ${net >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}`}>{compactMoney(net)}</p>
        </div>
      </div>

      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5 text-sm text-amber-800 dark:text-amber-200">
        <Info className="h-4 w-4 mt-0.5 shrink-0" />
        <p>{t("Deposit TDS by the 7th of the next month (Challan ITNS-281). Certificates received from clients should be filed in the Document Vault for reconciliation at year-end.")}</p>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("TDS receivable — deducted by clients on our bills")}
            <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">{summary.tdsReceivable.items.length}</span>
          </p>
        </div>
        <div className="overflow-x-auto max-h-96 overflow-y-auto scroll-slim">
          <table className="w-full text-sm tabular-nums">
            <thead className="bg-muted/50 text-muted-foreground sticky top-0">
              <tr>
                <th className="text-left font-medium px-4 py-2.5">{t("Invoice")}</th>
                <th className="text-left font-medium px-4 py-2.5 hidden sm:table-cell">{t("Project")}</th>
                <th className="text-right font-medium px-4 py-2.5">{t("TDS amount")}</th>
                <th className="text-left font-medium px-4 py-2.5">{t("Date")}</th>
                <th className="text-left font-medium px-4 py-2.5">{t("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {summary.tdsReceivable.items.length === 0 && (
                <tr><td colSpan={5} className="text-center px-4 py-8 text-muted-foreground">{t("No client invoices with TDS deduction yet for this project.")}</td></tr>
              )}
              {summary.tdsReceivable.items.map((i) => (
                <tr key={i.invoiceNo} className="hover:bg-muted">
                  <td className="px-4 py-2.5 font-medium text-foreground">{i.invoiceNo}</td>
                  <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell">{i.projectName ?? t("Firm level")}</td>
                  <td className="px-4 py-2.5 text-right font-medium">{money(i.tdsAmount)}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{fmtDate(i.invoiceDate)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={i.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("TDS payable — deducted by us on subcontractor bills")}
            <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">{summary.tdsPayable.items.length}</span>
          </p>
        </div>
        <div className="overflow-x-auto max-h-96 overflow-y-auto scroll-slim">
          <table className="w-full text-sm tabular-nums">
            <thead className="bg-muted/50 text-muted-foreground sticky top-0">
              <tr>
                <th className="text-left font-medium px-4 py-2.5">{t("Month")}</th>
                <th className="text-left font-medium px-4 py-2.5">{t("Subcontractor")}</th>
                <th className="text-right font-medium px-4 py-2.5">{t("TDS amount")}</th>
                <th className="text-right font-medium px-4 py-2.5">{t("Net payable")}</th>
                <th className="text-left font-medium px-4 py-2.5">{t("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {summary.tdsPayable.items.length === 0 && (
                <tr><td colSpan={5} className="text-center px-4 py-8 text-muted-foreground">{t("No approved subcontractor bills with TDS yet for this project.")}</td></tr>
              )}
              {summary.tdsPayable.items.map((b, idx) => (
                <tr key={`${b.month}-${b.subcontractorName ?? "na"}-${idx}`} className="hover:bg-muted">
                  <td className="px-4 py-2.5 text-foreground">{formatBillMonth(b.month)}</td>
                  <td className="px-4 py-2.5 text-foreground">{b.subcontractorName ?? "-"}</td>
                  <td className="px-4 py-2.5 text-right font-medium">{money(b.tdsAmount)}</td>
                  <td className="px-4 py-2.5 text-right">{money(b.netPayable)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
