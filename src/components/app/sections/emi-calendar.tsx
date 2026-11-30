"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, compactMoney, fmtDate, money } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarClock, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { type SectionProps } from "./workbench";

type LoanEmiRow = {
  id: string;
  emiNumber: number;
  dueDate: string;
  amount: number;
  principalPart: number;
  interestPart: number;
  isPaid: boolean;
  paidDate: string | null;
};

type LoanRow = {
  id: string;
  name: string;
  loanType: string;
  bankName: string;
  status: string;
  tenureMonths: number;
  emis: LoanEmiRow[];
};

type LoansResponse = {
  loans: LoanRow[];
  totals: { sanctioned: number; outstanding: number; monthlyEmi: number };
};

type EmiRow = LoanEmiRow & { loanId: string; loanName: string };

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

function isOverdue(dueDate: string): boolean {
  return new Date(dueDate).getTime() < startOfToday().getTime();
}

function monthKey(dueDate: string): string {
  const d = new Date(dueDate);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthHeading(dueDate: string): string {
  return new Date(dueDate).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

/** SECTION: EMI calendar (firm level, single view). Stat cards + unpaid EMIs grouped by month. */
export function EmiCalendarSection({ session }: SectionProps) {
  const t = useT();
  const [data, setData] = useState<LoansResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const role = session.user?.role ?? "";
  const canPay = role === "CEO" || role === "FINANCE";

  const load = useCallback(async () => {
    try {
      const d = await api<LoansResponse>("/api/loans");
      setData(d);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof ApiCallError ? e.message : t("Could not load loans"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function payEmi(e: EmiRow) {
    setBusyId(e.id);
    try {
      await api(`/api/loans/${e.loanId}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "PAY_EMI", emiId: e.id }),
      });
      toast.success(`${t("EMI payment recorded for")} ${e.loanName}`);
      load();
    } catch (err) {
      toast.error(err instanceof ApiCallError ? err.message : t("Could not record the EMI payment"));
    } finally {
      setBusyId(null);
    }
  }

  if (loadError && !data) {
    return (
      <div className="bg-card rounded-xl border border-border p-10 text-center max-w-lg mx-auto">
        <Wallet className="h-9 w-9 text-muted-foreground/50 mx-auto mb-3" />
        <p className="text-sm font-medium text-foreground">{t("EMI calendar is restricted")}</p>
        <p className="text-sm text-muted-foreground mt-1">{loadError}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  const unpaid: EmiRow[] = data.loans
    .flatMap((l) => l.emis.filter((e) => !e.isPaid).map((e) => ({ ...e, loanId: l.id, loanName: l.name })))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const nextDue = unpaid.find((e) => !isOverdue(e.dueDate)) ?? unpaid[0] ?? null;
  const now = new Date();
  const dueThisMonth = unpaid
    .filter((e) => monthKey(e.dueDate) === monthKey(now.toISOString()))
    .reduce((a, e) => a + e.amount, 0);
  const overdue = unpaid.filter((e) => isOverdue(e.dueDate));

  const groups: Array<{ key: string; heading: string; rows: EmiRow[] }> = [];
  for (const e of unpaid) {
    const k = monthKey(e.dueDate);
    const g = groups.find((x) => x.key === k);
    if (g) g.rows.push(e);
    else groups.push({ key: k, heading: monthHeading(e.dueDate), rows: [e] });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border border-border px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Next EMI due")}</p>
          {nextDue ? (
            <>
              <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{fmtDate(nextDue.dueDate)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {nextDue.loanName} &middot; {money(nextDue.amount)}
              </p>
            </>
          ) : (
            <p className="mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-300">{t("All clear")}</p>
          )}
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Amount due this month")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{compactMoney(dueThisMonth)}</p>
        </div>
        <div
          className={`rounded-xl border px-4 py-3 ${
            overdue.length > 0 ? "bg-red-500/10 border-red-500/30" : "bg-card border-border"
          }`}
        >
          <p className="text-xs text-muted-foreground">{t("Overdue EMIs")}</p>
          <p
            className={`mt-1 text-xl font-bold tabular-nums ${
              overdue.length > 0 ? "text-red-700 dark:text-red-300" : "text-foreground"
            }`}
          >
            {overdue.length}
          </p>
          {overdue.length > 0 && (
            <p className="text-[11px] text-red-600 dark:text-red-400 mt-0.5">{t("Pay these first to avoid penal interest")}</p>
          )}
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("Unpaid EMIs by month")}
            <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">
              {unpaid.length}
            </span>
          </p>
        </div>
        <div className="max-h-[calc(100dvh-330px)] overflow-y-auto scroll-slim">
          {unpaid.length === 0 ? (
            <div className="p-10 text-center">
              <Wallet className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">{t("No unpaid EMIs. Every installment on record is settled.")}</p>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {groups.map((g) => (
                <section key={g.key} aria-label={g.heading} className="px-4 py-3">
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                    {g.heading}
                  </h3>
                  <div className="rounded-lg border border-border overflow-x-auto">
                    <table className="w-full text-sm tabular-nums">
                      <thead className="bg-muted/50 text-muted-foreground">
                        <tr>
                          <th className="text-left font-medium px-3 py-2">{t("Due date")}</th>
                          <th className="text-left font-medium px-3 py-2">{t("Loan")}</th>
                          <th className="text-right font-medium px-3 py-2">{t("EMI amount")}</th>
                          <th className="text-right font-medium px-3 py-2 hidden sm:table-cell">{t("Principal")}</th>
                          <th className="text-right font-medium px-3 py-2 hidden sm:table-cell">{t("Interest")}</th>
                          {canPay && <th className="text-right font-medium px-3 py-2">{t("Action")}</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {g.rows.map((e) => {
                          const overdueRow = isOverdue(e.dueDate);
                          return (
                            <tr
                              key={e.id}
                              className={overdueRow ? "bg-red-500/10 hover:bg-red-500/15/60" : "hover:bg-muted"}
                            >
                              <td className="px-3 py-2.5">
                                <span className="inline-flex items-center gap-2">
                                  <CalendarClock className={`h-3.5 w-3.5 ${overdueRow ? "text-red-500" : "text-muted-foreground/70"}`} />
                                  <span className={overdueRow ? "font-medium text-red-700 dark:text-red-300" : "text-foreground"}>
                                    {fmtDate(e.dueDate)}
                                  </span>
                                  {overdueRow && (
                                    <Badge className="bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 hover:bg-red-500/15">
                                      {t("Overdue")}
                                    </Badge>
                                  )}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 font-medium text-foreground">{e.loanName}</td>
                              <td className="px-3 py-2.5 text-right font-semibold">{money(e.amount)}</td>
                              <td className="px-3 py-2.5 text-right text-muted-foreground hidden sm:table-cell">
                                {money(e.principalPart)}
                              </td>
                              <td className="px-3 py-2.5 text-right text-muted-foreground hidden sm:table-cell">
                                {money(e.interestPart)}
                              </td>
                              {canPay && (
                                <td className="px-3 py-2.5 text-right">
                                  <Button
                                    size="sm"
                                    className="h-8 bg-emerald-600 hover:bg-emerald-700"
                                    disabled={busyId === e.id}
                                    onClick={() => payEmi(e)}
                                  >
                                    {busyId === e.id ? t("Paying...") : t("Pay EMI")}
                                  </Button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      {role === "AUDITOR" && unpaid.length > 0 && (
        <p className="text-xs text-muted-foreground/70">{t("Auditor view: EMI payments are recorded by the CEO or Finance.")}</p>
      )}
    </div>
  );
}
