/* eslint-disable react-hooks/set-state-in-effect -- project list reload resets state after mount */
"use client";

import { useEffect, useState } from "react";
import { api, money, fmtDate } from "@/lib/client";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/app/shell";
import {
  FolderKanban,
  Plus,
  ArrowRight,
  Building2,
  Copy,
  MapPin,
  ClipboardList,
  AlertTriangle,
  TrendingUp,
} from "lucide-react";

type ProjectSummary = {
  id: string;
  name: string;
  code: string;
  category: string;
  clientName: string;
  clientType: string;
  contractValue: number;
  startDate: string;
  endDate: string;
  status: string;
  isMirror?: boolean;
  siteAddress?: string | null;
  summary?: {
    spent?: number;
    revenue?: number;
    progressPercent?: number;
    health?: "GOOD" | "WARNING" | "CRITICAL";
    pendingApprovals?: number;
    openRequests?: number;
  };
};

function HealthDot({ health }: { health?: string }) {
  if (health === "CRITICAL") return <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500" aria-label="Critical health" />;
  if (health === "WARNING") return <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" aria-label="Warning health" />;
  return <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" aria-label="Good health" />;
}

export function ProjectHub({
  userName,
  taxType,
  onEnterProject,
  onCreateProject,
  notice,
  refreshKey = 0,
}: {
  userName: string;
  taxType: "GST" | "NON_GST";
  onEnterProject: (projectId: string) => void;
  onCreateProject: () => void;
  /** Optional one-line notice, e.g. "Select a project to open Loan Management". */
  notice?: string;
  refreshKey?: number;
}) {
  const t = useT();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [entering, setEntering] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setProjects(null);
    setError(null);
    api<{ projects: ProjectSummary[] }>("/api/projects")
      .then((data) => {
        if (!cancelled) setProjects(data.projects.filter((p) => p.status !== "COMPLETED" || true));
      })
      .catch((e) => {
        if (!cancelled) setError(e?.message ?? t("Could not load projects"));
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, t]);

  return (
    <div className="max-w-6xl mx-auto">
      {/* Welcome header */}
      <div className="bg-card border border-border rounded-xl p-6 sm:p-8 mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300 mb-1">{t("Project Hub")}</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {t("Welcome back")}, {userName}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {notice
                ? notice
                : `${t("One firm, one project at a time. Select an active project to manage - every section then shows only that project's data.")} ${
                    taxType === "GST"
                      ? t("This firm runs in GST mode, so billing and tax sections follow GST rules.")
                      : t("This firm follows simple tax rules, so billing and compliance sections stay simple too.")
                  }`}
            </p>
          </div>
          <Button onClick={onCreateProject} className="gap-1.5 bg-blue-800 hover:bg-blue-900 shrink-0">
            <Plus className="h-4 w-4" /> {t("Create New Project")}
          </Button>
        </div>
      </div>

      {/* Project cards */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-sm rounded-lg p-4 mb-4">{error}</div>
      )}
      {!projects && !error && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-52 rounded-xl" />
          ))}
        </div>
      )}
      {projects && projects.length === 0 && (
        <div className="bg-card border border-border rounded-xl p-10 text-center">
          <FolderKanban className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
          <p className="font-medium text-foreground">{t("No projects yet")}</p>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            {t("Create your first project to unlock site operations, procurement, billing and finance modules.")}
          </p>
          <Button onClick={onCreateProject} className="gap-1.5 bg-blue-800 hover:bg-blue-900">
            <Plus className="h-4 w-4" /> {t("Create New Project")}
          </Button>
        </div>
      )}
      {projects && projects.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => {
            const sum = p.summary;
            const progress = Math.min(100, Math.max(0, Math.round(sum?.progressPercent ?? 0)));
            return (
              <div
                key={p.id}
                className="bg-card border border-border rounded-xl p-5 flex flex-col gap-3 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <HealthDot health={sum?.health} />
                      <span className="text-[11px] font-mono text-muted-foreground">{p.code}</span>
                      {p.isMirror && (
                        <Badge className="bg-blue-950/10 text-blue-800 dark:text-blue-300 border border-blue-950/20 dark:border-blue-900/40 hover:bg-blue-950/10">{t("Mirrored")}</Badge>
                      )}
                    </div>
                    <h3 className="font-semibold text-foreground mt-1 leading-snug line-clamp-2">{p.name}</h3>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Building2 className="h-3 w-3" /> {p.clientName}
                    </p>
                  </div>
                  <Badge className="bg-muted text-foreground border border-border hover:bg-muted shrink-0">
                    {p.clientType === "GOVERNMENT" ? t("Govt") : p.clientType === "NGO" ? "NGO" : t("Private")}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  {p.isMirror ? (
                    <div className="bg-blue-950/5 dark:bg-blue-900/20 border border-blue-950/15 dark:border-blue-900/40 rounded-lg px-2.5 py-2 col-span-2">
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <Copy className="h-3.5 w-3.5 text-blue-800 dark:text-blue-300" />
                        {t("Mirrored from the GST firm")}
                      </p>
                      <p className="text-muted-foreground mt-0.5">{t("View-only copy - details, tasks and materials sync automatically. No monetary or GST data.")}</p>
                    </div>
                  ) : (
                    <div className="bg-muted/50 rounded-lg px-2.5 py-2">
                      <p className="text-muted-foreground">{t("Contract Value")}</p>
                      <p className="font-semibold text-foreground mt-0.5">{money(p.contractValue)}</p>
                    </div>
                  )}
                  <div className="bg-muted/50 rounded-lg px-2.5 py-2">
                    <p className="text-muted-foreground">{t("Physical Progress")}</p>
                    <p className="font-semibold text-foreground mt-0.5">{progress}%</p>
                    <div className="h-1 bg-muted rounded-full mt-1">
                      <div className="h-1 bg-emerald-500 rounded-full" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <ClipboardList className="h-3 w-3" /> {sum?.pendingApprovals ?? 0} {t("approvals pending")}
                  </span>
                  <span className="flex items-center gap-1">
                    <TrendingUp className="h-3 w-3" /> {sum?.openRequests ?? 0} {t("open requests")}
                  </span>
                  <span className="flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" /> {t("ends")} {fmtDate(p.endDate)}
                  </span>
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-muted-foreground/70 flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {p.siteAddress ? p.siteAddress.slice(0, 32) : t("Site on map")}
                  </span>
                  <Button
                    size="sm"
                    disabled={entering === p.id}
                    onClick={() => {
                      setEntering(p.id);
                      onEnterProject(p.id);
                    }}
                    className="gap-1.5 bg-blue-800 hover:bg-blue-900"
                  >
                    {t("Enter")} <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-muted-foreground/70 mt-6 flex items-center gap-1.5">
        <FolderKanban className="h-3 w-3" />
        {t("Tip: the left sidebar is identical for every project in the firm — entering a project only switches the data on the right. Use the project selector or the “Projects” button in the top bar to switch projects anytime.")}
      </p>
    </div>
  );
}
