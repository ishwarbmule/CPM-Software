"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiCallError } from "@/lib/client";
import { StatusBadge } from "@/components/app/shell";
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
import { HardDrive, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field } from "@/components/app/sections/workbench";

type MachineryRow = {
  id: string;
  type: string;
  name: string | null;
  examples: string | null;
  avgFuelPerHour: number;
  firmId: string | null;
  isCustom: boolean;
};

type MachineRow = {
  id: string;
  code: string;
  type: string;
  makeModel: string | null;
  ownership: string;
  status: string;
  avgFuelPerHour?: number;
  operatorId?: string | null;
  currentProjectId?: string | null;
};

type OperatorRow = { id: string; name: string; username: string };
type ProjectRow = { id: string; name: string; code: string; isMirror?: boolean };

const OWNERSHIP = ["OWNED", "RENTED", "HIRED"] as const;

/**
 * MACHINERY LIBRARY + FLEET ALLOCATION
 * Tab 1: machinery types & models (prebuilt + firm custom entries).
 * Tab 2: the firm's actual machine units - register them, then allocate
 *        which machine is for which operator and which project it sits at.
 *        Operators immediately see their machine in the Operator App.
 */
export function MachineryLibrary({ canEdit, canDelete }: { canEdit: boolean; canDelete: boolean }) {
  const t = useT();
  const [tab, setTab] = useState<"library" | "fleet">("library");
  const [machinery, setMachinery] = useState<MachineryRow[] | null>(null);
  const [machines, setMachines] = useState<MachineRow[] | null>(null);
  const [operators, setOperators] = useState<OperatorRow[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [savingMachineId, setSavingMachineId] = useState<string | null>(null);

  // Add machinery type form
  const [type, setType] = useState("");
  const [name, setName] = useState("");
  const [fuel, setFuel] = useState("");

  // Register machine form
  const [code, setCode] = useState("");
  const [mType, setMType] = useState("");
  const [makeModel, setMakeModel] = useState("");
  const [ownership, setOwnership] = useState<string>(OWNERSHIP[0]);
  const [mFuel, setMFuel] = useState("");
  const [mOperator, setMOperator] = useState("");
  const [mProject, setMProject] = useState("");
  const [deleting, setDeleting] = useState<MachineryRow | null>(null);
  const [deletingMachine, setDeletingMachine] = useState<MachineRow | null>(null);

  // Per-row allocation drafts (machineId -> {operatorId, currentProjectId})
  const [alloc, setAlloc] = useState<Record<string, { operatorId: string; currentProjectId: string }>>({});

  const load = useCallback(async () => {
    try {
      const [m, fleet, ops, p] = await Promise.all([
        api<{ machinery: MachineryRow[] }>("/api/masters/machinery"),
        api<{ machines: MachineRow[] }>("/api/machines"),
        api<{ operators: OperatorRow[] }>("/api/users/operators").catch(() => ({ operators: [] })),
        api<{ projects: ProjectRow[] }>("/api/projects").catch(() => ({ projects: [] })),
      ]);
      setMachinery(m.machinery);
      setMachines(fleet.machines);
      setOperators(ops.operators);
      setProjects(p.projects ?? []);
      const drafts: Record<string, { operatorId: string; currentProjectId: string }> = {};
      for (const mc of fleet.machines) {
        drafts[mc.id] = { operatorId: mc.operatorId ?? "", currentProjectId: mc.currentProjectId ?? "" };
      }
      setAlloc(drafts);
    } catch {
      toast.error(t("Could not load machinery data"));
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const typeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const m of machinery ?? []) set.add(m.type);
    return [...set].sort();
  }, [machinery]);

  async function saveMachinery() {
    setBusy(true);
    try {
      await api("/api/masters/machinery", {
        method: "POST",
        body: JSON.stringify({
          type,
          ...(name.trim() ? { name: name.trim() } : {}),
          ...(fuel && Number(fuel) > 0 ? { avgFuelPerHour: Number(fuel) } : {}),
          isCustom: true,
        }),
      });
      toast.success(t("Machinery added to the library"));
      setType("");
      setName("");
      setFuel("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the machinery"));
    } finally {
      setBusy(false);
    }
  }

  async function registerMachine() {
    setBusy(true);
    try {
      await api("/api/machines", {
        method: "POST",
        body: JSON.stringify({
          code,
          type: mType,
          ...(makeModel.trim() ? { makeModel: makeModel.trim() } : {}),
          ownership,
          ...(mFuel && Number(mFuel) > 0 ? { avgFuelPerHour: Number(mFuel) } : {}),
          ...(mOperator ? { operatorId: mOperator } : {}),
          ...(mProject ? { currentProjectId: mProject } : {}),
        }),
      });
      toast.success(t("Machine registered in the fleet"));
      setCode("");
      setMakeModel("");
      setMFuel("");
      setMOperator("");
      setMProject("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not register the machine"));
    } finally {
      setBusy(false);
    }
  }

  async function saveAllocation(mc: MachineRow) {
    setSavingMachineId(mc.id);
    try {
      const draft = alloc[mc.id] ?? { operatorId: "", currentProjectId: "" };
      await api(`/api/machines/${mc.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          operatorId: draft.operatorId || null,
          currentProjectId: draft.currentProjectId || null,
        }),
      });
      toast.success(`${mc.code}: ${t("allocation saved")}`);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the allocation"));
    } finally {
      setSavingMachineId(null);
    }
  }

  async function confirmDeleteMachinery() {
    if (!deleting) return;
    try {
      await api(`/api/masters/machinery?id=${deleting.id}`, { method: "DELETE" });
      toast.success(t("Machinery removed"));
      setDeleting(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not remove the machinery"));
    }
  }

  async function confirmDeleteMachine() {
    if (!deletingMachine) return;
    try {
      await api(`/api/machines/${deletingMachine.id}`, { method: "DELETE" });
      toast.success(t("Machine removed from the fleet"));
      setDeletingMachine(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not remove the machine"));
    }
  }

  const machineryValid = type.trim().length >= 2;
  const machineValid = code.trim().length >= 1 && mType.trim().length >= 2;

  return (
    <div className="space-y-4">
      {/* Sub tabs */}
      <div className="flex gap-1 border-b border-border" role="tablist" aria-label="Machinery panels">
        {([
          ["library", t("Machinery types & models")],
          ["fleet", t("Fleet & operator allocation")],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`px-3.5 py-2 text-sm border-b-2 -mb-px transition-colors ${
              tab === k
                ? "border-blue-800 text-foreground font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "library" ? (
        <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)] items-start">
          {/* Add machinery type */}
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden lg:sticky lg:top-20">
            <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
              <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
                {t("Add machinery type / model")}
              </p>
            </div>
            <div className="p-4 space-y-4">
              {canEdit ? (
                <>
                  <Field label={t("Machinery type")} hint={t("Pick a common type or type your own - custom types are welcome.")}>
                    <Input
                      value={type}
                      onChange={(e) => setType(e.target.value)}
                      list="decpm-machinery-types"
                      placeholder={t("e.g. Excavator, Transit Mixer")}
                    />
                    <datalist id="decpm-machinery-types">
                      {typeOptions.map((tp) => <option key={tp} value={tp} />)}
                    </datalist>
                  </Field>
                  <Field label={t("Model / name (optional)")} hint={t("e.g. JCB 3DX, CAT 320, Schwing Stetter CP30")}>
                    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. JCB 3DX")} />
                  </Field>
                  <Field label={t("Average diesel per hour (L)")} hint={t("Used by the logbook to flag fuel variance.")}>
                    <Input type="number" value={fuel} onChange={(e) => setFuel(e.target.value)} placeholder={t("e.g. 8")} min="0" step="0.5" />
                  </Field>
                  <Button onClick={saveMachinery} disabled={busy || !machineryValid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
                    {busy ? t("Saving...") : t("Add machinery")}
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  {t("Only the CEO or Project Manager can extend the machinery library.")}
                </p>
              )}
            </div>
          </div>

          {/* Machinery list */}
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden min-w-0">
            <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
              <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
                {t("Machinery library")}
                {machinery && (
                  <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">
                    {machinery.length}
                  </span>
                )}
              </p>
            </div>
            <div className="max-h-[calc(100dvh-260px)] overflow-y-auto scroll-slim">
              {machinery === null ? (
                <div className="p-4 space-y-3">
                  {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
                </div>
              ) : machinery.length === 0 ? (
                <div className="p-10 text-center">
                  <HardDrive className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">{t("No machinery in the library yet.")}</p>
                </div>
              ) : (
                <ul className="divide-y divide-border/60">
                  {machinery.map((m) => {
                    const own = m.firmId !== null;
                    return (
                      <li key={m.id} className="px-4 py-3 hover:bg-muted flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-medium text-foreground">{m.type}</p>
                            {m.name && <span className="text-xs text-muted-foreground">{m.name}</span>}
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                                own
                                  ? "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30"
                                  : "bg-muted text-muted-foreground border-border"
                              }`}
                            >
                              {own ? t("Custom") : t("Prebuilt")}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-3">
                            {m.avgFuelPerHour > 0 && <span>~{m.avgFuelPerHour} L/h {t("diesel")}</span>}
                            {m.examples && <span>{m.examples}</span>}
                          </p>
                        </div>
                        {canDelete && own && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 shrink-0"
                            onClick={() => setDeleting(m)}
                            aria-label={`${t("Delete")} ${m.type}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)] items-start">
          {/* Register machine */}
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden lg:sticky lg:top-20">
            <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
              <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
                {t("Register a machine unit")}
              </p>
            </div>
            <div className="p-4 space-y-4">
              {canEdit ? (
                <>
                  <Field label={t("Machine code")} hint={t("Short fleet number, e.g. JCB-01, TR-12.")}>
                    <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={t("e.g. JCB-01")} />
                  </Field>
                  <Field label={t("Machinery type")} hint={t("From your machinery library - or type a custom type.")}>
                    <Input
                      value={mType}
                      onChange={(e) => setMType(e.target.value)}
                      list="decpm-machinery-types-2"
                      placeholder={t("e.g. JCB / Backhoe Loader")}
                    />
                    <datalist id="decpm-machinery-types-2">
                      {typeOptions.map((tp) => <option key={tp} value={tp} />)}
                    </datalist>
                  </Field>
                  <Field label={t("Make & model (optional)")}>
                    <Input value={makeModel} onChange={(e) => setMakeModel(e.target.value)} placeholder={t("e.g. JCB 3DX, 2019")} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t("Ownership")}>
                      <Select value={ownership} onValueChange={setOwnership}>
                        <SelectTrigger className="w-full" aria-label={t("Ownership")}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {OWNERSHIP.map((o) => (
                            <SelectItem key={o} value={o}>{o === "OWNED" ? t("Owned") : o === "RENTED" ? t("Rented") : t("Hired")}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t("Avg diesel/hour (L)")}>
                      <Input type="number" value={mFuel} onChange={(e) => setMFuel(e.target.value)} placeholder={t("e.g. 8")} min="0" step="0.5" />
                    </Field>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t("Allocate operator")} hint={t("Machine Operator accounts only.")}>
                      <Select value={mOperator} onValueChange={(v) => setMOperator(v === "none" ? "" : v)}>
                        <SelectTrigger className="w-full" aria-label={t("Allocate operator")}>
                          <SelectValue placeholder={t("Unassigned")} />
                        </SelectTrigger>
                        <SelectContent className="max-h-72">
                          <SelectItem value="none">{t("Unassigned")}</SelectItem>
                          {operators.map((o) => (
                            <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t("Station at project")}>
                      <Select value={mProject} onValueChange={(v) => setMProject(v === "none" ? "" : v)}>
                        <SelectTrigger className="w-full" aria-label={t("Station at project")}>
                          <SelectValue placeholder={t("Not stationed")} />
                        </SelectTrigger>
                        <SelectContent className="max-h-72">
                          <SelectItem value="none">{t("Not stationed")}</SelectItem>
                          {projects.map((p) => (
                            <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                  <Button onClick={registerMachine} disabled={busy || !machineValid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
                    {busy ? t("Saving...") : t("Register machine")}
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  {t("Only the CEO or Project Manager can manage the machine fleet.")}
                </p>
              )}
            </div>
          </div>

          {/* Fleet list with inline allocation */}
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden min-w-0">
            <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
              <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
                {t("Machine fleet")}
                {machines && (
                  <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">
                    {machines.length}
                  </span>
                )}
              </p>
            </div>
            <div className="max-h-[calc(100dvh-260px)] overflow-y-auto scroll-slim">
              {machines === null ? (
                <div className="p-4 space-y-3">
                  {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
                </div>
              ) : machines.length === 0 ? (
                <div className="p-10 text-center">
                  <HardDrive className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">
                    {t("No machines registered yet. Add your JCBs, tippers, mixers on the left, then allocate operators.")}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border/60">
                  {machines.map((mc) => {
                    const draft = alloc[mc.id] ?? { operatorId: mc.operatorId ?? "", currentProjectId: mc.currentProjectId ?? "" };
                    const dirty =
                      (draft.operatorId || "") !== (mc.operatorId ?? "") ||
                      (draft.currentProjectId || "") !== (mc.currentProjectId ?? "");
                    const projectName = projects.find((p) => p.id === mc.currentProjectId)?.name;
                    const operatorName = operators.find((o) => o.id === mc.operatorId)?.name;
                    return (
                      <li key={mc.id} className="px-4 py-3 hover:bg-muted">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-semibold text-foreground">{mc.code}</p>
                              <span className="text-xs text-muted-foreground">{mc.type}</span>
                              {mc.makeModel && <span className="text-xs text-muted-foreground/70">· {mc.makeModel}</span>}
                              <StatusBadge status={mc.status} />
                            </div>
                            <p className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-3">
                              <span>{t("Operator:")} <span className="font-medium text-foreground">{operatorName ?? t("Unassigned")}</span></span>
                              <span>{t("Project:")} <span className="font-medium text-foreground">{projectName ?? t("Not stationed")}</span></span>
                              {mc.avgFuelPerHour != null && <span>~{mc.avgFuelPerHour} L/h</span>}
                            </p>
                          </div>
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 shrink-0"
                              onClick={() => setDeletingMachine(mc)}
                              aria-label={`${t("Delete")} ${mc.code}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                        {canEdit && (
                          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto] items-end">
                            <label className="block">
                              <span className="text-[11px] font-medium text-muted-foreground">{t("Operator")}</span>
                              <Select
                                value={draft.operatorId}
                                onValueChange={(v) => setAlloc((s) => ({ ...s, [mc.id]: { ...draft, operatorId: v === "none" ? "" : v } }))}
                              >
                                <SelectTrigger size="sm" className="mt-1 w-full px-2 text-xs" aria-label={`${t("Operator for")} ${mc.code}`}>
                                  <SelectValue placeholder={t("Unassigned")} />
                                </SelectTrigger>
                                <SelectContent className="max-h-72">
                                  <SelectItem value="none">{t("Unassigned")}</SelectItem>
                                  {operators.map((o) => (
                                    <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </label>
                            <label className="block">
                              <span className="text-[11px] font-medium text-muted-foreground">{t("Stationed at")}</span>
                              <Select
                                value={draft.currentProjectId}
                                onValueChange={(v) => setAlloc((s) => ({ ...s, [mc.id]: { ...draft, currentProjectId: v === "none" ? "" : v } }))}
                              >
                                <SelectTrigger size="sm" className="mt-1 w-full px-2 text-xs" aria-label={`${t("Project for")} ${mc.code}`}>
                                  <SelectValue placeholder={t("Not stationed")} />
                                </SelectTrigger>
                                <SelectContent className="max-h-72">
                                  <SelectItem value="none">{t("Not stationed")}</SelectItem>
                                  {projects.map((p) => (
                                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </label>
                            <Button
                              size="sm"
                              variant={dirty ? "default" : "outline"}
                              disabled={!dirty || savingMachineId === mc.id}
                              onClick={() => saveAllocation(mc)}
                              className="h-8"
                            >
                              {savingMachineId === mc.id ? t("Saving...") : t("Save allocation")}
                            </Button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmations */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleting ? `${t("Delete")} ${deleting.name ? `${deleting.type} - ${deleting.name}` : deleting.type}?` : ""}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("This removes the machinery entry from your firm's library. Machines already registered keep their type text.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDeleteMachinery();
              }}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {t("Delete machinery")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deletingMachine} onOpenChange={(o) => !o && setDeletingMachine(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deletingMachine ? `${t("Delete machine")} ${deletingMachine.code}?` : ""}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("The machine unit is removed from the fleet. Machines with logbook entries cannot be deleted - set them to Maintenance instead.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDeleteMachine();
              }}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {t("Delete machine")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
