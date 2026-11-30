"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, fmtDate, uploadFile } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Camera, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

type ProgressEntryRow = {
  id: string;
  projectId: string;
  date: string;
  percent: number;
  workDescription: string;
  milestone: { name: string } | null;
  project: { name: string } | null;
};

type SitePhotoRow = {
  id: string;
  projectId: string;
  url: string;
  category: string;
  caption: string | null;
  lat: number | null;
  lng: number | null;
  createdAt: string;
};

type ProgressResponse = { entries: ProgressEntryRow[]; photos: SitePhotoRow[] };

type MilestoneRow = { id: string; name: string; targetDate: string; weightage: number; status: string };

function dayKey(d: string): string {
  const dt = new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

/** SECTION: Site progress. Left = new progress entry (with optional photo), right = dated timeline. */
export function SiteProgressSection({ session, projectId }: SectionProps) {
  const t = useT();
  const [data, setData] = useState<ProgressResponse | null>(null);
  const [milestones, setMilestones] = useState<MilestoneRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // New progress entry form
  const [milestoneId, setMilestoneId] = useState("NONE");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [percent, setPercent] = useState("");
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);

  const role = session.user?.role ?? "";
  const canEnter = role === "CEO" || role === "MANAGER";

  const load = useCallback(async () => {
    try {
      const d = await api<ProgressResponse>(`/api/progress?projectId=${projectId}`);
      setData(d);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof ApiCallError ? e.message : t("Could not load site progress"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    api<{ milestones: MilestoneRow[] }>(`/api/projects/${projectId}/milestones`)
      .then((d) => {
        if (!cancelled) setMilestones(d.milestones);
      })
      .catch(() => {
        if (!cancelled) setMilestones([]);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  async function save() {
    const pct = Number(percent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      toast.error(t("Percent must be between 0 and 100"));
      return;
    }
    if (description.trim().length < 3) {
      toast.error(t("Describe the work done (min 3 characters)"));
      return;
    }
    setBusy(true);
    try {
      await api("/api/progress", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          milestoneId: milestoneId === "NONE" ? undefined : milestoneId,
          percent: pct,
          workDescription: description.trim(),
          date: new Date(`${date}T09:00:00`).toISOString(),
        }),
      });
      if (photo) {
        try {
          const up = await uploadFile(photo);
          await api("/api/progress", {
            method: "PUT",
            body: JSON.stringify({
              projectId,
              url: up.url,
              category: "GENERAL",
              caption: description.trim().slice(0, 200),
            }),
          });
        } catch {
          toast.error(t("Progress saved, but the photo upload failed"));
        }
      }
      toast.success(t("Progress entry logged"));
      setMilestoneId("NONE");
      setPercent("");
      setDescription("");
      setPhoto(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the progress entry"));
    } finally {
      setBusy(false);
    }
  }

  if (loadError && !data) {
    return (
      <div className="bg-card rounded-xl border border-border p-10 text-center max-w-lg mx-auto">
        <TrendingUp className="h-9 w-9 text-muted-foreground/50 mx-auto mb-3" />
        <p className="text-sm font-medium text-foreground">{t("Could not open site progress")}</p>
        <p className="text-sm text-muted-foreground mt-1">{loadError}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  // Timeline: entries grouped by calendar day; site photos attach to the day they were uploaded.
  const photosByDay = new Map<string, SitePhotoRow[]>();
  for (const ph of data.photos) {
    const k = dayKey(ph.createdAt);
    const list = photosByDay.get(k);
    if (list) list.push(ph);
    else photosByDay.set(k, [ph]);
  }

  const dayKeys: string[] = [];
  const entriesByDay = new Map<string, ProgressEntryRow[]>();
  for (const e of data.entries) {
    const k = dayKey(e.date);
    if (!entriesByDay.has(k)) dayKeys.push(k);
    const list = entriesByDay.get(k);
    if (list) list.push(e);
    else entriesByDay.set(k, [e]);
  }
  for (const k of photosByDay.keys()) {
    if (!dayKeys.includes(k)) dayKeys.push(k);
  }
  dayKeys.sort((a, b) => b.localeCompare(a));

  const latestPercent = data.entries[0]?.percent ?? 0;
  const pct = Number(percent);
  const formValid =
    Number.isFinite(pct) && pct >= 0 && pct <= 100 && description.trim().length >= 3 && date;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="bg-card rounded-xl border border-border px-4 py-3 flex items-center gap-3 min-w-56">
          <div className="h-9 w-9 rounded-lg bg-blue-950 text-white flex items-center justify-center">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("Latest reported progress")}</p>
            <p className="text-lg font-bold tabular-nums text-foreground">{latestPercent}%</p>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-40">
          <p className="text-xs text-muted-foreground">{t("Entries on record (latest 30)")}</p>
          <p className="text-lg font-bold tabular-nums text-foreground">{data.entries.length}</p>
        </div>
      </div>

      <Workbench
        formTitle={t("Log progress entry")}
        historyTitle={t("Progress timeline")}
        historyCount={data.entries.length}
        form={
          canEnter ? (
            <div className="space-y-4">
              <Field label={t("Milestone (optional)")}>
                <Select value={milestoneId} onValueChange={setMilestoneId} disabled={milestones === null}>
                  <SelectTrigger className="w-full">
                    <SelectValue
                      placeholder={milestones === null ? t("Loading milestones...") : t("No specific milestone")}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">{t("No specific milestone")}</SelectItem>
                    {(milestones ?? []).map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Date")}>
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
                <Field label={t("Percent complete (0-100)")}>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    value={percent}
                    onChange={(e) => setPercent(e.target.value)}
                    placeholder={t("e.g. 45")}
                  />
                </Field>
              </div>
              <Field label={t("Work description")} hint={t("What was executed on site today.")}>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t("e.g. Column casting finished for block B, 3rd floor")}
                  rows={3}
                />
              </Field>
              <Field label={t("Site photo (optional)")} hint={t("Geo-stamped proof of physical progress where the device allows.")}>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
                  className="text-xs file:mr-3 file:px-3 file:py-1.5 file:rounded-md file:border-0 file:bg-muted file:text-foreground file:text-xs"
                />
              </Field>
              <Button
                onClick={save}
                disabled={busy || !formValid}
                className="w-full h-11 bg-blue-800 hover:bg-blue-900"
              >
                {busy ? t("Saving...") : t("Save progress entry")}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {t("Progress entries are logged by the CEO, Manager or the site team.")}
            </p>
          )
        }
        history={
          dayKeys.length === 0 ? (
            <div className="p-10 text-center">
              <Camera className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {t("No progress entries yet. Site engineers log percent-complete with a work description from the field.")}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {dayKeys.map((k) => {
                const dayEntries = entriesByDay.get(k) ?? [];
                const dayPhotos = photosByDay.get(k) ?? [];
                return (
                  <li key={k} className="px-4 py-3">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                      {fmtDate(dayEntries[0]?.date ?? dayPhotos[0]?.createdAt ?? k)}
                    </p>
                    <div className="space-y-2">
                      {dayEntries.map((e) => (
                        <div key={e.id} className="flex items-start gap-2.5">
                          <span className="shrink-0 inline-flex items-center rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-700 dark:text-blue-300 text-xs font-semibold tabular-nums px-2 py-0.5">
                            {e.percent}%
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm text-foreground">{e.workDescription}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {e.milestone?.name ? `${e.milestone.name}` : t("General work")}
                            </p>
                          </div>
                        </div>
                      ))}
                      {dayPhotos.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {dayPhotos.map((ph) => (
                            <a
                              key={ph.id}
                              href={ph.url}
                              target="_blank"
                              rel="noreferrer"
                              title={ph.caption ?? ph.category}
                              className="block"
                            >
                              <img
                                src={ph.url}
                                alt={ph.caption ?? "Site photo"}
                                className="h-16 w-24 object-cover rounded-lg border border-border bg-muted hover:border-blue-800"
                              />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      />
    </div>
  );
}
