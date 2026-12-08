/* eslint-disable react-hooks/set-state-in-effect -- initial data fetch effects intentionally update state after mount */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiCallError, fmtDate, hoursElapsed, uploadFile } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Mic, Play, Pause, OctagonAlert, Fuel, Wrench, Camera, CheckCircle2, Users, ChevronDown, Clock, ClipboardList, House, BookOpen } from "lucide-react";
import { StatusBadge } from "@/components/app/shell";
import { BottomTabBar } from "@/components/app/bottom-tabs";
import { PortalManifest } from "@/components/app/pwa";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";

type Machine = {
  id: string;
  code: string;
  type: string;
  makeModel: string | null;
  status: string;
  avgFuelPerHour?: number;
  currentLog: {
    id: string;
    status: string;
    shiftStart: string | null;
    pausedAt: string | null;
    pausedMinutes: number;
    pauseReason: string | null;
    totalHours: number | null;
    expectedFuel: number | null;
    actualFuel: number | null;
    variancePercent: number | null;
    varianceFlag: boolean;
    breakdownType: string | null;
    voiceNoteText: string | null;
  } | null;
};

export function OperatorView({ userName }: { userName: string }) {
  const [machines, setMachines] = useState<Machine[] | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");
  const [tick, setTick] = useState(0);
  const [dialog, setDialog] = useState<"diesel" | "breakdown" | "fuelreq" | null>(null);
  const [tab, setTab] = useState<"shift" | "tasks" | "logbook">("shift");
  const t = useT();

  const load = useCallback(async () => {
    try {
      const data = await api<{ machines: Machine[] }>("/api/machines");
      setMachines(data.machines);
      setSelectedId((cur) => cur || data.machines[0]?.id || "");
    } catch {
      toast.error(t("Could not load your machine"));
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const machine = machines?.find((m) => m.id === selectedId) ?? machines?.[0] ?? null;
  const log = machine?.currentLog ?? null;
  void tick;

  async function action(body: Record<string, unknown>, successMsg: string) {
    try {
      await api("/api/machines/logs", { method: "POST", body: JSON.stringify({ machineId: machine!.id, ...body }) });
      toast.success(successMsg);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : "Could not record. Try again.");
      throw e;
    }
  }

  if (!machines) {
    return <div className="animate-pulse space-y-4"><div className="h-40 rounded-xl bg-muted" /><div className="h-40 rounded-xl bg-muted" /></div>;
  }

  if (machines.length === 0) {
    return (
      <div className="max-w-md mx-auto space-y-5">
        <div className="bg-card rounded-xl border border-dashed border-border p-10 text-center">
          <Wrench className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">{t("No machine is assigned to you yet. Ask the site office to assign a machine to your account.")}</p>
        </div>
        <OperatorTasks />
        <OperatorWorkbook />
      </div>
    );
  }

  const isActive = log?.status === "ACTIVE";
  const isPaused = log?.status === "PAUSED";
  const shiftRunning = isActive || isPaused;

  return (
    <div className="max-w-md mx-auto space-y-5 pb-28">
      <PortalManifest portal="operator" />
      {tab === "shift" && (<>
      {/* Machine header */}
      <div className="bg-blue-950 text-white rounded-xl p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-lg font-bold">{machine?.code}</p>
            <p className="text-xs text-white/60">{machine?.type}{machine?.makeModel ? ` - ${machine.makeModel}` : ""}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-white/60">{t("Operator")}</p>
            <p className="text-sm font-medium">{userName}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          {machines.length > 1 && (
            <Select value={selectedId} onValueChange={setSelectedId}>
              <SelectTrigger className="bg-white/10 border-white/20 text-white h-9 text-xs w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{machines.map((m) => <SelectItem key={m.id} value={m.id}>{m.code}</SelectItem>)}</SelectContent>
            </Select>
          )}
        </div>
        {shiftRunning && log?.shiftStart && (
          <div className="mt-3 bg-white/10 rounded-lg px-3 py-2 flex items-center justify-between">
            <span className="text-sm">{t("Running time")}</span>
            <span className="font-bold tabular-nums">{hoursElapsed(log.shiftStart, log.pausedMinutes)}</span>
          </div>
        )}
        {isPaused && (
          <div className="mt-2 bg-amber-500/20 rounded-lg px-3 py-2 text-sm flex items-center gap-2">
            <Pause className="h-4 w-4" /> {t("Paused")}: {log?.pauseReason ?? t("Unknown reason")}
          </div>
        )}
      </div>

      {/* Big buttons */}
      {!shiftRunning ? (
        <Button
          onClick={() => action({ action: "START" }, t("Shift started. Admin notified."))}
          className="w-full h-28 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-lg font-bold flex-col gap-1"
        >
          <Play className="h-7 w-7" /> {t("START SHIFT")}
          <span className="text-xs font-normal opacity-80">{t("Tap to begin working")}</span>
        </Button>
      ) : (
        <>
          {isActive && (
            <Button
              onClick={() => action({ action: "PAUSE", reason: "Break" }, t("Shift paused"))}
              className="w-full h-24 rounded-xl bg-amber-500 hover:bg-amber-600 text-lg font-bold flex-col gap-1"
            >
              <Pause className="h-6 w-6" /> {t("PAUSE SHIFT")}
              <span className="text-xs font-normal opacity-80">{t("For break, fuel or a problem")}</span>
            </Button>
          )}
          {isPaused && (
            <Button
              onClick={() => action({ action: "RESUME" }, t("Shift resumed"))}
              className="w-full h-24 rounded-xl bg-blue-800 hover:bg-blue-900 text-lg font-bold flex-col gap-1"
            >
              <Play className="h-6 w-6" /> {t("RESUME SHIFT")}
            </Button>
          )}
          <StopButton machine={machine as Machine} onStopped={() => { load(); }} />
        </>
      )}

      <div className="grid grid-cols-2 gap-4">
        <Button variant="outline" className="h-24 rounded-xl flex-col gap-1 border-border" onClick={() => setDialog("fuelreq")}>
          <Fuel className="h-5 w-5 text-blue-700 dark:text-blue-300" />
          <span className="text-sm font-semibold">{t("Request fuel")}</span>
          <span className="text-[11px] text-muted-foreground">{t("Sent for approval")}</span>
        </Button>
        <Button variant="outline" className="h-24 rounded-xl flex-col gap-1 border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-500/10" onClick={() => setDialog("breakdown")}>
          <OctagonAlert className="h-5 w-5" />
          <span className="text-sm font-semibold">{t("Report breakdown")}</span>
          <span className="text-[11px] text-muted-foreground">{t("Timer pauses")}</span>
        </Button>
      </div>

      {log?.totalHours != null && (
        <div className="bg-card rounded-xl border border-border p-4 text-sm space-y-1.5">
          <p className="font-semibold text-foreground">{t("Today's shift summary")}</p>
          <div className="flex justify-between text-muted-foreground"><span>{t("Hours worked")}</span><span className="tabular-nums font-medium">{log.totalHours} h</span></div>
          <div className="flex justify-between text-muted-foreground"><span>{t("Expected diesel")}</span><span className="tabular-nums font-medium">{log.expectedFuel} L</span></div>
          <div className="flex justify-between text-muted-foreground"><span>{t("Diesel you logged")}</span><span className="tabular-nums font-medium">{log.actualFuel} L</span></div>
          {log.varianceFlag && (
            <p className="text-xs text-red-700 dark:text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg px-2.5 py-1.5 mt-1">
              {t("Variance")} {log.variancePercent}% {t("flagged. The admin was alerted automatically.")}
            </p>
          )}
        </div>
      )}
      {log?.voiceNoteText && (
        <div className="bg-card rounded-xl border border-border p-4 text-sm">
          <p className="text-xs text-muted-foreground mb-1">{t("Your voice note (transcribed)")}</p>
          <p className="text-foreground">&ldquo;{log.voiceNoteText}&rdquo;</p>
        </div>
      )}
      </>) }

      {/* Tasks broadcast to me by the site office */}
      {tab === "tasks" && <OperatorTasks />}

      {/* Daily workbook */}
      {tab === "logbook" && <OperatorWorkbook />}

      {dialog === "diesel" && null}
      {dialog === "fuelreq" && <FuelRequestDialog onClose={() => setDialog(null)} onSubmit={action} />}
      {dialog === "breakdown" && <BreakdownDialog onClose={() => { setDialog(null); load(); }} onSubmit={action} />}

      <BottomTabBar
        tabs={[
          { key: "shift", label: "Shift", icon: Play },
          { key: "tasks", label: "Tasks", icon: ClipboardList },
          { key: "logbook", label: "Logbook", icon: BookOpen },
        ]}
        active={tab}
        onChange={setTab}
      />
    </div>
  );
}

function StopButton({ machine, onStopped }: { machine: Machine; onStopped: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [fuel, setFuel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function stop() {
    setError(null);
    if (!fuel || Number(fuel) <= 0) { setError(t("Enter the diesel filled today to close the shift.")); return; }
    setBusy(true);
    try {
      const res = await api<{ varianceFlag: boolean; variancePercent: number; expectedFuel: number }>("/api/machines/logs", {
        method: "POST",
        body: JSON.stringify({ machineId: machine.id, action: "STOP", actualFuel: Number(fuel) }),
      });
      setOpen(false);
      if (res.varianceFlag) {
        toast.error(`${t("Diesel variance")} ${res.variancePercent}% (${t("expected")} ${res.expectedFuel}L). ${t("The admin has been alerted.")}`, { duration: 8000 });
      } else {
        toast.success(t("Shift closed. Admin notified."));
      }
      onStopped();
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not close the shift"));
    } finally { setBusy(false); }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} className="w-full h-28 rounded-xl bg-red-600 hover:bg-red-700 text-lg font-bold flex-col gap-1">
        <OctagonAlert className="h-7 w-7" /> {t("STOP SHIFT")}
        <span className="text-xs font-normal opacity-80">{t("End of work or handover")}</span>
      </Button>
      <Dialog open={open} onOpenChange={(v) => !v && setOpen(false)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Fuel className="h-5 w-5 text-blue-700 dark:text-blue-300" /> {t("Log diesel before stopping")}</DialogTitle></DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="space-y-1.5">
              <Label htmlFor="fuel">{t("Diesel filled today (liters)")}</Label>
              <Input id="fuel" type="number" inputMode="decimal" value={fuel} onChange={(e) => setFuel(e.target.value)} placeholder={t("e.g. 39")} autoFocus />
              {machine.avgFuelPerHour != null && (
                <p className="text-[11px] text-muted-foreground">{t("Expected is calculated from hours x")} {machine.avgFuelPerHour} {t("L/hr. More than 10% off flags an alert.")}</p>
              )}
            </div>
            {error && <p role="alert" className="rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 px-3 py-2">{error}</p>}
            <Button onClick={stop} disabled={busy} className="w-full h-11 bg-red-600 hover:bg-red-700">{busy ? t("Closing...") : t("Stop shift")}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function FuelRequestDialog({ onClose, onSubmit }: { onClose: () => void; onSubmit: (body: Record<string, unknown>, msg: string) => Promise<void> }) {
  const t = useT();
  const [liters, setLiters] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Fuel className="h-5 w-5 text-blue-700 dark:text-blue-300" /> {t("Request fuel")}</DialogTitle></DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="space-y-1.5"><Label>{t("How many liters do you need?")}</Label><Input type="number" inputMode="numeric" value={liters} onChange={(e) => setLiters(e.target.value)} placeholder="120" autoFocus /></div>
          <Button
            className="w-full h-11 bg-blue-800 hover:bg-blue-900"
            disabled={busy || !liters}
            onClick={async () => { setBusy(true); try { await onSubmit({ action: "FUEL_REQUEST", liters: Number(liters) }, t("Fuel request sent for approval")); onClose(); } finally { setBusy(false); } }}
          >
            {busy ? t("Sending...") : t("Send request")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function BreakdownDialog({ onClose, onSubmit }: { onClose: () => void; onSubmit: (body: Record<string, unknown>, msg: string) => Promise<void> }) {
  const [type, setType] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useT();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  async function toggleRecording() {
    setError(null);
    try {
      if (!recording) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const rec = new MediaRecorder(stream, { mimeType: "audio/webm" });
        chunksRef.current = [];
        rec.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data);
        rec.onstop = () => setAudioBlob(new Blob(chunksRef.current, { type: "audio/webm" }));
        rec.start();
        recorderRef.current = rec;
        setRecording(true);
      } else {
        recorderRef.current?.stop();
        setRecording(false);
      }
    } catch {
      setError(t("Microphone not available. You can submit without the voice note."));
    }
  }

  useEffect(() => {
    if (!audioBlob) return;
    (async () => {
      try {
        const file = new File([audioBlob], "voice.webm", { type: "audio/webm" });
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/ai/transcribe", { method: "POST", body: form });
        const data = await res.json();
        if (res.ok && data.text) {
          setTranscript(data.text);
          toast.success(t("Voice note transcribed"));
        } else {
          setTranscript(t("(transcription unavailable, note saved)"));
        }
      } catch {
        setTranscript(t("(transcription unavailable, note saved)"));
      }
    })();
  }, [audioBlob]);

  async function submit() {
    setError(null);
    if (!type) { setError(t("Select the problem area.")); return; }
    setBusy(true);
    try {
      let photoUrl: string | undefined;
      let voiceUrl: string | undefined;
      if (photo) photoUrl = (await uploadFile(photo)).url;
      if (audioBlob) voiceUrl = (await uploadFile(new File([audioBlob], "voice.webm", { type: "audio/webm" }))).url;
      await onSubmit(
        { action: "BREAKDOWN", breakdownType: type, breakdownPhotoUrl: photoUrl, voiceNoteUrl: voiceUrl, voiceNoteText: transcript ?? undefined },
        t("Breakdown reported. Timer paused, admin alerted.")
      );
      onClose();
    } catch {
      /* toast already shown by caller */
    } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Wrench className="h-5 w-5 text-red-600 dark:text-red-400" /> {t("Report breakdown")}</DialogTitle></DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="space-y-1.5">
            <Label>{t("What is the problem?")}</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue placeholder={t("Select")} /></SelectTrigger>
              <SelectContent>
                {["Engine", "Hydraulic", "Tire", "Electrical", "Other"].map((tp) => <SelectItem key={tp} value={tp}>{t(tp)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("Photo of the problem")}</Label>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="text-xs text-muted-foreground file:mr-2 file:px-3 file:py-1.5 file:rounded-md file:border-0 file:bg-muted file:text-foreground file:text-xs" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} aria-label="Breakdown photo" />
          </div>
          <div className="space-y-1.5">
            <Label>{t("Voice note")}</Label>
            <Button type="button" variant="outline" onClick={toggleRecording} className="w-full h-11 gap-2">
              {recording ? <><Pause className="h-4 w-4" /> {t("Stop recording")}</> : <><Mic className="h-4 w-4" /> {audioBlob ? t("Re-record") : t("Record a note")}</>}
            </Button>
            {transcript && <p className="text-xs text-muted-foreground bg-muted/50 border border-border rounded-lg px-2.5 py-2">&ldquo;{transcript}&rdquo;</p>}
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 px-3 py-2">{error}</p>}
          <Button onClick={submit} disabled={busy} className="w-full h-11 bg-red-600 hover:bg-red-700">{busy ? t("Submitting...") : t("Submit breakdown report")}</Button>
          <p className="text-[11px] text-muted-foreground/70 flex items-center gap-1"><Camera className="h-3 w-3" /> {t("The timer pauses automatically and the admin is alerted.")}</p>
        </div>
      </DialogContent>
    </Dialog>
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

type WorkbookEntry = {
  id: string;
  date: string;
  workType: string;
  hoursWorked: number;
  workDone: string;
  location: string | null;
  remarks: string | null;
  project: { name: string; code: string };
};

const WORK_TYPE_LABELS: Record<string, string> = {
  SITE_WORK: "Site work",
  PLANNING: "Planning",
  SUPERVISION: "Supervision",
  MACHINE_WORK: "Machine work",
  BILLING: "Billing",
  OTHER: "Other",
};

function localDateInput(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isOverdue(dueDate: string | null): boolean {
  if (!dueDate) return false;
  const due = new Date(dueDate);
  return due.getTime() < Date.now() && due.toDateString() !== new Date().toDateString();
}

function fmtDueDate(d: string): string {
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

/** Tasks broadcast to this operator by the site office (individually assigned or whole-team). */
function OperatorTasks() {
  const [tasks, setTasks] = useState<BTask[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [showDone, setShowDone] = useState(false);
  const t = useT();

  const load = useCallback(async () => {
    try {
      const d = await api<{ tasks: BTask[] }>("/api/broadcast-tasks?mine=1");
      setTasks(d.tasks);
    } catch {
      toast.error(t("Could not load your tasks"));
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  async function patchStatus(id: string, status: "IN_PROGRESS" | "COMPLETED", completionNote?: string) {
    setBusyId(id);
    try {
      await api(`/api/broadcast-tasks/${id}`, {
        method: "PATCH",
        body: JSON.stringify(completionNote ? { status, completionNote } : { status }),
      });
      toast.success(status === "IN_PROGRESS" ? t("Task started") : t("Task completed. The site office has been notified."));
      setNoteFor(null);
      setNote("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not update the task"));
    } finally {
      setBusyId(null);
    }
  }

  if (!tasks) return <div className="h-24 rounded-xl bg-muted animate-pulse" />;

  const active = tasks.filter((t) => t.status !== "COMPLETED");
  const done = tasks.filter((t) => t.status === "COMPLETED");

  return (
    <section aria-label="Tasks assigned to me" className="space-y-3">
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{t("Tasks from the site office")} ({active.length})</h2>
      {active.length === 0 && (
        <div className="bg-card rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          <ClipboardList className="h-6 w-6 text-muted-foreground/50 mx-auto mb-2" /> {t("Nothing assigned right now. Office broadcasts appear here.")}
        </div>
      )}
      {active.map((task) => (
        <div key={task.id} className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-foreground">{task.title}</p>
              <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                <span>{task.project.name}</span>
                {task.assigneeId === null ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-700 dark:text-sky-300 px-2 py-0.5"><Users className="h-3 w-3" /> {t("Whole team")}</span>
                ) : null}
                {task.dueDate && (
                  <span className={isOverdue(task.dueDate) ? "text-red-700 dark:text-red-300 font-semibold" : ""}>
                    {t("Due")} {fmtDueDate(task.dueDate)}{isOverdue(task.dueDate) ? ` - ${t("overdue")}` : ""}
                  </span>
                )}
              </div>
            </div>
            <StatusBadge status={task.priority} />
          </div>
          {task.description && <p className="text-sm text-foreground mt-2">{task.description}</p>}
          {task.status === "IN_PROGRESS" && <p className="text-xs text-sky-700 dark:text-sky-300 mt-2">{t("You started this task.")}</p>}
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap gap-2">
              {task.status === "OPEN" && (
                <Button onClick={() => patchStatus(task.id, "IN_PROGRESS")} disabled={busyId === task.id} className="h-11 gap-1.5 bg-blue-800 hover:bg-blue-900">
                  <Play className="h-4 w-4" /> {t("Start")}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => { setNoteFor(noteFor === task.id ? null : task.id); setNote(""); }}
                disabled={busyId === task.id}
                className="h-11 gap-1.5 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
              >
                <CheckCircle2 className="h-4 w-4" /> {t("Complete")}
              </Button>
            </div>
            {noteFor === task.id && (
              <div className="space-y-2">
                <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Completion note (optional) - what was done")} aria-label={`Completion note for ${task.title}`} />
                <Button onClick={() => patchStatus(task.id, "COMPLETED", note.trim() || undefined)} disabled={busyId === task.id} className="h-11 gap-1.5 bg-emerald-600 hover:bg-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> {busyId === task.id ? t("Saving...") : t("Confirm complete")}
                </Button>
              </div>
            )}
          </div>
        </div>
      ))}

      {done.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground py-2"
            aria-expanded={showDone}
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${showDone ? "rotate-180" : ""}`} />
            {t("Completed")} ({done.length})
          </button>
          {showDone && (
            <div className="bg-muted/50 rounded-xl border border-border divide-y divide-border/60">
              {done.map((task) => (
                <div key={task.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm text-foreground line-through decoration-border">{task.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{task.project.name}{task.completedAt ? ` - ${t("done")} ${fmtDate(task.completedAt)}` : ""}</p>
                      {task.completionNote && <p className="text-xs text-muted-foreground mt-1">{t("Note")}: {task.completionNote}</p>}
                    </div>
                    <StatusBadge status={task.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Simplified daily workbook for the operator: machine work logged by date and hours. */
function OperatorWorkbook() {
  const [projects, setProjects] = useState<Array<{ id: string; name: string }> | null>(null);
  const [entries, setEntries] = useState<WorkbookEntry[] | null>(null);
  const [totals, setTotals] = useState<{ hours: number; days: number; todayHours: number } | null>(null);
  const [projectId, setProjectId] = useState("");
  const [date, setDate] = useState(localDateInput());
  const [workType, setWorkType] = useState("MACHINE_WORK");
  const [hours, setHours] = useState("8");
  const [workDone, setWorkDone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useT();

  const load = useCallback(async () => {
    try {
      const [p, w] = await Promise.all([
        api<{ projects: Array<{ id: string; name: string }> }>("/api/projects"),
        api<{ entries: WorkbookEntry[]; totals: { hours: number; days: number; todayHours: number } }>("/api/daily-workbook?mine=1"),
      ]);
      // Field roles only ever receive their own assigned projects; keep id + name only.
      setProjects(p.projects.map((x) => ({ id: x.id, name: x.name })));
      setEntries(w.entries);
      setTotals(w.totals);
    } catch {
      toast.error(t("Could not load your workbook"));
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const effectiveProjectId = projectId || projects?.[0]?.id || "";

  async function submit() {
    setError(null);
    if (!effectiveProjectId) { setError(t("You are not assigned to a project yet, so work cannot be logged.")); return; }
    if (workDone.trim().length < 3) { setError(t("Describe the work done (at least 3 characters).")); return; }
    const h = Number(hours);
    if (!hours || Number.isNaN(h) || h < 0.5 || h > 24) { setError(t("Hours must be between 0.5 and 24.")); return; }
    setBusy(true);
    try {
      await api("/api/daily-workbook", {
        method: "POST",
        body: JSON.stringify({
          projectId: effectiveProjectId,
          date,
          workType,
          hoursWorked: h,
          workDone: workDone.trim(),
        }),
      });
      toast.success(t("Workbook entry saved"));
      setWorkDone("");
      load();
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not save the entry"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="My daily workbook" className="space-y-3">
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{t("My workbook")}</h2>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-card rounded-xl border border-border px-4 py-3">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1"><Clock className="h-3 w-3" /> {t("Today's hours")}</p>
          <p className="text-lg font-bold tabular-nums text-foreground mt-0.5">{totals ? totals.todayHours : "-"} h</p>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{t("Logged so far")}</p>
          <p className="text-lg font-bold tabular-nums text-foreground mt-0.5">
            {totals ? totals.hours : "-"} h <span className="text-xs font-medium text-muted-foreground">/ {totals?.days ?? 0} {t("days")}</span>
          </p>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border p-4 space-y-3 text-sm">
        <p className="text-xs text-muted-foreground">{t("Log the machine work you did. The site office reads this in the project workbook.")}</p>
        {projects === null ? (
          <div className="h-10 rounded-lg bg-muted animate-pulse" />
        ) : projects.length === 0 ? (
          <p className="rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 px-3 py-2">{t("You are not assigned to a project yet. Ask the site office before logging work.")}</p>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label>{t("Project")}</Label>
              <Select value={effectiveProjectId} onValueChange={setProjectId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("Date")}</Label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Work date" />
              </div>
              <div className="space-y-1.5">
                <Label>{t("Hours worked")}</Label>
                <Input type="number" inputMode="decimal" min={0.5} max={24} step={0.5} value={hours} onChange={(e) => setHours(e.target.value)} aria-label="Hours worked" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t("Work type")}</Label>
              <Select value={workType} onValueChange={setWorkType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(WORK_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{t(v)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("What was done")}</Label>
              <Textarea rows={3} value={workDone} onChange={(e) => setWorkDone(e.target.value)} placeholder={t("e.g. Excavation for footing at block A")} aria-label="Work done" />
            </div>
            {error && <p role="alert" className="rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 px-3 py-2">{error}</p>}
            <Button onClick={submit} disabled={busy} className="w-full h-11 bg-blue-800 hover:bg-blue-900">{busy ? t("Saving...") : t("Save entry")}</Button>
          </>
        )}
      </div>

      <p className="text-sm font-medium text-foreground">{t("History")}</p>
      {entries === null ? (
        <div className="h-16 rounded-xl bg-muted animate-pulse" />
      ) : entries.length === 0 ? (
        <div className="bg-card rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{t("No entries yet. Save your first workbook entry above.")}</div>
      ) : (
        <div className="bg-card rounded-xl border border-border divide-y divide-border/60 max-h-80 overflow-y-auto">
          {entries.map((e) => (
            <div key={e.id} className="px-4 py-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-foreground">{e.workDone}</p>
                <p className="text-xs text-muted-foreground">{fmtDate(e.date)} - {t(WORK_TYPE_LABELS[e.workType] ?? e.workType)} - {e.project.name}</p>
              </div>
              <span className="text-xs font-semibold tabular-nums text-muted-foreground shrink-0">{e.hoursWorked} h</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
