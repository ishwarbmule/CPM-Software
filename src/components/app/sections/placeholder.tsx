"use client";

import { useT } from "@/lib/i18n";

/** Fallback shown if a section id has no registered component (should never render in production). */
export function WorkbenchSectionPlaceholder({ title }: { title: string }) {
  const t = useT();
  return (
    <div className="bg-card rounded-xl border border-dashed border-border p-10 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="text-sm text-muted-foreground mt-1">{t("This section is being prepared.")}</p>
    </div>
  );
}
