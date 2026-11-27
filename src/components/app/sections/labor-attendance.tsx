"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiCallError, fmtDate } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Users } from "lucide-react";
import { toast } from "sonner";
import { Field, Workbench, type SectionProps } from "./workbench";

type AttendanceRow = {
  id: string;
  date: string;
  shift: string; // DAY | NIGHT
  counts: Record<string, number>;
  totalWorkers: number;
  groupPhotoUrl: string;
  projectName: string;
  note: string | null;
  enteredById: string;
};

type AttendanceResponse = { records: AttendanceRow[] };

type LaborCategory = { id: string; name: string };

const SHIFT_STYLES: Record<string, string> = {
  DAY: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30",
  NIGHT: "bg-muted text-foreground border border-border",
};

/** SECTION: Labor Attendance - daily hazri headcount by labor category. */
export function LaborAttendanceSection({ session, projectId }: SectionProps) {
  const role = session.user?.role ?? "";
  const canEnter = role === "CEO" || role === "MANAGER";

  const [data, setData] = useState<AttendanceResponse | null>(null);
  const [categories, setCategories] = useState<LaborCategory[]>([]);
  const [busy, setBusy] = useState(false);

  // New attendance form
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shift, setShift] = useState("DAY");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await api<AttendanceResponse>(`/api/attendance?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error("Could not load attendance records");
    }
  }, [projectId]);

  const loadCategories = useCallback(async () => {
    try {
      const d = await api<{ labor: LaborCategory[] }>("/api/masters");
      setCategories(d.labor);
    } catch {
      setCategories([]);
    }
  }, []);

  useEffect(() => {
    load();
    loadCategories();
  }, [load, loadCategories]);

  const total = useMemo(() => Object.values(counts).reduce((a, b) => a + b, 0), [counts]);

  async function submitAttendance() {
    setBusy(true);
    try {
      const nonZero = Object.fromEntries(Object.entries(counts).filter(([, v]) => v > 0));
      await api("/api/attendance", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          date: new Date(`${date}T09:00:00`).toISOString(),
          shift,
          counts: nonZero,
          ...(note.trim() ? { note: note.trim() } : {}),
        }),
      });
      toast.success(`Attendance saved - ${total} workers`);
      setCounts({});
      setNote("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : "Could not save attendance");
    } finally {
      setBusy(false);
    }
  }

  // Group records by calendar date (API already orders date desc)
  const dayGroups = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, AttendanceRow[]>();
    for (const r of data.records) {
      const key = new Date(r.date).toDateString();
      const list = map.get(key);
      if (list) list.push(r);
      else map.set(key, [r]);
    }
    return Array.from(map.entries());
  }, [data]);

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
      formTitle="Log labor attendance"
      historyTitle="Attendance history"
      historyCount={data.records.length}
      form={
        canEnter ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date">
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Shift">
                <Select value={shift} onValueChange={setShift}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DAY">Day</SelectItem>
                    <SelectItem value="NIGHT">Night</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Headcount by category">
              <div className="border border-border rounded-lg divide-y divide-border/60 max-h-44 overflow-y-auto scroll-slim">
                {categories.length === 0 && (
                  <p className="px-3 py-2 text-xs text-muted-foreground/70">Loading categories...</p>
                )}
                {categories.map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-3 py-1.5">
                    <span className="text-sm text-foreground">{c.name}</span>
                    <Input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      className="h-8 w-20 text-right"
                      value={counts[c.name] ?? ""}
                      onChange={(e) =>
                        setCounts((cur) => ({ ...cur, [c.name]: Number(e.target.value || 0) }))
                      }
                      aria-label={`${c.name} headcount`}
                    />
                  </div>
                ))}
              </div>
            </Field>
            <p className="text-xs text-muted-foreground">
              Total: <span className="font-semibold tabular-nums text-foreground">{total}</span> workers
            </p>
            <Field label="Note (optional)">
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Anything the office should know"
              />
            </Field>
            <Button
              onClick={submitAttendance}
              disabled={busy || total === 0}
              className="w-full h-11 bg-blue-800 hover:bg-blue-900"
            >
              {busy ? "Saving..." : `Submit attendance (${total} workers)`}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-6 text-center">
            Read-only view: attendance is logged by the CEO, Manager or the site team from the field app.
          </p>
        )
      }
      history={
        data.records.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No attendance records yet for this project.</p>
          </div>
        ) : (
          <div className="px-4 py-3 space-y-4">
            {dayGroups.map(([dayKey, records]) => {
              const dayTotal = records.reduce((a, r) => a + r.totalWorkers, 0);
              return (
                <div key={dayKey}>
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-1.5 mb-2">
                    <p className="text-xs font-semibold text-foreground">{fmtDate(dayKey)}</p>
                    <span className="text-[11px] font-medium text-muted-foreground bg-muted rounded-full px-2 py-0.5 tabular-nums">
                      {dayTotal} workers
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {records.map((r) => (
                      <li key={r.id} className="rounded-lg border border-border bg-card px-3 py-2.5 hover:bg-muted">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${SHIFT_STYLES[r.shift] ?? "bg-muted text-muted-foreground border border-border"}`}
                              >
                                {r.shift} shift
                              </span>
                              <span className="text-sm font-semibold text-foreground tabular-nums">
                                {r.totalWorkers} workers
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              {Object.entries(r.counts)
                                .filter(([, v]) => v > 0)
                                .map(([k, v]) => `${k}: ${v}`)
                                .join(", ") || "no breakdown"}
                            </p>
                            {r.note && <p className="text-xs text-muted-foreground mt-0.5">Note: {r.note}</p>}
                          </div>
                          {r.groupPhotoUrl ? (
                            <img
                              src={r.groupPhotoUrl}
                              alt="Attendance group photo"
                              className="h-12 w-16 rounded-md object-cover border border-border bg-muted shrink-0"
                            />
                          ) : (
                            <span className="text-[10px] text-muted-foreground/70 border border-dashed border-border rounded-md px-2 py-1.5 shrink-0">
                              Office entry
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )
      }
    />
  );
}
