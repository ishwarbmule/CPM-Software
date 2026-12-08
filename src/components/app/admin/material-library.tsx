"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiCallError, fmtDate } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PackageSearch, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field } from "@/components/app/sections/workbench";

type MaterialRow = {
  id: string;
  name: string;
  category: string;
  primaryUom: string;
  secondaryUom: string | null;
  hsnCode: string | null;
  weightPerUnit: number | null;
  weightUnit: string | null;
  firmId: string | null;
  isCustom: boolean;
  createdAt: string;
};

const CATEGORIES = [
  "Cement & Steel",
  "Aggregates & Sand",
  "Bricks & Blocks",
  "Bitumen & Road",
  "Electrical",
  "Plumbing",
  "Paint & Finishes",
  "Hardware & Tools",
  "Fuel & Consumables",
  "Other",
] as const;

const UOMS = ["Bags", "Nos", "Cum", "Sqm", "Cft", "Rmt", "Kg", "Ton", "Ltr", "Trip", "Load"] as const;
const WEIGHT_UNITS = ["kg", "ton", "g"] as const;

/**
 * MATERIAL LIBRARY
 * The prebuilt catalogue ships with the software; the firm adds its own
 * entries (marked Custom) whenever a prebuilt item is missing - that is the
 * custom option promised in the requirements flow.
 */
export function MaterialLibrary({ canEdit, canDelete }: { canEdit: boolean; canDelete: boolean }) {
  const t = useT();
  const [materials, setMaterials] = useState<MaterialRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");

  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [primaryUom, setPrimaryUom] = useState<string>(UOMS[0]);
  const [secondaryUom, setSecondaryUom] = useState("");
  const [weightPerUnit, setWeightPerUnit] = useState("");
  const [weightUnit, setWeightUnit] = useState<string>("kg");
  const [deleting, setDeleting] = useState<MaterialRow | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<{ materials: MaterialRow[] }>("/api/masters/materials");
      setMaterials(d.materials);
    } catch {
      toast.error(t("Could not load the material library"));
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    setBusy(true);
    try {
      await api("/api/masters/materials", {
        method: "POST",
        body: JSON.stringify({
          name,
          category,
          primaryUom,
          ...(secondaryUom.trim() ? { secondaryUom: secondaryUom.trim() } : {}),
          ...(weightPerUnit && Number(weightPerUnit) > 0
            ? { weightPerUnit: Number(weightPerUnit), weightUnit }
            : {}),
          isCustom: true,
        }),
      });
      toast.success(t("Material added to the library"));
      setName("");
      setSecondaryUom("");
      setWeightPerUnit("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the material"));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await api(`/api/masters/materials?id=${deleting.id}`, { method: "DELETE" });
      toast.success(t("Material removed"));
      setDeleting(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not remove the material"));
    }
  }

  const filtered = useMemo(() => {
    const rows = materials ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((m) => [m.name, m.category, m.primaryUom].some((s) => s.toLowerCase().includes(q)));
  }, [materials, query]);

  const valid = name.trim().length >= 2 && primaryUom.trim().length >= 1;

  return (
    <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)] items-start">
      {/* Add form */}
      <div className="space-y-4 lg:sticky lg:top-20">
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
            <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
              {t("Add material to library")}
            </p>
          </div>
          <div className="p-4 space-y-4">
            {canEdit ? (
              <>
                <Field label={t("Material name")} hint={t("e.g. Cement OPC 53, TMT Bar 12mm, River Sand")}>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Cement OPC 53")} />
                </Field>
                <Field label={t("Category")}>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger className="w-full" aria-label={t("Category")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>{t(c)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Unit (UOM)")} hint={t("How it is counted: Bags, Nos, Cum, Ton...")}>
                    <Input
                      value={primaryUom}
                      onChange={(e) => setPrimaryUom(e.target.value)}
                      list="decpm-uoms"
                      placeholder={t("e.g. Bags")}
                    />
                    <datalist id="decpm-uoms">
                      {UOMS.map((u) => <option key={u} value={u} />)}
                    </datalist>
                  </Field>
                  <Field label={t("Secondary unit (optional)")} hint={t("e.g. Ton for steel, besides Nos")}>
                    <Input
                      value={secondaryUom}
                      onChange={(e) => setSecondaryUom(e.target.value)}
                      list="decpm-uoms"
                      placeholder={t("Optional")}
                    />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Weight per unit")} hint={t("e.g. 50 kg per bag, 1.02 ton per Cum")}>
                    <Input
                      type="number"
                      value={weightPerUnit}
                      onChange={(e) => setWeightPerUnit(e.target.value)}
                      placeholder={t("e.g. 50")}
                      min="0"
                      step="0.01"
                    />
                  </Field>
                  <Field label={t("Weight unit")}>
                    <Select value={weightUnit} onValueChange={setWeightUnit}>
                      <SelectTrigger className="w-full" aria-label={t("Weight unit")}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {WEIGHT_UNITS.map((w) => (
                          <SelectItem key={w} value={w}>{w}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
                <p className="text-[11px] text-muted-foreground/70">
                  {t("Everything added here is a firm custom entry - the prebuilt catalogue stays shared and read-only.")}
                </p>
                <Button onClick={save} disabled={busy || !valid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
                  {busy ? t("Saving...") : t("Add material")}
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground py-4 text-center">
                {t("Only the CEO or Project Manager can extend the material library.")}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Library list */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden min-w-0">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("Material library")}
            {materials && (
              <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">
                {materials.length}
              </span>
            )}
          </p>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-muted-foreground/70 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search materials...")}
              aria-label={t("Search materials...")}
              className="h-8 w-40 sm:w-52 pl-8 text-xs bg-card"
            />
          </div>
        </div>
        <div className="max-h-[calc(100dvh-210px)] overflow-y-auto scroll-slim">
          {materials === null ? (
            <div className="p-4 space-y-3">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center">
              <PackageSearch className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {materials.length === 0
                  ? t("The library is empty. Add the materials your sites use most.")
                  : t("No material matches the search.")}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {filtered.map((m) => {
                const own = m.firmId !== null;
                return (
                  <li key={m.id} className="px-4 py-3 hover:bg-muted flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground truncate">{m.name}</p>
                        <span className="rounded-full bg-muted border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {t(m.category)}
                        </span>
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
                      <p className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                        <span>{t("Unit:")} <span className="font-medium text-foreground">{m.primaryUom}</span></span>
                        {m.secondaryUom && <span>{t("Alt:")} {m.secondaryUom}</span>}
                        {m.weightPerUnit != null && (
                          <span>
                            {t("Weight:")} <span className="font-medium text-foreground">
                              {m.weightPerUnit} {m.weightUnit ?? "kg"}/{m.primaryUom}
                            </span>
                          </span>
                        )}
                        {own && <span>{t("Added")} {fmtDate(m.createdAt)}</span>}
                      </p>
                    </div>
                    {canDelete && own && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 shrink-0"
                        onClick={() => setDeleting(m)}
                        aria-label={`${t("Delete")} ${m.name}`}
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

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleting ? `${t("Delete")} ${deleting.name}?` : ""}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("This removes the material from your firm's library. Requests already raised keep their own material name and are not affected.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {t("Delete material")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
