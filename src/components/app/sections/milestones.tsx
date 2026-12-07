"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, fmtDate } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/app/shell";
import { CalendarDays, Layers } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

type MilestoneRow = {
  id: string;
  name: string;
  targetDate: string;
  weightage: number;
  status: string; // PENDING | IN_PROGRESS | COMPLETED
  completionDate: string | null;
  order: number;
};

type MilestonesResponse = { milestones: MilestoneRow[]; projectName: string };

const STATUS_OPTIONS = ["PENDING", "IN_PROGRESS", "COMPLETED"] as const;

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
};

function isMilestoneOverdue(m: MilestoneRow): boolean {
  return m.status !== "COMPLETED" && new Date(m.targetDate).getTime() < Date.now();
}

/** SECTION: Milestones. Left = add milestone (CEO), right = weighted milestone tracker. */
export function MilestonesSection({ session, projectId }: SectionProps) {
  const t = useT();
  const [data, setData] = useState<MilestonesResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyStatusId, setBusyStatusId] = useState<string | null>(null);

  // Add milestone form
  const [name, setName] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [weightage, setWeightage] = useState("10");
  const [order, setOrder] = useState("");

  const role = session.user?.role ?? "";
  const canAdd = role === "CEO";
  const canUpdateStatus = role === "CEO" || role === "MANAGER";

  const load = useCallback(async () => {
    try {
      const d = await api<MilestonesResponse>(`/api/projects/${projectId}/milestones`);
      setData(d);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof ApiCallError ? e.message : t("Could not load milestones"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  async function addMilestone() {
    const w = Number(weightage);
    if (name.trim().length < 2) { toast.error(t("Milestone name is required")); return; }
    if (!targetDate) { toast.error(t("Pick a target date")); return; }
    if (!Number.isFinite(w) || w < 0 || w > 100) { toast.error(t("Weightage must be between 0 and 100")); return; }
    if (order.trim() && (!Number.isFinite(Number(order)) || Number(order) < 0)) {
      toast.error(t("Order must be a number (0 or more)"));
      return;
    }
    setBusy(true);
    try {
      await api(`/api/projects/${projectId}/milestones`, {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          targetDate: new Date(targetDate),
          weightage: w,
          order: order.trim() ? Number(order) : undefined,
        }),
      });
      toast.success(t("Milestone added"));
      setName("");
      setTargetDate("");
      setWeightage("10");
      setOrder("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not add the milestone"));
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(m: MilestoneRow, status: string) {
    setBusyStatusId(m.id);
    try {
      await api(`/api/milestones/${m.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast.success(t("{name}: {status}").replace("{name}", m.name).replace("{status}", t(STATUS_LABELS[status] ?? status).toLowerCase()));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not update the milestone"));
    } finally {
      setBusyStatusId(null);
    }
  }

  if (loadError && !data) {
    return (
      <div className="bg-card rounded-xl border border-border p-10 text-center max-w-lg mx-auto">
        <Layers className="h-9 w-9 text-muted-foreground/50 mx-auto mb-3" />
        <p className="text-sm font-medium text-foreground">{t("Could not open milestones")}</p>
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

  const milestones = data.milestones;
  const totalWeight = milestones.reduce((a, m) => a + m.weightage, 0);
  const doneWeight = milestones.reduce((a, m) => a + (m.status === "COMPLETED" ? m.weightage : 0), 0);
  const weighted = totalWeight > 0 ? Math.round((doneWeight / totalWeight) * 100) : 0;
  const doneCount = milestones.filter((m) => m.status === "COMPLETED").length;
  const overdueCount = milestones.filter(isMilestoneOverdue).length;

  return (
    <Workbench
      formTitle={t("Add milestone")}
      historyTitle={`${t("Milestones")} \u2014 ${data.projectName || t("project")}`}
      historyCount={milestones.length}
      form={
        canAdd ? (
          <div className="space-y-4">
            <Field label={t("Milestone name")}>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Plinth beam completed")} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Target date")}>
                <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
              </Field>
              <Field label={t("Weightage (%)")}>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100}
                  value={weightage}
                  onChange={(e) => setWeightage(e.target.value)}
                />
              </Field>
            </div>
            <Field label={t("Order (optional)")} hint={t("Position in the sequence. Leave blank to append at the end.")}>
              <Input
                type="number"
                min={0}
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                placeholder={t("Auto")}
              />
            </Field>
            <p className="text-xs text-muted-foreground">
              {t("Weighted progress = completed weightage ÷ total weightage. Field engineers post percent-complete against milestones from the site apps.")}
            </p>
            <Button
              onClick={addMilestone}
              disabled={busy}
              className="w-full h-11 bg-blue-800 hover:bg-blue-900"
            >
              {busy ? t("Adding...") : t("Add milestone")}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t("Milestones are added by the CEO")}
            {canUpdateStatus ? t("; you can update their status from the list.") : "."}
          </p>
        )
      }
      history={
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border border-border px-3 py-2.5">
              <p className="text-xs text-muted-foreground">{t("Weighted progress")}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{weighted}%</p>
            </div>
            <div className="rounded-lg border border-border px-3 py-2.5">
              <p className="text-xs text-muted-foreground">{t("Milestones done")}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {doneCount}/{milestones.length}
              </p>
            </div>
            <div className="rounded-lg border border-border px-3 py-2.5">
              <p className="text-xs text-muted-foreground">{t("Total weightage")}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{Math.round(totalWeight)}%</p>
            </div>
            <div
              className={`rounded-lg border px-3 py-2.5 ${
                overdueCount > 0 ? "bg-red-500/10 border-red-500/30" : "border-border"
              }`}
            >
              <p className="text-xs text-muted-foreground">{t("Overdue")}</p>
              <p
                className={`mt-1 text-lg font-bold tabular-nums ${
                  overdueCount > 0 ? "text-red-700 dark:text-red-300" : "text-foreground"
                }`}
              >
                {overdueCount}
              </p>
            </div>
          </div>

          {milestones.length === 0 ? (
            <div className="p-8 text-center">
              <Layers className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {t("No milestones yet. Add milestones with target dates and weightage to drive weighted progress.")}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60 rounded-lg border border-border">
              {milestones.map((m) => (
                <li key={m.id} className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-muted">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      <span className="text-muted-foreground/70 tabular-nums mr-1.5">#{m.order + 1}</span>
                      {m.name}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 flex-wrap mt-0.5">
                      <CalendarDays className="h-3 w-3" />
                      {t("Target {x}").replace("{x}", fmtDate(m.targetDate))}
                      {isMilestoneOverdue(m) && <span className="text-red-600 dark:text-red-400 font-medium">&mdash; {t("Overdue")}</span>}
                      {" \u00B7 "}{t("weight")} {Math.round(m.weightage)}%
                      {m.status === "COMPLETED" && m.completionDate && (
                        <span className="text-emerald-700 dark:text-emerald-300">{" \u00B7 "}{t("completed")} {fmtDate(m.completionDate)}</span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Progress
                      value={m.status === "COMPLETED" ? 100 : m.status === "IN_PROGRESS" ? 50 : 0}
                      className="h-1.5 w-16"
                      aria-hidden="true"
                    />
                    <StatusBadge status={m.status} />
                    {canUpdateStatus && (
                      <Select
                        value={m.status}
                        onValueChange={(v) => updateStatus(m, v)}
                        disabled={busyStatusId === m.id}
                      >
                        <SelectTrigger
                          size="sm"
                          className="h-8 w-[130px] bg-card"
                          aria-label={`Update status for ${m.name}`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_OPTIONS.map((s) => (
                            <SelectItem key={s} value={s}>
                              {t(STATUS_LABELS[s] ?? s.replace(/_/g, " "))}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      }
    />
  );
}
