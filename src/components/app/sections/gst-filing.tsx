"use client";

import { useEffect, useState } from "react";
import { api, compactMoney, fmtDate, money } from "@/lib/client";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarDays, FileSpreadsheet, Info } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { isManagerOf, type SectionProps } from "./workbench";

type GstSummary = {
  outputTax: number;
  inputTax: number;
  netPayable: number;
  recentItems: { invoiceNo: string; projectName: string | null; baseAmount: number; gstAmount: number }[];
};

type TaxSummary = {
  taxType: "GST" | "NON_GST";
  gst?: GstSummary;
  calendar: { label: string; dueDate: string; category: string }[];
};

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function daysUntil(dueDate: string): number {
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - startOfToday().getTime()) / 86400000);
}

function DaysLeftBadge({ daysLeft, t }: { daysLeft: number; t: (en: string) => string }) {
  if (daysLeft < 0) {
    return <Badge className="bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 hover:bg-red-500/15">{t("Overdue")}</Badge>;
  }
  if (daysLeft < 7) {
    return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/15">{daysLeft === 0 ? t("Due today") : daysLeft === 1 ? t("Tomorrow") : `${daysLeft} ${t("days left")}`}</Badge>;
  }
  return <Badge variant="outline" className="bg-muted/50 text-muted-foreground border border-border">{daysLeft} {t("days left")}</Badge>;
}

/** SECTION: GST Filing (GST-registered firms only). Single view: return summary cards + filing checklist. */
export function GstFilingSection({ session }: SectionProps) {
  const t = useT();
  const [summary, setSummary] = useState<TaxSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<TaxSummary>("/api/tax/summary")
      .then(setSummary)
      .catch(() => {
        setFailed(true);
        toast.error(t("Could not load the tax summary"));
      });
  }, []);

  if (isManagerOf(session)) {
    return (
      <p className="text-sm text-muted-foreground bg-card rounded-xl border border-border px-4 py-6 text-center">
        {t("The tax module is not part of the manager permission set.")}
      </p>
    );
  }
  if (summary && summary.taxType !== "GST") {
    return (
      <p className="text-sm text-muted-foreground bg-card rounded-xl border border-border px-4 py-6 text-center">
        {t("Return filing applies to firms registered under GST. This firm keeps gross books, so only TDS, advance tax and ITR dates apply.")}
      </p>
    );
  }

  if (failed && !summary) {
    return (
      <div className="bg-card rounded-xl border border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {t("The tax summary could not be loaded. Try refreshing the page.")}
      </div>
    );
  }
  if (!summary || !summary.gst) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const gst = summary.gst;
  const recentBase = gst.recentItems.reduce((a, i) => a + i.baseAmount, 0);
  const recentTax = gst.recentItems.reduce((a, i) => a + i.gstAmount, 0);
  const recentOutward = recentBase + recentTax;
  const filingDue = summary.calendar.filter((c) => c.category === "GST");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Output tax (on client invoices)")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{compactMoney(gst.outputTax)}</p>
        </div>
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Input tax credit (vendor invoices)")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{compactMoney(gst.inputTax)}</p>
        </div>
        <div className={`rounded-xl border px-4 py-3 shadow-sm ${gst.netPayable > 0 ? "bg-amber-500/10 border-amber-500/30" : "bg-card border-border"}`}>
          <p className="text-xs text-muted-foreground">{t("Net payable (output − input)")}</p>
          <p className={`mt-1 text-xl font-bold tabular-nums ${gst.netPayable > 0 ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"}`}>{compactMoney(gst.netPayable)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 uppercase tracking-wide">GSTR-1</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{compactMoney(recentOutward)}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {t("Outward supplies")}: {gst.recentItems.length} {t("most recent client invoices")} ({t("taxable")} {compactMoney(recentBase)} + {t("tax")} {compactMoney(recentTax)}). {t("Due the 11th monthly.")}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 uppercase tracking-wide">GSTR-3B</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{compactMoney(gst.netPayable)}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{t("Monthly summary: output tax minus input tax credit. Due the 20th monthly.")}</p>
        </div>
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 uppercase tracking-wide">GSTR-9</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{compactMoney(gst.netPayable)}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {t("Annual return across all recorded invoices")}: {t("output")} {compactMoney(gst.outputTax)} &middot; {t("input")} {compactMoney(gst.inputTax)}.
          </p>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
            {t("Filing checklist — next 90 days")}
          </p>
        </div>
        {filingDue.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t("No return due dates in the next 90 days.")}</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {filingDue.map((item) => {
              const daysLeft = daysUntil(item.dueDate);
              return (
                <li key={`${item.label}-${item.dueDate}`} className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-muted">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{t("Return filing")} &middot; {fmtDate(item.dueDate)}</p>
                    </div>
                  </div>
                  <DaysLeftBadge daysLeft={daysLeft} t={t} />
                </li>
              );
            })}
          </ul>
        )}
        <p className="px-4 py-2.5 border-t border-border/60 text-xs text-muted-foreground/70 flex items-start gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          {t("GSTR-1 (11th) and GSTR-3B (20th) recur monthly; the annual GSTR-9 is reconciled before filing.")}
        </p>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("Recent client invoices (outward supplies)")}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th className="text-left font-medium px-4 py-2.5">{t("Invoice")}</th>
                <th className="text-left font-medium px-4 py-2.5 hidden sm:table-cell">{t("Project")}</th>
                <th className="text-right font-medium px-4 py-2.5">{t("Taxable value")}</th>
                <th className="text-right font-medium px-4 py-2.5">{t("Tax")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {gst.recentItems.length === 0 && (
                <tr><td colSpan={4} className="text-center px-4 py-8 text-muted-foreground">{t("No client invoices recorded yet.")}</td></tr>
              )}
              {gst.recentItems.map((i) => (
                <tr key={i.invoiceNo} className="hover:bg-muted">
                  <td className="px-4 py-2.5 font-medium text-foreground">{i.invoiceNo}</td>
                  <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell">{i.projectName ?? t("Firm level")}</td>
                  <td className="px-4 py-2.5 text-right">{money(i.baseAmount)}</td>
                  <td className="px-4 py-2.5 text-right">{money(i.gstAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 flex items-start gap-2.5 text-sm text-blue-800 dark:text-blue-200">
        <Info className="h-4 w-4 mt-0.5 shrink-0" />
        <p>Filing data pack for the CA: use <span className="font-semibold">{t("Reports → Export Center")}</span> {t("to download the cost sheet, vendor spend and receivables CSVs for the filing period.")}</p>
      </div>
    </div>
  );
}
