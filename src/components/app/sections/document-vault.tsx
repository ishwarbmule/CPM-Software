"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiCallError, fmtDate, uploadFile } from "@/lib/client";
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
import { AlertTriangle, CalendarClock, FolderOpen } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, isAuditorOf, type SectionProps } from "./workbench";

type VaultDoc = {
  id: string;
  name: string;
  folder: string;
  version: number;
  url: string;
  mimeType: string | null;
  sizeBytes: number | null;
  expiryDate: string | null;
  createdAt: string;
};

type DocsResponse = { documents: VaultDoc[] };

/** The 7 PRD folders of the document vault (same names as the admin vault module). */
const FOLDERS = [
  "01_Contracts & Agreements",
  "02_Drawings & BOQ",
  "03_Approvals & NOCs",
  "04_Insurance & Compliance",
  "05_Site Photographs",
  "06_Govt Orders",
  "07_Other",
] as const;

const DAY_MS = 86400000;

function fmtSize(bytes: number | null | undefined): string {
  if (bytes == null) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function daysUntil(iso: string): number {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return Math.round((new Date(iso).getTime() - start.getTime()) / DAY_MS);
}

type ExpiryInfo = { tone: "red" | "amber" | "ok"; label: string; days: number } | null;

function expiryInfo(iso: string | null): ExpiryInfo {
  if (!iso) return null;
  const d = daysUntil(iso);
  if (d < 0) return { tone: "red", label: "Expired", days: d };
  if (d <= 30) return { tone: "red", label: "Expiring soon", days: d };
  if (d <= 90) return { tone: "amber", label: "Expiring in {n}d", days: d };
  return { tone: "ok", label: fmtDate(iso), days: d };
}

/** SECTION: Document Vault for the active project. Left = upload into a PRD folder, right = the 7 folder
 *  cards plus the document list of the selected folder (version, size, expiry highlighting, uploaded date). */
export function DocumentVaultSection({ session, projectId }: SectionProps) {
  const t = useT();
  const readOnly = isAuditorOf(session);
  const [docs, setDocs] = useState<DocsResponse["documents"] | null>(null);
  const [activeFolder, setActiveFolder] = useState<string>(FOLDERS[0]);
  const [busy, setBusy] = useState(false);

  // Upload form
  const [name, setName] = useState("");
  const [folder, setFolder] = useState<string>(FOLDERS[0]);
  const [expiryDate, setExpiryDate] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<DocsResponse>(`/api/projects/${projectId}/documents`);
      setDocs(d.documents);
    } catch (e) {
      setDocs([]);
      toast.error(e instanceof ApiCallError ? e.message : t("Could not load the document vault"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const folderStats = useMemo(() => {
    const counts = new Map<string, number>();
    const expiring = new Map<string, number>();
    for (const d of docs ?? []) {
      counts.set(d.folder, (counts.get(d.folder) ?? 0) + 1);
      const info = expiryInfo(d.expiryDate);
      if (info && info.tone === "red") expiring.set(d.folder, (expiring.get(d.folder) ?? 0) + 1);
    }
    return { counts, expiring };
  }, [docs]);

  const inFolder = useMemo(() => (docs ?? []).filter((d) => d.folder === activeFolder), [docs, activeFolder]);

  const expiringStats = useMemo(() => {
    let expiring30 = 0;
    let expired = 0;
    for (const d of docs ?? []) {
      const info = expiryInfo(d.expiryDate);
      if (!info) continue;
      if (info.days < 0) expired += 1;
      else if (info.days <= 30) expiring30 += 1;
    }
    return { expiring30, expired };
  }, [docs]);

  const formValid = name.trim().length >= 2 && file != null;

  async function submit() {
    if (!file) return;
    setBusy(true);
    try {
      const uploaded = await uploadFile(file);
      await api(`/api/projects/${projectId}/documents`, {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          folder,
          url: uploaded.url,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          ...(expiryDate ? { expiryDate: new Date(`${expiryDate}T00:00:00`).toISOString() } : {}),
        }),
      });
      toast.success(t("Document uploaded to the vault"));
      setName("");
      setExpiryDate("");
      setFile(null);
      setActiveFolder(folder);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not upload the document"));
    } finally {
      setBusy(false);
    }
  }

  if (!docs) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {docs.length > 0 && expiringStats.expiring30 + expiringStats.expired > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <p>
            <span className="font-medium">
              {t("{n} documents expiring within 30 days.").replace("{n}", String(expiringStats.expiring30))}
            </span>
            {expiringStats.expired > 0 && <span className="font-medium text-red-700 dark:text-red-300"> {t("{n} already expired.").replace("{n}", String(expiringStats.expired))}</span>}{" "}
            {t("Renew insurance, NOCs and compliance papers before they lapse.")}
          </p>
        </div>
      )}

      <Workbench
        formTitle={readOnly ? t("Upload document (read-only)") : t("Upload document")}
        historyTitle={t(activeFolder)}
        historyCount={inFolder.length}
        form={
          readOnly ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {t("Auditor view: documents are uploaded by the CEO, Manager or Finance team.")}
            </p>
          ) : (
            <div className="space-y-4">
              <Field label={t("Document name")} hint={t("A clear name makes the vault searchable later.")}>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Insurance Policy 2025")} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Folder")}>
                  <Select value={folder} onValueChange={setFolder}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FOLDERS.map((f) => (
                        <SelectItem key={f} value={f}>
                          {t(f)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label={t("Expiry date (optional)")}>
                  <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
                </Field>
              </div>
              <Field label={t("File")} hint={t("Photos (JPEG/PNG/WebP/HEIC), PDF, audio (WebM/WAV/M4A) or MP4, up to 8 MB.")}>
                <input
                  type="file"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.webm,.wav,.m4a,.mp4"
                  className="w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2 file:text-sm file:font-medium file:text-foreground hover:file:bg-muted"
                />
              </Field>
              <Button onClick={submit} disabled={busy || !formValid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
                {busy ? t("Uploading...") : t("Upload to vault")}
              </Button>
            </div>
          )
        }
        history={
          <div className="p-3 space-y-3">
            {/* 7 PRD folder cards with counts + 30-day expiry warnings */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
              {FOLDERS.map((f) => {
                const active = activeFolder === f;
                const warn = folderStats.expiring.get(f) ?? 0;
                return (
                  <button
                    key={f}
                    onClick={() => setActiveFolder(f)}
                    aria-current={active ? "true" : undefined}
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      active ? "border-blue-800 bg-blue-800 text-white" : "border-border bg-card hover:border-border hover:bg-muted"
                    }`}
                  >
                    <p className={`text-[11px] font-semibold leading-snug line-clamp-2 ${active ? "text-white" : "text-foreground"}`}>{t(f)}</p>
                    <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                          active ? "bg-blue-900/60 text-blue-50" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {t("{n} docs").replace("{n}", String(folderStats.counts.get(f) ?? 0))}
                      </span>
                      {warn > 0 && (
                        <span className="inline-flex items-center rounded-md bg-red-500/15 border border-red-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">
                          {t("{n} exp \u226430d").replace("{n}", String(warn))}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Document list under the selected folder */}
            {inFolder.length === 0 ? (
              <div className="border border-dashed border-border rounded-lg p-8 text-center">
                <FolderOpen className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">{t("No documents in {x} yet.").replace("{x}", t(activeFolder))}</p>
                {!readOnly && docs.length === 0 && (
                  <p className="text-xs text-muted-foreground/70 mt-1">{t("Upload contracts, NOCs, insurance papers and site photographs to build the vault.")}</p>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-border/60 rounded-lg border border-border overflow-hidden">
                {inFolder.map((d) => {
                  const info = expiryInfo(d.expiryDate);
                  return (
                    <li key={d.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted">
                      <div
                        className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                          info?.tone === "red" ? "bg-red-500/15 text-red-700 dark:text-red-300" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <FolderOpen className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <a
                          href={d.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm font-medium text-foreground hover:underline truncate block"
                        >
                          {d.name}
                        </a>
                        <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="inline-flex items-center rounded-md bg-muted border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
                            v{d.version}
                          </span>
                          <span>{fmtSize(d.sizeBytes)}</span>
                          {d.mimeType && <span className="text-muted-foreground/70">{d.mimeType.split("/")[1] ?? d.mimeType}</span>}
                          <span className="text-muted-foreground/50">&bull;</span>
                          <span>{t("Uploaded")} {fmtDate(d.createdAt)}</span>
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        {!info ? (
                          <span className="text-[11px] text-muted-foreground/70 inline-flex items-center gap-1">
                            <CalendarClock className="h-3 w-3" /> {t("No expiry")}
                          </span>
                        ) : info.tone === "red" ? (
                          <span className="inline-flex flex-col items-end">
                            <span className="inline-block rounded-full bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 px-2 py-0.5 text-[11px] font-semibold">
                              {t(info.label)}
                            </span>
                            <span className="text-[11px] text-muted-foreground/70 mt-0.5">{fmtDate(d.expiryDate)}</span>
                          </span>
                        ) : info.tone === "amber" ? (
                          <span className="inline-flex flex-col items-end">
                            <span className="inline-block rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-2 py-0.5 text-[11px] font-semibold">
                              {t("Expiring in {n}d").replace("{n}", String(info.days))}
                            </span>
                            <span className="text-[11px] text-muted-foreground/70 mt-0.5">{fmtDate(d.expiryDate)}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">{info.label}</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        }
      />
    </div>
  );
}
