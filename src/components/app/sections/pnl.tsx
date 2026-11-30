"use client";

import { useEffect, useState } from "react";
import { api, compactMoney, money } from "@/lib/client";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/app/shell";
import { Building2, CalendarRange, Scale } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { isManagerOf, type SectionProps } from "./workbench";

type PnlRow = {
  projectId: string;
  name: string;
  code: string;
  contractValue: number;
  status: string;
  revenue: number;
  revenueMode: string;
  expenses: number;
  gstCollected: number | null;
  profit: number;
  costBreakdown: Record<string, number>;
};

type PnlResponse = {
  taxType: "GST" | "NON_GST";
  projects: PnlRow[];
  totals: { revenue: number; expenses: number; profit: number; gstCollected: number };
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

function marginLabel(revenue: number, profit: number): string {
  if (revenue <= 0) return "-";
  return `${((profit / revenue) * 100).toFixed(1)}%`;
}

function Card({ label, value, hint, tone = "neutral" }: { label: string; value: string; hint?: string; tone?: "neutral" | "positive" | "negative" }) {
  const toneCls = tone === "positive" ? "bg-emerald-500/10 border-emerald-500/30" : tone === "negative" ? "bg-red-500/10 border-red-500/30" : "bg-card border-border";
  const valueCls = tone === "positive" ? "text-emerald-700 dark:text-emerald-300" : tone === "negative" ? "text-red-700 dark:text-red-300" : "text-foreground";
  return (
    <div className={`rounded-lg border px-4 py-3 ${toneCls}`}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-xl font-bold tabular-nums ${valueCls}`}>{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground/70">{hint}</p>}
    </div>
  );
}

/** SECTION: Project P&L. Report-like single view: scope card on the left, revenue vs expense report on the right. */
export function PnlSection({ session, projectId, taxType }: SectionProps) {
  const t = useT();
  const [pnl, setPnl] = useState<PnlResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<PnlResponse>(`/api/finance/pnl?projectId=${projectId}`)
      .then(setPnl)
      .catch(() => {
        setFailed(true);
        toast.error(t("Could not load the profit & loss report"));
      });
  }, [projectId]);

  if (isManagerOf(session)) {
    return (
      <p className="text-sm text-muted-foreground bg-card rounded-xl border border-border px-4 py-6 text-center">
        {t("The finance module is not part of the manager permission set.")}
      </p>
    );
  }

  if (failed && !pnl) {
    return (
      <div className="bg-card rounded-xl border border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {t("The P&L could not be loaded. Try refreshing the page.")}
      </div>
    );
  }
  if (!pnl) {
    return (
      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const row: PnlRow | null = pnl.projects[0] ?? null;
  const breakdown = row
    ? Object.entries(row.costBreakdown)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
    : [];
  const isGst = taxType === "GST";

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)] items-start">
      {/* Left: compact scope / period info (report section - no entry form) */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden lg:sticky lg:top-20">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
            {t("Scope & basis")}
          </p>
        </div>
        <div className="p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-lg bg-blue-950 text-white flex items-center justify-center shrink-0">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-foreground truncate">{row ? row.name : t("No figures yet")}</p>
              <p className="text-xs text-muted-foreground">{row ? row.code : t("Record daybook entries and raise client invoices to build the P&L")}</p>
            </div>
          </div>
          {row && <div className="pt-1"><StatusBadge status={row.status} /></div>}

          <dl className="text-sm divide-y divide-border/60 border-t border-border/60">
            {row && (
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">{t("Contract value")}</dt>
                <dd className="font-medium tabular-nums text-foreground">{money(row.contractValue)}</dd>
              </div>
            )}
            <div className="py-2.5 flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">{t("Revenue basis")}</dt>
              <dd className="font-medium text-foreground text-right">
                {isGst ? t("Billed value, excluding tax") : t("Gross receipts from clients")}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">{t("Period")}</dt>
              <dd className="font-medium text-foreground">{t("All recorded entries to date")}</dd>
            </div>
            {isGst && (
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">{t("Tax collected")}</dt>
                <dd className="font-medium tabular-nums text-foreground">{money(row?.gstCollected ?? pnl.totals.gstCollected)}</dd>
              </div>
            )}
          </dl>

          <p className="text-[11px] text-muted-foreground/70 flex items-start gap-1.5">
            <CalendarRange className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            {t("Figures roll up live from daybook entries and client invoices for this project. No close-of-period adjustments are applied here.")}
          </p>
        </div>
      </div>

      {/* Right: the P&L report itself */}
      <div className="space-y-5 min-w-0">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <Card
            label={isGst ? t("Revenue (billed, ex-tax)") : t("Revenue (gross, received)")}
            value={compactMoney(row?.revenue ?? 0)}
          />
          <Card label={t("Total expenses")} value={compactMoney(row?.expenses ?? 0)} />
          <Card
            label={(row?.profit ?? 0) >= 0 ? t("Net profit") : t("Net loss")}
            value={compactMoney(row?.profit ?? 0)}
            tone={(row?.profit ?? 0) >= 0 ? "positive" : "negative"}
            hint={`${t("Margin")} ${marginLabel(row?.revenue ?? 0, row?.profit ?? 0)}`}
          />
        </div>

        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
            <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
              {t("Expense breakdown by head")}
            </p>
          </div>
          {!row || breakdown.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              {t("No expenses recorded for this project yet. Daybook outflows appear here grouped by head.")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm tabular-nums">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="text-left font-medium px-4 py-2.5">{t("Head")}</th>
                    <th className="text-right font-medium px-4 py-2.5">{t("Amount")}</th>
                    <th className="text-right font-medium px-4 py-2.5 hidden sm:table-cell">{t("Share of expenses")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {breakdown.map(([cat, amount]) => {
                    const share = row.expenses > 0 ? (amount / row.expenses) * 100 : 0;
                    return (
                      <tr key={cat} className="hover:bg-muted">
                        <td className="px-4 py-2.5 font-medium text-foreground">{t(CAT_LABELS[cat] ?? cat)}</td>
                        <td className="px-4 py-2.5 text-right">{money(amount)}</td>
                        <td className="px-4 py-2.5 text-right hidden sm:table-cell">
                          <span className="inline-flex items-center gap-2 justify-end">
                            <span className="h-1.5 rounded-full bg-blue-800/70" style={{ width: `${Math.max(4, Math.min(120, share))}px` }} />
                            <span className="w-12 text-right">{share.toFixed(1)}%</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-muted/50 border-t border-border font-semibold">
                    <td className="px-4 py-2.5 text-muted-foreground">{t("Total expenses")}</td>
                    <td className="px-4 py-2.5 text-right">{money(row.expenses)}</td>
                    <td className="px-4 py-2.5 text-right hidden sm:table-cell">100%</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        <p className="text-xs text-muted-foreground/70 flex items-start gap-1.5">
          <Scale className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          {isGst
            ? t("Revenue counts billed values excluding tax; tax collected on client invoices is tracked separately for filing.")
            : t("Gross accounting: revenue counts every rupee received from the client; expenses are the daybook outflows for this project.")}
        </p>
      </div>
    </div>
  );
}
