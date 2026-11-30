"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, compactMoney, fmtDate, money, type Session } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { LogOut, LineChart, PieChart as PieIcon, TrendingUp, Layers } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart as RLineChart,
  Pie,
  PieChart as RPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { useT, LanguageSwitcher } from "@/lib/i18n";

type ProjectRef = {
  id: string;
  name: string;
  code: string;
  status: string;
  category: string;
  clientName: string;
  contractValue: number;
  startDate: string;
  endDate: string;
};

type ProjectRow = ProjectRef & {
  billed: number;
  received: number;
  outstanding: number;
  vendorBilled: number;
  vendorPaid: number;
  vendorOutstanding: number;
  poCommitted: number;
  ledgerIncome: number;
  ledgerExpense: number;
  netPosition: number;
  pettySpend: number;
  invoiceCount: number;
  vendorInvoiceCount: number;
  poCount: number;
};

type Totals = {
  contractValue: number; billed: number; received: number; outstanding: number;
  vendorBilled: number; vendorPaid: number; vendorOutstanding: number; poCommitted: number;
  ledgerIncome: number; ledgerExpense: number; netPosition: number; pettySpend: number;
};

type Overview = {
  firm: { id: string; name: string; taxType: string };
  projects: ProjectRef[];
  selectedIds: string[];
  perProject: ProjectRow[];
  totals: Totals;
  monthly: { month: string; income: number; expense: number }[];
  expenseByCategory: { category: string; amount: number }[];
  incomeByCategory: { category: string; amount: number }[];
};

const CHART_COLORS = ["#0d9488", "#d97706", "#059669", "#78716c", "#dc2626", "#7c2d12", "#4d7c0f", "#a16207", "#1c1917", "#b45309"];

const STATUS_BADGE: Record<string, string> = {
  PLANNING: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  ACTIVE: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  ON_HOLD: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
  COMPLETED: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30",
};

/**
 * REPORTS & ANALYSIS PORTAL (/?portal=analyst)
 * Read-only monetary analysis for the firm's analyst account:
 * pick a single project, several projects, or the whole firm - the console
 * aggregates billing, receipts, receivables, vendor spend, PO commitments
 * and P&L trends for exactly the selected scope. Nothing can be mutated.
 */
export function AnalystConsole({ session, onSignOut }: { session: Session; onSignOut: () => void }) {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState<Set<string>>(new Set()); // empty set = ALL projects
  const t = useT();

  const firmName = session.firm?.name ?? "Firm";

  const load = useCallback(async (selected: Set<string>) => {
    setLoading(true);
    try {
      const qs = selected.size === 0 ? "all" : [...selected].join(",");
      const d = await api<Overview>(`/api/analyst/overview?projects=${encodeURIComponent(qs)}`);
      setData(d);
    } catch {
      toast.error(t("Could not load the monetary analysis"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load(scope);
  }, [load, scope]);

  function toggleProject(id: string) {
    setScope((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const projects = data?.projects ?? [];
  const perProject = data?.perProject ?? [];
  const totals = data?.totals;
  const multi = perProject.length > 1;
  const scopeLabel = scope.size === 0 ? t("All projects") : `${scope.size} ${scope.size > 1 ? t("projects") : t("project")} ${t("selected")}`;

  const comparisonData = useMemo(
    () =>
      perProject.map((p) => ({
        name: p.code || p.name.slice(0, 10),
        Contract: Math.round(p.contractValue),
        Billed: Math.round(p.billed),
        Received: Math.round(p.received),
        "Vendor paid": Math.round(p.vendorPaid),
      })),
    [perProject],
  );

  if (loading && !data) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-background">
        <div className="animate-pulse flex flex-col items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-muted-foreground/20" />
          <p className="text-sm text-muted-foreground">{t("Loading monetary analysis...")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-blue-950 text-white flex items-center justify-center shrink-0">
              <LineChart className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold leading-tight truncate">
                {t("Reports & Analysis")} <span className="text-muted-foreground font-normal">/ {firmName}</span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                {session.user?.name} · {t("read-only monetary portal")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSwitcher className="shrink-0" />
            <Button variant="outline" size="sm" onClick={onSignOut}>
              <LogOut className="h-3.5 w-3.5 sm:mr-1.5" /> <span className="hidden sm:inline">{t("Sign out")}</span>
            </Button>
          </div>
        </div>

        {/* Scope picker */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-3 flex items-center gap-2 overflow-x-auto scroll-slim">
          <Badge
            className={`cursor-pointer select-none border text-xs ${scope.size === 0 ? "bg-blue-950 text-white border-blue-950 hover:bg-blue-950" : "bg-muted text-muted-foreground border-border hover:bg-accent"}`}
            onClick={() => setScope(new Set())}
          >
            <Layers className="h-3 w-3 mr-1" /> {t("All projects")}
          </Badge>
          {projects.map((p) => {
            const on = scope.has(p.id);
            return (
              <Badge
                key={p.id}
                className={`cursor-pointer select-none border text-xs max-w-52 ${on ? "bg-blue-950 text-white border-blue-950 hover:bg-blue-950" : "bg-muted text-muted-foreground border-border hover:bg-accent"}`}
                onClick={() => toggleProject(p.id)}
                title={p.name}
              >
                <span className="truncate">{p.code || p.name}</span>
              </Badge>
            );
          })}
          <span className="text-[11px] text-muted-foreground whitespace-nowrap ml-1">{scopeLabel}</span>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!data || data.selectedIds.length === 0 ? (
          <div className="bg-card rounded-xl border border-border p-12 text-center">
            <LineChart className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              {t("No projects in this firm yet. Once projects exist, their monetary analysis appears here.")}
            </p>
          </div>
        ) : (
          <>
            {/* KPI cards */}
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              <Kpi label={t("Contract value")} value={money(totals?.contractValue ?? 0)} tone="default" />
              <Kpi label={t("Billed to clients")} value={money(totals?.billed ?? 0)} sub={`${perProject.reduce((a, p) => a + p.invoiceCount, 0)} ${t("invoices")}`} tone="teal" />
              <Kpi label={t("Received")} value={money(totals?.received ?? 0)} tone="emerald" />
              <Kpi label={t("Outstanding receivable")} value={money(totals?.outstanding ?? 0)} tone="amber" />
              <Kpi label={t("Vendor invoices")} value={money(totals?.vendorBilled ?? 0)} sub={`${perProject.reduce((a, p) => a + p.vendorInvoiceCount, 0)} ${t("invoices")}`} tone="default" />
              <Kpi label={t("Paid to vendors")} value={money(totals?.vendorPaid ?? 0)} tone="emerald" />
              <Kpi label={t("POs committed")} value={money(totals?.poCommitted ?? 0)} sub={`${perProject.reduce((a, p) => a + p.poCount, 0)} ${t("purchase orders")}`} tone="default" />
              <Kpi
                label={t("Net position (ledger)")}
                value={money(totals?.netPosition ?? 0)}
                sub={`${t("income")} ${(totals?.ledgerIncome ?? 0) >= 0 ? "" : "-"}${compactMoney(totals?.ledgerIncome ?? 0)} · ${t("expense")} ${compactMoney(totals?.ledgerExpense ?? 0)}`}
                tone={(totals?.netPosition ?? 0) >= 0 ? "emerald" : "red"}
              />
            </div>

            {/* Charts */}
            <div className="grid gap-5 lg:grid-cols-2 items-start">
              {multi && (
                <ChartCard title={t("Contract vs billing vs receipts")} icon={TrendingUp}>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={comparisonData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={(v: number) => compactMoney(v)} tick={{ fontSize: 11 }} width={62} />
                      <Tooltip formatter={(v) => money(Number(v))} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="Contract" name={t("Contract")} fill="#78716c" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="Billed" name={t("Billed")} fill="#0d9488" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="Received" name={t("Received")} fill="#059669" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="Vendor paid" name={t("Vendor paid")} fill="#d97706" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
              )}

              <ChartCard title={t("Monthly income vs expense (12 months)")} icon={TrendingUp}>
                {data.monthly.length === 0 ? (
                  <EmptyChart />
                ) : (
                  <ResponsiveContainer width="100%" height={280}>
                    <RLineChart data={data.monthly} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={(v: number) => compactMoney(v)} tick={{ fontSize: 11 }} width={62} />
                      <Tooltip formatter={(v) => money(Number(v))} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="income" name={t("Income")} stroke="#059669" strokeWidth={2} dot={{ r: 2 }} />
                      <Line type="monotone" dataKey="expense" name={t("Expense")} stroke="#dc2626" strokeWidth={2} dot={{ r: 2 }} />
                    </RLineChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>

              <ChartCard title={t("Expense mix by category")} icon={PieIcon}>
                {data.expenseByCategory.length === 0 ? (
                  <EmptyChart />
                ) : (
                  <ResponsiveContainer width="100%" height={280}>
                    <RPieChart>
                      <Pie
                        data={data.expenseByCategory}
                        dataKey="amount"
                        nameKey="category"
                        innerRadius={55}
                        outerRadius={95}
                        paddingAngle={2}
                      >
                        {data.expenseByCategory.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => money(Number(v))} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </RPieChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>

              <ChartCard title={t("Income mix by category")} icon={PieIcon}>
                {data.incomeByCategory.length === 0 ? (
                  <EmptyChart />
                ) : (
                  <ResponsiveContainer width="100%" height={280}>
                    <RPieChart>
                      <Pie
                        data={data.incomeByCategory}
                        dataKey="amount"
                        nameKey="category"
                        innerRadius={55}
                        outerRadius={95}
                        paddingAngle={2}
                      >
                        {data.incomeByCategory.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[(i + 2) % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => money(Number(v))} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </RPieChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>
            </div>

            {/* Per-project table */}
            <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
                <p className="text-[13px] font-semibold">{t("Project-wise monetary summary")}</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{t("Project")}</th>
                      <th className="text-right font-medium px-4 py-2.5 whitespace-nowrap">{t("Contract")}</th>
                      <th className="text-right font-medium px-4 py-2.5 whitespace-nowrap">{t("Billed")}</th>
                      <th className="text-right font-medium px-4 py-2.5 whitespace-nowrap">{t("Received")}</th>
                      <th className="text-right font-medium px-4 py-2.5 whitespace-nowrap">{t("Outstanding")}</th>
                      <th className="text-right font-medium px-4 py-2.5 whitespace-nowrap">{t("Vendor billed")}</th>
                      <th className="text-right font-medium px-4 py-2.5 whitespace-nowrap">{t("Vendor paid")}</th>
                      <th className="text-right font-medium px-4 py-2.5 whitespace-nowrap">{t("POs")}</th>
                      <th className="text-right font-medium px-4 py-2.5 whitespace-nowrap">{t("Net (ledger)")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {perProject.map((p) => (
                      <tr key={p.id} className="hover:bg-muted">
                        <td className="px-4 py-3">
                          <p className="font-medium max-w-52 truncate" title={p.name}>{p.name}</p>
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                            {p.code}
                            <Badge className={`text-[9px] border ${STATUS_BADGE[p.status] ?? "bg-muted text-muted-foreground border-border"}`}>
                              {p.status.replace("_", " ")}
                            </Badge>
                          </p>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {p.clientName} · {fmtDate(p.startDate)} → {fmtDate(p.endDate)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{money(p.contractValue)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{money(p.billed)}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-emerald-700 dark:text-emerald-300">{money(p.received)}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-amber-700 dark:text-amber-300">{money(p.outstanding)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{money(p.vendorBilled)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{money(p.vendorPaid)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{money(p.poCommitted)}</td>
                        <td className={`px-4 py-3 text-right tabular-nums font-medium ${p.netPosition >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-600 dark:text-red-400"}`}>
                          {money(p.netPosition)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {multi && totals && (
                    <tfoot className="bg-muted/60 border-t border-border font-medium">
                      <tr>
                        <td className="px-4 py-2.5">{t("Total")} ({perProject.length} {t("projects")})</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{money(totals.contractValue)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{money(totals.billed)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{money(totals.received)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{money(totals.outstanding)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{money(totals.vendorBilled)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{money(totals.vendorPaid)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{money(totals.poCommitted)}</td>
                        <td className={`px-4 py-2.5 text-right tabular-nums ${totals.netPosition >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-600 dark:text-red-400"}`}>
                          {money(totals.netPosition)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </>
        )}
      </main>

      <footer className="border-t border-border bg-card px-6 py-3 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2 mt-auto">
        <span>{t("Reports & Analysis portal")} · {t("read-only")} · {firmName}</span>
        <span>{t("Data never leaves this firm's scope.")}</span>
      </footer>
    </div>
  );
}

function Kpi({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone: "default" | "teal" | "emerald" | "amber" | "red";
}) {
  const toneClass =
    tone === "emerald"
      ? "text-emerald-700 dark:text-emerald-300"
      : tone === "amber"
        ? "text-amber-700 dark:text-amber-300"
        : tone === "red"
          ? "text-red-600 dark:text-red-400"
          : tone === "teal"
            ? "text-teal-700 dark:text-teal-300"
            : "text-foreground";
  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-xl sm:text-2xl font-bold mt-1 tabular-nums ${toneClass}`}>{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

function ChartCard({ title, icon: Icon, children }: { title: string; icon: typeof TrendingUp; children: React.ReactNode }) {
  return (
    <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden min-w-0">
      <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center gap-2">
        <Icon className="h-4 w-4 text-blue-800" />
        <p className="text-[13px] font-semibold">{title}</p>
      </div>
      <div className="p-4 text-border">{children}</div>
    </div>
  );
}

function EmptyChart() {
  const t = useT();
  return (
    <div className="h-[280px] flex flex-col items-center justify-center text-muted-foreground/60">
      <LineChart className="h-7 w-7 mb-2" />
      <p className="text-xs">{t("No ledger entries in this scope yet.")}</p>
    </div>
  );
}
