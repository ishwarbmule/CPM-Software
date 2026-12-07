"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiCallError, uploadFile } from "@/lib/client";
import { PPT_TEMPLATES, type PptTemplateId, type ReportData } from "@/lib/ppt-templates";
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
  Building2,
  ClipboardCheck,
  Download,
  FileText,
  FileUp,
  Images,
  Info,
  Landmark,
  Loader2,
  Presentation,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { type SectionProps } from "./workbench";

type MediaRow = {
  id: string;
  kind: string; // LOGO | IMAGE | DOCUMENT
  name: string;
  url: string;
  mimeType: string | null;
  sizeBytes: number | null;
  caption: string | null;
  createdAt: string;
  takenBy: { name: string } | null;
};

type SitePick = { file: File; preview: string };

const TEMPLATE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Presentation,
  TrendingUp,
  ClipboardCheck,
  Images,
  Landmark,
};

function fmtSize(bytes: number | null | undefined): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const CAN_UPLOAD_ROLES = ["CEO", "MANAGER", "FINANCE", "SITE_ENGINEER", "SUPERVISOR"];
const CAN_DELETE_ROLES = ["CEO", "MANAGER"];
const FINANCIAL_ROLES = ["CEO", "FINANCE", "AUDITOR", "MANAGER"];

/**
 * SECTION: Project Report PPTs.
 * Left = project media library (logo, site images, documents that feed the decks).
 * Right = report studio (template gallery + options + generate & download).
 */
export function ProjectPptSection({ session, projectId }: SectionProps) {
  const t = useT();
  const role = session.user?.role ?? "";
  const canUpload = CAN_UPLOAD_ROLES.includes(role);
  const canDelete = CAN_DELETE_ROLES.includes(role);
  const showFinancialTemplate = FINANCIAL_ROLES.includes(role);

  // ---- media library ----
  const [media, setMedia] = useState<MediaRow[] | null>(null);
  const [mediaBusy, setMediaBusy] = useState<string | null>(null);

  // logo upload
  const [logoBusy, setLogoBusy] = useState(false);
  // site images upload
  const [sitePicks, setSitePicks] = useState<SitePick[]>([]);
  const [siteCaption, setSiteCaption] = useState("");
  const [siteBusy, setSiteBusy] = useState(false);
  // documents upload
  const [docFiles, setDocFiles] = useState<File[]>([]);
  const [docBusy, setDocBusy] = useState(false);

  // ---- report studio ----
  const [templateId, setTemplateId] = useState<PptTemplateId>("executive");
  const [asOfDate, setAsOfDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [preparedBy, setPreparedBy] = useState(() => session.user?.name ?? "");
  const [maxPhotos, setMaxPhotos] = useState("18");
  const [subtitle, setSubtitle] = useState("");
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ media: MediaRow[] }>(`/api/projects/${projectId}/media`);
      setMedia(d.media);
    } catch (e) {
      setMedia([]);
      toast.error(e instanceof ApiCallError ? e.message : t("Could not load project media"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const base = { LOGO: 0, IMAGE: 0, DOCUMENT: 0 };
    for (const m of media ?? []) {
      if (m.kind in base) base[m.kind as keyof typeof base] += 1;
    }
    return base;
  }, [media]);

  const currentLogo = useMemo(() => (media ?? []).find((m) => m.kind === "LOGO") ?? null, [media]);
  const visibleTemplates = useMemo(
    () => PPT_TEMPLATES.filter((t) => t.id !== "financial" || showFinancialTemplate),
    [showFinancialTemplate],
  );

  // ---- uploads ----

  async function uploadLogo(file: File) {
    setLogoBusy(true);
    try {
      const up = await uploadFile(file);
      await api(`/api/projects/${projectId}/media`, {
        method: "POST",
        body: JSON.stringify({ kind: "LOGO", name: file.name.replace(/\.[^.]+$/, "") || "Project logo", url: up.url, mimeType: up.mimeType, sizeBytes: up.sizeBytes }),
      });
      toast.success(t("Logo saved — it will appear on PPT covers"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not upload the logo"));
    } finally {
      setLogoBusy(false);
    }
  }

  async function uploadSiteImages() {
    if (sitePicks.length === 0) return;
    setSiteBusy(true);
    const skipped: string[] = [];
    try {
      for (const pick of sitePicks) {
        try {
          const up = await uploadFile(pick.file);
          await api(`/api/projects/${projectId}/media`, {
            method: "POST",
            body: JSON.stringify({
              kind: "IMAGE",
              name: pick.file.name,
              url: up.url,
              mimeType: up.mimeType,
              sizeBytes: up.sizeBytes,
              ...(siteCaption.trim() ? { caption: siteCaption.trim().slice(0, 200) } : {}),
            }),
          });
        } catch {
          skipped.push(pick.file.name);
        }
      }
      if (skipped.length > 0) {
        toast.warning(`${t("Uploaded")} ${sitePicks.length - skipped.length}/${sitePicks.length} ${t("images")}. ${t("Skipped")}: ${skipped.join(", ")}`);
      } else {
        toast.success(`${sitePicks.length} ${sitePicks.length === 1 ? t("site image added") : t("site images added")}`);
      }
      for (const pick of sitePicks) URL.revokeObjectURL(pick.preview);
      setSitePicks([]);
      setSiteCaption("");
      load();
    } finally {
      setSiteBusy(false);
    }
  }

  async function uploadDocuments() {
    if (docFiles.length === 0) return;
    setDocBusy(true);
    const skipped: string[] = [];
    try {
      for (const f of docFiles) {
        try {
          const up = await uploadFile(f);
          await api(`/api/projects/${projectId}/media`, {
            method: "POST",
            body: JSON.stringify({ kind: "DOCUMENT", name: f.name, url: up.url, mimeType: up.mimeType, sizeBytes: up.sizeBytes }),
          });
        } catch {
          skipped.push(f.name);
        }
      }
      if (skipped.length > 0) {
        toast.warning(`${t("Uploaded")} ${docFiles.length - skipped.length}/${docFiles.length} ${t("files")}. ${t("Skipped")}: ${skipped.join(", ")}`);
      } else {
        toast.success(`${docFiles.length} ${docFiles.length === 1 ? t("document added") : t("documents added")}`);
      }
      setDocFiles([]);
      load();
    } finally {
      setDocBusy(false);
    }
  }

  async function removeMedia(m: MediaRow) {
    if (!window.confirm(`${t("Remove")} "${m.name}" ${t("from this project?")}`)) return;
    setMediaBusy(m.id);
    try {
      await api(`/api/projects/${projectId}/media/${m.id}`, { method: "DELETE" });
      toast.success(t("Removed"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not remove the item"));
    } finally {
      setMediaBusy(null);
    }
  }

  // ---- generate ----

  async function generate() {
    setGenerating(true);
    try {
      const data = await api<ReportData>(`/api/projects/${projectId}/report-data`);
      // Dynamic import keeps pptxgenjs out of the main bundle.
      const { buildProjectPpt } = await import("@/lib/ppt-templates");
      const p = data.project;
      const { fileName, blob } = await buildProjectPpt({
        template: templateId,
        project: {
          id: p.id,
          name: p.name,
          code: p.code,
          category: p.category,
          clientName: p.clientName,
          clientType: p.clientType,
          status: p.status,
          contractValue: p.contractValue,
          startDate: p.startDate,
          endDate: p.endDate,
          siteAddress: p.siteAddress,
          description: p.description,
          logoUrl: p.logoUrl,
        },
        reportData: data,
        options: {
          asOfDate,
          preparedBy: preparedBy.trim() || "DE-CPM",
          subtitle: subtitle.trim() || undefined,
          maxPhotos: Number(maxPhotos) || 18,
        },
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast.success(t("PPT downloaded — check your downloads"));
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not build the PPT. Try again."));
    } finally {
      setGenerating(false);
    }
  }

  // ---- render ----

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
          <Presentation className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-foreground">{t("Project Report PPTs")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("Studio decks from live project data — progress, photos, deliveries and finance.")}
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)] items-start">
        {/* LEFT: project media */}
        <div className="space-y-4">
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-border bg-muted/60">
              <p className="text-[13px] font-semibold text-foreground/80 flex items-center gap-2">
                <Images className="h-4 w-4 text-primary" />
                {t("Project media")}
                {media && (
                  <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">
                    {media.length}
                  </span>
                )}
              </p>
            </div>
            <div className="p-4 space-y-4">
              {!canUpload ? (
                <p className="text-sm text-muted-foreground">
                  {t("Media uploads are limited to CEO, Manager, Finance and the site team. You can still generate reports.")}
                </p>
              ) : (
                <>
                  {/* Logo */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-foreground/80 flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5" /> {t("Logo")}
                    </p>
                    <div className="flex items-center gap-2.5">
                      {currentLogo ? (
                        <img
                          src={currentLogo.url}
                          alt="Project logo"
                          className="h-14 w-14 rounded-lg border border-border bg-background object-contain p-1"
                        />
                      ) : (
                        <div className="h-14 w-14 rounded-lg border border-dashed border-border bg-muted flex items-center justify-center">
                          <Building2 className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )}
                      <label className="flex-1">
                        <input
                          type="file"
                          accept="image/*"
                          className="w-full text-xs text-muted-foreground file:mr-3 file:px-3 file:py-1.5 file:rounded-md file:border-0 file:bg-muted file:text-foreground file:text-xs"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) uploadLogo(f);
                            e.target.value = "";
                          }}
                          disabled={logoBusy}
                        />
                      </label>
                      {logoBusy && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                    </div>
                    <p className="text-[11px] text-muted-foreground/80">{t("Shown on the PPT cover. Uploading a new one replaces the old logo.")}</p>
                  </div>

                  {/* Site images */}
                  <div className="space-y-1.5 border-t border-border pt-3">
                    <p className="text-xs font-medium text-foreground/80 flex items-center gap-1.5">
                      <Images className="h-3.5 w-3.5" /> {t("Site images")}
                    </p>
                    <Input
                      type="file"
                      accept="image/*"
                      multiple
                      className="text-xs"
                      onChange={(e) => {
                        for (const p of sitePicks) URL.revokeObjectURL(p.preview);
                        setSitePicks(Array.from(e.target.files ?? []).map((file) => ({ file, preview: URL.createObjectURL(file) })));
                        e.target.value = "";
                      }}
                    />
                    <Input
                      value={siteCaption}
                      onChange={(e) => setSiteCaption(e.target.value)}
                      placeholder={t("Common caption, e.g. Tower A slab casting (optional)")}
                      className="text-xs"
                      maxLength={200}
                    />
                    {sitePicks.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {sitePicks.map((p, i) => (
                          <img
                            key={`${p.file.name}-${i}`}
                            src={p.preview}
                            alt={p.file.name}
                            className="h-16 w-16 object-cover rounded border border-border"
                          />
                        ))}
                      </div>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={uploadSiteImages}
                      disabled={siteBusy || sitePicks.length === 0}
                    >
                      {siteBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                      {siteBusy ? t("Uploading...") : `${t("Upload")} ${sitePicks.length || ""} ${sitePicks.length === 1 ? t("image") : t("images")}`}
                    </Button>
                  </div>

                  {/* Documents */}
                  <div className="space-y-1.5 border-t border-border pt-3">
                    <p className="text-xs font-medium text-foreground/80 flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5" /> {t("Documents")}
                    </p>
                    <Input
                      type="file"
                      accept="application/pdf,image/*"
                      multiple
                      className="text-xs"
                      onChange={(e) => setDocFiles(Array.from(e.target.files ?? []))}
                    />
                    {docFiles.length > 0 && (
                      <ul className="space-y-1">
                        {docFiles.map((f, i) => (
                          <li key={`${f.name}-${i}`} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <FileText className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{f.name}</span>
                            <span className="text-muted-foreground/70 shrink-0">{fmtSize(f.size)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={uploadDocuments}
                      disabled={docBusy || docFiles.length === 0}
                    >
                      {docBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                      {docBusy ? t("Uploading...") : `${t("Upload")} ${docFiles.length || ""} ${docFiles.length === 1 ? t("document") : t("documents")}`}
                    </Button>
                  </div>
                </>
              )}

              {/* Media list */}
              <div className="border-t border-border pt-3 space-y-3">
                <p className="text-xs font-medium text-foreground/80">
                  {t("Library")} — {counts.LOGO} {t("logo")} · {counts.IMAGE} {t("images")} · {counts.DOCUMENT} {t("documents")}
                </p>
                {media === null ? (
                  <Skeleton className="h-28 rounded-lg" />
                ) : media.length === 0 ? (
                  <div className="py-6 text-center">
                    <Images className="h-7 w-7 text-muted-foreground/50 mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">
                      {t("No media yet. Add the logo and site images here — reports pick them up automatically.")}
                    </p>
                  </div>
                ) : (
                  <>
                    {counts.IMAGE + counts.LOGO > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {(media ?? [])
                          .filter((m) => m.kind === "IMAGE" || m.kind === "LOGO")
                          .map((m) => (
                            <div key={m.id} className="relative group">
                              <img
                                src={m.url}
                                alt={m.caption ?? m.name}
                                title={m.caption ?? m.name}
                                className="h-20 w-20 object-cover rounded border border-border"
                              />
                              {m.kind === "LOGO" && (
                                <span className="absolute top-1 left-1 rounded bg-primary text-primary-foreground text-[9px] font-semibold px-1">
                                  LOGO
                                </span>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => removeMedia(m)}
                                  disabled={mediaBusy === m.id}
                                  className="absolute top-1 right-1 hidden group-hover:flex h-6 w-6 items-center justify-center rounded bg-background/90 border border-border text-muted-foreground hover:text-destructive"
                                  title={t("Remove")}
                                >
                                  {mediaBusy === m.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                                </button>
                              )}
                            </div>
                          ))}
                      </div>
                    )}
                    {counts.DOCUMENT > 0 && (
                      <ul className="space-y-1.5">
                        {(media ?? [])
                          .filter((m) => m.kind === "DOCUMENT")
                          .map((m) => (
                            <li key={m.id} className="flex items-center gap-2 text-xs">
                              <FileText className="h-4 w-4 shrink-0 text-primary" />
                              <a href={m.url} target="_blank" rel="noreferrer" className="truncate text-foreground hover:underline">
                                {m.name}
                              </a>
                              <span className="text-muted-foreground/70 shrink-0">{fmtSize(m.sizeBytes)}</span>
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => removeMedia(m)}
                                  disabled={mediaBusy === m.id}
                                  className="ml-auto text-muted-foreground hover:text-destructive shrink-0"
                                  title={t("Remove")}
                                >
                                  {mediaBusy === m.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                                </button>
                              )}
                            </li>
                          ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-3 flex gap-2.5">
            <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {t("Reports pull the project logo, site images from engineers & visitors, progress entries and delivery records. Upload missing media on the left.")}
            </p>
          </div>
        </div>

        {/* RIGHT: report studio */}
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden min-w-0">
          <div className="px-4 py-3 border-b border-border bg-muted/60">
            <p className="text-[13px] font-semibold text-foreground/80 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              {t("Report studio")}
            </p>
          </div>
          <div className="p-4 space-y-5">
            {/* template gallery */}
            <div className="grid sm:grid-cols-2 gap-2.5">
              {visibleTemplates.map((tpl) => {
                const Icon = TEMPLATE_ICONS[tpl.icon] ?? Presentation;
                const selected = templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplateId(tpl.id)}
                    className={`text-left rounded-xl border p-3.5 transition-colors ${
                      selected
                        ? "border-primary ring-1 ring-primary bg-accent"
                        : "border-border bg-background hover:bg-muted"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <Icon className={`h-4 w-4 ${selected ? "text-primary" : "text-muted-foreground"}`} />
                      <p className="text-sm font-semibold text-foreground">{t(tpl.name)}</p>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{t(tpl.tagline)}</p>
                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground/80">
                      <span>{t(tpl.slideEstimate)}</span>
                      <span>·</span>
                      <span className="truncate">{t(tpl.forWhom)}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* options */}
            <div className="grid sm:grid-cols-2 gap-3 border-t border-border pt-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground/80">{t("As-of date")}</label>
                <Input type="date" value={asOfDate} onChange={(e) => setAsOfDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground/80">{t("Prepared by")}</label>
                <Input value={preparedBy} onChange={(e) => setPreparedBy(e.target.value)} placeholder={t("Your name")} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground/80">{t("Photo limit")}</label>
                <Select value={maxPhotos} onValueChange={setMaxPhotos}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="12">12 {t("photos")}</SelectItem>
                    <SelectItem value="18">18 {t("photos")}</SelectItem>
                    <SelectItem value="30">30 {t("photos")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground/80">{t("Subtitle (optional)")}</label>
                <Input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder={t("e.g. Monthly review — February")}
                  maxLength={140}
                />
              </div>
            </div>

            <Button
              onClick={generate}
              disabled={generating}
              className="w-full h-12 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {generating ? t("Building slides...") : t("Generate & download PPT")}
            </Button>
            <p className="text-[11px] text-muted-foreground/80 -mt-2">
              {t("The deck is assembled in your browser from live project data — nothing is stored on the server.")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
