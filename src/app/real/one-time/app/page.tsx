"use client";

import { Suspense } from "react";
import { BrandMark } from "@/components/app/brand";
import { AppWorkspace } from "@/components/app/workspace";

/**
 * /real/one-time/app - the one-time license edition workspace.
 * Runs against the dedicated "one_time" Postgres schema: the buyer's activated copy, their own firm,
 * their own team. Session cookies/tokens are edition-scoped.
 */
export default function OneTimeAppPage() {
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
      <AppWorkspace loginPath="/real/one-time/login" appPath="/real/one-time/app" />
    </Suspense>
  );
}
