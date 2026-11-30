"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, compactMoney, fmtDate, fmtDateTime, money } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart3, Download, FileSpreadsheet, Table2 } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Workbench, type SectionProps } from "./workbench";

type ReportCategory = "MIS" | "FINANCIAL" | "OPERATIONAL" | "EXPORT";
type ReportRow = Record<string, string | number | null>;
type ReportTotals = Record<string, number>;
type ReportData = { type: string; label: string; generatedAt: string; rows: ReportRow[]; totals: ReportTotals };

const REPORT_META: Record<string, { title: string; desc: string }> = {
  project_progress: { title: "Project Progress", desc: "Milestone-weighted completion for this project" },
  approval_pending: { title: "Approval Pending", desc: "Requests currently waiting for a decision" },
  attendance_summary: { title: "Attendance Summary", desc: "Daily hazri counts with photo proof" },
  cost_sheet: { title: "Cost Sheet", desc: "Cost breakdown by category" },
  budget_vs_actual: { title: "Budget vs Actual", desc: "Contract value against actual spend" },
  vendor_spend: { title: "Vendor Spend", desc: "Purchases and dues by vendor" },
  receivables_aging: { title: "Receivables Aging", desc: "Client dues bucketed by age" },
  payables_aging: { title: "Payables Aging", desc: "Vendor dues bucketed by age" },
  subcontractor_ledger: { title: "Subcontractor Ledger", desc: "Bills, deductions and payments per sub" },
  scrap_income: { title: "Scrap Income", desc: "Scrap and waste sale proceeds" },
  labor_cost: { title: "Labor Cost", desc: "Attendance-driven labor cost" },
  fuel_analysis: { title: "Fuel Analysis", desc: "Issued vs expected fuel with variance" },
  gate_pass_register: { title: "Gate Pass Register", desc: "Inward and outward vehicle log" },
  petty_cash: { title: "Petty Cash", desc: "Site petty cash issued and spent" },
};

const CATEGORY_TYPES: Record<Exclude<ReportCategory, "EXPORT">, string[]> = {
  MIS: ["project_progress", "approval_pending", "attendance_summary"],
  FINANCIAL: ["cost_sheet", "budget_vs_actual", "vendor_spend", "receivables_aging", "payables_aging", "subcontractor_ledger", "scrap_income"],
  OPERATIONAL: ["labor_cost", "fuel_analysis", "gate_pass_register", "petty_cash"],
};

const ALL_TYPES: string[] = [...CATEGORY_TYPES.MIS, ...CATEGORY_TYPES.FINANCIAL, ...CATEGORY_TYPES.OPERATIONAL];

const CATEGORY_TITLE: Record<ReportCategory, string> = {
  MIS: "Executive MIS reports",
  FINANCIAL: "Financial reports",
  OPERATIONAL: "Operational reports",
  EXPORT: "Export center",
};

/** Reports the server allows a MANAGER to run; everything else is CEO / FINANCE / AUDITOR. */
const MANAGER_ALLOWED = new Set(["project_progress", "attendance_summary", "fuel_analysis", "petty_cash"]);

const MONEY_KEY_RE =
  /(amount|total|value|spend|cost|outstanding|balance|budget|actual|received|paid|payable|receivable|due|emi|net|gross|tds|income|expense|revenue|price|bill|cash|collection|saving|utilisation|utilization|deduction|retention|advance|scrap|contract|sanctioned|rate.?amount)/i;

/** "emiDueDay" -> "EMI Due Day", "d1_30" -> "D1 30". */
function formatColumnKey(key: string): string {
  const acronyms = new Set(["id", "tds", "emi", "po", "grn", "npa", "ra", "emd", "hsd", "kyc"]);
  return key
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (acronyms.has(w.toLowerCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

function formatCellValue(key: string, value: string | number | null): string {
  if (value == null || value === "") return "-";
  if (typeof value === "number") {
    if (/percent/i.test(key)) return `${value}%`;
    if (MONEY_KEY_RE.test(key)) return money(value);
    return value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  }
  if ((/date/i.test(key) || /At$/.test(key)) && !Number.isNaN(Date.parse(value))) {
    return fmtDate(value);
  }
  return value;
}

function formatTotalsValue(key: string, value: number): string {
  if (/percent/i.test(key)) return `${value}%`;
  if (MONEY_KEY_RE.test(key)) return compactMoney(value);
  return value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

/** Column keys in first-seen order across all rows (report rows can be slightly heterogeneous). */
function columnKeys(rows: ReportRow[]): string[] {
  const keys: string[] = [];
  for (const row of rows) {
    for (const k of Object.keys(row)) if (!keys.includes(k)) keys.push(k);
  }
  return keys;
}

function toCsv(rows: ReportRow[]): string {
  const keys = columnKeys(rows);
  const esc = (v: string | number | null) => {
    const s = v == null ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.map(esc).join(","), ...rows.map((r) => keys.map((k) => esc(r[k] ?? null)).join(","))].join("\r\n");
}

/** SECTION: one report category per sidebar leaf. Left = report picker, right = generated table + CSV download. */
export function ReportsCenterSection({ session, projectId, category }: SectionProps & { category: ReportCategory }) {
  const t = useT();
  const types = category === "EXPORT" ? ALL_TYPES : CATEGORY_TYPES[category];
  const [active, setActive] = useState<string>(types[0]);
  const [data, setData] = useState<ReportData | null>(null);
  const [failed, setFailed] = useState(false);
  const [csvBusy, setCsvBusy] = useState<string | null>(null);

  const load = useCallback(
    async (type: string) => {
      setFailed(false);
      try {
        const d = await api<ReportData>(`/api/reports?type=${encodeURIComponent(type)}&projectId=${projectId}`);
        setData(d);
      } catch (e) {
        setFailed(true);
        toast.error(e instanceof ApiCallError ? e.message : t("Could not load the report"));
      }
    },
    [projectId]
  );

  useEffect(() => {
    setData(null);
    load(active);
  }, [active, load]);

  const downloadCsv = useCallback(
    async (type: string) => {
      setCsvBusy(type);
      try {
        const d = await api<ReportData>(`/api/reports?type=${encodeURIComponent(type)}&projectId=${projectId}`);
        const csv = toCsv(d.rows);
        const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${type}-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success(`${d.label} ${t("downloaded")} (${d.rows.length} ${t("rows")})`);
      } catch (e) {
        toast.error(e instanceof ApiCallError ? e.message : t("Could not download the report"));
      } finally {
        setCsvBusy(null);
      }
    },
    [projectId, t]
  );

  const loading = data === null || data.type !== active;
  const keys = data && data.type === active ? columnKeys(data.rows).slice(0, 10) : [];
  const numericCols = new Set(
    data && data.type === active ? keys.filter((k) => typeof data.rows[0]?.[k] === "number") : []
  );
  const showTotals = !!data && data.type === active && Object.keys(data.totals).length > 0 && data.rows.length > 0;

  return (
    <Workbench
      formTitle={t(CATEGORY_TITLE[category])}
      historyTitle={data && data.type === active ? data.label : t("Report output")}
      form={
        <div className="space-y-2 max-h-[calc(100dvh-320px)] overflow-y-auto scroll-slim pr-0.5">
          <p className="text-[11px] text-muted-foreground/70 mb-1">
            {category === "EXPORT"
              ? t("Quick CSV downloads for every report, scoped to the open project.")
              : t("Pick a report to generate it for the open project.")}
          </p>
          {types.map((rtype) => {
            const meta = REPORT_META[rtype];
            const isActive = active === rtype;
            const blocked = session.user?.role === "MANAGER" && !MANAGER_ALLOWED.has(rtype);
            return (
              <div
                key={rtype}
                className={`rounded-lg border overflow-hidden transition-colors ${
                  isActive ? "border-blue-800 ring-1 ring-blue-800 bg-blue-500/10/40" : "border-border bg-card hover:border-blue-400"
                }`}
              >
                <div className="flex items-stretch">
                  <button
                    type="button"
                    onClick={() => setActive(rtype)}
                    disabled={blocked}
                    aria-pressed={isActive}
                    className="flex-1 min-w-0 text-left px-3 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground truncate">{t(meta.title)}</span>
                      <BarChart3 className={`h-4 w-4 shrink-0 ${isActive ? "text-blue-700 dark:text-blue-300" : "text-muted-foreground/50"}`} />
                    </span>
                    <span className="block text-[11px] text-muted-foreground mt-0.5">{t(meta.desc)}</span>
                    {blocked && <span className="block text-[11px] text-amber-700 dark:text-amber-300 mt-1">{t("Not available for your role")}</span>}
                    {isActive && !blocked && (
                      <span className="block text-[11px] font-medium text-blue-700 dark:text-blue-300 mt-1">
                        {loading ? t("Generating...") : t("Loaded on the right")}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadCsv(rtype)}
                    disabled={blocked || csvBusy === rtype}
                    title={`Download ${meta.title} as CSV`}
                    aria-label={`Download ${meta.title} as CSV`}
                    className="shrink-0 w-11 flex items-center justify-center border-l border-border/60 text-muted-foreground hover:bg-muted hover:text-blue-700 dark:text-blue-300 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      }
      historyActions={
        data && data.type === active && data.rows.length > 0 ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => downloadCsv(data.type)}
            disabled={csvBusy === data.type}
            className="gap-1.5 h-8"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {csvBusy === data.type ? t("Preparing...") : t("Download CSV")}
          </Button>
        ) : null
      }
      history={
        failed ? (
          <div className="p-10 text-center">
            <p className="text-sm text-muted-foreground">{t("This report could not be generated. Try again in a moment.")}</p>
          </div>
        ) : loading ? (
          <div className="p-4 space-y-3">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-72 rounded-lg" />
          </div>
        ) : data && data.type === active ? (
          <div className="p-4 space-y-3">
            <p className="text-xs text-muted-foreground/70">
              {data.rows.length} {data.rows.length === 1 ? t("row") : t("rows")} &middot; {t("generated")} {fmtDateTime(data.generatedAt)}{" "}
              &middot; {t("this project only")}
            </p>

            {showTotals && (
              <div className="flex flex-wrap gap-2">
                {Object.entries(data.totals).map(([k, v]) => (
                  <span
                    key={k}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs text-muted-foreground"
                  >
                    {formatColumnKey(k)}
                    <span className="font-bold tabular-nums text-foreground">{formatTotalsValue(k, v)}</span>
                  </span>
                ))}
              </div>
            )}

            {data.rows.length === 0 ? (
              <div className="py-12 text-center">
                <Table2 className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">{t("No data for this report yet.")}</p>
                <p className="text-xs text-muted-foreground/70 mt-1">
                  {t("Record site activity or bookings on this project and generate the report again.")}
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-border overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm tabular-nums">
                    <thead className="bg-muted/50 text-muted-foreground sticky top-0">
                      <tr>
                        {keys.map((k) => (
                          <th
                            key={k}
                            className={`${numericCols.has(k) ? "text-right" : "text-left"} font-medium px-4 py-2.5 whitespace-nowrap border-b border-border`}
                          >
                            {formatColumnKey(k)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {data.rows.map((row, i) => (
                        <tr key={i} className="hover:bg-muted">
                          {keys.map((k) => (
                            <td
                              key={k}
                              className={`px-4 py-2.5 whitespace-nowrap ${numericCols.has(k) ? "text-right text-foreground" : "text-left text-foreground"}`}
                            >
                              {formatCellValue(k, row[k] ?? null)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {keys.length < columnKeys(data.rows).length && (
                  <p className="px-4 py-2 text-[11px] text-muted-foreground/70 border-t border-border/60 bg-muted/60">
                    {t("Showing the first")} {keys.length} {t("columns")}. {t("Download the CSV for every column.")}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : null
      }
    />
  );
}
