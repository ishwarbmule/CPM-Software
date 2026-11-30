"use client";

import { useCallback, useEffect, useState } from "react";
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
import { StatusBadge } from "@/components/app/shell";
import { Fuel, HardDrive } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

type MachineRow = {
  id: string;
  code: string;
  type: string;
  makeModel: string | null;
  ownership: string;
  status: string;
  currentProjectId: string | null;
  avgFuelPerHour?: number;
};

type MachineLogRow = {
  id: string;
  machineId: string;
  projectId: string | null;
  date: string;
  machine: { code: string; type: string };
  status: string;
  totalHours: number | null;
  expectedFuel: number | null;
  actualFuel: number | null;
  variancePercent: number | null;
  varianceFlag: boolean;
  pauseReason: string | null;
  note?: string | null;
};

type MachinesResponse = { machines: MachineRow[] };
type LogsResponse = { logs: MachineLogRow[] };

/** SECTION: Machinery Logbook - daily diesel logbook with fuel-variance flags. */
export function MachineryLogbookSection({ session, projectId }: SectionProps) {
  const t = useT();
  const role = session.user?.role ?? "";
  const canEnter = role === "CEO" || role === "MANAGER";

  const [machines, setMachines] = useState<MachineRow[] | null>(null);
  const [logs, setLogs] = useState<MachineLogRow[] | null>(null);
  const [busy, setBusy] = useState(false);

  // New machine log form
  const [machineId, setMachineId] = useState("");
  const [totalHours, setTotalHours] = useState("");
  const [actualFuel, setActualFuel] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      const [m, l] = await Promise.all([
        api<MachinesResponse>(`/api/machines?projectId=${projectId}`),
        api<LogsResponse>(`/api/machines/logs?projectId=${projectId}`),
      ]);
      setMachines(m.machines);
      setLogs(l.logs);
    } catch {
      toast.error(t("Could not load machinery data"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const selectedMachine = machines?.find((m) => m.id === machineId) ?? null;

  async function saveLog() {
    if (!machineId) return;
    setBusy(true);
    try {
      await api("/api/machines/logs", {
        method: "POST",
        body: JSON.stringify({
          machineId,
          action: "ADMIN_LOG",
          projectId,
          totalHours: Number(totalHours),
          actualFuel: Number(actualFuel),
          ...(note.trim() ? { note: note.trim() } : {}),
        }),
      });
      toast.success(t("Logbook entry added"));
      setMachineId("");
      setTotalHours("");
      setActualFuel("");
      setNote("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the logbook entry"));
    } finally {
      setBusy(false);
    }
  }

  const logValid =
    Boolean(machineId) && Number(totalHours) > 0 && Number(actualFuel) > 0;

  if (machines === null || logs === null) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  return (
    <Workbench
      formTitle={t("New machine log")}
      historyTitle={t("Diesel logbook")}
      historyCount={logs.length}
      form={
        canEnter ? (
          <div className="space-y-4">
            <Field
              label={t("Machine")}
              hint={
                selectedMachine?.avgFuelPerHour != null
                  ? t("Expected fuel: ~{x} L for {h} h (avg {avg} L/h).")
                      .replace("{x}", (Number(totalHours) * selectedMachine.avgFuelPerHour).toFixed(1))
                      .replace("{h}", String(totalHours || 0))
                      .replace("{avg}", String(selectedMachine.avgFuelPerHour))
                  : undefined
              }
            >
              <Select value={machineId} onValueChange={setMachineId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t("Pick a machine")} />
                </SelectTrigger>
                <SelectContent>
                  {machines.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.code} - {m.type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {machines.length === 0 && (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                {t("No machines are registered or stationed at this project yet.")}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Total hours")} hint={t("Running hours for the day (0-24).")}>
                <Input
                  type="number"
                  value={totalHours}
                  onChange={(e) => setTotalHours(e.target.value)}
                  placeholder={t("e.g. 7.5")}
                  min="0"
                  max="24"
                  step="0.5"
                />
              </Field>
              <Field label={t("Actual fuel (L)")} hint={t("Diesel actually filled / used.")}>
                <Input
                  type="number"
                  value={actualFuel}
                  onChange={(e) => setActualFuel(e.target.value)}
                  placeholder={t("e.g. 42")}
                  min="0"
                  step="0.1"
                />
              </Field>
            </div>
            <Field label={t("Note (optional)")}>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t("e.g. Pitside excavation, hour meter reading 2140")}
              />
            </Field>
            <p className="text-[11px] text-muted-foreground/70">
              {t("Variance beyond 10% against the machine's expected consumption auto-flags diesel risk and alerts the CEO.")}
            </p>
            <Button
              onClick={saveLog}
              disabled={busy || !logValid}
              className="w-full h-11 bg-blue-800 hover:bg-blue-900"
            >
              {busy ? t("Saving...") : t("Add logbook entry")}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t("Read-only view: logbook entries come from operator apps or the CEO / Manager.")}
          </p>
        )
      }
      history={
        logs.length === 0 ? (
          <div className="p-10 text-center">
            <HardDrive className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{t("No machine logs yet for this project.")}</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {logs.map((l) => (
              <li
                key={l.id}
                className={`px-4 py-3 ${l.varianceFlag ? "bg-red-500/10/50 border-l-2 border-l-red-400" : "hover:bg-muted"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {l.machine.code}
                      <span className="text-xs font-normal text-muted-foreground/70 ml-1.5">{l.machine.type}</span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-3 tabular-nums">
                      <span>{fmtDate(l.date)}</span>
                      <span>
                        {t("Hours:")} <span className="font-medium text-foreground">{l.totalHours ?? "-"}</span>
                      </span>
                      <span>
                        {t("Expected:")}{" "}
                        <span className="font-medium text-foreground">
                          {l.expectedFuel != null ? `${l.expectedFuel} L` : "-"}
                        </span>
                      </span>
                      <span>
                        {t("Actual:")}{" "}
                        <span className="font-medium text-foreground">
                          {l.actualFuel != null ? `${l.actualFuel} L` : "-"}
                        </span>
                      </span>
                    </p>
                    {l.note && <p className="text-[11px] text-muted-foreground mt-0.5">{t("Note:")} {l.note}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    {l.varianceFlag ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-500/15 border border-red-500/30 rounded-full px-2 py-0.5">
                        <Fuel className="h-3 w-3" /> {t("Variance")} {l.variancePercent}%
                      </span>
                    ) : (
                      <StatusBadge status={l.status} />
                    )}
                    {l.status === "PAUSED" && l.pauseReason && !l.varianceFlag && (
                      <span className="text-[11px] text-muted-foreground/70">{l.pauseReason}</span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )
      }
    />
  );
}
