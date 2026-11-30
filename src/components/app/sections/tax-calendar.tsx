"use client";

import { useEffect, useState } from "react";
import { api, fmtDate } from "@/lib/client";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarDays, Landmark, ScrollText, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { isManagerOf, type SectionProps } from "./workbench";

type TaxObligation = { label: string; dueDate: string; category: string };

type TaxSummary = {
  taxType: "GST" | "NON_GST";
  calendar: TaxObligation[];
};

/** Categories shown per firm type: the tax zone shrinks to TDS / advance tax / ITR for non-GST firms. */
const NON_GST_CATEGORIES = new Set(["TDS", "ADVANCE_TAX", "ITR"]);

function categoryMeta(category: string): { label: string; icon: LucideIcon } {
  const map: Record<string, { label: string; icon: LucideIcon }> = {
    GST: { label: "Return filing", icon: ScrollText },
    TDS: { label: "TDS deposit", icon: Landmark },
    PF_ESI: { label: "PF & ESI", icon: Users },
    ADVANCE_TAX: { label: "Advance tax", icon: Landmark },
    ITR: { label: "Income-tax return", icon: ScrollText },
  };
  const found = map[category];
  if (found) return found;
  // Unknown categories: keep the label generic so unexpected codes never leak raw text.
  return { label: "Statutory obligation", icon: CalendarDays };
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function daysUntil(dueDate: string): number {
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - startOfToday().getTime()) / 86400000);
}

function UrgencyBadge({ daysLeft, t }: { daysLeft: number; t: (en: string) => string }) {
  if (daysLeft < 0) {
    return <Badge className="bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 hover:bg-red-500/15">{t("Overdue")}</Badge>;
  }
  if (daysLeft === 0) {
    return <Badge className="bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 hover:bg-red-500/15">{t("Due today")}</Badge>;
  }
  if (daysLeft < 7) {
    return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/15">{daysLeft === 1 ? t("Tomorrow") : `${daysLeft} ${t("days left")}`}</Badge>;
  }
  return <Badge variant="outline" className="bg-muted/50 text-muted-foreground border border-border">{daysLeft} {t("days away")}</Badge>;
}

/** SECTION: Tax Calendar (both firm types). Single view: the 90-day statutory obligations list in chronological order. */
export function TaxCalendarSection({ session, taxType }: SectionProps) {
  const t = useT();
  const [items, setItems] = useState<TaxObligation[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<TaxSummary>("/api/tax/summary")
      .then((d) => setItems(d.calendar))
      .catch(() => {
        setFailed(true);
        toast.error(t("Could not load the compliance calendar"));
      });
  }, []);

  if (isManagerOf(session)) {
    return (
      <p className="text-sm text-muted-foreground bg-card rounded-xl border border-border px-4 py-6 text-center">
        {t("The tax module is not part of the manager permission set.")}
      </p>
    );
  }

  if (failed && !items) {
    return (
      <div className="bg-card rounded-xl border border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {t("The compliance calendar could not be loaded. Try refreshing the page.")}
      </div>
    );
  }
  if (!items) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const isGst = taxType === "GST";
  const visible = isGst ? items : items.filter((i) => NON_GST_CATEGORIES.has(i.category));
  const dueSoon = visible.filter((i) => daysUntil(i.dueDate) < 7).length;
  const next = visible[0] ?? null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Obligations in the next 90 days")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{visible.length}</p>
        </div>
        <div className="bg-card rounded-xl border border-border shadow-sm px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Next obligation due")}</p>
          <p className="mt-1 text-sm font-bold text-foreground truncate">{next ? next.label : "-"}</p>
          <p className="text-[11px] text-muted-foreground">{next ? fmtDate(next.dueDate) : t("Nothing scheduled")}</p>
        </div>
        <div className={`rounded-xl border px-4 py-3 shadow-sm ${dueSoon > 0 ? "bg-amber-500/10 border-amber-500/30" : "bg-card border-border"}`}>
          <p className="text-xs text-muted-foreground">{t("Due within 7 days")}</p>
          <p className={`mt-1 text-xl font-bold tabular-nums ${dueSoon > 0 ? "text-amber-700 dark:text-amber-300" : "text-foreground"}`}>{dueSoon}</p>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
            {t("Chronological compliance list")}
            <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">{visible.length}</span>
          </p>
        </div>
        {visible.length === 0 ? (
          <div className="p-10 text-center">
            <CalendarDays className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{t("No statutory due dates in the next 90 days.")}</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {visible.map((item, idx) => {
              const meta = categoryMeta(item.category);
              const Icon = meta.icon;
              const daysLeft = daysUntil(item.dueDate);
              return (
                <li
                  key={`${item.label}-${item.dueDate}`}
                  className={`flex items-center justify-between gap-3 px-4 py-3 ${idx % 2 === 1 ? "bg-muted/50/50" : ""} hover:bg-muted`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted shrink-0">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{t(meta.label)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline" className="bg-muted/50 text-foreground border border-border">{fmtDate(item.dueDate)}</Badge>
                    <UrgencyBadge daysLeft={daysLeft} t={t} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="text-xs text-muted-foreground/70">
        {isGst
          ? t("Monthly returns (11th and 20th), TDS deposits (7th), PF & ESI (15th) and quarterly advance-tax instalments are listed automatically for the next 90 days.")
          : t("TDS deposits (7th), quarterly advance-tax instalments (15 Jun / 15 Sep / 15 Dec / 15 Mar) and income-tax return due dates are listed automatically for the next 90 days.")}
      </p>
    </div>
  );
}
