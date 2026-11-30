"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, compactMoney, fmtDate, ROLE_LABELS, uploadFile } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/app/shell";
import { CheckCircle2, ClipboardCheck, MapPin, Circle, Camera, LogIn, LogOut, Megaphone } from "lucide-react";
import { toast } from "sonner";
import { useT, LanguageSwitcher } from "@/lib/i18n";

type ProjectLite = { id: string; name: string; progress: number; milestonesDone: number; milestonesTotal: number; status: string };
type ApprovalRow = { id: string; type: string; title: string; amount: number | null; status: string; projectName: string | null; requestedBy: string; requestedAt: string; canDecide: boolean };
type VerificationRow = { id: string; question: string; status: string; projectName: string; requestedBy: string; assignedToId: string; responseText: string | null };
type StaffAtt = { date: string; mode: string; checkInAt: string | null; checkOutAt: string | null } | null;

export function ManagerView({ userName, projectId }: { userName: string; projectId?: string | null }) {
  const [projects, setProjects] = useState<ProjectLite[] | null>(null);
  const [approvals, setApprovals] = useState<ApprovalRow[]>([]);
  const [delegation, setDelegation] = useState<{ maxAmount: number; expiresAt: string } | null>(null);
  const [verifications, setVerifications] = useState<VerificationRow[]>([]);
  const [attendance, setAttendance] = useState<StaffAtt>(null);
  const [busy, setBusy] = useState(false);
  const t = useT();

  const load = useCallback(async () => {
    try {
      // When a project is selected, append ?projectId= to project-aware endpoints.
      // NOTE: /api/approvals and /api/verifications do not filter on this param server-side
      // yet; the param is harmless today and starts filtering once support lands.
      const scope = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";
      const [p, a, v, s] = await Promise.all([
        api<{ projects: ProjectLite[] }>("/api/projects"),
        api<{ approvals: ApprovalRow[]; delegation: { maxAmount: number; expiresAt: string } | null }>(`/api/approvals${scope}`),
        api<{ verifications: VerificationRow[] }>(`/api/verifications${scope}`),
        api<{ today: StaffAtt }>("/api/attendance/staff"),
      ]);
      setProjects(p.projects);
      setApprovals(a.approvals.filter((x) => x.status === "PENDING"));
      setDelegation(a.delegation);
      setVerifications(v.verifications);
      setAttendance(s.today);
    } catch {
      toast.error(t("Could not load your workspace"));
    }
  }, [projectId, t]);

  useEffect(() => { load(); }, [load]);

  async function decide(row: ApprovalRow, decision: "APPROVE" | "REJECT") {
    setBusy(true);
    try {
      await api("/api/approvals/decide", { method: "POST", body: JSON.stringify({ approvalId: row.id, decision }) });
      toast.success(decision === "APPROVE" ? t("Approved") : t("Rejected"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not record the decision"));
    } finally { setBusy(false); }
  }

  async function check(mode: "OFFICE" | "SITE" | "WFH", action: "IN" | "OUT") {
    setBusy(true);
    try {
      await api("/api/attendance/staff", { method: "POST", body: JSON.stringify({ mode, action }) });
      toast.success(action === "IN" ? `${t("Checked in")} (${mode})` : t("Checked out"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not record attendance"));
    } finally { setBusy(false); }
  }

  const pendingVerifications = verifications.filter((v) => v.status === "OPEN" && v.assignedToId);

  return (
    <div className="space-y-8">
      {/* Language switcher (this view has no header bar of its own) */}
      <div className="flex justify-end">
        <LanguageSwitcher className="shrink-0" />
      </div>

      {/* Attendance */}
      <section aria-label="Your attendance">
        <div className="bg-card rounded-lg border border-border p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">{t("Your attendance")}, {userName.split(" ")[0]}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {attendance?.checkInAt ? `${t("Checked in")} ${new Date(attendance.checkInAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} (${attendance.mode})${attendance.checkOutAt ? ` - ${t("out at")} ${new Date(attendance.checkOutAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : ""}` : t("Not checked in today")}
            </p>
          </div>
          <div className="flex gap-2">
            {!attendance?.checkInAt ? (
              <>
                <Button size="sm" onClick={() => check("SITE", "IN")} disabled={busy} className="gap-1.5"><MapPin className="h-4 w-4" /> {t("Check in at site")}</Button>
                <Button size="sm" variant="outline" onClick={() => check("OFFICE", "IN")} disabled={busy}>{t("Check in at office")}</Button>
                <Button size="sm" variant="outline" onClick={() => check("WFH", "IN")} disabled={busy}>{t("WFH")}</Button>
              </>
            ) : (
              <Button size="sm" variant="outline" onClick={() => check(attendance.mode as "OFFICE" | "SITE" | "WFH", "OUT")} disabled={busy || !!attendance.checkOutAt} className="gap-1.5"><LogOut className="h-4 w-4" /> {t("Check out")}</Button>
            )}
          </div>
        </div>
      </section>

      {/* Team tasks for the selected project (compact strip) */}
      {projectId ? <TeamTasksStrip projectId={projectId} /> : null}

      {/* Projects */}
      <section aria-label="Assigned projects">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{t("Assigned projects")}</h2>
        {!projects ? (
          <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}</div>
        ) : projects.length === 0 ? (
          <div className="bg-card rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {t("No projects assigned to you yet. The CEO assigns projects from the Admin software.")}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {projects.map((p) => (
              <div key={p.id} className="bg-card rounded-lg border border-border p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-foreground truncate">{p.name}</p>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-3"><Progress value={p.progress} className="h-2" /></div>
                <p className="text-xs text-muted-foreground mt-1.5">{p.progress}% ({p.milestonesDone}/{p.milestonesTotal} {t("milestones")})</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Delegated approvals */}
      <section aria-label="Delegated approvals">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{t("Delegated approvals")} ({approvals.filter((a) => a.canDecide).length})</h2>
        {delegation && (
          <p className="text-xs text-blue-800 dark:text-blue-200 bg-blue-500/10 border border-blue-500/30 rounded-lg px-3 py-2 mb-3">
            {t("You can approve up to")} {compactMoney(delegation.maxAmount)} {t("until")} {fmtDate(delegation.expiresAt)}.
          </p>
        )}
        {approvals.length === 0 ? (
          <div className="bg-card rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            <ClipboardCheck className="h-6 w-6 text-muted-foreground/50 mx-auto mb-2" /> {t("Nothing waiting on you.")}
          </div>
        ) : (
          <div className="space-y-3 max-w-2xl">
            {approvals.map((a) => (
              <div key={a.id} className="bg-card rounded-lg border border-border p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-blue-700 dark:text-blue-300 font-medium uppercase">{a.type.replace(/_/g, " ")}</p>
                    <p className="font-medium text-foreground text-sm mt-0.5">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{a.projectName} - by {a.requestedBy}</p>
                  </div>
                  {a.amount != null && <p className="tabular-nums font-bold">{compactMoney(a.amount)}</p>}
                </div>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => decide(a, "APPROVE")} disabled={busy || !a.canDecide} className="bg-emerald-600 hover:bg-emerald-700 gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> {t("Approve")}</Button>
                  <Button size="sm" variant="outline" onClick={() => decide(a, "REJECT")} disabled={busy || !a.canDecide} className="border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-500/10">{t("Reject")}</Button>
                  {!a.canDecide && <p className="text-xs text-muted-foreground/70 self-center">{t("Outside your delegation")}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Verification tasks */}
      <section aria-label="Verification requests">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{t("Verification requests")}</h2>
        <div className="bg-card rounded-lg border border-border divide-y divide-border/60 max-w-2xl max-h-72 overflow-y-auto">
          {verifications.length === 0 && <p className="px-4 py-6 text-sm text-muted-foreground text-center">{t("None yet. Ask an engineer to verify ground reality with a photo.")}</p>}
          {verifications.map((v) => (
            <div key={v.id} className="px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-foreground">{v.question}</p>
                <StatusBadge status={v.status} />
              </div>
              <p className="text-xs text-muted-foreground mt-1">{v.projectName} - {t("asked by")} {v.requestedBy}{v.responseText ? ` - ${t("answer")}: ${v.responseText}` : ""}</p>
            </div>
          ))}
        </div>
        {pendingVerifications.length === 0 && verifications.length === 0 && <p className="text-xs text-muted-foreground/70 mt-2">{t("Request verification from the Admin software when you cannot visit a site.")}</p>}
      </section>
    </div>
  );
}

type BTask = {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  assigneeId: string | null;
  assignee: { name: string; role: string } | null;
  createdBy: { name: string };
  dueDate: string | null;
  status: string;
  completedAt: string | null;
  completionNote: string | null;
  createdAt: string;
  project: { name: string; code: string };
};

type TeamMember = { userId: string; name: string; role: string };

type TaskCounts = { total: number; open: number; inProgress: number; completed: number; urgent: number; overdue: number };

/** Compact team-tasks strip: open/urgent counts, top open tasks and a quick broadcast form. */
function TeamTasksStrip({ projectId }: { projectId: string }) {
  const [tasks, setTasks] = useState<BTask[] | null>(null);
  const [counts, setCounts] = useState<TaskCounts | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [assignee, setAssignee] = useState("__team");
  const [dueDate, setDueDate] = useState("");
  const [busy, setBusy] = useState(false);
  const t = useT();

  const load = useCallback(async () => {
    try {
      const [tk, m] = await Promise.all([
        api<{ tasks: BTask[]; counts: TaskCounts }>(`/api/broadcast-tasks?projectId=${encodeURIComponent(projectId)}`),
        api<{ team: TeamMember[] }>(`/api/projects/${encodeURIComponent(projectId)}/assignments`),
      ]);
      setTasks(tk.tasks);
      setCounts(tk.counts);
      setTeam(m.team);
    } catch {
      toast.error(t("Could not load team tasks"));
    }
  }, [projectId, t]);

  useEffect(() => { load(); }, [load]);

  async function broadcast() {
    if (title.trim().length < 3) { toast.error(t("Task title needs at least 3 characters")); return; }
    setBusy(true);
    try {
      await api("/api/broadcast-tasks", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          title: title.trim(),
          priority,
          ...(assignee !== "__team" ? { assigneeId: assignee } : {}),
          ...(dueDate ? { dueDate } : {}),
        }),
      });
      toast.success(assignee === "__team" ? t("Task broadcast to the whole team") : t("Task assigned"));
      setTitle("");
      setDueDate("");
      setPriority("NORMAL");
      setAssignee("__team");
      setFormOpen(false);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not broadcast the task"));
    } finally {
      setBusy(false);
    }
  }

  const topOpen = (tasks ?? []).filter((t) => t.status !== "COMPLETED").slice(0, 3);

  return (
    <section aria-label="Team tasks">
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{t("Team tasks")}</h2>
      <div className="bg-card rounded-lg border border-border p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          <span className="text-foreground"><span className="font-bold tabular-nums text-foreground">{counts ? counts.open : "-"}</span> {t("open")}</span>
          <span className="text-amber-700 dark:text-amber-300"><span className="font-bold tabular-nums">{counts ? counts.urgent : "-"}</span> {t("urgent")}</span>
          <span className="text-sky-700 dark:text-sky-300"><span className="font-bold tabular-nums">{counts ? counts.inProgress : "-"}</span> {t("in progress")}</span>
          <span className="text-red-700 dark:text-red-300"><span className="font-bold tabular-nums">{counts ? counts.overdue : "-"}</span> {t("overdue")}</span>
          <Button size="sm" variant="outline" onClick={() => setFormOpen((v) => !v)} className="ml-auto gap-1.5" aria-expanded={formOpen}>
            <Megaphone className="h-3.5 w-3.5" /> {formOpen ? t("Close") : t("New task")}
          </Button>
        </div>

        {tasks === null ? (
          <Skeleton className="h-16 rounded-lg" />
        ) : topOpen.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("No open tasks for this project. Broadcast one so the field team sees it in their app.")}</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {topOpen.map((task) => (
              <li key={task.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-foreground truncate">{task.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {task.assigneeId === null ? t("Whole team") : (task.assignee?.name ?? t("Member"))}
                    {task.dueDate ? ` - ${t("due")} ${fmtDate(task.dueDate)}` : ""}
                    {` - by ${task.createdBy.name}`}
                  </p>
                </div>
                <StatusBadge status={task.priority} />
              </li>
            ))}
          </ul>
        )}

        {formOpen && (
          <div className="border-t border-border/60 pt-3 grid gap-3 sm:grid-cols-2 text-sm">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t("Task title")}</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("e.g. Pour concrete for slab B by Friday")} aria-label="Task title" />
            </div>
            <div className="space-y-1.5">
              <Label>{t("Priority")}</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">{t("Low")}</SelectItem>
                  <SelectItem value="NORMAL">{t("Normal")}</SelectItem>
                  <SelectItem value="HIGH">{t("High")}</SelectItem>
                  <SelectItem value="URGENT">{t("Urgent")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("Assign to")}</Label>
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__team">{t("Whole team (broadcast)")}</SelectItem>
                  {team.map((m) => <SelectItem key={m.userId} value={m.userId}>{m.name} ({ROLE_LABELS[m.role] ?? m.role})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("Due date (optional)")}</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} aria-label="Due date" />
            </div>
            <div className="flex items-end">
              <Button onClick={broadcast} disabled={busy} className="h-10 bg-blue-800 hover:bg-blue-900 gap-1.5 w-full sm:w-auto">
                <Megaphone className="h-4 w-4" /> {busy ? t("Sending...") : t("Broadcast task")}
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground/70 sm:col-span-2">{t("Team members see this task in their field app and can start and complete it.")}</p>
          </div>
        )}
      </div>
    </section>
  );
}

export { LogIn, Circle, Camera };
