"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, uploadFile } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FileText, FolderKanban, Images, X } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { type SectionProps } from "./workbench";

type ProjectRef = { id: string; name: string };

type MediaPick = { file: File; preview: string };

/** SECTION: New project (single centered form card, CEO only). Creates the firm-level project record
 *  and optionally seeds it with a logo, site images and documents (all optional, best-effort uploads). */
export function NewProjectSection({
  session,
  taxType,
  onCreated,
}: SectionProps & { onCreated?: () => void }) {
  const t = useT();
  const isCEO = session.user?.role === "CEO";

  const [projects, setProjects] = useState<ProjectRef[] | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientType, setClientType] = useState("PRIVATE");
  const [clientGstin, setClientGstin] = useState("");
  const [clientPan, setClientPan] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contractValue, setContractValue] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [siteAddress, setSiteAddress] = useState("");
  const [description, setDescription] = useState("");

  // Optional project media (uploaded right after the project record is created)
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [sitePicks, setSitePicks] = useState<MediaPick[]>([]);
  const [siteCaption, setSiteCaption] = useState("");
  const [docFiles, setDocFiles] = useState<File[]>([]);

  const load = useCallback(async () => {
    try {
      const d = await api<{ projects: ProjectRef[]; categories: string[] }>("/api/projects");
      setProjects(d.projects);
      setCategories(d.categories);
    } catch {
      // Category list falls back to manual entry if the read fails; keep the form usable.
      setProjects([]);
    }
  }, []);

  useEffect(() => {
    if (isCEO) load();
  }, [isCEO, load]);

  // Object-URL preview lifecycle for the chosen logo file.
  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return;
    }
    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  function clearMedia() {
    setLogoFile(null);
    for (const p of sitePicks) URL.revokeObjectURL(p.preview);
    setSitePicks([]);
    setSiteCaption("");
    setDocFiles([]);
  }

  const suggestCode = () => {
    const prefix = clientType === "GOVERNMENT" ? "GOVT" : clientType === "NGO" ? "NGO" : "PVT";
    const year = startDate ? new Date(startDate).getFullYear() : new Date().getFullYear();
    const seq = String((projects?.length ?? 0) + 1).padStart(3, "0");
    setCode(`${prefix}-${year}-${seq}`);
  };

  async function create() {
    setError(null);
    if (name.trim().length < 3) { setError(t("Project name is required (min 3 characters).")); return; }
    if (code.trim().length < 2) { setError(t("Project code is required.")); return; }
    if (!category) { setError(t("Select a project category.")); return; }
    if (clientName.trim().length < 2) { setError(t("Client name is required.")); return; }
    const value = Number(contractValue);
    if (!Number.isFinite(value) || value <= 0) { setError(t("Contract value must be greater than 0.")); return; }
    if (!startDate || !endDate) { setError(t("Start and end dates are required.")); return; }
    if (new Date(endDate) <= new Date(startDate)) { setError(t("End date must be after the start date.")); return; }

    setBusy(true);
    try {
      const created = await api<{ project: { id: string } }>("/api/projects", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          code: code.trim(),
          category,
          clientName: clientName.trim(),
          clientType,
          clientGstin: taxType === "GST" && clientGstin.trim() ? clientGstin.trim() : undefined,
          clientPan: clientPan.trim() || undefined,
          contactPerson: contactPerson.trim() || undefined,
          contactPhone: contactPhone.trim() || undefined,
          contractValue: value,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          siteAddress: siteAddress.trim() || undefined,
          description: description.trim() || undefined,
        }),
      });

      // Best-effort media upload: the project itself must never fail because a file did.
      const newId = created.project?.id;
      const skipped: string[] = [];
      if (newId) {
        const pushMedia = async (file: File, kind: "LOGO" | "IMAGE" | "DOCUMENT") => {
          try {
            const up = await uploadFile(file);
            await api(`/api/projects/${newId}/media`, {
              method: "POST",
              body: JSON.stringify({
                kind,
                name: file.name,
                url: up.url,
                mimeType: up.mimeType,
                sizeBytes: up.sizeBytes,
                ...(kind === "IMAGE" && siteCaption.trim() ? { caption: siteCaption.trim().slice(0, 200) } : {}),
              }),
            });
          } catch {
            skipped.push(file.name);
          }
        };
        if (logoFile) await pushMedia(logoFile, "LOGO");
        for (const pick of sitePicks) await pushMedia(pick.file, "IMAGE");
        for (const f of docFiles) await pushMedia(f, "DOCUMENT");
      } else {
        for (const p of sitePicks) skipped.push(p.file.name);
        if (logoFile) skipped.push(logoFile.name);
        skipped.push(...docFiles.map((f) => f.name));
      }

      toast.success(t("Project created"));
      if (skipped.length > 0) {
        toast.warning(`Project created, but ${skipped.length} file${skipped.length === 1 ? "" : "s"} could not be uploaded: ${skipped.join(", ")}`);
      }
      setName("");
      setCode("");
      setCategory("");
      setClientName("");
      setClientGstin("");
      setClientPan("");
      setContactPerson("");
      setContactPhone("");
      setContractValue("");
      setStartDate("");
      setEndDate("");
      setSiteAddress("");
      setDescription("");
      clearMedia();
      load();
      onCreated?.();
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not create the project. Check the fields and retry."));
    } finally {
      setBusy(false);
    }
  }

  if (!isCEO) {
    return (
      <div className="bg-card rounded-xl border border-border p-8 text-center max-w-lg mx-auto">
        <FolderKanban className="h-9 w-9 text-muted-foreground/40 mx-auto mb-3" />
        <p className="text-sm font-medium text-foreground">{t("Only the CEO can create projects")}</p>
        <p className="text-sm text-muted-foreground mt-1">
          {t("Project creation anchors contracts, budgets and ledgers — it is restricted to the firm owner. Ask the CEO to add new projects.")}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm p-5 sm:p-6 max-w-3xl mx-auto">
      <h2 className="text-lg font-bold text-foreground">{t("Create project")}</h2>
      <p className="text-sm text-muted-foreground mt-0.5 mb-5">
        {t("The project anchors every module: site ops, procurement, billing and finance follow the code you set here.")}
      </p>

      {!projects ? (
        <Skeleton className="h-96 rounded-lg" />
      ) : (
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div className="space-y-1.5">
            <Label>{t("Project name")}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Skyline Tower" />
          </div>
          <div className="space-y-1.5">
            <Label>{t("Project code")}</Label>
            <div className="flex gap-2">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="PVT-2026-001"
              />
              <Button type="button" variant="outline" size="sm" className="h-10 shrink-0" onClick={suggestCode}>
                {t("Suggest")}
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground/70">
              {t("Auto-suggest builds PVT/GOVT/NGO-year-sequence; edit freely. Must be unique in the firm.")}
            </p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>{t("Category")}</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t("Select project category")} />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("Client name")}</Label>
            <Input
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Meridian Developers Pvt Ltd"
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("Client type")}</Label>
            <Select value={clientType} onValueChange={setClientType}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="GOVERNMENT">{t("Government")}</SelectItem>
                <SelectItem value="PRIVATE">{t("Private")}</SelectItem>
                <SelectItem value="NGO">{t("NGO / Trust")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {taxType === "GST" && (
            <div className="space-y-1.5">
              <Label>{t("Client GSTIN (optional)")}</Label>
              <Input
                value={clientGstin}
                onChange={(e) => setClientGstin(e.target.value.toUpperCase())}
                placeholder="27ABCDE1234F1Z5"
              />
            </div>
          )}
          <div className="space-y-1.5">
            <Label>{t("Client PAN (optional)")}</Label>
            <Input
              value={clientPan}
              onChange={(e) => setClientPan(e.target.value.toUpperCase())}
              placeholder="ABCDE1234F"
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("Contact person (optional)")}</Label>
            <Input
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              placeholder={t("Site or project contact")}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("Contact phone (optional)")}</Label>
            <Input
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="98xxxxxx01"
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("Contract value (Rs)")}</Label>
            <Input
              type="number"
              inputMode="numeric"
              value={contractValue}
              onChange={(e) => setContractValue(e.target.value)}
              placeholder="e.g. 250000000"
              min="0"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("Start date")}</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("End date")}</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>{t("Site address")}</Label>
            <Input
              value={siteAddress}
              onChange={(e) => setSiteAddress(e.target.value)}
              placeholder={t("Site location")}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>{t("Description")}</Label>
            <Textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("Scope in one or two lines")}
            />
          </div>

          {/* Project media (optional) */}
          <div className="sm:col-span-2 rounded-lg border border-border bg-muted/40 p-3 space-y-3">
            <p className="text-xs font-semibold text-foreground/80 flex items-center gap-1.5">
              <Images className="h-3.5 w-3.5 text-primary" />
              {t("Project media (optional)")}
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("Project logo")}</Label>
                <Input
                  type="file"
                  accept="image/*"
                  className="text-xs"
                  onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                />
                {logoPreview && (
                  <div className="flex items-center gap-2">
                    <img
                      src={logoPreview}
                      alt="Logo preview"
                      className="h-14 w-14 rounded border border-border bg-background object-contain p-1"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setLogoFile(null);
                      }}
                    >
                      <X className="h-3.5 w-3.5" /> {t("Remove")}
                    </Button>
                  </div>
                )}
                <p className="text-[11px] text-muted-foreground/70">{t("Shown on PPT covers and the project hub.")}</p>
              </div>
              <div className="space-y-1.5">
                <Label>{t("Site images caption (optional)")}</Label>
                <Input
                  value={siteCaption}
                  onChange={(e) => setSiteCaption(e.target.value)}
                  placeholder={t("Applied to every site image below")}
                  maxLength={200}
                />
                <p className="text-[11px] text-muted-foreground/70">
                  {t("Uploads run after the project is created; failures are skipped, never fatal.")}
                </p>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t("Site images (multi-select)")}</Label>
              <Input
                type="file"
                accept="image/*"
                multiple
                className="text-xs"
                onChange={(e) => {
                  for (const p of sitePicks) URL.revokeObjectURL(p.preview);
                  setSitePicks(Array.from(e.target.files ?? []).map((file) => ({ file, preview: URL.createObjectURL(file) })));
                }}
              />
              {sitePicks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {sitePicks.map((p, i) => (
                    <div key={`${p.file.name}-${i}`} className="relative">
                      <img src={p.preview} alt={p.file.name} className="h-16 w-16 object-cover rounded border border-border" />
                      <button
                        type="button"
                        onClick={() => {
                          URL.revokeObjectURL(p.preview);
                          setSitePicks(sitePicks.filter((_, idx) => idx !== i));
                        }}
                        className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-background border border-border flex items-center justify-center text-muted-foreground hover:text-destructive"
                        title={t("Remove")}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>{t("Project documents (PDF / images)")}</Label>
              <Input
                type="file"
                accept="application/pdf,image/*"
                multiple
                className="text-xs"
                onChange={(e) => setDocFiles(Array.from(e.target.files ?? []))}
              />
              {docFiles.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {docFiles.map((f, i) => (
                    <span
                      key={`${f.name}-${i}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground/80 max-w-[220px]"
                    >
                      <FileText className="h-3 w-3 shrink-0 text-primary" />
                      <span className="truncate">{f.name}</span>
                      <button
                        type="button"
                        onClick={() => setDocFiles(docFiles.filter((_, idx) => idx !== i))}
                        className="text-muted-foreground hover:text-destructive shrink-0"
                        title={t("Remove")}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="sm:col-span-2">
              <p role="alert" className="rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 px-3 py-2">
                {error}
              </p>
            </div>
          )}
          <Button
            onClick={create}
            disabled={busy}
            className="sm:col-span-2 h-11 bg-primary hover:bg-primary/90"
          >
            {busy ? t("Creating...") : t("Create project")}
          </Button>
        </div>
      )}
    </div>
  );
}
