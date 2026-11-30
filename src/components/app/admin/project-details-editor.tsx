"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, fmtDate, money, type Session } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Building2, CalendarDays, CheckCircle2, Pencil, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";

type ProjectRow = {
  id: string;
  name: string;
  code: string;
  category: string;
  clientName: string;
  clientType: string;
  contactPerson: string | null;
  contactPhone: string | null;
  contractValue: number;
  startDate: string;
  endDate: string;
  siteAddress: string | null;
  description: string | null;
  status: string;
};

const CATEGORIES = [
  "Residential High-Rise",
  "Residential Villas",
  "Commercial Building",
  "Government Building",
  "Road & Highway",
  "Metro Infrastructure",
  "Bridge & Flyover",
  "Industrial Shed",
  "Warehouse & Logistics",
  "Water Supply & Irrigation",
  "Hospital & Healthcare",
  "School & Institutional",
];

const STATUS_STYLES: Record<string, string> = {
  PLANNING: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  ACTIVE: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  ON_HOLD: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
  COMPLETED: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30",
};

function toDateInput(d: string | null | undefined): string {
  if (!d) return "";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

/**
 * PROJECT DETAILS EDITOR (admin panel -> Project Details)
 * The owner picks a project and can correct any of its registration details:
 * name, client, contacts, contract value, dates, site address, description.
 */
export function ProjectDetailsEditor({ session }: { session: Session }) {
  const t = useT();
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");
  const [draft, setDraft] = useState<Partial<ProjectRow>>({});
  const [saving, setSaving] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ projects: ProjectRow[] }>("/api/projects");
      setProjects(d.projects);
    } catch {
      toast.error(t("Could not load the project list"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Default the selection to the newest project on first load.
  useEffect(() => {
    if (!selectedId && projects && projects.length > 0) {
      setSelectedId(projects[0].id);
    }
  }, [projects, selectedId]);

  // Load the authoritative detail record whenever the selection changes.
  useEffect(() => {
    if (!selectedId || !projects) return;
    const p = projects.find((x) => x.id === selectedId);
    if (!p) return;
    setLoadingDetail(true);
    api<{ project: ProjectRow }>(`/api/projects/${selectedId}`)
      .then((d) => {
        setDraft({
          name: d.project.name,
          clientName: d.project.clientName,
          clientType: d.project.clientType,
          category: d.project.category,
          contactPerson: d.project.contactPerson ?? "",
          contactPhone: d.project.contactPhone ?? "",
          contractValue: d.project.contractValue,
          startDate: toDateInput(d.project.startDate),
          endDate: toDateInput(d.project.endDate),
          siteAddress: d.project.siteAddress ?? "",
          description: d.project.description ?? "",
          status: d.project.status,
        });
      })
      .catch(() => toast.error(t("Could not load the project details")))
      .finally(() => setLoadingDetail(false));
  }, [selectedId, projects]);

  const selected = projects?.find((p) => p.id === selectedId) ?? null;
  const set = (k: keyof ProjectRow, v: string | number) => setDraft((f) => ({ ...f, [k]: v }));

  async function save() {
    if (!selectedId) return;
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        name: draft.name,
        clientName: draft.clientName,
        clientType: draft.clientType,
        category: draft.category,
        contactPerson: draft.contactPerson,
        contactPhone: draft.contactPhone,
        contractValue: Number(draft.contractValue),
        startDate: draft.startDate,
        endDate: draft.endDate,
        siteAddress: draft.siteAddress,
        description: draft.description,
      };
      await api(`/api/projects/${selectedId}`, { method: "PATCH", body: JSON.stringify(body) });
      toast.success(t("Project details updated"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the project details"));
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(status: string) {
    if (!selectedId) return;
    try {
      await api(`/api/projects/${selectedId}`, { method: "PATCH", body: JSON.stringify({ status }) });
      toast.success(`Status set to ${status.replace("_", " ").toLowerCase()}`);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not change the status"));
    }
  }

  if (projects === null) {
    return <Skeleton className="h-96 rounded-xl" />;
  }

  if (projects.length === 0) {
    return (
      <div className="bg-card rounded-xl border border-border p-10 text-center max-w-md mx-auto">
        <Building2 className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">{t("No projects yet. Create one from the Projects hub first.")}</p>
      </div>
    );
  }

  const valid =
    (draft.name?.length ?? 0) >= 3 &&
    (draft.clientName?.length ?? 0) >= 2 &&
    Number(draft.contractValue) > 0 &&
    !!draft.startDate &&
    !!draft.endDate &&
    new Date(draft.startDate!).getTime() <= new Date(draft.endDate!).getTime();

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)] items-start">
      {/* Left: project picker */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden lg:sticky lg:top-20">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-800" /> {t("Select a project to edit")}
          </p>
        </div>
        <div className="max-h-[420px] overflow-y-auto scroll-slim divide-y divide-border/60">
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={`w-full text-left px-4 py-3 transition-colors ${p.id === selectedId ? "bg-accent" : "hover:bg-muted"}`}
              aria-pressed={p.id === selectedId}
            >
              <p className="text-sm font-medium truncate">{p.name}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5">
                <span>{p.code}</span>
                <span aria-hidden>·</span>
                <span className="truncate">{p.clientName}</span>
              </p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <Badge className={`text-[10px] border ${STATUS_STYLES[p.status] ?? "bg-muted text-muted-foreground border-border"}`}>
                  {p.status.replace("_", " ")}
                </Badge>
                <span className="text-[11px] text-muted-foreground tabular-nums">{money(p.contractValue)}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right: edit form */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden min-w-0">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center justify-between gap-2 flex-wrap">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <Pencil className="h-4 w-4 text-blue-800" />
            {selected ? `${t("Edit")}: ${selected.name}` : t("Edit project details")}
          </p>
          {selected && (
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground">{t("Status")}</Label>
              <Select value={selected.status} onValueChange={changeStatus}>
                <SelectTrigger className="h-8 w-36 text-xs" aria-label="Project status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"].map((s) => (
                    <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {loadingDetail || !draft.name ? (
          <div className="p-4 space-y-3">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-10 rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="p-4 grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pd-name">{t("Project Name")}</Label>
              <Input id="pd-name" value={draft.name ?? ""} onChange={(e) => set("name", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pd-category">{t("Category")}</Label>
              <Select value={draft.category ?? ""} onValueChange={(v) => set("category", v)}>
                <SelectTrigger id="pd-category" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pd-client">{t("Client Name")}</Label>
              <Input id="pd-client" value={draft.clientName ?? ""} onChange={(e) => set("clientName", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("Client type")}</Label>
              <Select value={draft.clientType ?? "PRIVATE"} onValueChange={(v) => set("clientType", v)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["GOVERNMENT", "PRIVATE", "NGO"].map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pd-contact-person">{t("Client contact person")}</Label>
              <Input id="pd-contact-person" value={draft.contactPerson ?? ""} onChange={(e) => set("contactPerson", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pd-contact-phone">{t("Client contact phone")}</Label>
              <Input id="pd-contact-phone" value={draft.contactPhone ?? ""} onChange={(e) => set("contactPhone", e.target.value)} inputMode="tel" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pd-value" className="flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5 text-muted-foreground" /> {t("Contract value (INR)")}
              </Label>
              <Input
                id="pd-value"
                type="number"
                min={0}
                value={draft.contractValue ?? ""}
                onChange={(e) => set("contractValue", Number(e.target.value))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pd-start" className="flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" /> {t("Start")}
                </Label>
                <Input id="pd-start" type="date" value={draft.startDate ?? ""} onChange={(e) => set("startDate", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pd-end">{t("End")}</Label>
                <Input id="pd-end" type="date" value={draft.endDate ?? ""} onChange={(e) => set("endDate", e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="pd-address">{t("Site Address")}</Label>
              <Input id="pd-address" value={draft.siteAddress ?? ""} onChange={(e) => set("siteAddress", e.target.value)} />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="pd-desc">{t("Description")}</Label>
              <Textarea id="pd-desc" rows={3} value={draft.description ?? ""} onChange={(e) => set("description", e.target.value)} />
            </div>

            <div className="md:col-span-2 flex items-center justify-between gap-3 flex-wrap pt-1">
              <p className="text-[11px] text-muted-foreground">
                {t("Registered")} {selected ? fmtDate(selected.startDate) : "-"} · {t("every edit is audit-logged.")}
              </p>
              <div className="flex items-center gap-2">
                {!valid && (
                  <p className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {t("Fill all fields correctly to save")}
                  </p>
                )}
                <Button onClick={save} disabled={saving || !valid} className="bg-blue-800 hover:bg-blue-900">
                  {saving ? t("Saving...") : t("Save project details")}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
