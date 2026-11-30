"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, fmtDateTime } from "@/lib/client";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowRight, ChevronDown, FolderKanban } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, isAuditorOf, type SectionProps } from "./workbench";

type FileHistoryEntry = {
  at: string;
  by: string;
  note?: string;
  stage?: number;
  from?: number;
  to?: number;
};

type FileRow = {
  id: string;
  projectId: string;
  projectName: string;
  invoiceId: string | null;
  title: string;
  stage: number;
  stageLabel: string;
  officerName: string | null;
  officerPhone: string | null;
  history: FileHistoryEntry[];
  createdAt: string;
  updatedAt: string;
};

type FilesResponse = { files: FileRow[] };

/** Government file movement stages 1..7 (mirrors FILE_STAGE_LABELS in /api/file-tracker). */
const FILE_STAGES = [
  "Drafted & Submitted",
  "JE Verified & Measured",
  "EE Approved",
  "SE/CE Approved",
  "Audit/Accounts Passed",
  "Treasury/Bank Release",
  "Money in Bank",
] as const;

function stageLabel(n: number): string {
  return FILE_STAGES[Math.min(Math.max(n, 1), 7) - 1];
}

function DaysInStage({ updatedAt }: { updatedAt: string }) {
  const t = useT();
  const days = Math.floor((Date.now() - new Date(updatedAt).getTime()) / 86400000);
  return (
    <span
      className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
        days > 30
          ? "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30"
          : days > 14
            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
            : "bg-muted text-muted-foreground border border-border"
      }`}
    >
      {days <= 0 ? t("In stage today") : days === 1 ? t("1 day in stage") : t("{n} days in stage").replace("{n}", String(days))}
    </span>
  );
}

function stageChip(file: FileRow): { label: string; cls: string } {
  if (file.history.length === 0) return { label: "No movement yet", cls: "bg-muted text-muted-foreground border border-border" };
  const last = file.history[file.history.length - 1];
  return { label: `Last move ${fmtDateTime(last.at)}`, cls: "bg-muted text-muted-foreground border border-border" };
}

/** SECTION: Govt File Movement Tracker. Left = add a file, right = the 7-stage movement board.
 *  Stage changes are written through PATCH /api/file-tracker/[id], which appends history entries server-side. */
export function FileTrackerSection({ session, projectId }: SectionProps) {
  const t = useT();
  const readOnly = isAuditorOf(session);
  const canManage = !readOnly; // CEO / FINANCE / MANAGER move files; auditor is read-only
  const [data, setData] = useState<FilesResponse | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // New file form
  const [title, setTitle] = useState("");
  const [stage, setStage] = useState("1");
  const [officerName, setOfficerName] = useState("");
  const [officerPhone, setOfficerPhone] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<FilesResponse>(`/api/file-tracker?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error(t("Could not load the file tracker"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const files = data?.files ?? [];

  async function addFile() {
    setBusy(true);
    try {
      await api("/api/file-tracker", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          title: title.trim(),
          stage: Number(stage),
          officerName: officerName || undefined,
          officerPhone: officerPhone || undefined,
        }),
      });
      toast.success(t("File added to the tracker"));
      setTitle("");
      setStage("1");
      setOfficerName("");
      setOfficerPhone("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not add the file"));
    } finally {
      setBusy(false);
    }
  }

  async function moveStage(f: FileRow, target: number) {
    if (target === f.stage || target < 1 || target > 7) return;
    setBusyId(f.id);
    try {
      await api(`/api/file-tracker/${f.id}`, { method: "PATCH", body: JSON.stringify({ stage: target }) });
      toast.success(t("Moved to stage {n}: {label}").replace("{n}", String(target)).replace("{label}", t(stageLabel(target))));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not move the file"));
    } finally {
      setBusyId(null);
    }
  }

  if (!data) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const formValid = title.trim().length > 0;

  return (
    <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)] items-start">
      {/* Left: new file form for THIS section only */}
      <div className="space-y-4 lg:sticky lg:top-20">
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
            <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
              {readOnly ? t("Add file (read-only)") : t("Add file to tracker")}
            </p>
          </div>
          <div className="p-4">
            {readOnly ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                {t("Auditor view: files are opened by the CEO, Manager or Finance team. You can follow movement on the board.")}
              </p>
            ) : (
              <div className="space-y-4">
                <Field label={t("File title")} hint={t("e.g. RA Bill 12 - Jal Nigam division")}>
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("File / bill reference")} />
                </Field>
                <Field label={t("Starting stage")}>
                  <Select value={stage} onValueChange={setStage}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FILE_STAGES.map((label, idx) => (
                        <SelectItem key={idx + 1} value={String(idx + 1)}>
                          {idx + 1}. {t(label)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Officer name")}>
                    <Input value={officerName} onChange={(e) => setOfficerName(e.target.value)} placeholder={t("Handling JE / EE")} />
                  </Field>
                  <Field label={t("Officer phone")}>
                    <Input value={officerPhone} onChange={(e) => setOfficerPhone(e.target.value)} placeholder={t("For follow-up calls")} />
                  </Field>
                </div>
                <Button onClick={addFile} disabled={busy || !formValid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
                  {busy ? t("Saving...") : t("Add file")}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: the 7-stage movement board (this board IS the section's history) */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden min-w-0">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("Movement board")}
            <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">{files.length}</span>
          </p>
          <p className="text-xs text-muted-foreground/70 hidden sm:block">{t("Drafted \u2192 Money in Bank")}</p>
        </div>
        <div className="p-3">
          {files.length === 0 ? (
            <div className="p-10 text-center">
              <FolderKanban className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {t("No government files tracked for this project yet. Open a file when a running account bill is drafted for a department.")}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto pb-2 scroll-slim">
              <div className="flex gap-3 min-w-max">
                {FILE_STAGES.map((label, idx) => {
                  const stageNo = idx + 1;
                  const cards = files.filter((f) => f.stage === stageNo);
                  return (
                    <div key={stageNo} className="w-60 shrink-0">
                      <div className="rounded-lg border border-border bg-muted/50/40 h-full">
                        <div className="px-3 py-2 border-b border-border/60 flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-foreground flex items-center gap-1.5 min-w-0">
                            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-blue-800 text-white text-[10px] font-bold">
                              {stageNo}
                            </span>
                            <span className="truncate">{t(label)}</span>
                          </p>
                          <span className="text-xs text-muted-foreground/70 shrink-0">{cards.length}</span>
                        </div>
                        <div className="p-2 space-y-2 min-h-[96px]">
                          {cards.map((f) => (
                            <div key={f.id} className="rounded-md border border-border bg-card hover:border-blue-500/30 p-2.5 space-y-1.5">
                              <p className="text-xs font-semibold text-foreground line-clamp-2">{f.title}</p>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {f.officerName ? (
                                  <>
                                    {t("Officer:")} <span className="text-foreground">{f.officerName}</span>
                                    {f.officerPhone ? ` · ${f.officerPhone}` : ""}
                                  </>
                                ) : (
                                  t("No officer recorded")
                                )}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <DaysInStage updatedAt={f.updatedAt} />
                                <span className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] border ${stageChip(f).cls}`}>
                                  {t(stageChip(f).label)}
                                </span>
                              </div>
                              {canManage && (
                                <div className="flex items-center gap-1.5 pt-1 border-t border-border/60">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2 text-xs gap-1"
                                    disabled={busyId === f.id || f.stage >= 7}
                                    onClick={() => moveStage(f, f.stage + 1)}
                                  >
                                    {t("Advance")} <ArrowRight className="h-3 w-3" />
                                  </Button>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-0.5 text-muted-foreground" disabled={busyId === f.id}>
                                        {t("Move")} <ChevronDown className="h-3 w-3" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto">
                                      {FILE_STAGES.map((label2, idx2) => (
                                        <DropdownMenuItem
                                          key={idx2 + 1}
                                          disabled={idx2 + 1 === f.stage}
                                          onClick={() => moveStage(f, idx2 + 1)}
                                        >
                                          {idx2 + 1}. {t(label2)}
                                        </DropdownMenuItem>
                                      ))}
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              )}
                            </div>
                          ))}
                          {cards.length === 0 && <p className="text-[11px] text-muted-foreground/50 text-center py-3">{t("Empty")}</p>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
