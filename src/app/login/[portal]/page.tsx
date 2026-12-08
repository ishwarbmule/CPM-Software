"use client";

import { useEffect, useState } from "react";
import { BrandMark } from "@/components/app/brand";
import { useRouter } from "next/navigation";
import { api, type Session } from "@/lib/client";
import { LoginView, resolvePortal } from "@/components/app/login-view";

/**
 * /login/[portal] - a separate sign-in URL for every team:
 *   /login/admin  /login/analyst  /login/vendor
 *   /login/site-engineer  /login/manager  /login/supervisor
 *   /login/operator  /login/finance  /login/auditor
 * Unknown portals fall back to the sign-in hub at /login.
 */
export default function FocusedLoginPage({ params }: { params: Promise<{ portal: string }> }) {
  const router = useRouter();
  const [portalKey, setPortalKey] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    params.then(({ portal }) => {
      const def = resolvePortal(portal);
      setPortalKey(def ? def.key : null);
    });
  }, [params]);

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

  if (portalKey === undefined) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-muted">
        <div className="animate-pulse flex flex-col items-center gap-3">
          <BrandMark className="h-12 w-12" />
        </div>
      </div>
    );
  }

  if (portalKey === null) {
    // Unknown portal slug - back to the hub.
    router.replace("/login");
    return null;
  }

  return (
    <LoginView
      portal={portalKey}
      onSignedIn={() => router.replace(portalKey === "admin" ? "/app?portal=admin" : "/app")}
    />
  );
}
