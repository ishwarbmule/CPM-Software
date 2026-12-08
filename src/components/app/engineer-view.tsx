"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiCallError, fmtDateTime, uploadFile } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/app/shell";
import { Camera, Package, Users, Image as ImageIcon, Wallet, MapPin, CircleDot, CheckCircle2, ClipboardList, Play, ChevronDown, ChevronRight, Clock, Truck, House, Zap, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { ReceiveMaterialDialog, type ReceiveDialogRequest } from "@/components/app/material/receive-dialog";
import { BottomTabBar } from "@/components/app/bottom-tabs";
import { PortalManifest } from "@/components/app/pwa";
import { useT } from "@/lib/i18n";

type ProjectLite = { id: string; name: string; progress: number };
type TaskRow = { id: string; title: string; priority: string; deadline: string | null; projectName: string; status: string; photoProofRequired: boolean; isMine: boolean; assignments: Array<{ id: string; userId: string; name: string; status: string; proofPhotoUrl: string | null }> };
type VerificationRow = { id: string; question: string; status: string; projectName: string; requestedBy: string; assignedToId: string };
type MaterialMaster = { id: string; name: string; category: string; primaryUom: string };
type LaborCategory = { id: string; name: string };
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

export function EngineerView({ userId, isSupervisor }: { userId: string; isSupervisor: boolean }) {
  const [projects, setProjects] = useState<ProjectLite[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [verifications, setVerifications] = useState<VerificationRow[]>([]);
  const [materials, setMaterials] = useState<MaterialMaster[]>([]);
  const [laborCats, setLaborCats] = useState<LaborCategory[]>([]);
  const [dialog, setDialog] = useState<"material" | "attendance" | "photo" | "petty" | "verify" | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const t = useT();

  const load = useCallback(async () => {
    try {
      const [p, tsk, v, m] = await Promise.all([
        api<{ projects: ProjectLite[] }>("/api/projects"),
        api<{ tasks: TaskRow[] }>("/api/tasks"),
        api<{ verifications: VerificationRow[] }>("/api/verifications"),
        api<{ materials: MaterialMaster[]; labor: LaborCategory[] }>("/api/masters"),
      ]);
      setProjects(p.projects);
      setTasks(tsk.tasks.filter((x) => x.isMine));
      setVerifications(v.verifications.filter((x) => x.assignedToId === userId));
      setMaterials(m.materials);
      setLaborCats(m.labor);
    } catch {
      toast.error(t("Could not load your work"));
    } finally {
      setLoaded(true);
    }
  }, [userId, t]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => setLocation(null),
        { timeout: 8000 }
      );
    }
  }, []);

  const myTasks = tasks.filter((t) => t.status !== "COMPLETED");
  const openVerifications = verifications.filter((v) => v.status === "OPEN");
  const [tab, setTab] = useState<"home" | "actions" | "requests" | "workbook">("home");

  if (!loaded) {
    return <div className="space-y-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}</div>;
  }

  const actions: Array<{ key: typeof dialog; label: string; sub: string; icon: React.ReactNode; badge?: number }> = [
    { key: "material", label: t("Material request"), sub: t("Quantity only"), icon: <Package className="h-6 w-6" /> },
    { key: "attendance", label: t("Labor attendance"), sub: t("Photo required"), icon: <Users className="h-6 w-6" /> },
    { key: "photo", label: t("Progress photos"), sub: t("Auto GPS"), icon: <ImageIcon className="h-6 w-6" /> },
    { key: "petty", label: t("Petty cash log"), sub: t("Category + amount"), icon: <Wallet className="h-6 w-6" /> },
    { key: "verify", label: t("Verification response"), sub: t("Photo + data"), icon: <CheckCircle2 className="h-6 w-6" />, badge: openVerifications.length },
  ];

  return (
    <div className="space-y-8 pb-28">
      <PortalManifest portal={isSupervisor ? "supervisor" : "site-engineer"} />
      {tab === "home" && (<>
      {/* Incoming vendor deliveries - compact, prominent, near the top */}
      <MaterialDeliveriesCard />

      {/* Tasks */}
      <section aria-label="My tasks today">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{t("My tasks today")} ({myTasks.length})</h2>
        <div className="space-y-3 max-w-2xl">
          {myTasks.length === 0 && (
            <div className="bg-card rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              <ClipboardList className="h-6 w-6 text-muted-foreground/50 mx-auto mb-2" /> {t("No open tasks. New assignments appear here with a notification.")}
            </div>
          )}
          {myTasks.map((t) => {
            const mine = t.assignments.find((a) => a.userId === userId);
            return (
              <TaskCard key={t.id} task={t} assignmentId={mine?.id} onDone={load} />
            );
          })}
        </div>
      </section>

      {/* Team tasks broadcast to me by the office */}
      <TeamTasksSection />
      </>) }

      {tab === "actions" && (<>
      {/* Quick actions */}
      <section aria-label="Field actions">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{t("Field actions")}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {actions.map((a) => (
            <button
              key={a.key}
              onClick={() => a.key && setDialog(a.key)}
              className="relative bg-card rounded-lg border border-border p-4 text-left hover:border-blue-400 hover:shadow-sm transition-all min-h-[104px]"
            >
              <span className="text-blue-700 dark:text-blue-300">{a.icon}</span>
              <p className="mt-2 text-sm font-semibold text-foreground leading-tight">{a.label}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{a.sub}</p>
              {!!a.badge && (
                <span className="absolute top-2 right-2 h-5 min-w-5 px-1.5 rounded-full bg-red-500 text-white text-[11px] font-semibold flex items-center justify-center">{a.badge}</span>
              )}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5" />
          {location ? `${t("Location sharing on")}: ${location.lat.toFixed(4)}, ${location.lng.toFixed(4)} ${t("(attached to photos and attendance)")}` : t("Location not shared. Enable browser location for GPS stamps.")}
        </p>
      </section>
      </>) }

      {tab === "requests" && (<>
      {/* My requests */}
      <section aria-label="My requests">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{t("My recent requests")}</h2>
        <MyRequests onRefreshKey={dialog} />
      </section>
      </>) }

      {tab === "workbook" && (
      <WorkbookSection projects={projects} />
      )}

      {/* Verification responses */}
      {tab === "requests" && (
      <section aria-label="Verification requests for me">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{t("Verification requests")} ({openVerifications.length} {t("open")})</h2>
        <div className="bg-card rounded-lg border border-border divide-y divide-border/60 max-w-2xl max-h-60 overflow-y-auto">
          {verifications.length === 0 && <p className="px-4 py-6 text-sm text-muted-foreground text-center">{t("Nothing to verify right now.")}</p>}
          {verifications.map((v) => (
            <div key={v.id} className="px-4 py-3 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{v.question}</p>
                <p className="text-xs text-muted-foreground">{v.projectName} - {t("asked by")} {v.requestedBy}</p>
              </div>
              {v.status === "OPEN" && (
                <Button size="sm" variant="outline" onClick={() => setDialog("verify")}>{t("Respond")}</Button>
              )}
              <StatusBadge status={v.status} />
            </div>
          ))}
        </div>
      </section>
      )}

      {/* Dialogs */}
      {dialog === "material" && (
        <MaterialDialog projects={projects} materials={materials} onClose={() => { setDialog(null); load(); }} />
      )}
      {dialog === "attendance" && (
        <AttendanceDialog projects={projects} laborCats={laborCats} location={location} onClose={() => { setDialog(null); load(); }} />
      )}
      {dialog === "photo" && (
        <PhotoDialog projects={projects} location={location} onClose={() => { setDialog(null); load(); }} />
      )}
      {dialog === "petty" && (
        <PettyDialog projects={projects} onClose={() => { setDialog(null); load(); }} />
      )}
      {dialog === "verify" && (
        <VerifyDialog userId={userId} verifications={verifications} onClose={() => { setDialog(null); load(); }} />
      )}
      <p className="hidden">{isSupervisor ? "supervisor" : "engineer"}</p>

      <BottomTabBar
        tabs={[
          { key: "home", label: "Home", icon: House, badge: myTasks.length },
          { key: "actions", label: "Actions", icon: Zap },
          { key: "requests", label: "Requests", icon: Package, badge: openVerifications.length },
          { key: "workbook", label: "Workbook", icon: BookOpen },
        ]}
        active={tab}
        onChange={setTab}
      />
    </div>
  );
}

function TaskCard({ task, assignmentId, onDone }: { task: TaskRow; assignmentId?: string; onDone: () => void }) {
  const t = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const priorityTone: Record<string, string> = { CRITICAL: "text-red-700 dark:text-red-300", HIGH: "text-amber-700 dark:text-amber-300", NORMAL: "text-muted-foreground", LOW: "text-muted-foreground" };

  async function complete() {
    const file = fileRef.current?.files?.[0];
    setBusy(true);
    try {
      let proofUrl: string | undefined;
      if (file) proofUrl = (await uploadFile(file)).url;
      await api("/api/tasks/complete", { method: "POST", body: JSON.stringify({ assignmentId, proofPhotoUrl: proofUrl }) });
      toast.success(t("Task marked complete"));
      onDone();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not complete the task"));
    } finally { setBusy(false); }
  }

  return (
    <div className="bg-card rounded-lg border border-border p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium text-foreground text-sm">{task.title}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {task.projectName}
            {task.deadline ? ` - ${t("due")} ${new Date(task.deadline).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} ${new Date(task.deadline).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : ""}
          </p>
        </div>
        <span className={`text-xs font-semibold uppercase shrink-0 ${priorityTone[task.priority] ?? ""}`}>{task.priority}</span>
      </div>
      {task.status !== "COMPLETED" && assignmentId && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="text-xs text-muted-foreground file:mr-2 file:px-3 file:py-1.5 file:rounded-md file:border-0 file:bg-muted file:text-foreground file:text-xs" aria-label="Proof photo" />
          <Button size="sm" onClick={complete} disabled={busy} className="bg-blue-800 hover:bg-blue-900 gap-1">
            <Camera className="h-3.5 w-3.5" /> {task.photoProofRequired ? t("Complete with photo") : t("Mark complete")}
          </Button>
          {task.photoProofRequired && <span className="text-[11px] text-amber-700 dark:text-amber-300">{t("Photo proof is mandatory")}</span>}
        </div>
      )}
      {task.status === "COMPLETED" && <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> {t("Completed")}</p>}
    </div>
  );
}

function MaterialDialog({ projects, materials, onClose }: { projects: ProjectLite[]; materials: MaterialMaster[]; onClose: () => void }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [material, setMaterial] = useState("");
  const [custom, setCustom] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState("");
  const [urgency, setUrgency] = useState("NORMAL");
  const [remark, setRemark] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const t = useT();

  const materialName = material === "__other" ? custom : material;
  const selected = materials.find((m) => m.name === materialName);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await api("/api/requests/material", {
        method: "POST",
        body: JSON.stringify({ projectId, materialName, qty: Number(qty), unit: unit || selected?.primaryUom || "Nos", urgency, remark: remark || undefined }),
      });
      setDone(true);
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not submit the request"));
    } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Package className="h-5 w-5 text-blue-700 dark:text-blue-300" /> {t("Material request")}</DialogTitle></DialogHeader>
        {done ? (
          <div className="space-y-3 text-sm">
            <p className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 px-3 py-2">
              {t("Request submitted. It goes for approval; you will be notified of the decision. Stock arrivals are announced separately.")}
            </p>
            <Button onClick={onClose}>{t("Done")}</Button>
          </div>
        ) : (
          <div className="grid gap-3 text-sm">
            <div className="space-y-1.5">
              <Label>{t("Project")}</Label>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("Material")}</Label>
              <Select value={material} onValueChange={(v) => { setMaterial(v); const m = materials.find((x) => x.name === v); if (v !== "__other" && m) setUnit(m.primaryUom); }}>
                <SelectTrigger><SelectValue placeholder={t("Select material")} /></SelectTrigger>
                <SelectContent>
                  {Array.from(new Set(materials.map((m) => m.category))).map((cat) => (
                    <div key={cat}>
                      <p className="px-3 py-1 text-[11px] uppercase tracking-wide text-muted-foreground/70">{cat}</p>
                      {materials.filter((m) => m.category === cat).map((m) => <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>)}
                    </div>
                  ))}
                  <SelectItem value="__other">{t("Other (type below)")}</SelectItem>
                </SelectContent>
              </Select>
              {material === "__other" && <Input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={t("Material name")} />}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>{t("Quantity")}</Label><Input type="number" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" /></div>
              <div className="space-y-1.5"><Label>{t("Unit")}</Label><Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={selected?.primaryUom ?? "Nos"} /></div>
            </div>
            <div className="space-y-1.5">
              <Label>{t("Urgency")}</Label>
              <Select value={urgency} onValueChange={setUrgency}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="NORMAL">{t("Normal")}</SelectItem>
                  <SelectItem value="URGENT">{t("Urgent")}</SelectItem>
                  <SelectItem value="CRITICAL">{t("Critical - work is stopping")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>{t("Remark (optional)")}</Label><Input value={remark} onChange={(e) => setRemark(e.target.value)} placeholder={t("For which activity")} /></div>
            <p className="text-[11px] text-muted-foreground/70">{t("Requests carry quantity only. Rates and costs are never shown to field roles.")}</p>
            {error && <p role="alert" className="rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 px-3 py-2">{error}</p>}
            <Button onClick={submit} disabled={busy || !projectId || !materialName || !qty} className="h-11 bg-blue-800 hover:bg-blue-900">{busy ? t("Submitting...") : t("Submit request")}</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function AttendanceDialog({ projects, laborCats, location, onClose }: { projects: ProjectLite[]; laborCats: LaborCategory[]; location: { lat: number; lng: number } | null; onClose: () => void }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [shift, setShift] = useState("DAY");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const t = useT();
  const fileRef = useRef<HTMLInputElement>(null);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  async function submit() {
    setError(null);
    if (!photo) { setError(t("Group photo is required. Tap the camera box to attach today's attendance photo.")); return; }
    setBusy(true);
    try {
      const up = await uploadFile(photo);
      await api("/api/attendance", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          shift,
          counts,
          groupPhotoUrl: up.url,
          lat: location?.lat,
          lng: location?.lng,
          note: note || undefined,
        }),
      });
      setDone(true);
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not save attendance"));
    } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Users className="h-5 w-5 text-blue-700 dark:text-blue-300" /> {t("Labor attendance")}</DialogTitle></DialogHeader>
        {done ? (
          <div className="space-y-3 text-sm">
            <p className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 px-3 py-2">
              {t("Attendance saved with photo proof. Total workers:")} {total}.
            </p>
            <Button onClick={onClose}>{t("Done")}</Button>
          </div>
        ) : (
          <div className="grid gap-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("Project")}</Label>
                <Select value={projectId} onValueChange={setProjectId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("Shift")}</Label>
                <Select value={shift} onValueChange={setShift}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="DAY">{t("Day")}</SelectItem><SelectItem value="NIGHT">{t("Night")}</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t("Headcount by category")}</Label>
              <div className="border border-border rounded-lg divide-y divide-border/60 max-h-48 overflow-y-auto">
                {laborCats.map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-3 py-1.5">
                    <span className="text-foreground">{c.name}</span>
                    <Input
                      type="number" min={0} inputMode="numeric"
                      className="h-8 w-20 text-right"
                      value={counts[c.name] ?? ""}
                      onChange={(e) => setCounts((cur) => ({ ...cur, [c.name]: Number(e.target.value || 0) }))}
                      aria-label={`${c.name} headcount`}
                    />
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{t("Total")}: <span className="font-semibold tabular-nums">{total}</span> {t("workers")}</p>
            </div>
            <div className="space-y-1.5">
              <Label>{t("Group photo (mandatory)")}</Label>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={`w-full h-28 rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-1.5 text-muted-foreground hover:border-blue-400 transition-colors overflow-hidden ${!photo ? "bg-muted/50" : ""}`}
              >
                {preview ? (
                   
                  <img src={preview} alt="Attendance group preview" className="h-full w-full object-cover" />
                ) : (
                  <><Camera className="h-6 w-6" /><span className="text-xs">{t("Take or attach the group photo")}</span></>
                )}
              </button>
              <input
                ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0] ?? null; setPhoto(f); setPreview(f ? URL.createObjectURL(f) : null); }}
                aria-label="Attendance group photo file"
              />
            </div>
            <div className="space-y-1.5"><Label>{t("Note (optional)")}</Label><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Anything the office should know")} /></div>
            {error && <p role="alert" className="rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 px-3 py-2">{error}</p>}
            <Button onClick={submit} disabled={busy || total === 0} className="h-11 bg-blue-800 hover:bg-blue-900">
              {busy ? t("Saving...") : `${t("Submit attendance")} (${total} ${t("workers")})`}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PhotoDialog({ projects, location, onClose }: { projects: ProjectLite[]; location: { lat: number; lng: number } | null; onClose: () => void }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [category, setCategory] = useState("SLAB");
  const [caption, setCaption] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const t = useT();

  async function submit() {
    setError(null);
    if (!photo) { setError(t("Take or attach the site photo first.")); return; }
    setBusy(true);
    try {
      const up = await uploadFile(photo);
      await api("/api/progress", {
        method: "PUT",
        body: JSON.stringify({ projectId, url: up.url, category, caption: caption || undefined, lat: location?.lat, lng: location?.lng }),
      });
      setDone(true);
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not upload the photo"));
    } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><ImageIcon className="h-5 w-5 text-blue-700 dark:text-blue-300" /> {t("Progress photo")}</DialogTitle></DialogHeader>
        {done ? (
          <div className="space-y-3 text-sm">
            <p className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 px-3 py-2">Photo saved with GPS and timestamp.</p>
            <Button onClick={onClose}>{t("Done")}</Button>
          </div>
        ) : (
          <div className="grid gap-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("Project")}</Label>
                <Select value={projectId} onValueChange={setProjectId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("Category")}</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["SLAB", "STEEL", "MASONRY", "PLASTER", "SAFETY", "MACHINERY", "QUALITY", "GENERAL"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full h-40 rounded-lg border-2 border-dashed border-border flex items-center justify-center overflow-hidden bg-muted/50 hover:border-blue-400"
            >
              {preview ? (
                 
                <img src={preview} alt="Site photo preview" className="h-full w-full object-cover" />
              ) : (
                <span className="flex flex-col items-center gap-2 text-muted-foreground"><Camera className="h-7 w-7" /><span className="text-xs">{t("Take photo of the work")}</span></span>
              )}
            </button>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0] ?? null; setPhoto(f); setPreview(f ? URL.createObjectURL(f) : null); }} aria-label="Site photo file" />
            <div className="space-y-1.5"><Label>{t("Caption (optional)")}</Label><Input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t("e.g. Block B columns cast")} /></div>
            {location && <p className="text-[11px] text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" /> {t("GPS will be stamped")}: {location.lat.toFixed(4)}, {location.lng.toFixed(4)}</p>}
            {error && <p role="alert" className="rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 px-3 py-2">{error}</p>}
            <Button onClick={submit} disabled={busy} className="h-11 bg-blue-800 hover:bg-blue-900">{busy ? t("Uploading...") : t("Save photo")}</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PettyDialog({ projects, onClose }: { projects: ProjectLite[]; onClose: () => void }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [category, setCategory] = useState("Tea & Snacks");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const t = useT();
  const fileRef = useRef<HTMLInputElement>(null);

  const CATEGORIES = ["Tea & Snacks", "Transport", "Consumables", "Fuel Can", "Repairs", "Stationery", "Labour Tea", "Site Cleaning", "Misc"];

  async function submit() {
    setError(null); setBusy(true);
    try {
      let photoUrl: string | undefined;
      if (photo) photoUrl = (await uploadFile(photo)).url;
      await api("/api/petty-cash", {
        method: "POST",
        body: JSON.stringify({ projectId, category, amount: Number(amount), description, photoUrl }),
      });
      setDone(true);
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not save the entry"));
    } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Wallet className="h-5 w-5 text-blue-700 dark:text-blue-300" /> {t("Petty cash expense")}</DialogTitle></DialogHeader>
        {done ? (
          <div className="space-y-3 text-sm">
            <p className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 px-3 py-2">{t("Expense logged. It reflects in the project ledger and wallet balance.")}</p>
            <Button onClick={onClose}>{t("Done")}</Button>
          </div>
        ) : (
          <div className="grid gap-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("Project")}</Label>
                <Select value={projectId} onValueChange={setProjectId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("Category")}</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{t(c)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5"><Label>{t("Amount (₹)")}</Label><Input type="number" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>{t("What was it for")}</Label><Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("Morning tea for 40 workers")} /></div>
            <div className="space-y-1.5">
              <Label>{t("Receipt photo (optional)")}</Label>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" className="text-xs text-muted-foreground file:mr-2 file:px-3 file:py-1.5 file:rounded-md file:border-0 file:bg-muted file:text-foreground file:text-xs" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} aria-label="Receipt photo" />
            </div>
            {error && <p role="alert" className="rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 px-3 py-2">{error}</p>}
            <Button onClick={submit} disabled={busy || !amount || description.length < 3} className="h-11 bg-blue-800 hover:bg-blue-900">{busy ? t("Saving...") : t("Log expense")}</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function VerifyDialog({ userId, verifications, onClose }: { userId: string; verifications: VerificationRow[]; onClose: () => void }) {
  const mine = verifications.filter((v) => v.assignedToId === userId && v.status === "OPEN");
  const [requestId, setRequestId] = useState(mine[0]?.id ?? "");
  const [responseText, setResponseText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useT();
  const fileRef = useRef<HTMLInputElement>(null);

  async function submit() {
    setError(null); setBusy(true);
    try {
      let photoUrl: string | undefined;
      if (photo) photoUrl = (await uploadFile(photo)).url;
      await api("/api/verifications", {
        method: "PUT",
        body: JSON.stringify({ requestId, responseText, responsePhotoUrl: photoUrl }),
      });
      toast.success(t("Response sent"));
      onClose();
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not send the response"));
    } finally { setBusy(false); }
  }

  if (mine.length === 0) {
    return (
      <Dialog open onOpenChange={(v) => !v && onClose()}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>{t("Verification response")}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{t("No open verification requests for you right now.")}</p>
          <Button onClick={onClose} variant="outline">{t("Close")}</Button>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><CircleDot className="h-5 w-5 text-blue-700 dark:text-blue-300" /> {t("Verification response")}</DialogTitle></DialogHeader>
        <div className="grid gap-3 text-sm">
          <div className="space-y-1.5">
            <Label>{t("Request")}</Label>
            <Select value={requestId} onValueChange={setRequestId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{mine.map((v) => <SelectItem key={v.id} value={v.id}>{v.question.slice(0, 60)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>{t("Your answer")}</Label><Textarea rows={3} value={responseText} onChange={(e) => setResponseText(e.target.value)} placeholder={t("What you saw at site, quantities, condition")} /></div>
          <div className="space-y-1.5">
            <Label>{t("Proof photo")}</Label>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="text-xs text-muted-foreground file:mr-2 file:px-3 file:py-1.5 file:rounded-md file:border-0 file:bg-muted file:text-foreground file:text-xs" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} aria-label="Verification photo" />
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 px-3 py-2">{error}</p>}
          <Button onClick={submit} disabled={busy || responseText.length < 2} className="h-11 bg-blue-800 hover:bg-blue-900">{busy ? t("Sending...") : t("Send response")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MyRequests({ onRefreshKey }: { onRefreshKey: string | null }) {
  const t = useT();
  const [rows, setRows] = useState<Array<{ id: string; materialName: string; qty: number; unit: string; urgency: string; status: string; createdAt: string }> | null>(null);
  useEffect(() => {
    api<{ requests: typeof rows }>("/api/requests/material").then((d) => setRows(d.requests)).catch(() => {});
  }, [onRefreshKey]);
  if (!rows) return <Skeleton className="h-20 rounded-lg max-w-2xl" />;
  return (
    <div className="bg-card rounded-lg border border-border divide-y divide-border/60 max-w-2xl max-h-60 overflow-y-auto">
      {rows.length === 0 && <p className="px-4 py-6 text-sm text-muted-foreground text-center">{t("No requests yet. Raise one from Material request.")}</p>}
      {rows.slice(0, 10).map((r) => (
        <div key={r.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
          <div><p className="text-foreground">{r.materialName} - {r.qty} {r.unit}</p><p className="text-xs text-muted-foreground">{fmtDateTime(r.createdAt)}</p></div>
          <div className="flex gap-2"><StatusBadge status={r.urgency} /><StatusBadge status={r.status} /></div>
        </div>
      ))}
    </div>
  );
}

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

/** Team tasks broadcast to this member by the office (individually assigned or whole-team). */
function TeamTasksSection() {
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
      toast.success(status === "IN_PROGRESS" ? t("Task started") : t("Task completed. The office has been notified."));
      setNoteFor(null);
      setNote("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not update the task"));
    } finally {
      setBusyId(null);
    }
  }

  if (!tasks) return <Skeleton className="h-24 rounded-lg max-w-2xl" />;

  const active = tasks.filter((t) => t.status !== "COMPLETED");
  const done = tasks.filter((t) => t.status === "COMPLETED");

  return (
    <section aria-label="Team tasks assigned to me">
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{t("Team tasks from the office")} ({active.length})</h2>
      <div className="space-y-3 max-w-2xl">
        {active.length === 0 && (
          <div className="bg-card rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            <ClipboardList className="h-6 w-6 text-muted-foreground/50 mx-auto mb-2" /> {t("Nothing assigned right now. Broadcasts from the office appear here.")}
          </div>
        )}
        {active.map((task) => (
          <div key={task.id} className="bg-card rounded-lg border border-border p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium text-foreground text-sm">{task.title}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                  <span>{task.project.name}</span>
                  {task.assigneeId === null ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-700 dark:text-sky-300 px-2 py-0.5"><Users className="h-3 w-3" /> {t("Whole team")}</span>
                  ) : task.assignee ? (
                    <span className="rounded-full bg-muted border border-border text-foreground px-2 py-0.5">{task.assignee.name}</span>
                  ) : null}
                  {task.dueDate && (
                    <span className={isOverdue(task.dueDate) ? "text-red-700 dark:text-red-300 font-semibold" : ""}>
                      {t("Due")} {fmtDueDate(task.dueDate)}{isOverdue(task.dueDate) ? ` - ${t("overdue")}` : ""}
                    </span>
                  )}
                  <span>by {task.createdBy.name}</span>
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
              <div className="bg-muted/50 rounded-lg border border-border divide-y divide-border/60">
                {done.map((task) => (
                  <div key={task.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm text-foreground line-through decoration-border">{task.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{task.project.name}{task.completedAt ? ` - ${t("done")} ${fmtDateTime(task.completedAt)}` : ""}</p>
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
      </div>
    </section>
  );
}

/** Daily workbook: log what work was done, on which date, with hours. */
function WorkbookSection({ projects }: { projects: ProjectLite[] }) {
  const [entries, setEntries] = useState<WorkbookEntry[] | null>(null);
  const [totals, setTotals] = useState<{ hours: number; days: number; todayHours: number } | null>(null);
  const [projectId, setProjectId] = useState("");
  const [date, setDate] = useState(localDateInput());
  const [workType, setWorkType] = useState("SITE_WORK");
  const [hours, setHours] = useState("8");
  const [workDone, setWorkDone] = useState("");
  const [location, setLocation] = useState("");
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useT();

  const load = useCallback(async () => {
    try {
      const d = await api<{ entries: WorkbookEntry[]; totals: { hours: number; days: number; todayHours: number } }>("/api/daily-workbook?mine=1");
      setEntries(d.entries);
      setTotals(d.totals);
    } catch {
      toast.error(t("Could not load your workbook"));
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const effectiveProjectId = projectId || projects[0]?.id || "";

  async function submit() {
    setError(null);
    if (!effectiveProjectId) { setError(t("You are not assigned to a project yet, so work cannot be logged.")); return; }
    if (workDone.trim().length < 3) { setError(t("Describe the work you did (at least 3 characters).")); return; }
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
          location: location.trim() || undefined,
          remarks: remarks.trim() || undefined,
        }),
      });
      toast.success(t("Workbook entry saved"));
      setWorkDone("");
      setLocation("");
      setRemarks("");
      load();
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not save the entry"));
    } finally {
      setBusy(false);
    }
  }

  // Group history by calendar day (entries arrive most-recent-first from the API).
  const groups: Array<{ key: string; label: string; hours: number; items: WorkbookEntry[] }> = [];
  for (const e of entries ?? []) {
    const key = new Date(e.date).toDateString();
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.items.push(e);
      last.hours += e.hoursWorked;
    } else {
      groups.push({
        key,
        label: new Date(e.date).toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" }),
        hours: e.hoursWorked,
        items: [e],
      });
    }
  }

  return (
    <section aria-label="My daily workbook">
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{t("My workbook")}</h2>

      <div className="flex flex-wrap gap-3 mb-4 max-w-2xl">
        <div className="bg-card rounded-lg border border-border px-4 py-3 min-w-[130px]">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1"><Clock className="h-3 w-3" /> {t("Today's hours")}</p>
          <p className="text-xl font-bold tabular-nums text-foreground mt-0.5">{totals ? totals.todayHours : "-"} h</p>
        </div>
        <div className="bg-card rounded-lg border border-border px-4 py-3 min-w-[130px]">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{t("Logged so far")}</p>
          <p className="text-xl font-bold tabular-nums text-foreground mt-0.5">
            {totals ? totals.hours : "-"} h <span className="text-xs font-medium text-muted-foreground">/ {totals?.days ?? 0} {t("days")}</span>
          </p>
        </div>
      </div>

      <div className="bg-card rounded-lg border border-border p-4 max-w-2xl space-y-3 text-sm">
        <p className="text-xs text-muted-foreground">{t("Log what work you did and for how long. The office reads this in the project workbook.")}</p>
        {projects.length === 0 ? (
          <p className="rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 px-3 py-2">{t("You are not assigned to a project yet. Ask the office to assign you before logging work.")}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>{t("Project")}</Label>
                <Select value={effectiveProjectId} onValueChange={setProjectId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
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
              <Label>{t("What work did you do")}</Label>
              <Textarea rows={3} value={workDone} onChange={(e) => setWorkDone(e.target.value)} placeholder={t("e.g. Column casting at block B with 2 masons")} aria-label="Work done" />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>{t("Location (optional)")}</Label><Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder={t("Block B, ground floor")} /></div>
              <div className="space-y-1.5"><Label>{t("Remarks (optional)")}</Label><Input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder={t("Anything the office should know")} /></div>
            </div>
            {error && <p role="alert" className="rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 px-3 py-2">{error}</p>}
            <Button onClick={submit} disabled={busy} className="h-11 bg-blue-800 hover:bg-blue-900">{busy ? t("Saving...") : t("Save entry")}</Button>
          </>
        )}
      </div>

      <p className="text-sm font-medium text-foreground mt-4 mb-2">{t("History")}</p>
      {entries === null ? (
        <Skeleton className="h-20 rounded-lg max-w-2xl" />
      ) : groups.length === 0 ? (
        <div className="bg-card rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground max-w-2xl">{t("No entries yet. Save your first workbook entry above.")}</div>
      ) : (
        <div className="bg-card rounded-lg border border-border divide-y divide-border/60 max-w-2xl max-h-96 overflow-y-auto">
          {groups.map((g) => (
            <div key={g.key} className="px-4 py-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.label}</p>
                <span className="text-xs font-semibold tabular-nums text-foreground">{Math.round(g.hours * 10) / 10} h</span>
              </div>
              <div className="mt-2 space-y-2">
                {g.items.map((e) => (
                  <div key={e.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-foreground">{e.workDone}</p>
                      <p className="text-xs text-muted-foreground">{t(WORK_TYPE_LABELS[e.workType] ?? e.workType)} - {e.project.name}{e.location ? ` - ${e.location}` : ""}</p>
                      {e.remarks && <p className="text-xs text-muted-foreground italic">{t("Remarks")}: {e.remarks}</p>}
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-muted-foreground shrink-0">{e.hoursWorked} h</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ============ Incoming vendor material deliveries ============

type DeliveryRow = {
  id: string;
  materialName: string;
  qty: number;
  unit: string;
  status: string;
  project: { name: string; code: string };
  vendor?: { id: string; name: string; category: string; phone: string } | null;
  dispatch?: {
    driverName: string;
    driverPhone: string | null;
    vehicleNumber: string;
    etaNote: string | null;
    vehiclePhotos: string;
    materialPhotos: string;
  } | null;
  receipt?: { receivedQty: number | null; qtyOk: boolean; unloadPhotos: string } | null;
};

function parsePhotoUrls(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as string[]) : [];
  } catch {
    return [];
  }
}

function DeliveryPhotos({ dispatch }: { dispatch: NonNullable<DeliveryRow["dispatch"]> }) {
  const urls = [...parsePhotoUrls(dispatch.vehiclePhotos), ...parsePhotoUrls(dispatch.materialPhotos)].slice(0, 4);
  if (urls.length === 0) return null;
  return (
    <div className="flex gap-2 mt-2">
      {urls.map((url) => (
        <img key={url} src={url} alt="Vehicle / material" className="h-16 w-16 rounded-md object-cover border border-border" />
      ))}
    </div>
  );
}

/** Compact deliveries card: vendor vehicles heading to this engineer's sites, with receive action. */
function MaterialDeliveriesCard() {
  const [rows, setRows] = useState<DeliveryRow[] | null>(null);
  const [receiveFor, setReceiveFor] = useState<DeliveryRow | null>(null);
  const [showDone, setShowDone] = useState(false);
  const t = useT();

  const load = useCallback(() => {
    api<{ requests: DeliveryRow[] }>("/api/requests/material?scope=deliveries")
      .then((d) => setRows(d.requests))
      .catch(() => setRows([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const transit = (rows ?? []).filter((r) => r.status === "IN_TRANSIT");
  const sent = (rows ?? []).filter((r) => r.status === "SENT_TO_VENDOR" || r.status === "ACCEPTED_BY_VENDOR");
  const done = (rows ?? []).filter((r) => r.status === "RECEIVED_AT_SITE" || r.status === "CLOSED");
  const receiveTarget: ReceiveDialogRequest | null = receiveFor
    ? { id: receiveFor.id, materialName: receiveFor.materialName, qty: receiveFor.qty, unit: receiveFor.unit }
    : null;

  return (
    <section aria-label="Material deliveries">
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
        <Truck className="h-4 w-4" /> {t("Material deliveries")}
        {transit.length > 0 && (
          <span className="rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30 text-[11px] font-medium px-2 py-0.5">
            {transit.length} {t("in transit")}
          </span>
        )}
      </h2>

      {rows === null ? (
        <Skeleton className="h-24 rounded-lg max-w-2xl" />
      ) : transit.length === 0 && sent.length === 0 && done.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-5 text-center text-sm text-muted-foreground max-w-2xl">
          {t("No vendor material deliveries for your sites yet. When the office sends material, the vehicle shows up here.")}
        </div>
      ) : (
        <div className="space-y-3 max-w-2xl">
          {transit.map((r) => (
            <div key={r.id} className="rounded-lg border border-violet-500/30 bg-violet-500/10/60 dark:bg-violet-950/30 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {r.materialName} &mdash; <span className="tabular-nums">{r.qty} {r.unit}</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">{r.project?.name ?? t("Site")} &middot; {r.vendor?.name ?? t("Vendor")}</p>
                  {r.dispatch && (
                    <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                      {t("Vehicle")} {r.dispatch.vehicleNumber} &middot; {t("Driver")} {r.dispatch.driverName}
                      {r.dispatch.driverPhone ? ` - ${r.dispatch.driverPhone}` : ""}
                      {r.dispatch.etaNote ? ` - ${t("ETA")} ${r.dispatch.etaNote}` : ""}
                    </p>
                  )}
                  {r.dispatch && <DeliveryPhotos dispatch={r.dispatch} />}
                </div>
                <Button size="sm" onClick={() => setReceiveFor(r)} className="bg-emerald-700 hover:bg-emerald-800 text-white gap-1 shrink-0">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {t("Receive material")}
                </Button>
              </div>
            </div>
          ))}

          {sent.map((r) => (
            <div key={r.id} className="rounded-lg border border-border bg-card p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {r.materialName} &mdash; <span className="tabular-nums">{r.qty} {r.unit}</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {r.project?.name ?? t("Site")} &middot; {r.vendor?.name ?? t("Vendor")} &middot;{" "}
                    {r.status === "SENT_TO_VENDOR" ? t("waiting for vendor acceptance") : t("vendor accepted, vehicle not started")}
                  </p>
                </div>
                <StatusBadge status={r.status === "SENT_TO_VENDOR" ? "PENDING" : "IN_PROGRESS"} />
              </div>
            </div>
          ))}

          {done.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowDone((v) => !v)}
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                aria-expanded={showDone}
              >
                {showDone ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                {t("Received / closed")} ({done.length})
              </button>
              {showDone && (
                <div className="mt-2 space-y-2">
                  {done.map((r) => (
                    <div key={r.id} className="rounded-lg border border-border bg-card p-3 text-xs">
                      <p className="text-sm font-medium text-foreground">
                        {r.materialName} &mdash; <span className="tabular-nums">{r.receipt?.receivedQty ?? r.qty} {r.unit}</span>
                      </p>
                      <p className="text-muted-foreground mt-0.5">
                        {r.project?.name ?? "Site"} &middot; {r.vendor?.name ?? "Vendor"} &middot;{" "}
                        {r.status === "CLOSED" ? t("closed & posted to accounts") : t("received at site, awaiting office close")}
                        {!r.receipt?.qtyOk && ` ${t("(shortage reported)")}`}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ReceiveMaterialDialog
        open={!!receiveFor}
        onOpenChange={(v) => {
          if (!v) setReceiveFor(null);
        }}
        request={receiveTarget}
        onDone={() => {
          setReceiveFor(null);
          load();
        }}
      />
    </section>
  );
}
