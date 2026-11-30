"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, fmtDate, money } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/app/shell";
import { ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, isAuditorOf, type SectionProps } from "./workbench";

type PettyEntry = {
  id: string;
  date: string;
  category: string;
  amount: number;
  description: string;
  photoUrl: string | null;
  type: string; // EXPENSE | REFILL
  enteredById: string;
  createdAt: string;
};

type PettyResponse = { entries: PettyEntry[]; balance: number; categories: string[] };

/** SECTION: Site Petty Cash. Left = new expense / refill request, right = petty cash history only. */
export function SitePettyCashSection({ session, projectId }: SectionProps) {
  const t = useT();
  const readOnly = isAuditorOf(session);
  const [data, setData] = useState<PettyResponse | null>(null);
  const [busy, setBusy] = useState(false);

  // New expense form
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Refill request form
  const [refillAmount, setRefillAmount] = useState("");
  const [refillReason, setRefillReason] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await api<PettyResponse>(`/api/petty-cash?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error(t("Could not load petty cash entries"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveExpense() {
    setBusy(true);
    try {
      await api("/api/petty-cash", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          category,
          amount: Number(amount),
          description,
          date: new Date(`${date}T09:00:00`).toISOString(),
        }),
      });
      toast.success(t("Expense recorded"));
      setCategory("");
      setAmount("");
      setDescription("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not record the expense"));
    } finally {
      setBusy(false);
    }
  }

  async function requestRefill() {
    setBusy(true);
    try {
      await api("/api/petty-cash", {
        method: "PUT",
        body: JSON.stringify({ projectId, amount: Number(refillAmount), reason: refillReason }),
      });
      toast.success(t("Refill request sent for approval"));
      setRefillAmount("");
      setRefillReason("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not send the refill request"));
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const canEnter = !readOnly;
  const expenseValid = category && Number(amount) > 0 && description.trim().length >= 3;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="bg-card rounded-xl border border-border px-4 py-3 flex items-center gap-3 min-w-56">
          <div className="h-9 w-9 rounded-lg bg-blue-950 text-white flex items-center justify-center">
            <Wallet className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("Cash in hand (this project)")}</p>
            <p className={`text-lg font-bold tabular-nums ${data.balance < 0 ? "text-red-700 dark:text-red-300" : "text-foreground"}`}>
              {money(data.balance)}
            </p>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-40">
          <p className="text-xs text-muted-foreground">{t("Entries on record")}</p>
          <p className="text-lg font-bold tabular-nums text-foreground">{data.entries.length}</p>
        </div>
      </div>

      <Workbench
        formTitle={t("New petty cash expense")}
        historyTitle={t("Petty cash history")}
        historyCount={data.entries.length}
        form={
          canEnter ? (
            <div className="space-y-4">
              <Field label={t("Category")}>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t("Pick a category")} />
                  </SelectTrigger>
                  <SelectContent>
                    {data.categories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Amount (Rs)")}>
                  <Input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
                    min="0"
                  />
                </Field>
                <Field label={t("Date")}>
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
              </div>
              <Field label={t("What was it for?")} hint={t("Short description; photo proof recommended.")}>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t("e.g. Tea for 24 laborers at morning shift")}
                  rows={3}
                />
              </Field>
              <Button
                onClick={saveExpense}
                disabled={busy || !expenseValid}
                className="w-full h-11 bg-blue-800 hover:bg-blue-900"
              >
                {busy ? t("Saving...") : t("Record expense")}
              </Button>

              <div className="pt-2 border-t border-dashed border-border">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 mt-2">
                  {t("Refill request (goes to approval)")}
                </p>
                <div className="space-y-3">
                  <Field label={t("Refill amount (Rs)")}>
                    <Input
                      type="number"
                      value={refillAmount}
                      onChange={(e) => setRefillAmount(e.target.value)}
                      placeholder="0"
                      min="0"
                    />
                  </Field>
                  <Field label={t("Reason")}>
                    <Input
                      value={refillReason}
                      onChange={(e) => setRefillReason(e.target.value)}
                      placeholder={t("e.g. Wallet empty after week's expenses")}
                    />
                  </Field>
                  <Button
                    variant="outline"
                    onClick={requestRefill}
                    disabled={busy || !(Number(refillAmount) > 0 && refillReason.trim().length >= 3)}
                    className="w-full h-11"
                  >
                    {t("Send refill request")}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {t("Auditor view: petty cash entries are recorded by the site team, CEO or Manager.")}
            </p>
          )
        }
        history={
          data.entries.length === 0 ? (
            <div className="p-10 text-center">
              <Wallet className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">{t("No petty cash entries yet for this project.")}</p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {data.entries.map((e) => (
                <li key={e.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted">
                  <div
                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                      e.type === "REFILL" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {e.type === "REFILL" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground truncate">{e.description}</p>
                      <p
                        className={`text-sm font-semibold tabular-nums shrink-0 ${
                          e.type === "REFILL" ? "text-emerald-700 dark:text-emerald-300" : "text-foreground"
                        }`}
                      >
                        {e.type === "REFILL" ? "+" : "-"}
                        {money(e.amount)}
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                      <span>{e.type === "REFILL" ? t("Wallet refill") : e.category}</span>
                      <span className="text-muted-foreground/50">&bull;</span>
                      <span>{fmtDate(e.date)}</span>
                    </p>
                  </div>
                  {e.type !== "REFILL" && <StatusBadge status="RECORDED" />}
                </li>
              ))}
            </ul>
          )
        }
      />
    </div>
  );
}
