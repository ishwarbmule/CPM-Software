"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n";
import { TeamManager } from "@/components/app/admin/team-manager";
import { VendorAccounts } from "@/components/app/admin/vendor-accounts";
import { type SectionProps } from "./workbench";

/**
 * SECTION: All Accounts & Logins (CEO only)
 * Every login of the firm in one screen, project-wise:
 *  - Team & staff accounts: managers, site engineers, supervisors, machine
 *    operators, finance, auditor - create, edit, reset passwords, set access
 *    level and per-project access.
 *  - Vendor partner accounts: create vendors with their Vendor App login,
 *    reset / revoke logins, choose which projects each vendor supplies to,
 *    deactivate or delete.
 */
export function AccountsSection({ session }: SectionProps) {
  const t = useT();
  const [tab, setTab] = useState<"team" | "vendors">("team");
  const isGst = session.firm?.taxType === "GST";

  const TABS = [
    ["team", t("Team & staff logins")],
    ["vendors", t("Vendor partner logins")],
  ] as const;

  return (
    <div className="space-y-4">
      <div className="flex gap-1 border-b border-border overflow-x-auto scroll-slim" role="tablist" aria-label="Account panels">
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

      {tab === "team" && <TeamManager session={session} />}
      {tab === "vendors" && <VendorAccounts isGst={isGst} />}
    </div>
  );
}
