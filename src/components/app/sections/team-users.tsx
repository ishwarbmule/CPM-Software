"use client";

import { UserCog } from "lucide-react";
import type { Session } from "@/lib/client";
import { useT } from "@/lib/i18n";
import { TeamManager } from "@/components/app/admin/team-manager";
import { type SectionProps } from "./workbench";

/**
 * SECTION: team accounts & access (CEO only).
 * Wraps the shared TeamManager so the same create / edit / delete / access
 * controls live here and in the separate Admin Panel (/?portal=admin).
 */
export function TeamUsersSection({ session }: SectionProps) {
  const t = useT();
  const isCeo = session.user?.role === "CEO";

  if (!isCeo) {
    return (
      <div className="bg-card rounded-xl border border-border p-10 text-center max-w-md mx-auto">
        <UserCog className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">
          {t("Team management is available to the CEO only. Ask your firm's CEO to add, edit or deactivate accounts - or open the Admin Panel at")}{" "}
          /?portal=admin.
        </p>
      </div>
    );
  }

  return <TeamManager session={session as Session} />;
}
