"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiCallError, fmtDateTime, money } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Bot, Download, FileBarChart, RefreshCw, Send, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";

type ShivProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string | null;
  projectName: string | null;
  canChat: boolean; // CEO / FINANCE / AUDITOR only
};

type ChatMessage = { id: number; role: "user" | "assistant"; text: string; at: string };

type ReportPayload = {
  type: string;
  label: string;
  generatedAt: string;
  rows: Record<string, unknown>[];
  totals: Record<string, number | string>;
};

const SUGGESTED_QUESTIONS = [
  "What payments are due this week?",
  "Show pending approvals",
  "Any fuel variance alerts?",
  "Summarize today's team work",
  "Which bills are overdue?",
];

const QUICK_REPORTS: Array<[string, string]> = [
  ["cost_sheet", "Cost Sheet"],
  ["budget_vs_actual", "Budget vs Actual"],
  ["receivables_aging", "Receivables Aging"],
  ["payables_aging", "Payables Aging"],
  ["vendor_spend", "Vendor Spend"],
  ["project_progress", "Project Progress"],
  ["approval_pending", "Pending Approvals"],
  ["labor_cost", "Labor Cost"],
  ["gate_pass_register", "Gate Pass Register"],
  ["subcontractor_ledger", "Subcontractor Ledger"],
];

const CHAT_FALLBACK = "I could not reach the server. Try again.";

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-1" aria-label="Shiv is typing">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40 animate-bounce"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

function fmtCell(v: unknown): string {
  if (v == null) return "-";
  if (typeof v === "number") {
    // Heuristic: large numbers are money, small ones are plain figures.
    if (Math.abs(v) >= 1000) return money(v);
    return String(Math.round(v * 100) / 100);
  }
  return String(v);
}

/** Shiv: the firm's AI assistant. Lives in the header; scoped to the selected project. */
export function ShivAssistant({ open, onOpenChange, projectId, projectName, canChat }: ShivProps) {
  const t = useT();
  const [tab, setTab] = useState<"briefing" | "chat" | "reports">("briefing");

  // Briefing
  const [briefing, setBriefing] = useState<string | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingBusy, setBriefingBusy] = useState(false);

  // Chat
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const chatSeq = useRef(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Reports
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  const loadBriefing = useCallback(
    async (regen = false) => {
      setBriefingLoading(true);
      try {
        const qs = projectId ? `?projectId=${projectId}` : "";
        const data = await api<{ briefing: string; cached: boolean }>(`/api/ai/briefing${qs}`, regen ? { method: "POST" } : undefined);
        setBriefing(data.briefing);
      } catch (e) {
        if (regen) toast.error(e instanceof ApiCallError ? e.message : t("Could not generate the briefing"));
      } finally {
        setBriefingLoading(false);
        setBriefingBusy(false);
      }
    },
    [projectId]
  );

  // Reset scoped data whenever the drawer opens or the project changes.
  useEffect(() => {
    if (!open) return;
    setTab("briefing");
    setBriefing(null);
    setMessages([]);
    setReport(null);
    loadBriefing(false);
  }, [open, projectId, loadBriefing]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, pending]);

  async function ask(raw: string) {
    const text = raw.trim();
    if (!text || pending) return;
    setQuestion("");
    setPending(true);
    chatSeq.current += 1;
    const uid = chatSeq.current;
    setMessages((prev) => [...prev, { id: uid, role: "user", text, at: new Date().toISOString() }]);
    try {
      const data = await api<{ answer: string }>("/api/ai/command", {
        method: "POST",
        body: JSON.stringify({ question: text, ...(projectId ? { projectId } : {}) }),
      });
      chatSeq.current += 1;
      setMessages((prev) => [...prev, { id: chatSeq.current, role: "assistant", text: data.answer, at: new Date().toISOString() }]);
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not reach Shiv"));
      chatSeq.current += 1;
      setMessages((prev) => [...prev, { id: chatSeq.current, role: "assistant", text: t(CHAT_FALLBACK), at: new Date().toISOString() }]);
    } finally {
      setPending(false);
    }
  }

  async function loadReport(type: string, label: string) {
    setReportLoading(true);
    try {
      const qs = new URLSearchParams({ type });
      if (projectId) qs.set("projectId", projectId);
      const data = await api<ReportPayload>(`/api/reports?${qs.toString()}`);
      setReport({ ...data, label });
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not build the report"));
    } finally {
      setReportLoading(false);
    }
  }

  function downloadCsv() {
    if (!report || report.rows.length === 0) return;
    const cols = Array.from(new Set(report.rows.flatMap((r) => Object.keys(r))));
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [cols.map(esc).join(","), ...report.rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${report.type}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const tabs: Array<["briefing" | "chat" | "reports", string]> = [
    ["briefing", "Briefing"],
    ["chat", "Ask Shiv"],
    ["reports", "Reporting"],
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col gap-0" aria-label="Shiv AI assistant">
        {/* Header */}
        <div className="bg-blue-950 text-white px-4 py-3.5 flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-white text-base font-semibold">{t("Shiv")}</SheetTitle>
            <p className="text-[11px] text-blue-200 mt-0.5">
              {t("AI Assistant")}{projectName ? ` ${t("for")} ${projectName}` : ` - ${t("select a project to scope answers")}`}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10 shrink-0"
            aria-label="Close Shiv"
            onClick={() => onOpenChange(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border bg-card">
          {tabs.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              aria-pressed={tab === k}
              className={`flex-1 px-2 py-2.5 text-[13px] font-medium transition-colors ${
                tab === k ? "text-blue-800 dark:text-blue-200 border-b-2 border-blue-900 bg-muted/50" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto bg-muted/50">
          {tab === "briefing" && (
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Daily briefing</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1.5"
                  disabled={briefingBusy || briefingLoading}
                  onClick={() => {
                    setBriefingBusy(true);
                    loadBriefing(true);
                  }}
                >
                  <RefreshCw className={`h-3 w-3 ${briefingBusy ? "animate-spin" : ""}`} /> Regenerate
                </Button>
              </div>
              {briefingLoading ? (
                <div className="space-y-2 bg-card rounded-lg border border-border p-4">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-4 rounded-md" />
                  ))}
                </div>
              ) : briefing ? (
                <div className="bg-card rounded-lg border border-border px-4 py-3 text-[13px] text-foreground whitespace-pre-wrap leading-relaxed">
                  {briefing}
                </div>
              ) : (
                <div className="bg-card rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No briefing yet. Tap Regenerate to have Shiv prepare one.
                </div>
              )}
              <p className="text-[11px] text-muted-foreground/70">
                {projectName ? `Every figure is scoped to ${projectName} only.` : "Select a project from the header to scope the briefing."}
              </p>
            </div>
          )}

          {tab === "chat" && (
            <div className="flex flex-col h-full">
              <div ref={scrollRef} className="flex-1 max-h-[calc(100dvh-260px)] min-h-[320px] overflow-y-auto p-4 space-y-3">
                {messages.length === 0 && !pending && (
                  <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center px-6">
                    <Bot className="h-8 w-8 text-muted-foreground/50 mb-3" />
                    <p className="text-sm text-muted-foreground">Ask Shiv about this project&apos;s money, approvals, machines, team work or stuck files.</p>
                    <p className="text-xs text-muted-foreground/70 mt-1">Answers come only from live system records, never invented.</p>
                  </div>
                )}
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                        m.role === "user" ? "bg-blue-800 text-white rounded-br-sm" : "bg-card text-foreground border border-border rounded-bl-sm"
                      }`}
                    >
                      {m.text}
                      <p className={`text-[10px] mt-1 ${m.role === "user" ? "text-blue-100" : "text-muted-foreground/70"}`}>{fmtDateTime(m.at)}</p>
                    </div>
                  </div>
                ))}
                {pending && (
                  <div className="flex justify-start">
                    <div className="bg-card border border-border rounded-2xl rounded-bl-sm px-4 py-2.5">
                      <TypingDots />
                    </div>
                  </div>
                )}
              </div>
              <div className="border-t border-border bg-card px-3 py-3 space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      onClick={() => setQuestion(q)}
                      disabled={pending || !canChat}
                      className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-muted disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <form
                  className="flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    ask(question);
                  }}
                >
                  <Input
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={canChat ? "Ask Shiv anything about this project..." : "Chat is available to CEO, Finance and Auditor"}
                    aria-label="Question for Shiv"
                    className="flex-1 h-9"
                    disabled={pending || !canChat}
                  />
                  <Button
                    type="submit"
                    size="icon"
                    aria-label="Send"
                    disabled={pending || !question.trim() || !canChat}
                    className="bg-blue-800 hover:bg-blue-900 shrink-0"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </form>
              </div>
            </div>
          )}

          {tab === "reports" && (
            <div className="p-4 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">One-tap project reports</p>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_REPORTS.map(([type, label]) => (
                  <button
                    key={type}
                    onClick={() => loadReport(type, label)}
                    disabled={reportLoading}
                    className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-left text-[12px] font-medium text-foreground hover:border-blue-800 hover:text-blue-800 dark:text-blue-200 transition-colors disabled:opacity-50"
                  >
                    <FileBarChart className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                    <span className="leading-tight">{label}</span>
                  </button>
                ))}
              </div>

              {reportLoading && (
                <div className="bg-card rounded-lg border border-border p-4 space-y-2">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-4 rounded-md" />
                  ))}
                </div>
              )}

              {report && !reportLoading && (
                <div className="bg-card rounded-lg border border-border overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-border/60">
                    <div>
                      <p className="text-[13px] font-semibold text-foreground">{report.label}</p>
                      <p className="text-[10px] text-muted-foreground/70">{fmtDateTime(report.generatedAt)}</p>
                    </div>
                    <Button size="sm" variant="outline" className="h-7 gap-1.5" onClick={downloadCsv} disabled={report.rows.length === 0}>
                      <Download className="h-3 w-3" /> CSV
                    </Button>
                  </div>
                  {Object.keys(report.totals).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 px-3 py-2 border-b border-border/60 bg-muted/50">
                      {Object.entries(report.totals).map(([k, v]) => (
                        <span key={k} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                          {k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}: <b>{typeof v === "number" ? money(v) : v}</b>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="max-h-72 overflow-auto">
                    <table className="w-full text-[11px]">
                      <thead className="bg-card sticky top-0">
                        <tr className="text-muted-foreground/70">
                          {report.rows.length > 0 &&
                            Object.keys(report.rows[0]).map((c) => (
                              <th key={c} className="text-left font-medium px-2.5 py-1.5 whitespace-nowrap">
                                {c.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
                              </th>
                            ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {report.rows.slice(0, 12).map((r, i) => (
                          <tr key={i} className="text-muted-foreground">
                            {Object.keys(report.rows[0]).map((c) => (
                              <td key={c} className="px-2.5 py-1.5 whitespace-nowrap max-w-40 truncate" title={fmtCell(r[c])}>
                                {fmtCell(r[c])}
                              </td>
                            ))}
                          </tr>
                        ))}
                        {report.rows.length === 0 && (
                          <tr>
                            <td colSpan={1} className="px-3 py-6 text-center text-muted-foreground/70">
                              No rows for this report in the current scope.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-muted-foreground/70">
                {projectName ? `Reports above use ${projectName} data only.` : "Select a project from the header to scope the reports."}
              </p>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
