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
import { Building2, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field } from "@/components/app/sections/workbench";

type SourceRow = {
  id: string;
  projectId: string | null;
  materialName: string;
  vendorId: string | null;
  vendorName: string;
  notes: string | null;
  createdAt: string;
};

type VendorLite = { id: string; name: string; category: string; active?: boolean };
type MaterialLite = { id: string; name: string; primaryUom: string };
type ProjectRow = { id: string; name: string; code: string; isMirror?: boolean };

/**
 * MATERIAL SOURCING RULES
 * The admin's "which material is picked from which vendor" map. Rules are
 * either firm-wide or scoped to one project. Material names come from the
 * material library but any custom name can be typed, and vendors can be
 * picked from the directory or typed as custom text.
 */
export function MaterialSources({ projectId, canEdit }: { projectId?: string | null; canEdit: boolean }) {
  const t = useT();
  const [sources, setSources] = useState<SourceRow[] | null>(null);
  const [vendors, setVendors] = useState<VendorLite[]>([]);
  const [materials, setMaterials] = useState<MaterialLite[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [busy, setBusy] = useState(false);

  const [materialName, setMaterialName] = useState("");
  const [vendorMode, setVendorMode] = useState<"directory" | "custom">("directory");
  const [vendorId, setVendorId] = useState("");
  const [customVendor, setCustomVendor] = useState("");
  const [scope, setScope] = useState<string>(projectId ?? "FIRM");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    try {
      const [s, v, m, p] = await Promise.all([
        api<{ sources: SourceRow[] }>("/api/material-sources"),
        api<{ vendors: VendorLite[] }>("/api/vendors").catch(() => ({ vendors: [] })),
        api<{ materials: MaterialLite[] }>("/api/masters/materials").catch(() => ({ materials: [] })),
        api<{ projects: ProjectRow[] }>("/api/projects").catch(() => ({ projects: [] })),
      ]);
      setSources(s.sources);
      setVendors(v.vendors);
      setMaterials(m.materials);
      setProjects(p.projects ?? []);
    } catch {
      toast.error(t("Could not load sourcing rules"));
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const materialNames = useMemo(() => materials.map((m) => m.name), [materials]);

  async function save() {
    setBusy(true);
    try {
      await api("/api/material-sources", {
        method: "POST",
        body: JSON.stringify({
          materialName,
          ...(vendorMode === "directory" && vendorId ? { vendorId } : {}),
          ...(vendorMode === "custom" && customVendor.trim() ? { vendorName: customVendor.trim() } : {}),
          ...(scope !== "FIRM" ? { projectId: scope } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        }),
      });
      toast.success(t("Sourcing rule saved"));
      setMaterialName("");
      setVendorId("");
      setCustomVendor("");
      setNotes("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the rule"));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await api(`/api/material-sources?id=${id}`, { method: "DELETE" });
      toast.success(t("Rule removed"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not remove the rule"));
    }
  }

  const valid =
    materialName.trim().length >= 2 &&
    (vendorMode === "directory" ? vendorId !== "" : customVendor.trim().length >= 2);

  return (
    <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)] items-start">
      {/* Add rule */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden lg:sticky lg:top-20">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
            {t("Link material to vendor")}
          </p>
        </div>
        <div className="p-4 space-y-4">
          {canEdit ? (
            <>
              <Field
                label={t("Material")}
                hint={t("Pick from the material library or type a fully custom material name.")}
              >
                <Input
                  value={materialName}
                  onChange={(e) => setMaterialName(e.target.value)}
                  list="decpm-source-materials"
                  placeholder={t("e.g. Cement OPC 53")}
                />
                <datalist id="decpm-source-materials">
                  {materialNames.map((n) => <option key={n} value={n} />)}
                </datalist>
              </Field>

              <Field label={t("Vendor")}>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={vendorMode === "directory" ? "default" : "outline"}
                    onClick={() => setVendorMode("directory")}
                    className="h-8 flex-1"
                  >
                    {t("From directory")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={vendorMode === "custom" ? "default" : "outline"}
                    onClick={() => setVendorMode("custom")}
                    className="h-8 flex-1"
                  >
                    {t("Custom vendor")}
                  </Button>
                </div>
                {vendorMode === "directory" ? (
                  <Select value={vendorId} onValueChange={(v) => setVendorId(v === "none" ? "" : v)}>
                    <SelectTrigger className="mt-2 w-full" aria-label={t("Vendor")}>
                      <SelectValue placeholder={t("Pick a vendor")} />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      <SelectItem value="none">{t("Pick a vendor")}</SelectItem>
                      {vendors.map((v) => (
                        <SelectItem key={v.id} value={v.id} disabled={v.active === false}>
                          {v.name}{v.active === false ? ` (${t("deactivated")})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={customVendor}
                    onChange={(e) => setCustomVendor(e.target.value)}
                    placeholder={t("e.g. Bhor Agency (not in directory)")}
                    className="mt-2"
                  />
                )}
              </Field>

              <Field label={t("Applies to")} hint={t("Firm-wide rules apply to every project unless a project rule exists.")}>
                <Select value={scope} onValueChange={setScope}>
                  <SelectTrigger className="w-full" aria-label={t("Applies to")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <SelectItem value="FIRM">{t("All projects (firm-wide)")}</SelectItem>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label={t("Note (optional)")} hint={t("e.g. Best rate as per March quotation.")}>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>

              <Button onClick={save} disabled={busy || !valid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
                {busy ? t("Saving...") : t("Save sourcing rule")}
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground py-4 text-center">
              {t("Only the CEO or Project Manager can set sourcing rules.")}
            </p>
          )}
        </div>
      </div>

      {/* Rules list */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden min-w-0">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("Material sourcing rules")}
            {sources && (
              <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">
                {sources.length}
              </span>
            )}
          </p>
        </div>
        <div className="max-h-[calc(100dvh-210px)] overflow-y-auto scroll-slim">
          {sources === null ? (
            <div className="p-4 space-y-3">
              {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
            </div>
          ) : sources.length === 0 ? (
            <div className="p-10 text-center">
              <Truck className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {t("No sourcing rules yet. Link your regular materials to their vendors so site requests carry the right supplier.")}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {sources.map((s) => {
                const projectName = projects.find((p) => p.id === s.projectId)?.name;
                return (
                  <li key={s.id} className="px-4 py-3 hover:bg-muted flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap text-sm">
                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                          <Building2 className="h-3.5 w-3.5 text-muted-foreground" /> {s.materialName}
                        </span>
                        <span className="text-muted-foreground">←</span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                          <Truck className="h-3.5 w-3.5 text-muted-foreground" /> {s.vendorName}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                            s.projectId
                              ? "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30"
                              : "bg-muted text-muted-foreground border-border"
                          }`}
                        >
                          {s.projectId ? projectName ?? t("Project rule") : t("Firm-wide")}
                        </span>
                      </div>
                      {s.notes && <p className="text-xs text-muted-foreground mt-1">{s.notes}</p>}
                      <p className="text-[11px] text-muted-foreground/70 mt-0.5">{t("Added")} {fmtDate(s.createdAt)}</p>
                    </div>
                    {canEdit && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 shrink-0"
                        onClick={() => remove(s.id)}
                        aria-label={`${t("Delete rule for")} ${s.materialName}`}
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
  );
}
