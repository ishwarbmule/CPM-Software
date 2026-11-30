"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiCallError, fmtDate, fmtDateTime } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

type NotificationRow = {
  id: string;
  type: string;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
};

type NotifGroup = "approvals" | "machines" | "alerts" | "other";

const CHIP_CLASS: Record<NotifGroup, string> = {
  approvals: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30",
  machines: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
  alerts: "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30",
  other: "bg-muted text-muted-foreground border border-border",
};

/** Client-side classification by type prefix: approval=blue, machine/fuel=amber, alert/critical=red, else stone. */
function classify(type: string): NotifGroup {
  if (type.startsWith("APPROVAL")) return "approvals";
  if (type.startsWith("MACHINE") || type.startsWith("FUEL")) return "machines";
  if (/^(ALERT|CRITICAL|OVERDUE|DEADLINE|DUE|DOCUMENT)/.test(type)) return "alerts";
  return "other";
}

const DAY_MS = 86400000;

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function dayLabel(iso: string): string {
  const diff = Math.round((startOfDay(new Date()).getTime() - startOfDay(new Date(iso)).getTime()) / DAY_MS);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  return fmtDate(iso);
}

const ALL_TYPES = "ALL_TYPES"; // sentinel for the type filter select (Radix forbids empty string values)

/** SECTION: Alerts & Notifications (firm-level — no project context). Left = filters + mark-all-read,
 *  right = the notification feed grouped by day. */
export function AlertsNotificationsSection(_props: SectionProps) {
  const t = useT();
  const [rows, setRows] = useState<NotificationRow[] | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>(ALL_TYPES);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [marking, setMarking] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ notifications: NotificationRow[] }>("/api/notifications");
      setRows(data.notifications);
    } catch {
      setRows([]);
      toast.error(t("Could not load notifications"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unreadCount = (rows ?? []).filter((r) => !r.readAt).length;

  const typeOptions = useMemo(() => {
    const seen = new Map<string, number>();
    for (const r of rows ?? []) seen.set(r.type, (seen.get(r.type) ?? 0) + 1);
    return [...seen.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);

  const filtered = useMemo(() => {
    return (rows ?? []).filter((r) => {
      if (unreadOnly && r.readAt) return false;
      if (typeFilter !== ALL_TYPES && r.type !== typeFilter) return false;
      return true;
    });
  }, [rows, typeFilter, unreadOnly]);

  const grouped = useMemo(() => {
    const groups: Array<{ label: string; items: NotificationRow[] }> = [];
    const index = new Map<string, number>();
    for (const r of filtered) {
      const label = dayLabel(r.createdAt);
      let gi = index.get(label);
      if (gi === undefined) {
        gi = groups.length;
        index.set(label, gi);
        groups.push({ label, items: [] });
      }
      groups[gi].items.push(r);
    }
    return groups;
  }, [filtered]);

  async function markAllRead() {
    setMarking(true);
    try {
      await api("/api/notifications", { method: "POST" });
      toast.success(t("All notifications marked read"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not mark notifications read"));
    } finally {
      setMarking(false);
    }
  }

  if (!rows) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  const selectedTypeLabel = typeFilter === ALL_TYPES ? "notifications" : typeFilter.replace(/_/g, " ").toLowerCase();
  const emptyText =
    unreadCount === 0 && (rows ?? []).length > 0 && unreadOnly
      ? t("All caught up. No unread notifications.")
      : typeFilter === ALL_TYPES
        ? t("No notifications matching this filter yet.")
        : `${selectedTypeLabel}: ${t("no notifications matching this filter yet.")}`;

  return (
    <Workbench
      formTitle={t("Filters & actions")}
      historyTitle={t("Notifications")}
      historyCount={filtered.length}
      form={
        <div className="space-y-4">
          <Field label={t("Type")} hint={typeOptions.length > 0 ? `${typeOptions.length} ${typeOptions.length === 1 ? t("type seen in this firm") : t("types seen in this firm")}` : t("Types appear here as alerts arrive")}>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_TYPES}>{t("All types")}</SelectItem>
                {typeOptions.map(([typeKey, count]) => (
                  <SelectItem key={typeKey} value={typeKey}>
                    {typeKey.replace(/_/g, " ")} ({count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/60 px-3 py-2.5">
            <div>
              <p className="text-xs font-medium text-foreground">{t("Unread only")}</p>
              <p className="text-[11px] text-muted-foreground/70">{unreadCount} {t("unread right now")}</p>
            </div>
            <Switch checked={unreadOnly} onCheckedChange={setUnreadOnly} aria-label="Show unread notifications only" />
          </div>
          <Button
            onClick={markAllRead}
            disabled={marking || unreadCount === 0}
            variant="outline"
            className="w-full h-11 gap-1.5"
          >
            <CheckCheck className="h-4 w-4" />
            {marking ? t("Marking...") : `${t("Mark all read")}${unreadCount > 0 ? ` (${unreadCount})` : ""}`}
          </Button>
        </div>
      }
      history={
        grouped.length === 0 ? (
          <div className="p-10 text-center">
            <Bell className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{emptyText}</p>
          </div>
        ) : (
          <div className="p-3 space-y-4">
            {grouped.map((g) => (
              <div key={g.label}>
                <p className="text-xs font-semibold text-muted-foreground/70 uppercase tracking-wide mb-1.5 px-1">{t(g.label)}</p>
                <div className="bg-card rounded-lg border border-border divide-y divide-border/60 overflow-hidden">
                  {g.items.map((n) => {
                    const group = classify(n.type);
                    return (
                      <div key={n.id} className={`px-4 py-3 flex items-start gap-2.5 ${!n.readAt ? "bg-amber-500/10/50" : ""}`}>
                        <span
                          className={`mt-2 h-2 w-2 rounded-full shrink-0 ${!n.readAt ? "bg-red-500" : "bg-transparent"}`}
                          aria-label={n.readAt ? undefined : "Unread"}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${CHIP_CLASS[group]}`}>
                              {n.type.replace(/_/g, " ")}
                            </span>
                            <p className="text-sm font-medium text-foreground min-w-0">{n.title}</p>
                            <span className="ml-auto text-[11px] text-muted-foreground/70 shrink-0">{fmtDateTime(n.createdAt)}</span>
                          </div>
                          <p className="text-sm text-muted-foreground mt-0.5">{n.message}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )
      }
    />
  );
}
