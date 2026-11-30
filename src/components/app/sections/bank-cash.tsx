/* eslint-disable react-hooks/set-state-in-effect -- data loads asynchronously on mount and on project switch; setFailed only fires from the async catch continuation */
"use client";

import { useCallback, useEffect, useState } from "react";
import { api, compactMoney, fmtDate, money } from "@/lib/client";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowDownLeft, ArrowUpRight, Landmark } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { isManagerOf, type SectionProps } from "./workbench";

type BankAccount = {
  id: string;
  bankName: string;
  accountNumber: string;
  ifsc: string;
  accountType: string; // CURRENT | SAVINGS | OVERDRAFT | CASH_CREDIT
  openingBalance: number;
  currentBalance: number;
};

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

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  CURRENT: "Current",
  SAVINGS: "Savings",
  OVERDRAFT: "Overdraft",
  CASH_CREDIT: "Cash Credit",
};

function maskAccount(accountNumber: string): string {
  return accountNumber.length > 4 ? `****${accountNumber.slice(-4)}` : accountNumber;
}

/** SECTION: Bank & Cash. Single view: firm-level account balance cards + this project's recent cash movements. */
export function BankCashSection({ session, projectId }: SectionProps) {
  const t = useT();
  const [accounts, setAccounts] = useState<BankAccount[] | null>(null);
  const [cash, setCash] = useState<LedgerRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const [b, l] = await Promise.all([
        api<{ bankAccounts: BankAccount[]; totalBalance: number }>("/api/bank-accounts"),
        api<{ entries: LedgerRow[] }>(`/api/ledger?projectId=${projectId}`),
      ]);
      setAccounts(b.bankAccounts);
      setCash(l.entries.slice(0, 12));
    } catch {
      setFailed(true);
      toast.error(t("Could not load bank & cash data"));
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

  if (failed && !accounts) {
    return (
      <div className="bg-card rounded-xl border border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {t("Bank data could not be loaded. Try refreshing the page.")}
      </div>
    );
  }
  if (!accounts || !cash) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const totalBalance = accounts.reduce((a, b) => a + b.currentBalance, 0);
  const odAccounts = accounts.filter((a) => a.accountType === "OVERDRAFT" || a.accountType === "CASH_CREDIT");
  const odBalance = odAccounts.reduce((a, b) => a + b.currentBalance, 0);
  const inflow = cash.filter((c) => c.type === "INFLOW").reduce((a, c) => a + c.amount, 0);
  const outflow = cash.filter((c) => c.type === "OUTFLOW").reduce((a, c) => a + c.amount, 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Total bank balance")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{compactMoney(totalBalance)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">{t("Firm-wide,")} {accounts.length} {accounts.length === 1 ? t("account") : t("accounts")}</p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("OD / CC accounts")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{odAccounts.length}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">
            {odAccounts.length > 0 ? `${t("Balance carried:")} ${compactMoney(odBalance)}` : t("No overdraft or cash-credit lines")}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Project inflows (recent)")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{compactMoney(inflow)}</p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Project outflows (recent)")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-red-700 dark:text-red-300">{compactMoney(outflow)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {accounts.length === 0 ? (
          <p className="col-span-full text-sm text-muted-foreground bg-card rounded-xl border border-dashed border-border px-4 py-8 text-center">
            {t("No bank accounts registered yet. Accounts are added under Bank Accounts in the admin zone.")}
          </p>
        ) : (
          accounts.map((a) => {
            const isOd = a.accountType === "OVERDRAFT" || a.accountType === "CASH_CREDIT";
            return (
              <div
                key={a.id}
                className={`rounded-xl border p-4 ${isOd ? "border-amber-500/30 bg-amber-500/10" : "border-border bg-card"} shadow-sm`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${isOd ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-blue-950 text-white"}`}>
                      <Landmark className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">{a.bankName}</p>
                      <p className="text-xs text-muted-foreground">{t(ACCOUNT_TYPE_LABELS[a.accountType] ?? a.accountType)} &middot; {maskAccount(a.accountNumber)}</p>
                    </div>
                  </div>
                </div>
                <p className={`mt-3 text-lg font-bold tabular-nums ${a.currentBalance < 0 ? "text-red-700 dark:text-red-300" : "text-foreground"}`}>
                  {money(a.currentBalance)}
                </p>
                <p className="text-[11px] text-muted-foreground/70">{t("Current balance")} &middot; IFSC {a.ifsc}</p>
              </div>
            );
          })
        )}
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("Recent cash movements — this project")}
            <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">{cash.length}</span>
          </p>
        </div>
        <div className="max-h-96 overflow-y-auto scroll-slim divide-y divide-border/60">
          {cash.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("No ledger entries recorded yet for this project.")}</p>
          ) : (
            cash.map((e) => (
              <div key={e.id} className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-muted">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                      e.type === "INFLOW" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {e.type === "INFLOW" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{e.accountHead}</p>
                    <p className="text-xs text-muted-foreground">
                      {fmtDate(e.date)}
                      {e.voucherNo ? <>&nbsp;&middot;&nbsp;{e.voucherNo}</> : null}
                    </p>
                  </div>
                </div>
                <p className={`text-sm font-semibold tabular-nums shrink-0 ${e.type === "INFLOW" ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}>
                  {e.type === "INFLOW" ? "+" : "-"}
                  {money(e.amount)}
                </p>
              </div>
            ))
          )}
        </div>
        <p className="px-4 py-2.5 border-t border-border/60 text-xs text-muted-foreground/70">
          {t("Accounts are firm-level; the movement list above is scoped to this project only.")}
        </p>
      </div>
    </div>
  );
}
