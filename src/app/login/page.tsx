"use client";

import { Suspense, useEffect } from "react";
import { BrandMark } from "@/components/app/brand";
import { useRouter, useSearchParams } from "next/navigation";
import { api, type Session } from "@/lib/client";
import { LoginView } from "@/components/app/login-view";

/**
 * /login - the sign-in hub. Every team and vendor signs in here or on its own
 * focused URL (/login/admin, /login/vendor, /login/site-engineer, ...).
 * After a successful team sign-in the user lands in the workspace at /app.
 */
function LoginHubInner() {
  const router = useRouter();
  const search = useSearchParams();
  const portal = search.get("portal") ?? search.get("login");

  useEffect(() => {
    // Already signed in? Go straight to the workspace.
    api<Session>("/api/auth/me")
      .then((me) => {
        if (me?.authenticated && me.user) router.replace("/app");
      })
      .catch(() => {
        /* not signed in - stay on the login screen */
      });
  }, [router]);

  return <LoginView portal={portal} onSignedIn={() => router.replace("/app")} />;
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] flex items-center justify-center bg-muted">
          <div className="animate-pulse flex flex-col items-center gap-3">
            <BrandMark className="h-12 w-12" />
          </div>
        </div>
      }
    >
      <LoginHubInner />
    </Suspense>
  );
}
