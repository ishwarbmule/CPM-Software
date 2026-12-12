"use client";

import { Suspense } from "react";
import { BrandMark } from "@/components/app/brand";
import { AppWorkspace } from "@/components/app/workspace";

/**
 * /app - the demo edition workspace (db/demo.db, seeded showcase data).
 * The one-time and subscription editions mount the same shared workspace at
 * /real/one-time/app and /real/saas/app with their own login paths.
 */
export default function AppPage() {
  // useSearchParams needs a Suspense boundary for static prerendering.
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
      <AppWorkspace loginPath="/login" appPath="/app" />
    </Suspense>
  );
}
