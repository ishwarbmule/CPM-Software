"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, compactMoney, money } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Landmark, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

type BankAccountRow = {
  id: string;
  bankName: string;
  accountNumber: string;
  ifsc: string;
  accountType: string;
  openingBalance: number;
  currentBalance: number;
  createdAt: string;
};

type AccountsResponse = { bankAccounts: BankAccountRow[]; totalBalance: number };

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  CURRENT: "Current",
  SAVINGS: "Savings",
  OVERDRAFT: "Overdraft",
  CASH_CREDIT: "Cash Credit",
};

function maskAccountNumber(no: string): string {
  if (no.length > 8) return `${no.slice(0, 4)} \u2022\u2022\u2022\u2022 ${no.slice(-4)}`;
  if (no.length > 4) return `\u2022\u2022\u2022\u2022${no.slice(-4)}`;
  return no;
}

/** SECTION: Bank accounts (firm level). Left = add account, right = account register + totals. */
export function BankAccountsSection({ session }: SectionProps) {
  const t = useT();
  const [data, setData] = useState<AccountsResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Add-account form
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [accountType, setAccountType] = useState("CURRENT");
  const [openingBalance, setOpeningBalance] = useState("0");

  const canAdd = ["CEO", "FINANCE"].includes(session.user?.role ?? "");

  const load = useCallback(async () => {
    try {
      const d = await api<AccountsResponse>("/api/bank-accounts");
      setData(d);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof ApiCallError ? e.message : t("Could not load bank accounts"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    setBusy(true);
    try {
      await api("/api/bank-accounts", {
        method: "POST",
        body: JSON.stringify({
          bankName: bankName.trim(),
          accountNumber: accountNumber.trim(),
          ifsc: ifsc.trim().toUpperCase(),
          accountType,
          openingBalance: Number(openingBalance || 0),
        }),
      });
      toast.success(t("Bank account added"));
      setBankName("");
      setAccountNumber("");
      setIfsc("");
      setAccountType("CURRENT");
      setOpeningBalance("0");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the account"));
    } finally {
      setBusy(false);
    }
  }

  if (loadError && !data) {
    return (
      <div className="bg-card rounded-xl border border-border p-10 text-center max-w-lg mx-auto">
        <Landmark className="h-9 w-9 text-muted-foreground/50 mx-auto mb-3" />
        <p className="text-sm font-medium text-foreground">{t("Banking is restricted")}</p>
        <p className="text-sm text-muted-foreground mt-1">{loadError}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const accounts = data.bankAccounts;
  const odUtilised = accounts.reduce((a, acc) => a + Math.min(0, acc.currentBalance), 0);
  const hasOverdraft = odUtilised < 0;
  const formValid =
    bankName.trim().length >= 2 && accountNumber.trim().length >= 4 && ifsc.trim().length >= 6;

  return (
    <Workbench
      formTitle={t("Add bank account")}
      historyTitle={t("Bank account register")}
      historyCount={accounts.length}
      form={
        canAdd ? (
          <div className="space-y-4">
            <Field label={t("Bank name")}>
              <Input
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder={t("e.g. State Bank of India")}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Account number")}>
                <Input
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="1234567890"
                />
              </Field>
              <Field label={t("IFSC code")}>
                <Input
                  value={ifsc}
                  onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                  placeholder="SBIN0001234"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Account type")}>
                <Select value={accountType} onValueChange={setAccountType}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {t(v)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("Opening balance (Rs)")}>
                <Input
                  type="number"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  min="0"
                />
              </Field>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("The account starts at its opening balance. Overdraft and cash-credit accounts can carry negative balances as funds are drawn.")}
            </p>
            <Button
              onClick={save}
              disabled={busy || !formValid}
              className="w-full h-11 bg-blue-800 hover:bg-blue-900"
            >
              {busy ? t("Saving...") : t("Save account")}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t("Bank accounts are added by the CEO or Finance.")}
          </p>
        )
      }
      history={
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="rounded-lg border border-border px-3 py-2.5">
              <p className="text-xs text-muted-foreground">{t("Total balance (all accounts)")}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {compactMoney(data.totalBalance)}
              </p>
            </div>
            <div className="rounded-lg border border-border px-3 py-2.5">
              <p className="text-xs text-muted-foreground">{t("Accounts")}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{accounts.length}</p>
            </div>
            <div
              className={`rounded-lg border px-3 py-2.5 ${
                hasOverdraft ? "bg-red-500/10 border-red-500/30" : "border-border"
              }`}
            >
              <p className="text-xs text-muted-foreground">
                {hasOverdraft ? t("Overdraft utilised") : t("OD/CC utilization")}
              </p>
              <p
                className={`mt-1 text-lg font-bold tabular-nums ${
                  hasOverdraft ? "text-red-700 dark:text-red-300" : "text-foreground"
                }`}
              >
                {hasOverdraft ? compactMoney(Math.abs(odUtilised)) : compactMoney(0)}
              </p>
              {!hasOverdraft && <p className="text-[11px] text-muted-foreground/70 mt-0.5">{t("No negative balances")}</p>}
            </div>
          </div>

          <div className="rounded-lg border border-border overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="text-left font-medium px-3 py-2">{t("Bank")}</th>
                  <th className="text-left font-medium px-3 py-2">{t("Account number")}</th>
                  <th className="text-left font-medium px-3 py-2 hidden sm:table-cell">{t("IFSC")}</th>
                  <th className="text-left font-medium px-3 py-2">{t("Type")}</th>
                  <th className="text-right font-medium px-3 py-2">{t("Opening")}</th>
                  <th className="text-right font-medium px-3 py-2">{t("Current balance")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {accounts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center px-3 py-8 text-muted-foreground">
                      <Wallet className="h-7 w-7 text-muted-foreground/50 mx-auto mb-2" />
                      {t("No bank accounts yet. Add the firm's current account to start tracking balances.")}
                    </td>
                  </tr>
                )}
                {accounts.map((a) => (
                  <tr key={a.id} className="hover:bg-muted">
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <Landmark className="h-3.5 w-3.5 text-muted-foreground/70" /> {a.bankName}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-foreground">{maskAccountNumber(a.accountNumber)}</td>
                    <td className="px-3 py-2.5 text-muted-foreground hidden sm:table-cell">{a.ifsc}</td>
                    <td className="px-3 py-2.5">
                      <Badge variant="outline" className="bg-muted/50 text-foreground">
                        {t(ACCOUNT_TYPE_LABELS[a.accountType] ?? a.accountType)}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right text-muted-foreground">{compactMoney(a.openingBalance)}</td>
                    <td
                      className={`px-3 py-2.5 text-right font-semibold ${
                        a.currentBalance < 0 ? "text-red-700 dark:text-red-300" : "text-foreground"
                      }`}
                    >
                      {money(a.currentBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground/70">
            {t("Account numbers are masked for safety. Balances update from daybook inflows and outflows recorded against each account.")}
          </p>
        </div>
      }
    />
  );
}
