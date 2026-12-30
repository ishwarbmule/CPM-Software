"use client";

import { Suspense } from "react";
import { BrandMark } from "@/components/app/brand";
import { AppWorkspace } from "@/components/app/workspace";

/**
 * /real/saas/app - the DE-CPM Cloud (subscription edition) workspace.
 * Runs against the dedicated "saas" Postgres schema: only provisioned tenant firms, gated on their
 * subscription status at every session check. Tenants are provisioned by the
 * super admin console at /real/saas/super.
 */
export default function SaasAppPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] flex items-center justify-center bg-muted">
          <div className="animate-pulse flex flex-col items-center gap-3">
            <BrandMark className="h-12 w-12" />
            <p className="text-sm text-muted-foreground">Loading DE-CPM...</p>
          </div>
        </div>
      }
    >
      <AppWorkspace loginPath="/real/saas/login" appPath="/real/saas/app" />
    </Suspense>
  );
}
