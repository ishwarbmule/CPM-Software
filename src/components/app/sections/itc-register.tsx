"use client";

import { useEffect, useState } from "react";
import { api, compactMoney, fmtDate, money } from "@/lib/client";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { isManagerOf, type SectionProps } from "./workbench";

type ItcSummary = { taxType: "GST" | "NON_GST"; gst?: { inputTax: number } };

type VendorInvoiceRow = {
  id: string;
  vendorName: string;
  invoiceNumber: string;
  invoiceDate: string;
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
  status: string; // PENDING | MATCHED | MISMATCH | APPROVED | PART_PAID | PAID
  matchNote: string | null;
  projectName: string | null;
};

const ITC_STATUS_LABELS: Record<string, string> = {
  MATCHED: "ITC OK",
  MISMATCH: "Mismatch - hold",
  PENDING: "Awaiting match",
  APPROVED: "Approved",
  PART_PAID: "Part paid",
  PAID: "Paid",
};

const ITC_STATUS_CLASSES: Record<string, string> = {
  MATCHED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
  MISMATCH: "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30",
  PENDING: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
  APPROVED: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30",
  PART_PAID: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
  PAID: "bg-muted text-foreground border border-border",
};

/** SECTION: ITC Register (GST-registered firms only). Single view: credit reconciliation across vendor invoices. */
export function ItcRegisterSection({ session }: SectionProps) {
  const t = useT();
  const [rows, setRows] = useState<VendorInvoiceRow[] | null>(null);
  const [inputTaxRecorded, setInputTaxRecorded] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<{ vendorInvoices: VendorInvoiceRow[] }>("/api/vendor-invoices")
      .then((d) => setRows(d.vendorInvoices))
      .catch(() => {
        setFailed(true);
        toast.error(t("Could not load vendor invoices"));
      });
    api<ItcSummary>("/api/tax/summary")
      .then((d) => setInputTaxRecorded(d.gst?.inputTax ?? null))
      .catch(() => setInputTaxRecorded(null));
  }, []);

  if (isManagerOf(session)) {
    return (
      <p className="text-sm text-muted-foreground bg-card rounded-xl border border-border px-4 py-6 text-center">
        {t("The tax module is not part of the manager permission set.")}
      </p>
    );
  }

  if (failed && !rows) {
    return (
      <div className="bg-card rounded-xl border border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {t("Vendor invoices could not be loaded. Try refreshing the page.")}
      </div>
    );
  }
  if (!rows) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const eligible = rows.filter((r) => r.status !== "MISMATCH");
  const totalCredit = eligible.reduce((a, r) => a + r.gstAmount, 0);
  const flagged = rows.filter((r) => r.status === "MISMATCH");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Tax credit claimed (all bills except mismatched)")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{compactMoney(totalCredit)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">{eligible.length} {t("of")} {rows.length} {t("bills eligible")}</p>
        </div>
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Input tax credit recorded (tax summary)")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{inputTaxRecorded === null ? "-" : compactMoney(inputTaxRecorded)}</p>
        </div>
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Vendor invoices")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{rows.length}</p>
        </div>
        <div className={`rounded-xl border px-4 py-3 shadow-sm ${flagged.length > 0 ? "bg-red-500/10 border-red-500/30" : "bg-card border-border"}`}>
          <p className="text-xs text-muted-foreground">{t("Flagged for review")}</p>
          <p className={`mt-1 text-xl font-bold tabular-nums ${flagged.length > 0 ? "text-red-700 dark:text-red-300" : "text-foreground"}`}>{flagged.length}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">
            {flagged.length > 0 ? t("Hold credit on mismatched bills until resolved") : t("Nothing waiting")}
          </p>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("Vendor bills register")}
            <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">{rows.length}</span>
          </p>
        </div>
        <div className="overflow-x-auto max-h-96 overflow-y-auto scroll-slim">
          <table className="w-full text-sm tabular-nums">
            <thead className="bg-muted/50 text-muted-foreground sticky top-0">
              <tr>
                <th className="text-left font-medium px-4 py-2.5">{t("Invoice")}</th>
                <th className="text-left font-medium px-4 py-2.5">{t("Vendor")}</th>
                <th className="text-left font-medium px-4 py-2.5 hidden sm:table-cell">{t("Project")}</th>
                <th className="text-right font-medium px-4 py-2.5">{t("Base amount")}</th>
                <th className="text-right font-medium px-4 py-2.5">{t("Tax credit (eligible)")}</th>
                <th className="text-left font-medium px-4 py-2.5">{t("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center px-4 py-8 text-muted-foreground">
                    {t("No vendor invoices yet. Vendor bills registered in Procurement appear here for credit reconciliation.")}
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-muted">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{r.invoiceNumber}</p>
                    <p className="text-xs text-muted-foreground/70">{fmtDate(r.invoiceDate)}</p>
                  </td>
                  <td className="px-4 py-3 text-foreground">{r.vendorName}</td>
                  <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">{r.projectName ?? "-"}</td>
                  <td className="px-4 py-3 text-right">{money(r.baseAmount)}</td>
                  <td className="px-4 py-3 text-right font-medium">{money(r.gstAmount)}</td>
                  <td className="px-4 py-3">
                    <Badge className={`${ITC_STATUS_CLASSES[r.status] ?? "bg-muted text-muted-foreground border border-border"} hover:bg-inherit`}>
                      {t(ITC_STATUS_LABELS[r.status] ?? r.status.replace(/_/g, " "))}
                    </Badge>
                    {r.matchNote && r.status === "MISMATCH" && (
                      <p className="text-[11px] text-red-600 dark:text-red-400 mt-1 max-w-[220px]">{r.matchNote}</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-4 py-2.5 border-t border-border/60 text-xs text-muted-foreground/70">
          {t("Reconciliation runs automatically when a vendor bill is registered: 2-way (PO vs invoice) or 3-way (PO, GRN, invoice) match within 0.5% tolerance. Mismatched bills hold their credit until resolved.")}
        </p>
      </div>
    </div>
  );
}
