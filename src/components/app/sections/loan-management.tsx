"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, compactMoney, fmtDate, money } from "@/lib/client";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/app/shell";
import { CalendarClock, Landmark } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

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
  linkedProjectId: string | null;
  sanctionedAmount: number;
  outstanding: number;
  interestRate: number;
  emiAmount: number;
  emiDueDay: number;
  startDate: string;
  tenureMonths: number;
  status: string;
  collateral: string | null;
  notes: string | null;
  createdAt: string;
  emis: LoanEmiRow[];
};

type LoansResponse = {
  loans: LoanRow[];
  totals: { sanctioned: number; outstanding: number; monthlyEmi: number };
};

type ProjectRef = { id: string; name: string };

const LOAN_TYPE_LABELS: Record<string, string> = {
  TERM_LOAN: "Term Loan",
  EQUIPMENT: "Equipment",
  WORKING_CAPITAL: "Working Capital",
  CASH_CREDIT: "Cash Credit",
  OVERDRAFT: "Overdraft",
  OTHER: "Other",
};

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

function isOverdue(dueDate: string): boolean {
  return new Date(dueDate).getTime() < startOfToday().getTime();
}

/** SECTION: Loan management (firm level). Left = add loan, right = loan register with EMI schedules. */
export function LoanManagementSection({ session }: SectionProps) {
  const t = useT();
  const [data, setData] = useState<LoansResponse | null>(null);
  const [projects, setProjects] = useState<ProjectRef[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Add-loan form. linkedProject uses the "FIRM" sentinel; it must never hold "".
  const [name, setName] = useState("");
  const [loanType, setLoanType] = useState("TERM_LOAN");
  const [bankName, setBankName] = useState("");
  const [sanctionedAmount, setSanctionedAmount] = useState("");
  const [outstanding, setOutstanding] = useState("");
  const [interestRate, setInterestRate] = useState("0");
  const [emiAmount, setEmiAmount] = useState("");
  const [emiDueDay, setEmiDueDay] = useState("5");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [tenureMonths, setTenureMonths] = useState("");
  const [linkedProjectId, setLinkedProjectId] = useState("FIRM");
  const [collateral, setCollateral] = useState("");
  const [notes, setNotes] = useState("");

  const role = session.user?.role ?? "";
  const canAdd = role === "CEO" || role === "FINANCE";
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

  useEffect(() => {
    if (!canAdd) return;
    api<{ projects: ProjectRef[] }>("/api/projects")
      .then((d) => setProjects(d.projects))
      .catch(() => {});
  }, [canAdd]);

  async function save() {
    setBusy(true);
    try {
      await api("/api/loans", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          loanType,
          bankName: bankName.trim(),
          sanctionedAmount: Number(sanctionedAmount),
          outstanding: outstanding.trim() ? Number(outstanding) : undefined,
          interestRate: Number(interestRate || 0),
          emiAmount: Number(emiAmount),
          emiDueDay: Number(emiDueDay || 5),
          startDate: new Date(startDate),
          tenureMonths: Number(tenureMonths),
          // "FIRM" sentinel -> firm-level loan (no project link).
          linkedProjectId: linkedProjectId === "FIRM" ? undefined : linkedProjectId,
          collateral: collateral.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      toast.success(t("Loan created with EMI schedule"));
      setName("");
      setBankName("");
      setSanctionedAmount("");
      setOutstanding("");
      setEmiAmount("");
      setTenureMonths("");
      setLinkedProjectId("FIRM");
      setCollateral("");
      setNotes("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not create the loan"));
    } finally {
      setBusy(false);
    }
  }

  if (loadError && !data) {
    return (
      <div className="bg-card rounded-xl border border-border p-10 text-center max-w-lg mx-auto">
        <Landmark className="h-9 w-9 text-muted-foreground/50 mx-auto mb-3" />
        <p className="text-sm font-medium text-foreground">{t("Loan management is restricted")}</p>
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

  const dueDayNum = Number(emiDueDay);
  const formValid =
    name.trim().length >= 2 &&
    bankName.trim().length >= 2 &&
    Number(sanctionedAmount) > 0 &&
    Number(emiAmount) > 0 &&
    Number.isFinite(dueDayNum) &&
    dueDayNum >= 1 &&
    dueDayNum <= 28 &&
    Number(tenureMonths) >= 1 &&
    (!outstanding.trim() || Number(outstanding) >= 0);

  return (
    <Workbench
      formTitle={t("Add loan")}
      historyTitle={t("Loan register")}
      historyCount={data.loans.length}
      form={
        canAdd ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Loan name")}>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Excavator finance")} />
              </Field>
              <Field label={t("Loan type")}>
                <Select value={loanType} onValueChange={setLoanType}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(LOAN_TYPE_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {t(v)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Bank name")}>
                <Input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder={t("e.g. HDFC Bank")} />
              </Field>
              <Field label={t("Sanctioned amount (Rs)")}>
                <Input
                  type="number"
                  value={sanctionedAmount}
                  onChange={(e) => setSanctionedAmount(e.target.value)}
                  placeholder="0"
                  min="0"
                />
              </Field>
            </div>
            <Field
              label={t("Outstanding (optional)")}
              hint={t("Leave blank to start repaying the full sanctioned amount.")}
            >
              <Input
                type="number"
                value={outstanding}
                onChange={(e) => setOutstanding(e.target.value)}
                placeholder={t("Defaults to sanctioned amount")}
                min="0"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Interest rate (% p.a.)")}>
                <Input type="number" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} min="0" />
              </Field>
              <Field label={t("EMI amount (Rs)")}>
                <Input
                  type="number"
                  value={emiAmount}
                  onChange={(e) => setEmiAmount(e.target.value)}
                  placeholder="0"
                  min="0"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("EMI due day (1-28)")}>
                <Input
                  type="number"
                  min={1}
                  max={28}
                  value={emiDueDay}
                  onChange={(e) => setEmiDueDay(e.target.value)}
                />
              </Field>
              <Field label={t("Tenure (months)")}>
                <Input
                  type="number"
                  value={tenureMonths}
                  onChange={(e) => setTenureMonths(e.target.value)}
                  placeholder={t("e.g. 60")}
                  min="1"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Start date")}>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </Field>
              <Field label={t("Linked project (optional)")}>
                <Select value={linkedProjectId} onValueChange={setLinkedProjectId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t("Firm level")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FIRM">{t("Firm level")}</SelectItem>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Collateral")}>
                <Input value={collateral} onChange={(e) => setCollateral(e.target.value)} placeholder={t("e.g. JCB 3DX")} />
              </Field>
              <Field label={t("Notes")}>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("Short note")} />
              </Field>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("An EMI schedule is generated automatically: interest on the reducing balance, the last EMI clears whatever remains.")}
            </p>
            <Button
              onClick={save}
              disabled={busy || !formValid}
              className="w-full h-11 bg-blue-800 hover:bg-blue-900"
            >
              {busy ? t("Creating...") : t("Create loan")}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t("Loans are recorded by the CEO or Finance.")}
          </p>
        )
      }
      history={
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="rounded-lg border border-border px-3 py-2.5">
              <p className="text-xs text-muted-foreground">{t("Total sanctioned")}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {compactMoney(data.totals.sanctioned)}
              </p>
            </div>
            <div className="rounded-lg border border-border px-3 py-2.5">
              <p className="text-xs text-muted-foreground">{t("Total outstanding")}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {compactMoney(data.totals.outstanding)}
              </p>
            </div>
            <div className="rounded-lg border border-border px-3 py-2.5">
              <p className="text-xs text-muted-foreground">{t("Monthly EMI outflow (active loans)")}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {compactMoney(data.totals.monthlyEmi)}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-border overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="text-left font-medium px-3 py-2">{t("Loan")}</th>
                  <th className="text-left font-medium px-3 py-2 hidden md:table-cell">{t("Bank")}</th>
                  <th className="text-right font-medium px-3 py-2">{t("Sanctioned")}</th>
                  <th className="text-right font-medium px-3 py-2">{t("Outstanding")}</th>
                  <th className="text-right font-medium px-3 py-2 hidden sm:table-cell">{t("Rate")}</th>
                  <th className="text-right font-medium px-3 py-2">{t("EMI")}</th>
                  <th className="text-center font-medium px-3 py-2 hidden sm:table-cell">{t("Due day")}</th>
                  <th className="text-right font-medium px-3 py-2 hidden md:table-cell">{t("Tenure")}</th>
                  <th className="text-left font-medium px-3 py-2">{t("Status")}</th>
                  <th className="text-right font-medium px-3 py-2">{t("Schedule")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {data.loans.length === 0 && (
                  <tr>
                    <td colSpan={10} className="text-center px-3 py-8 text-muted-foreground">
                      {t("No loans yet. Record term loans, equipment finance and working-capital limits here.")}
                    </td>
                  </tr>
                )}
                {data.loans.map((l) => (
                  <tr key={l.id} className="hover:bg-muted">
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-foreground">{l.name}</p>
                      <p className="text-xs text-muted-foreground">{t(LOAN_TYPE_LABELS[l.loanType] ?? l.loanType)}</p>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground hidden md:table-cell">{l.bankName}</td>
                    <td className="px-3 py-2.5 text-right">{compactMoney(l.sanctionedAmount)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-foreground">
                      {compactMoney(l.outstanding)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-muted-foreground hidden sm:table-cell">{l.interestRate}%</td>
                    <td className="px-3 py-2.5 text-right">{compactMoney(l.emiAmount)}</td>
                    <td className="px-3 py-2.5 text-center text-muted-foreground hidden sm:table-cell">{l.emiDueDay}</td>
                    <td className="px-3 py-2.5 text-right text-muted-foreground hidden md:table-cell">{l.tenureMonths} {t("mo")}</td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={l.status} />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <ScheduleDialog loan={l} canPay={canPay} onPaid={load} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground/70">
            {t("Each loan carries an auto-generated EMI schedule (reducing-balance interest). Paying an EMI reduces the outstanding by its principal part.")}
          </p>
        </div>
      }
    />
  );
}

function ScheduleDialog({
  loan,
  canPay,
  onPaid,
}: {
  loan: LoanRow;
  canPay: boolean;
  onPaid: () => void;
}) {
  const t = useT();
  const [busyId, setBusyId] = useState<string | null>(null);
  const paidCount = loan.emis.filter((e) => e.isPaid).length;

  async function payEmi(emiId: string) {
    setBusyId(emiId);
    try {
      await api(`/api/loans/${loan.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "PAY_EMI", emiId }),
      });
      toast.success(`${t("EMI payment recorded for")} ${loan.name}`);
      onPaid();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not record the EMI payment"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5">
          <CalendarClock className="h-3.5 w-3.5" /> {t("View schedule")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("EMI schedule")} &mdash; {loan.name}</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">
          {loan.bankName} &middot; {t(LOAN_TYPE_LABELS[loan.loanType] ?? loan.loanType)} &middot;{" "}
          {compactMoney(loan.sanctionedAmount)} {t("sanctioned")} &middot; {paidCount}/{loan.tenureMonths} {t("EMIs paid")}
          {loan.collateral ? ` \u00B7 ${t("Collateral:")} ${loan.collateral}` : ""}
          {loan.notes ? ` \u00B7 ${loan.notes}` : ""}
        </p>
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto max-h-[26rem] overflow-y-auto scroll-slim">
            <table className="w-full text-sm tabular-nums">
              <thead className="bg-muted/50 text-muted-foreground sticky top-0">
                <tr>
                  <th className="text-left font-medium px-3 py-2">{t("EMI")}</th>
                  <th className="text-left font-medium px-3 py-2">{t("Due date")}</th>
                  <th className="text-right font-medium px-3 py-2">{t("Amount")}</th>
                  <th className="text-right font-medium px-3 py-2">{t("Principal")}</th>
                  <th className="text-right font-medium px-3 py-2">{t("Interest")}</th>
                  <th className="text-left font-medium px-3 py-2">{t("Status")}</th>
                  {canPay && <th className="text-right font-medium px-3 py-2">{t("Action")}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {loan.emis.map((e) => {
                  const overdue = !e.isPaid && isOverdue(e.dueDate);
                  return (
                    <tr
                      key={e.id}
                      className={e.isPaid ? "text-muted-foreground/70" : overdue ? "bg-red-500/10" : "hover:bg-muted"}
                    >
                      <td className="px-3 py-2">#{e.emiNumber}</td>
                      <td className={`px-3 py-2 ${overdue ? "font-medium text-red-700 dark:text-red-300" : ""}`}>
                        {fmtDate(e.dueDate)}
                      </td>
                      <td className="px-3 py-2 text-right">{money(e.amount)}</td>
                      <td className="px-3 py-2 text-right">{money(e.principalPart)}</td>
                      <td className="px-3 py-2 text-right">{money(e.interestPart)}</td>
                      <td className="px-3 py-2">
                        {e.isPaid ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/15">
                            {t("Paid")}{e.paidDate ? ` \u00B7 ${fmtDate(e.paidDate)}` : ""}
                          </Badge>
                        ) : overdue ? (
                          <Badge className="bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 hover:bg-red-500/15">
                            {t("Overdue")}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-muted/50 text-muted-foreground">
                            {t("Unpaid")}
                          </Badge>
                        )}
                      </td>
                      {canPay && (
                        <td className="px-3 py-2 text-right">
                          {!e.isPaid && (
                            <Button
                              size="sm"
                              className="h-8 bg-emerald-600 hover:bg-emerald-700"
                              disabled={busyId === e.id}
                              onClick={() => payEmi(e.id)}
                            >
                              {busyId === e.id ? t("Paying...") : t("Pay EMI")}
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        {!canPay && (
          <p className="text-xs text-muted-foreground/70">
            {t("EMI payments are recorded by the CEO or Finance.")}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
