"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n";
import { MaterialLibrary } from "@/components/app/admin/material-library";
import { MachineryLibrary } from "@/components/app/admin/machinery-library";
import { MaterialSources } from "@/components/app/admin/material-sources";
import { type SectionProps } from "./workbench";

/**
 * SECTION: Requirements & Masters
 * One place for the admin's requirement setup:
 *  - Material library (name, unit, weight per unit; custom entries welcome)
 *  - Machinery library + machine fleet with operator / project allocation
 *  - Material -> vendor sourcing rules (firm-wide or per project)
 */
export function RequirementsSection({ session, projectId }: SectionProps) {
  const t = useT();
  const role = session.user?.role ?? "";
  const canEdit = role === "CEO" || role === "MANAGER";
  const canDelete = role === "CEO";

  const [tab, setTab] = useState<"materials" | "machinery" | "sources">("materials");

  const TABS = [
    ["materials", t("Material library")],
    ["machinery", t("Machinery & Fleet")],
    ["sources", t("Material → Vendor")],
  ] as const;

  return (
    <div className="space-y-4">
      <div className="flex gap-1 border-b border-border overflow-x-auto scroll-slim" role="tablist" aria-label="Requirement panels">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`whitespace-nowrap px-3.5 py-2 text-sm border-b-2 -mb-px transition-colors ${
              tab === k
                ? "border-blue-800 text-foreground font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "materials" && <MaterialLibrary canEdit={canEdit} canDelete={canDelete} />}
      {tab === "machinery" && <MachineryLibrary canEdit={canEdit} canDelete={canDelete} />}
      {tab === "sources" && <MaterialSources projectId={projectId} canEdit={canEdit} />}
    </div>
  );
}
