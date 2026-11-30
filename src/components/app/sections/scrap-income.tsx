"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, compactMoney, fmtDate, money } from "@/lib/client";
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
import { Recycle } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, canDecide, isAuditorOf, isManagerOf, type SectionProps } from "./workbench";

type ScrapSale = {
  id: string;
  projectId: string;
  projectName: string | null;
  category: string;
  buyerName: string;
  amount: number;
  invoiceNumber: string | null;
  saleDate: string;
  gatePassId: string | null;
  status: string; // PENDING | APPROVED | RECORDED
  note: string | null;
};

type ScrapResponse = { scrapSales: ScrapSale[]; totalIncome: number };

const SCRAP_CATEGORIES = ["Scrap Steel", "Empty Cement Bags", "Timber", "Diesel Cans", "Other"];

/** SECTION: Scrap Income. Left = record a scrap sale for approval, right = this project's scrap history only. */
export function ScrapIncomeSection({ session, projectId }: SectionProps) {
  const t = useT();
  const readOnly = isAuditorOf(session);
  const canCreate = canDecide(session) && !readOnly;
  const [data, setData] = useState<ScrapResponse | null>(null);
  const [busy, setBusy] = useState(false);

  const [category, setCategory] = useState(SCRAP_CATEGORIES[0]);
  const [buyerName, setBuyerName] = useState("");
  const [amount, setAmount] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [saleDate, setSaleDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await api<ScrapResponse>(`/api/scrap-sales?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error(t("Could not load scrap sales"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    setBusy(true);
    try {
      await api("/api/scrap-sales", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          category,
          buyerName,
          amount: Number(amount),
          invoiceNumber: invoiceNumber.trim() || undefined,
          saleDate: new Date(`${saleDate}T09:00:00`).toISOString(),
          note: note.trim() || undefined,
        }),
      });
      toast.success(t("Scrap sale sent for approval"));
      setBuyerName("");
      setAmount("");
      setInvoiceNumber("");
      setNote("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not record the scrap sale"));
    } finally {
      setBusy(false);
    }
  }

  if (isManagerOf(session)) {
    return (
      <p className="text-sm text-muted-foreground bg-card rounded-xl border border-border px-4 py-6 text-center">
        {t("The finance module is not part of the manager permission set.")}
      </p>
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

  const pending = data.scrapSales.filter((s) => s.status === "PENDING").length;
  const valid = buyerName.trim().length >= 2 && Number(amount) > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="bg-card rounded-xl border border-border px-4 py-3 flex items-center gap-3 min-w-56">
          <div className="h-9 w-9 rounded-lg bg-blue-950 text-white flex items-center justify-center">
            <Recycle className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("Total scrap income (approved & recorded)")}</p>
            <p className="text-lg font-bold tabular-nums text-foreground">{compactMoney(data.totalIncome)}</p>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-40">
          <p className="text-xs text-muted-foreground">{t("Pending approvals")}</p>
          <p className={`text-lg font-bold tabular-nums ${pending > 0 ? "text-amber-700 dark:text-amber-300" : "text-foreground"}`}>{pending}</p>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-40">
          <p className="text-xs text-muted-foreground">{t("Entries on record")}</p>
          <p className="text-lg font-bold tabular-nums text-foreground">{data.scrapSales.length}</p>
        </div>
      </div>

      <Workbench
        formTitle={t("Record scrap sale")}
        historyTitle={t("Scrap sales history")}
        historyCount={data.scrapSales.length}
        form={
          canCreate ? (
            <div className="space-y-4">
              <Field label={t("Category")}>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SCRAP_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {t(c)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("Buyer name")}>
                <Input
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder={t("e.g. Ravi Scrap Traders")}
                />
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
                <Field label={t("Sale date")}>
                  <Input type="date" value={saleDate} onChange={(e) => setSaleDate(e.target.value)} />
                </Field>
              </div>
              <Field label={t("Invoice number (optional)")}>
                <Input
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder={t("e.g. SS-2025-014")}
                />
              </Field>
              <Field label={t("Note (optional)")} hint={t("e.g. weighing slip attached, gate pass reference.")}>
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t("Short note for the approver")}
                  rows={2}
                />
              </Field>
              <Button
                onClick={save}
                disabled={busy || !valid}
                className="w-full h-11 bg-blue-800 hover:bg-blue-900"
              >
                {busy ? t("Sending...") : t("Send for approval")}
              </Button>
              <p className="text-[11px] text-muted-foreground/70">
                {t("The sale starts as PENDING. Once approved and recorded it counts as income and flows into the daybook as scrap income.")}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {readOnly
                ? t("Auditor view: scrap sales are recorded by the CEO or Finance; decisions happen in the approvals queue.")
                : t("Scrap sales are recorded by the CEO or Finance.")}
            </p>
          )
        }
        history={
          data.scrapSales.length === 0 ? (
            <div className="p-10 text-center">
              <Recycle className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">{t("No scrap sales recorded yet for this project.")}</p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {data.scrapSales.map((s) => (
                <li key={s.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted">
                  <div className="h-8 w-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center shrink-0">
                    <Recycle className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground truncate">
                        {s.category} &mdash; {s.buyerName}
                      </p>
                      <p className="text-sm font-semibold tabular-nums text-foreground shrink-0">{money(s.amount)}</p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                      <span>{t("Sold")} {fmtDate(s.saleDate)}</span>
                      {s.invoiceNumber && (
                        <>
                          <span className="text-muted-foreground/50">&bull;</span>
                          <span>{t("Invoice")} {s.invoiceNumber}</span>
                        </>
                      )}
                    </p>
                    {s.note && <p className="text-[11px] text-muted-foreground/70 mt-0.5 truncate">{s.note}</p>}
                  </div>
                  <StatusBadge status={s.status} />
                </li>
              ))}
            </ul>
          )
        }
      />
    </div>
  );
}
