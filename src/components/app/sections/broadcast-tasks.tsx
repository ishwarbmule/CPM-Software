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
import { StatusBadge } from "@/components/app/shell";
import { Megaphone, Users } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

type BroadcastTask = {
  id: string;
  title: string;
  description: string | null;
  priority: string; // LOW | NORMAL | HIGH | URGENT
  assigneeId: string | null; // null = whole project team
  assignee: { name: string; role: string } | null;
  createdBy: { name: string };
  dueDate: string | null;
  status: string; // OPEN | IN_PROGRESS | COMPLETED
  completedAt: string | null;
  completionNote: string | null;
  createdAt: string;
};

type BroadcastCounts = {
  total: number;
  open: number;
  inProgress: number;
  completed: number;
  urgent: number;
  overdue: number;
};

type BroadcastResponse = { tasks: BroadcastTask[]; counts: BroadcastCounts };

type TeamMember = { userId: string; name: string; role: string };

const PRIORITIES: Array<[string, string]> = [
  ["LOW", "Low"],
  ["NORMAL", "Normal"],
  ["HIGH", "High"],
  ["URGENT", "Urgent"],
];

const PRIORITY_LABELS: Record<string, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
};

const PRIORITY_STYLES: Record<string, string> = {
  URGENT: "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30",
  HIGH: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
  NORMAL: "bg-muted text-muted-foreground border border-border",
  LOW: "bg-card text-muted-foreground border border-border",
};

const STATUS_RANK: Record<string, number> = { OPEN: 0, IN_PROGRESS: 1, COMPLETED: 2 };

function isOverdue(t: BroadcastTask): boolean {
  if (t.status === "COMPLETED" || !t.dueDate) return false;
  const d = new Date(t.dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d.getTime() < today.getTime();
}

/** SECTION: Broadcast Tasks - admin broadcasts a task to one member or the whole project team. */
export function BroadcastTasksSection({ session, projectId, isMirror }: SectionProps) {
  const role = session.user?.role ?? "";
  const isAdminSide = role === "CEO" || role === "MANAGER";

  const [data, setData] = useState<BroadcastResponse | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [busy, setBusy] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);

  // New broadcast form
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [assignee, setAssignee] = useState("TEAM"); // TEAM = whole project team; otherwise a member's userId
  const [dueDate, setDueDate] = useState("");

  // Completion note typed inline per task card
  const [notes, setNotes] = useState<Record<string, string>>({});
  const t = useT();

  const load = useCallback(async () => {
    try {
      const d = await api<BroadcastResponse>(`/api/broadcast-tasks?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error(t("Could not load broadcast tasks"));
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

  async function broadcast() {
    setBusy(true);
    try {
      await api("/api/broadcast-tasks", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          title: title.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
          priority,
          ...(assignee !== "TEAM" ? { assigneeId: assignee } : {}),
          ...(dueDate ? { dueDate: new Date(`${dueDate}T18:00:00`).toISOString() } : {}),
        }),
      });
      toast.success(assignee === "TEAM" ? t("Task broadcast to the whole team") : t("Task assigned"));
      setTitle("");
      setDescription("");
      setPriority("NORMAL");
      setAssignee("TEAM");
      setDueDate("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not broadcast the task"));
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(task: BroadcastTask, status: "OPEN" | "IN_PROGRESS" | "COMPLETED") {
    setActingId(task.id);
    try {
      const note = notes[task.id]?.trim();
      await api(`/api/broadcast-tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, ...(note ? { completionNote: note } : {}) }),
      });
      toast.success(
        status === "COMPLETED" ? t("Task marked completed") : status === "IN_PROGRESS" ? t("Task started") : t("Task reopened")
      );
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not update the task"));
    } finally {
      setActingId(null);
    }
  }

  async function remove(task: BroadcastTask) {
    setActingId(task.id);
    try {
      await api(`/api/broadcast-tasks/${task.id}`, { method: "DELETE" });
      toast.success(t("Task deleted"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not delete the task"));
    } finally {
      setActingId(null);
    }
  }

  const sorted = useMemo(() => {
    if (!data) return [];
    return [...data.tasks].sort(
      (a, b) =>
        (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [data]);

  const titleValid = title.trim().length >= 3;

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
      formTitle={isMirror ? t("Read-only mirrored project") : t("Broadcast a task")}
      historyTitle={t("Task history")}
      historyCount={data.tasks.length}
      form={
        isMirror ? (
          <div className="rounded-lg border border-border bg-muted/40 px-4 py-6 text-center">
            <p className="text-sm font-medium">{t("Mirrored from the GST firm")}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("This is a view-only copy - details, tasks and materials sync automatically from the original project. Raise requests from the GST firm.")}
            </p>
          </div>
        ) : isAdminSide ? (
          <div className="space-y-4">
            <Field label={t("Task title")}>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("e.g. Send today's pour plan to the site")}
              />
            </Field>
            <Field label={t("Details (optional)")}>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("What exactly needs to be done")}
                rows={3}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Priority")}>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map(([k, label]) => (
                      <SelectItem key={k} value={k}>
                        {t(label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("Due date (optional)")}>
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </Field>
            </div>
            <Field
              label={t("Assign to")}
              hint={assignee === "TEAM" ? t("Every active member of this project will be notified.") : undefined}
            >
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t("Pick an assignee")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TEAM">
                    <span className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" /> {t("Whole project team")}
                    </span>
                  </SelectItem>
                  {team.map((m) => (
                    <SelectItem key={m.userId} value={m.userId}>
                      {m.name} - {ROLE_LABELS[m.role] ?? m.role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Button
              onClick={broadcast}
              disabled={busy || !titleValid}
              className="w-full h-11 bg-blue-800 hover:bg-blue-900"
            >
              {busy ? t("Sending...") : t("Broadcast task")}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t("Read-only view: tasks are broadcast by the CEO or Manager.")}
          </p>
        )
      }
      history={
        <div className="px-4 py-3 space-y-3">
          {/* Counts strip */}
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {(
              [
                ["Open", data.counts.open],
                ["In progress", data.counts.inProgress],
                ["Completed", data.counts.completed],
                ["Urgent", data.counts.urgent],
                ["Overdue", data.counts.overdue],
              ] as Array<[string, number]>
            ).map(([label, value]) => (
              <div
                key={label}
                className={`rounded-lg border px-3 py-2 ${
                  label === "Overdue" && value > 0
                    ? "border-red-500/30 bg-red-500/10"
                    : label === "Urgent" && value > 0
                      ? "border-amber-500/30 bg-amber-500/10"
                      : "border-border bg-muted/60"
                }`}
              >
                <p className="text-[11px] text-muted-foreground">{t(label)}</p>
                <p className="text-base font-bold tabular-nums text-foreground">{value}</p>
              </div>
            ))}
          </div>

          {data.tasks.length === 0 ? (
            <div className="py-10 text-center">
              <Megaphone className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">{t("No tasks broadcast yet for this project.")}</p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {sorted.map((task) => {
                const overdue = isOverdue(task);
                return (
                  <li
                    key={task.id}
                    className={`rounded-lg border px-3.5 py-3 ${
                      overdue ? "border-red-500/30 bg-red-500/10/40" : "border-border bg-card hover:bg-muted"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-semibold text-foreground">{task.title}</p>
                          {task.assigneeId === null && (
                            <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-500/10 border border-blue-500/30 rounded-full px-2 py-0.5 flex items-center gap-1">
                              <Users className="h-3 w-3" /> {t("Team broadcast")}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                          <span className="font-medium text-muted-foreground">
                            {task.assigneeId === null ? t("Whole project team") : `${task.assignee?.name ?? "Member"} (${ROLE_LABELS[task.assignee?.role ?? ""] ?? task.assignee?.role ?? ""})`}
                          </span>
                          <span className="text-muted-foreground/50">&bull;</span>
                          <span>{t("By")} {task.createdBy.name}</span>
                          <span className="text-muted-foreground/50">&bull;</span>
                          <span>{fmtDate(task.createdAt)}</span>
                          {task.dueDate && (
                            <>
                              <span className="text-muted-foreground/50">&bull;</span>
                              <span className={overdue ? "text-red-700 dark:text-red-300 font-semibold" : ""}>
                                {t("Due {date}").replace("{date}", fmtDate(task.dueDate))}
                                {overdue ? ` - ${t("Overdue")}` : ""}
                              </span>
                            </>
                          )}
                        </p>
                        {task.description && (
                          <p className="text-sm text-foreground mt-1.5 whitespace-pre-wrap">{task.description}</p>
                        )}
                        {task.completionNote && (
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-1">
                            {t("Completed")}{task.completedAt ? ` ${fmtDate(task.completedAt)}` : ""}: {task.completionNote}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <StatusBadge status={task.status} />
                        <span
                          className={`text-[10px] font-medium rounded-full px-2 py-0.5 whitespace-nowrap ${PRIORITY_STYLES[task.priority] ?? "bg-muted text-muted-foreground border border-border"}`}
                        >
                          {t(PRIORITY_LABELS[task.priority] ?? task.priority)}
                        </span>
                      </div>
                    </div>

                    {isAdminSide && (
                      <div className="mt-2.5 pt-2.5 border-t border-dashed border-border flex flex-wrap items-center gap-2">
                        {task.status !== "COMPLETED" && (
                          <>
                            {task.status === "OPEN" && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs"
                                disabled={actingId === task.id}
                                onClick={() => setStatus(task, "IN_PROGRESS")}
                              >
                                {t("Start")}
                              </Button>
                            )}
                            <Input
                              value={notes[task.id] ?? ""}
                              onChange={(e) => setNotes((cur) => ({ ...cur, [task.id]: e.target.value }))}
                              placeholder={t("Completion note (optional)")}
                              className="h-8 flex-1 min-w-40 text-xs"
                              aria-label={`Completion note for ${task.title}`}
                            />
                            <Button
                              size="sm"
                              className="h-8 text-xs bg-emerald-700 hover:bg-emerald-800"
                              disabled={actingId === task.id}
                              onClick={() => setStatus(task, "COMPLETED")}
                            >
                              {t("Complete")}
                            </Button>
                          </>
                        )}
                        {task.status === "COMPLETED" && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs"
                            disabled={actingId === task.id}
                            onClick={() => setStatus(task, "OPEN")}
                          >
                            {t("Reopen")}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs text-red-700 dark:text-red-300 hover:text-red-700 dark:text-red-300 hover:bg-red-500/10 ml-auto"
                          disabled={actingId === task.id}
                          onClick={() => remove(task)}
                        >
                          {t("Delete")}
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      }
    />
  );
}
