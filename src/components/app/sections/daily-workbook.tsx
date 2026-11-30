"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiCallError, fmtDate, ROLE_LABELS } from "@/lib/client";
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
import { NotebookPen } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

type WorkbookEntry = {
  id: string;
  userId: string;
  date: string;
  workType: string; // SITE_WORK | PLANNING | SUPERVISION | MACHINE_WORK | BILLING | OTHER
  hoursWorked: number;
  workDone: string;
  location: string | null;
  remarks: string | null;
  user: { name: string; role: string };
  project: { name: string; code: string };
};

type WorkbookTotals = { hours: number; days: number; members: number; todayHours: number };

type WorkbookResponse = { entries: WorkbookEntry[]; totals: WorkbookTotals };

type TeamMember = { userId: string; name: string; role: string };

const WORK_TYPES: Array<[string, string]> = [
  ["SITE_WORK", "Site work"],
  ["PLANNING", "Planning"],
  ["SUPERVISION", "Supervision"],
  ["MACHINE_WORK", "Machine work"],
  ["BILLING", "Billing"],
  ["OTHER", "Other"],
];

const workTypeLabel = (t: string) => WORK_TYPES.find(([k]) => k === t)?.[1] ?? t;

const WORK_TYPE_STYLES: Record<string, string> = {
  SITE_WORK: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/30",
  PLANNING: "bg-purple-50 text-purple-800 border border-purple-200",
  SUPERVISION: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
  MACHINE_WORK: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30",
  BILLING: "bg-muted text-muted-foreground border border-border",
  OTHER: "bg-muted text-muted-foreground border border-border",
};

/** SECTION: Daily Workbook - which team member did what work on which dates. */
export function DailyWorkbookSection({ session, projectId }: SectionProps) {
  const role = session.user?.role ?? "";
  const isAdminSide = role === "CEO" || role === "MANAGER";

  const [data, setData] = useState<WorkbookResponse | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [busy, setBusy] = useState(false);

  // New entry form
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logFor, setLogFor] = useState("SELF"); // SELF = myself; otherwise a member's userId
  const [workType, setWorkType] = useState("SITE_WORK");
  const [hours, setHours] = useState("8");
  const [workDone, setWorkDone] = useState("");
  const [location, setLocation] = useState("");
  const [remarks, setRemarks] = useState("");

  // Lightweight history filters
  const [memberFilter, setMemberFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const t = useT();

  const load = useCallback(async () => {
    try {
      const d = await api<WorkbookResponse>(`/api/daily-workbook?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error(t("Could not load the daily workbook"));
    }
  }, [projectId]);

  const loadTeam = useCallback(async () => {
    try {
      const d = await api<{ team: TeamMember[] }>(`/api/projects/${projectId}/assignments`);
      setTeam(d.team);
    } catch {
      setTeam([]);
    }
  }, [projectId]);

  useEffect(() => {
    load();
    loadTeam();
  }, [load, loadTeam]);

  async function saveEntry() {
    setBusy(true);
    try {
      await api("/api/daily-workbook", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          date: new Date(`${date}T09:00:00`).toISOString(),
          workType,
          hoursWorked: Number(hours),
          workDone: workDone.trim(),
          ...(location.trim() ? { location: location.trim() } : {}),
          ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
          ...(isAdminSide && logFor !== "SELF" ? { userId: logFor } : {}),
        }),
      });
      toast.success(t("Workbook entry added"));
      setWorkDone("");
      setLocation("");
      setRemarks("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not add the workbook entry"));
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => {
    if (!data) return [];
    const filterDay = dateFilter ? new Date(`${dateFilter}T00:00:00`).toDateString() : null;
    return data.entries.filter((e) => {
      if (memberFilter !== "ALL" && e.userId !== memberFilter) return false;
      if (filterDay && new Date(e.date).toDateString() !== filterDay) return false;
      return true;
    });
  }, [data, memberFilter, dateFilter]);

  const dayGroups = useMemo(() => {
    const map = new Map<string, WorkbookEntry[]>();
    for (const e of filtered) {
      const key = new Date(e.date).toDateString();
      const list = map.get(key);
      if (list) list.push(e);
      else map.set(key, [e]);
    }
    return Array.from(map.entries()).sort(
      (a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime()
    );
  }, [filtered]);

  const entryValid = Boolean(date) && Number(hours) >= 0.5 && Number(hours) <= 24 && workDone.trim().length >= 3;

  if (!data) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  return (
    <Workbench
      formTitle={t("New workbook entry")}
      historyTitle={t("Workbook history")}
      historyCount={data.entries.length}
      form={
        isAdminSide ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Date")}>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label={t("Work type")}>
                <Select value={workType} onValueChange={setWorkType}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {WORK_TYPES.map(([k, label]) => (
                      <SelectItem key={k} value={k}>
                        {t(label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label={t("Log for")} hint={t("Pick a team member to log their work on their behalf.")}>
              <Select value={logFor} onValueChange={setLogFor}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t("Who did the work?")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SELF">{t("Myself")} ({session.user?.name ?? "me"})</SelectItem>
                  {team.map((m) => (
                    <SelectItem key={m.userId} value={m.userId}>
                      {m.name} - {ROLE_LABELS[m.role] ?? m.role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("Hours worked")} hint={t("Between 0.5 and 24 hours.")}>
              <Input
                type="number"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                min="0.5"
                max="24"
                step="0.5"
              />
            </Field>
            <Field label={t("Work done")}>
              <Textarea
                value={workDone}
                onChange={(e) => setWorkDone(e.target.value)}
                placeholder={t("e.g. Casting of footing F-12, 3 columns tied and shuttered")}
                rows={3}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Location (optional)")}>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={t("e.g. Block A, ground floor")}
                />
              </Field>
              <Field label={t("Remarks (optional)")}>
                <Input
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder={t("Anything worth noting")}
                />
              </Field>
            </div>
            <Button
              onClick={saveEntry}
              disabled={busy || !entryValid}
              className="w-full h-11 bg-blue-800 hover:bg-blue-900"
            >
              {busy ? t("Saving...") : t("Add workbook entry")}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t("Read-only view: workbook entries are logged by the CEO, Manager or the team member from the field app.")}
          </p>
        )
      }
      history={
        <div className="px-4 py-3 space-y-3">
          {/* Lightweight filters */}
          <div className="flex flex-wrap items-center gap-2">
            <Select value={memberFilter} onValueChange={setMemberFilter}>
              <SelectTrigger size="sm" className="w-[180px] bg-card" aria-label="Filter by member">
                <SelectValue placeholder={t("All members")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{t("All members")}</SelectItem>
                {team.map((m) => (
                  <SelectItem key={m.userId} value={m.userId}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-8 w-[160px] bg-card text-xs"
              aria-label="Filter by date"
            />
            {(memberFilter !== "ALL" || dateFilter) && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs text-muted-foreground"
                onClick={() => {
                  setMemberFilter("ALL");
                  setDateFilter("");
                }}
              >
                {t("Clear")}
              </Button>
            )}
          </div>

          {/* Totals strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
              ["Total hours", `${data.totals.hours}`],
              ["Days", `${data.totals.days}`],
              ["Members", `${data.totals.members}`],
              ["Today hours", `${data.totals.todayHours}`],
              ] as Array<[string, string]>
            ).map(([label, value]) => (
              <div key={label} className="rounded-lg border border-border bg-muted/60 px-3 py-2">
                <p className="text-[11px] text-muted-foreground">{t(label)}</p>
                <p className="text-base font-bold tabular-nums text-foreground">{value}</p>
              </div>
            ))}
          </div>

          {/* Entries grouped by date, descending */}
          {data.entries.length === 0 ? (
            <div className="py-10 text-center">
              <NotebookPen className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">{t("No workbook entries yet for this project.")}</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-muted-foreground">{t("No entries match the current filters.")}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {dayGroups.map(([dayKey, entries]) => {
                const dayHours = Math.round(entries.reduce((a, e) => a + e.hoursWorked, 0) * 10) / 10;
                return (
                  <div key={dayKey}>
                    <div className="flex items-center justify-between gap-2 border-b border-border pb-1.5 mb-2">
                      <p className="text-xs font-semibold text-foreground">{fmtDate(dayKey)}</p>
                      <span className="text-[11px] font-medium text-muted-foreground bg-muted rounded-full px-2 py-0.5 tabular-nums">
                        {dayHours} h
                      </span>
                    </div>
                    <ul className="space-y-2">
                      {entries.map((e) => (
                        <li key={e.id} className="rounded-lg border border-border bg-card px-3 py-2.5 hover:bg-muted">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">
                                {e.user.name}
                                <span className="text-[11px] font-normal text-muted-foreground ml-1.5">
                                  {ROLE_LABELS[e.user.role] ?? e.user.role}
                                </span>
                              </p>
                              <p className="text-sm text-foreground mt-0.5">{e.workDone}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`text-[11px] font-medium rounded-full px-2 py-0.5 whitespace-nowrap ${
                                  WORK_TYPE_STYLES[e.workType] ?? "bg-muted text-muted-foreground border border-border"
                                }`}
                              >
                                {t(workTypeLabel(e.workType))}
                              </span>
                              <span className="text-[11px] font-semibold text-foreground bg-muted rounded-full px-2 py-0.5 tabular-nums whitespace-nowrap">
                                {e.hoursWorked} h
                              </span>
                            </div>
                          </div>
                          {(e.location || e.remarks) && (
                            <p className="text-[11px] text-muted-foreground mt-1 flex flex-wrap gap-x-3">
                              {e.location && <span>{t("Location:")} {e.location}</span>}
                              {e.remarks && <span>{t("Remarks:")} {e.remarks}</span>}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      }
    />
  );
}
