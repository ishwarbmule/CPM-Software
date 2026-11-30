"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiCallError, fmtDate, ROLE_LABELS, type Session } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { KeyRound, Pencil, Trash2, UserCog, Users } from "lucide-react";
import { toast } from "sonner";
import { Field, Workbench } from "@/components/app/sections/workbench";
import { useT } from "@/lib/i18n";

type UserRow = {
  id: string;
  username: string;
  name: string;
  role: string;
  phone: string | null;
  active: boolean;
  createdAt: string;
};
type Assignment = { userId: string; projectId: string; projectName: string };
type ProjectRef = { id: string; name: string; code: string; status: string };

const ROLES = ["MANAGER", "SITE_ENGINEER", "SUPERVISOR", "MACHINE_OPERATOR", "FINANCE", "AUDITOR"] as const;

const ROLE_BADGE: Record<string, string> = {
  CEO: "bg-stone-900 text-white border border-stone-900 hover:bg-stone-900 dark:bg-white dark:text-stone-900 dark:border-white",
  MANAGER: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/15",
  SITE_ENGINEER: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/15",
  SUPERVISOR: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30 hover:bg-orange-500/15",
  MACHINE_OPERATOR: "bg-muted text-foreground border border-border hover:bg-muted",
  FINANCE: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30 hover:bg-teal-500/15",
  AUDITOR: "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 hover:bg-red-500/15",
  ANALYST: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30 hover:bg-violet-500/15",
};

const FIRM_WIDE_ROLES = new Set(["CEO", "FINANCE", "AUDITOR", "ANALYST"]);
// Operational roles get their access through project assignments.
const ASSIGNABLE_ROLES = new Set(["MANAGER", "SITE_ENGINEER", "SUPERVISOR", "MACHINE_OPERATOR"]);

/**
 * TEAM ACCOUNT MANAGEMENT (shared)
 * Used by the separate Admin Panel (/?portal=admin -> Team Accounts) and the
 * main app's Team Users section. Create / edit / delete / activate accounts,
 * set the role (access level), reset passwords and control per-project access.
 */
export function TeamManager({ session }: { session: Session }) {
  const t = useT();
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [projects, setProjects] = useState<ProjectRef[]>([]);
  const [busy, setBusy] = useState(false);

  // Add-member form
  const [form, setForm] = useState({ name: "", username: "", role: "MANAGER", password: "", phone: "" });
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  // Edit dialog
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [edit, setEdit] = useState({ name: "", phone: "", role: "MANAGER", password: "", active: true });
  const [editAssignments, setEditAssignments] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  // Delete confirm
  const [deleting, setDeleting] = useState<UserRow | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, p] = await Promise.all([
        api<{ users: UserRow[]; assignments: Assignment[] }>("/api/users"),
        api<{ projects: ProjectRef[] }>("/api/projects").catch(() => ({ projects: [] as ProjectRef[] })),
      ]);
      setUsers(d.users);
      setAssignments(d.assignments);
      setProjects(p.projects ?? []);
    } catch {
      toast.error(t("Could not load the team directory"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function create() {
    setBusy(true);
    try {
      await api("/api/users", { method: "POST", body: JSON.stringify(form) });
      toast.success(t("Account created"));
      setForm({ name: "", username: "", role: "MANAGER", password: "", phone: "" });
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not create the account"));
    } finally {
      setBusy(false);
    }
  }

  function openEdit(u: UserRow) {
    setEditing(u);
    setEdit({ name: u.name, phone: u.phone ?? "", role: u.role, password: "", active: u.active });
    const mine = new Set(assignments.filter((a) => a.userId === u.id).map((a) => a.projectId));
    setEditAssignments(mine);
  }

  async function saveEdit() {
    if (!editing) return;
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        name: edit.name.trim(),
        phone: edit.phone.trim(),
        role: edit.role,
        active: edit.active,
      };
      if (edit.password.trim()) body.password = edit.password.trim();
      await api(`/api/users/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });

      // Access options: sync per-project assignments (operational roles only).
      if (ASSIGNABLE_ROLES.has(edit.role)) {
        const before = new Set(assignments.filter((a) => a.userId === editing.id).map((a) => a.projectId));
        const ops: Promise<unknown>[] = [];
        for (const pid of editAssignments) {
          if (!before.has(pid)) {
            ops.push(api(`/api/projects/${pid}/assignments`, { method: "POST", body: JSON.stringify({ userId: editing.id }) }));
          }
        }
        for (const pid of before) {
          if (!editAssignments.has(pid)) {
            ops.push(api(`/api/projects/${pid}/assignments`, { method: "DELETE", body: JSON.stringify({ userId: editing.id }) }));
          }
        }
        await Promise.all(ops);
      }

      toast.success(t("Member updated"));
      setEditing(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the changes"));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u: UserRow) {
    try {
      await api(`/api/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ active: !u.active }) });
      toast.success(u.active ? t("Member deactivated") : t("Member activated"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not update the account"));
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletingBusy(true);
    try {
      await api(`/api/users/${deleting.id}`, { method: "DELETE" });
      toast.success(t("Member removed"));
      setDeleting(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not delete the account"));
    } finally {
      setDeletingBusy(false);
    }
  }

  const valid =
    form.name.trim().length >= 2 &&
    form.username.trim().length >= 3 &&
    ROLES.includes(form.role as (typeof ROLES)[number]) &&
    form.password.length >= 4;

  const editValid = editing && edit.name.trim().length >= 2;

  const projectsByUser = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const a of assignments) {
      const list = m.get(a.userId) ?? [];
      list.push(a.projectName);
      m.set(a.userId, list);
    }
    return m;
  }, [assignments]);

  return (
    <div className="space-y-5">
      <Workbench
        formTitle={t("Add team member")}
        historyTitle={t("Team directory")}
        historyCount={users?.length}
        form={
          <div className="space-y-4">
            <Field label="Full name">
              <Input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="e.g. Ramesh Yadav"
                autoComplete="off"
              />
            </Field>
            <Field label={t("Username")} hint={t("Used to sign in. Lowercase letters and numbers, no spaces.")}>
              <Input
                value={form.username}
                onChange={(e) => set("username", e.target.value)}
                placeholder="e.g. ramesh.y"
                autoComplete="off"
              />
            </Field>
            <Field label={t("Access level (role)")} hint={t("The role decides which sections the member can open.")}>
              <Select value={form.role} onValueChange={(v) => set("role", v)}>
                <SelectTrigger className="w-full" aria-label="Role for the new member">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABELS[r] ?? r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("Temporary password")} hint={t("At least 4 characters. Share it privately; the member signs in with it.")}>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                placeholder={t("Min 4 characters")}
                autoComplete="new-password"
              />
            </Field>
            <Field label={t("Phone (optional)")}>
              <Input
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="e.g. 98100 00000"
                inputMode="tel"
              />
            </Field>
            <Button onClick={create} disabled={busy || !valid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
              {busy ? t("Creating...") : t("Create account")}
            </Button>
          </div>
        }
        history={
          users === null ? (
            <div className="p-4 space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-lg" />
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="p-10 text-center">
              <Users className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No accounts yet. Add your first team member on the left.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground sticky top-0">
                  <tr className="border-b border-border">
                    <th className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{t("Member")}</th>
                    <th className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{t("Access level")}</th>
                    <th className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{t("Status")}</th>
                    <th className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{t("Created")}</th>
                    <th className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{t("Project access")}</th>
                    <th className="text-right font-medium px-4 py-2.5 whitespace-nowrap">{t("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {users.map((u) => {
                    const isSelf = u.id === session.user?.id;
                    const projects = projectsByUser.get(u.id) ?? [];
                    return (
                      <tr key={u.id} className="hover:bg-muted align-top">
                        <td className="px-4 py-3">
                          <p className="font-medium text-foreground">
                            {u.name}
                            {isSelf && <span className="text-[10px] text-muted-foreground font-normal"> ({t("you")})</span>}
                          </p>
                          <p className="text-xs text-muted-foreground/70">@{u.username}{u.phone ? ` · ${u.phone}` : ""}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge className={`${ROLE_BADGE[u.role] ?? "bg-muted text-muted-foreground border border-border"} text-[11px]`}>
                            {ROLE_LABELS[u.role] ?? u.role}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                            <span
                              className={`h-2 w-2 rounded-full ${u.active ? "bg-emerald-500" : "bg-red-400"}`}
                              aria-hidden="true"
                            />
                            <span className={u.active ? "text-emerald-700 dark:text-emerald-300 font-medium" : "text-red-600 dark:text-red-400 font-medium"}>
                              {u.active ? t("Active") : t("Deactivated")}
                            </span>
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{fmtDate(u.createdAt)}</td>
                        <td className="px-4 py-3 max-w-56">
                          {FIRM_WIDE_ROLES.has(u.role) ? (
                            <span className="text-xs text-muted-foreground italic">Firm-wide access</span>
                          ) : projects.length === 0 ? (
                            <span className="text-xs text-muted-foreground/70 italic">No project assignments yet</span>
                          ) : (
                            <span className="flex flex-wrap gap-1">
                              {projects.slice(0, 3).map((p) => (
                                <span
                                  key={p}
                                  className="rounded-full bg-muted border border-border px-2 py-0.5 text-[11px] text-muted-foreground truncate max-w-44"
                                  title={p}
                                >
                                  {p}
                                </span>
                              ))}
                              {projects.length > 3 && (
                                <span className="rounded-full bg-muted border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                                  +{projects.length - 3} {t("more")}
                                </span>
                              )}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2"
                              onClick={() => openEdit(u)}
                              aria-label={`Edit ${u.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            {!isSelf && u.role !== "CEO" && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 px-2 text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300"
                                  onClick={() => toggleActive(u)}
                                  aria-label={u.active ? `Deactivate ${u.name}` : `Activate ${u.name}`}
                                >
                                  {u.active ? t("Deactivate") : t("Activate")}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 px-2 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
                                  onClick={() => setDeleting(u)}
                                  aria-label={`Delete ${u.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        }
      />

      {/* Edit dialog: profile + access level + password reset + project access */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserCog className="h-5 w-5 text-primary" /> Edit account
            </DialogTitle>
            <DialogDescription>
              {editing ? `@${editing.username} · created ${fmtDate(editing.createdAt)}` : ""}
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Full name")}>
                  <Input value={edit.name} onChange={(e) => setEdit((f) => ({ ...f, name: e.target.value }))} />
                </Field>
                <Field label={t("Phone")}>
                  <Input value={edit.phone} onChange={(e) => setEdit((f) => ({ ...f, phone: e.target.value }))} inputMode="tel" />
                </Field>
              </div>
              <Field
                label={t("Access level (role)")}
                hint={
                  editing.role === "CEO"
                    ? t("The CEO role belongs to the firm owner and cannot be reassigned.")
                    : t("Changing the role changes which sections and portals this member can open.")
                }
              >
                <Select
                  value={edit.role}
                  onValueChange={(v) => setEdit((f) => ({ ...f, role: v }))}
                  disabled={editing.role === "CEO"}
                >
                  <SelectTrigger className="w-full" aria-label="Access level">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(["CEO", ...ROLES] as string[]).map((r) => (
                      <SelectItem key={r} value={r} disabled={r === "CEO" && editing.role !== "CEO"}>
                        {ROLE_LABELS[r] ?? r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("Reset password")} hint={t("Leave empty to keep the current password. Resetting also clears any sign-in lockout.")}>
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-muted-foreground shrink-0" />
                  <Input
                    type="password"
                    value={edit.password}
                    onChange={(e) => setEdit((f) => ({ ...f, password: e.target.value }))}
                    placeholder={t("New password (min 4 characters)")}
                    autoComplete="new-password"
                  />
                </div>
              </Field>
              {ASSIGNABLE_ROLES.has(edit.role) && projects.length > 0 && (
                <Field
                  label={t("Project access")}
                  hint={t("Tick the projects this member works on. CEO, Finance, Auditor and Analyst accounts see everything automatically.")}
                >
                  <div className="rounded-lg border border-border divide-y divide-border/60 max-h-40 overflow-y-auto">
                    {projects.map((p) => (
                      <label key={p.id} className="flex items-center gap-3 px-3 py-2 hover:bg-muted cursor-pointer">
                        <Checkbox
                          checked={editAssignments.has(p.id)}
                          onCheckedChange={(c) =>
                            setEditAssignments((s) => {
                              const next = new Set(s);
                              if (c) next.add(p.id);
                              else next.delete(p.id);
                              return next;
                            })
                          }
                          aria-label={`Assign to ${p.name}`}
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium truncate">{p.name}</span>
                          <span className="block text-[11px] text-muted-foreground">{p.code}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </Field>
              )}
              <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
                <div>
                  <p className="font-medium">{t("Account active")}</p>
                  <p className="text-xs text-muted-foreground">{t("Deactivated members cannot sign in until reactivated.")}</p>
                </div>
                <Switch
                  checked={edit.active}
                  onCheckedChange={(c) => setEdit((f) => ({ ...f, active: c }))}
                  disabled={editing.id === session.user?.id}
                  aria-label="Account active"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="outline" onClick={() => setEditing(null)}>{t("Cancel")}</Button>
                <Button onClick={saveEdit} disabled={saving || !editValid} className="bg-blue-800 hover:bg-blue-900">
                  {saving ? t("Saving...") : t("Save changes")}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleting ? `${t("Delete")} ${deleting.name}?` : t("Delete member?")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              The account @{deleting?.username} will be removed and can no longer sign in. Members with linked
              work records (ledger entries, approvals, requests) cannot be deleted - deactivate them instead.
              This action is audit-logged.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deletingBusy ? "Deleting..." : "Delete account"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
