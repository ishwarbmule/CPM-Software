"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, compactMoney, fmtDateTime } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/app/shell";
import { Check, Hand, X } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, isAuditorOf, type SectionProps } from "./workbench";

type ApprovalRow = {
  id: string;
  type: string;
  title: string;
  amount: number | null;
  status: string;
  payload: Record<string, unknown>;
  projectId: string | null;
  projectName: string | null;
  requestedBy: string;
  requestedByRole: string;
  requestedAt: string;
  decidedAt: string | null;
  decidedByName: string | null;
  comment: string | null;
  canDecide: boolean;
};

type Delegation = { maxAmount: number; projectIds: string[]; expiresAt: string } | null;

const TYPE_LABELS: Record<string, string> = {
  MATERIAL_REQUEST: "Material request",
  PURCHASE_ORDER: "Purchase order",
  PETTY_CASH_REFILL: "Petty cash refill",
  FUEL_REQUEST: "Fuel request",
  GATE_PASS_OUT: "Gate pass (out)",
  SUBCONTRACTOR_BILL: "Subcontractor bill",
  SCRAP_SALE: "Scrap sale",
  VENDOR_PAYMENT: "Vendor payment",
  EXPENSE: "Expense",
  OTHER: "Request",
};

const ALL_TYPES = "ALL"; // sentinel: Radix SelectItem must never receive an empty value

function typeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type.charAt(0) + type.slice(1).replace(/_/g, " ").toLowerCase();
}

/** SECTION: the firm's approval engine queue. Left = filters, right = pending cards + optional decided history. */
export function ApprovalsQueueSection({ session }: SectionProps) {
  const t = useT();
  const readOnly = isAuditorOf(session);
  const [rows, setRows] = useState<ApprovalRow[] | null>(null);
  const [delegation, setDelegation] = useState<Delegation>(null);
  const [typeFilter, setTypeFilter] = useState<string>(ALL_TYPES);
  const [showDecided, setShowDecided] = useState(false);
  const [commentFor, setCommentFor] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [approved, setApproved] = useState<Set<string>>(new Set());
  const [rejected, setRejected] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const data = await api<{ approvals: ApprovalRow[]; delegation: Delegation }>("/api/approvals");
      setRows(data.approvals);
      setDelegation(data.delegation);
    } catch {
      toast.error(t("Could not load the approvals queue"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(row: ApprovalRow, decision: "APPROVE" | "REJECT", withComment?: string) {
    setBusyId(row.id);
    try {
      await api("/api/approvals/decide", {
        method: "POST",
        body: JSON.stringify({ approvalId: row.id, decision, comment: withComment || undefined }),
      });
      if (decision === "APPROVE") setApproved((s) => new Set(s).add(row.id));
      else setRejected((s) => new Set(s).add(row.id));
      toast.success(decision === "APPROVE" ? t("Request approved") : t("Request rejected"));
      setTimeout(() => {
        load();
        setApproved(new Set());
        setRejected(new Set());
        setCommentFor(null);
        setComment("");
      }, 900);
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not record the decision"));
    } finally {
      setBusyId(null);
    }
  }

  if (!rows) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const all = rows.filter((r) => !approved.has(r.id) && !rejected.has(r.id));
  const pending = all.filter((r) => r.status === "PENDING" && (typeFilter === ALL_TYPES || r.type === typeFilter));
  const decidedRows = showDecided
    ? rows
        .filter((r) => (r.status !== "PENDING" || approved.has(r.id) || rejected.has(r.id)) && (typeFilter === ALL_TYPES || r.type === typeFilter))
        .sort((a, b) => new Date(b.decidedAt ?? b.requestedAt).getTime() - new Date(a.decidedAt ?? a.requestedAt).getTime())
    : [];
  const presentTypes = Array.from(new Set(rows.map((r) => r.type))).sort();

  return (
    <Workbench
      formTitle={t("Queue filters")}
      historyTitle={t("Approval queue")}
      historyCount={pending.length}
      form={
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/60 px-3 py-3 text-center">
            <p className="text-xs text-muted-foreground">{t("Waiting for a decision")}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums text-foreground">{pending.length}</p>
            {typeFilter !== ALL_TYPES && <p className="mt-0.5 text-[11px] text-muted-foreground/70">{t("filtered by {x}").replace("{x}", t(typeLabel(typeFilter)))}</p>}
          </div>

          <Field label={t("Request type")}>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full" aria-label="Filter by request type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_TYPES}>{t("All request types")}</SelectItem>
                {presentTypes.map((ty) => (
                  <SelectItem key={ty} value={ty}>
                    {t(typeLabel(ty))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <label className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2.5 text-sm text-foreground cursor-pointer hover:bg-muted">
            <Checkbox checked={showDecided} onCheckedChange={(c) => setShowDecided(c === true)} />
            {t("Show decided requests")}
          </label>

          {readOnly ? (
            <p className="rounded-lg bg-muted border border-border text-muted-foreground text-xs px-3 py-2.5">
              {t("Auditor view: read-only. Decisions are made by the CEO or a delegated manager.")}
            </p>
          ) : null}

          {session.user?.role === "MANAGER" && (
            <div
              className={`rounded-lg border px-3 py-2.5 text-xs ${
                delegation ? "bg-blue-500/10 border-blue-500/30 text-blue-800 dark:text-blue-200" : "bg-muted border-border text-muted-foreground"
              }`}
            >
              {delegation ? (
                <>
                  <p className="font-semibold">{t("Delegation active")}</p>
                  <p className="mt-0.5">
                    {t("You can approve up to {amt} until {date}. Larger amounts go to the CEO.")
                      .replace("{amt}", compactMoney(delegation.maxAmount))
                      .replace("{date}", new Date(delegation.expiresAt).toLocaleDateString("en-IN"))}
                  </p>
                </>
              ) : (
                <p>{t("No active delegation. Requests are read-only for you; the CEO decides them.")}</p>
              )}
            </div>
          )}
        </div>
      }
      history={
        <div className="divide-y divide-border/60">
          {/* Pending queue */}
          <div className="p-4 space-y-4">
            {pending.length === 0 ? (
              <div className="py-10 text-center">
                <Hand className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  {typeFilter !== ALL_TYPES ? t("Nothing waiting for this request type") : t("Nothing waiting")}.{" "}
                  {t("New material, fuel and refill requests land here.")}
                </p>
              </div>
            ) : (
              pending.map((r) => (
                <PendingCard
                  key={r.id}
                  row={r}
                  busy={busyId === r.id}
                  shifted={approved.has(r.id) ? "right" : rejected.has(r.id) ? "left" : null}
                  onApprove={() => decide(r, "APPROVE")}
                  onReject={() => {
                    if (commentFor === r.id) {
                      decide(r, "REJECT", comment);
                    } else {
                      setCommentFor(r.id);
                      setComment("");
                    }
                  }}
                  commentMode={commentFor === r.id}
                  comment={comment}
                  onCommentChange={setComment}
                  onCancelComment={() => {
                    setCommentFor(null);
                    setComment("");
                  }}
                />
              ))
            )}
          </div>

          {/* Decided history (opt-in) */}
          {showDecided && (
            <div className="p-4">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                {t("Decided requests")} ({decidedRows.length})
              </p>
              {decidedRows.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">{t("No decided requests yet.")}</p>
              ) : (
                <ul className="divide-y divide-border/60 rounded-lg border border-border">
                  {decidedRows.map((r) => (
                    <li key={r.id} className="px-4 py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{r.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {t(typeLabel(r.type))}
                          {r.amount != null ? ` - ${compactMoney(r.amount)}` : ""} - {r.projectName ?? t("Firm level")} - {t("by")}{" "}
                          {r.requestedBy} - {fmtDateTime(r.requestedAt)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {t("Decided by")}{" "}
                          <span className="font-medium text-foreground">{r.decidedByName ?? t("authorised signer")}</span>
                          {r.decidedAt ? ` ${t("at {x}").replace("{x}", fmtDateTime(r.decidedAt))}` : ""}
                        </p>
                        {r.comment && <p className="text-xs text-muted-foreground mt-0.5">{t("Note:")} {r.comment}</p>}
                      </div>
                      <div className="shrink-0 mt-0.5">
                        <StatusBadge status={r.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      }
    />
  );
}

function PendingCard({
  row,
  busy,
  shifted,
  onApprove,
  onReject,
  commentMode,
  comment,
  onCommentChange,
  onCancelComment,
}: {
  row: ApprovalRow;
  busy: boolean;
  shifted: "left" | "right" | null;
  onApprove: () => void;
  onReject: () => void;
  commentMode: boolean;
  comment: string;
  onCommentChange: (v: string) => void;
  onCancelComment: () => void;
}) {
  const t = useT();
  const payload = row.payload;
  const urgency = typeof payload.urgency === "string" ? payload.urgency : null;

  return (
    <div
      className={`rounded-xl border-2 bg-card p-4 transition-transform duration-200 ${
        shifted === "right"
          ? "-translate-x-6 opacity-60 border-emerald-400"
          : shifted === "left"
            ? "translate-x-6 opacity-60 border-red-400"
            : "border-border"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="inline-block rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t(typeLabel(row.type))}
            {urgency ? ` - ${urgency}` : ""}
          </span>
          <p className="mt-1.5 font-semibold text-foreground">{row.title}</p>
        </div>
        {row.amount != null && (
          <p className="text-lg font-bold tabular-nums text-foreground shrink-0">{compactMoney(row.amount)}</p>
        )}
      </div>

      <div className="mt-2 text-xs text-muted-foreground space-y-0.5">
        <p>
          {t("By")} <span className="font-medium text-foreground">{row.requestedBy}</span> (
          {row.requestedByRole.replace(/_/g, " ").toLowerCase()}) - {row.projectName ?? t("Firm level")} -{" "}
          {fmtDateTime(row.requestedAt)}
        </p>
        {typeof payload.reason === "string" && payload.reason && <p>{t("Reason:")} {payload.reason}</p>}
        {typeof payload.remark === "string" && payload.remark && <p>{t("Remark:")} {payload.remark}</p>}
        {typeof payload.machineCode === "string" && payload.machineCode && <p>{t("Machine:")} {payload.machineCode}</p>}
      </div>

      {commentMode ? (
        <div className="mt-4 space-y-2">
          <Label htmlFor={`reject-note-${row.id}`} className="text-xs">
            {t("Rejection note (goes to the requester)")}
          </Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id={`reject-note-${row.id}`}
              value={comment}
              onChange={(e) => onCommentChange(e.target.value)}
              placeholder={t("Why is this rejected?")}
              className="h-10 flex-1 min-w-40"
            />
            <Button variant="destructive" onClick={onReject} disabled={busy || !comment.trim()}>
              <X className="h-4 w-4" /> {t("Reject")}
            </Button>
            <Button variant="ghost" onClick={onCancelComment}>
              {t("Cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-2">
          <Button
            onClick={onApprove}
            disabled={busy || !row.canDecide}
            className="flex-1 h-11 bg-emerald-600 hover:bg-emerald-700 gap-1.5"
            title={row.canDecide ? t("Approve") : t("No authority for this request")}
          >
            <Check className="h-4 w-4" /> {t("Approve")}
          </Button>
          <Button
            onClick={onReject}
            disabled={busy || !row.canDecide}
            variant="outline"
            className="flex-1 h-11 border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-500/10 gap-1.5"
            title={row.canDecide ? t("Reject") : t("No authority for this request")}
          >
            <X className="h-4 w-4" /> {t("Reject")}
          </Button>
        </div>
      )}
      {!row.canDecide && row.status === "PENDING" && (
        <p className="mt-2 text-[11px] text-muted-foreground/70">{t("Outside your authority. The CEO decides this one.")}</p>
      )}
    </div>
  );
}
