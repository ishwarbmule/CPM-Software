"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiCallError, fmtDate, ROLE_LABELS } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

type TeamMemberRow = { userId: string; name: string; role: string; assignedAt: string };

type UserRow = { id: string; username: string; name: string; role: string; active: boolean };

type UsersResponse = {
  users: UserRow[];
  assignments: Array<{ userId: string; projectId: string; projectName: string }>;
};

/** SECTION: Project team. Left = assign member (CEO only), right = team roster + count. */
export function ProjectTeamSection({ session, projectId }: SectionProps) {
  const t = useT();
  const [team, setTeam] = useState<TeamMemberRow[] | null>(null);
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("");

  const isCEO = session.user?.role === "CEO";

  const load = useCallback(async () => {
    try {
      const d = await api<{ team: TeamMemberRow[] }>(`/api/projects/${projectId}/assignments`);
      setTeam(d.team);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof ApiCallError ? e.message : t("Could not load the project team"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!isCEO) return;
    let cancelled = false;
    api<UsersResponse>("/api/users")
      .then((d) => {
        if (!cancelled) setUsers(d.users);
      })
      .catch(() => {
        if (!cancelled) setUsers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isCEO]);

  // CEO and Auditor see every project already; they are never assignable.
  const assignable = useMemo(() => {
    if (!users || !team) return [];
    const assigned = new Set(team.map((t) => t.userId));
    return users.filter((u) => u.active && !["CEO", "AUDITOR"].includes(u.role) && !assigned.has(u.id));
  }, [users, team]);

  async function assign() {
    if (!selectedUserId) {
      toast.error(t("Select a member to assign"));
      return;
    }
    setBusy(true);
    try {
      await api(`/api/projects/${projectId}/assignments`, {
        method: "POST",
        body: JSON.stringify({ userId: selectedUserId }),
      });
      toast.success(t("Member assigned to the project"));
      setSelectedUserId("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not assign the member"));
    } finally {
      setBusy(false);
    }
  }

  async function unassign(userId: string, name: string) {
    setRemovingId(userId);
    try {
      await api(`/api/projects/${projectId}/assignments`, {
        method: "DELETE",
        body: JSON.stringify({ userId }),
      });
      toast.success(t("{name} removed from the project").replace("{name}", name));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not remove the member"));
    } finally {
      setRemovingId(null);
    }
  }

  if (loadError && !team) {
    return (
      <div className="bg-card rounded-xl border border-border p-10 text-center max-w-lg mx-auto">
        <Users className="h-9 w-9 text-muted-foreground/50 mx-auto mb-3" />
        <p className="text-sm font-medium text-foreground">{t("Could not open the project team")}</p>
        <p className="text-sm text-muted-foreground mt-1">{loadError}</p>
      </div>
    );
  }

  if (!team) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="bg-card rounded-xl border border-border px-4 py-3 flex items-center gap-3 min-w-56">
          <div className="h-9 w-9 rounded-lg bg-blue-950 text-white flex items-center justify-center">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("Team members on this project")}</p>
            <p className="text-lg font-bold tabular-nums text-foreground">{team.length}</p>
          </div>
        </div>
      </div>

      <Workbench
        formTitle={t("Assign member")}
        historyTitle={t("Project team")}
        historyCount={team.length}
        form={
          isCEO ? (
            users === null ? (
              <Skeleton className="h-24 rounded-lg" />
            ) : (
              <div className="space-y-4">
                <Field
                  label={t("Team member")}
                  hint={t("Only operational roles are listed. CEO and Auditor already see every project.")}
                >
                  <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                    <SelectTrigger className="w-full">
                      <SelectValue
                        placeholder={
                          assignable.length === 0 ? t("Everyone assignable is on the team") : t("Select a member")
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {assignable.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name} &middot; {ROLE_LABELS[u.role] ?? u.role}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Button
                  onClick={assign}
                  disabled={busy || !selectedUserId}
                  className="w-full h-11 bg-blue-800 hover:bg-blue-900"
                >
                  {busy ? (
                    t("Assigning...")
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <UserPlus className="h-4 w-4" /> {t("Assign to project")}
                    </span>
                  )}
                </Button>
              </div>
            )
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {t("Team assignment is managed by the CEO (Settings \u2192 Users, Roles & Permissions).")}
            </p>
          )
        }
        history={
          team.length === 0 ? (
            <div className="p-10 text-center">
              <Users className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {t("No one is assigned to this project yet. Assign managers, engineers and supervisors so they see this project in their apps.")}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {team.map((m) => (
                <li key={m.userId} className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-muted">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{m.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{t("Assigned")} {fmtDate(m.assignedAt)}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline" className="bg-muted/50 text-foreground">
                      {ROLE_LABELS[m.role] ?? m.role}
                    </Badge>
                    {isCEO && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 text-red-700 dark:text-red-300 hover:text-red-700 dark:text-red-300 hover:bg-red-500/10"
                        disabled={removingId === m.userId}
                        onClick={() => unassign(m.userId, m.name)}
                        aria-label={`Remove ${m.name} from the project`}
                      >
                        {removingId === m.userId ? t("Removing...") : t("Remove")}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      />
    </div>
  );
}
