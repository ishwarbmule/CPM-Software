"use client";

import type { ReactNode } from "react";
import type { Session } from "@/lib/client";

/**
 * Uniform props contract for EVERY leaf admin section.
 * - session: signed-in user + firm
 * - projectId: guaranteed non-null for sections flagged needsProject (guard lives in page.tsx)
 * - taxType: drives GST vs Non-GST vocabulary (GST words must NEVER appear for NON_GST firms)
 */
export type SectionProps = {
  session: Session;
  projectId: string;
  taxType: "GST" | "NON_GST";
  /** True when the open project is a one-way mirror from the GST firm (read-only copy, no money/GST). */
  isMirror?: boolean;
};

export const isAuditorOf = (session: Session) => session.user?.role === "AUDITOR";
export const isManagerOf = (session: Session) => session.user?.role === "MANAGER";
export const canDecide = (session: Session) =>
  ["CEO", "FINANCE"].includes(session.user?.role ?? "");

/**
 * Workbench layout used by every data-entry section:
 * left column = new entry form(s), right column = that section's history only.
 * No other section's buttons or UI may appear here.
 */
export function Workbench({
  form,
  history,
  formTitle = "New entry",
  historyTitle = "History",
  historyCount,
  historyActions,
}: {
  form: ReactNode;
  history: ReactNode;
  formTitle?: string;
  historyTitle?: string;
  historyCount?: number;
  historyActions?: ReactNode;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)] items-start">
      {/* Left: inputs for THIS section only */}
      <div className="space-y-4 lg:sticky lg:top-20">
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
            <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
              {formTitle}
            </p>
          </div>
          <div className="p-4">{form}</div>
        </div>
      </div>

      {/* Right: history of THIS section only */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden min-w-0">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {historyTitle}
            {typeof historyCount === "number" && (
              <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">
                {historyCount}
              </span>
            )}
          </p>
          {historyActions}
        </div>
        <div className="max-h-[calc(100dvh-210px)] overflow-y-auto scroll-slim">{history}</div>
      </div>
    </div>
  );
}

/** Small labelled input row used inside workbench forms. */
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground/70">{hint}</p>}
    </div>
  );
}
