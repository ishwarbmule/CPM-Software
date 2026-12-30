"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiCallError, setStoredToken } from "@/lib/client";
import { BrandMark } from "@/components/app/brand";

const LOGIN_URL = "/api/real/saas/auth/login";
const APP_PATH = "/real/saas/app";

type SaasLoginResponse = {
  user: { id: string; name: string; role: string; username: string };
  firm: { id: string; name: string; taxType: string };
  edition: string;
  subscription: { plan: string; status: string; expiresAt: string | null };
  token: string;
};

/** Subscription-related codes get fixed, actionable copy. */
function friendlyError(code: string, message: string): string {
  switch (code) {
    case "SUBSCRIPTION_EXPIRED":
      return "Your subscription has expired. Renew to regain access.";
    case "SUBSCRIPTION_SUSPENDED":
      return "Your subscription is suspended. Contact DE-CPM support.";
    case "SUBSCRIPTION_REVOKED":
      return "This subscription was revoked.";
    case "NO_SUBSCRIPTION":
      return "No subscription is linked to this account.";
    default:
      return message;
  }
}

/**
 * SaaS edition sign-in screen (DE-CPM Cloud). Tenant firm users sign in
 * here; subscription failures map to friendly recovery messages.
 */
export default function SaasLogin() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await api<SaasLoginResponse>(LOGIN_URL, {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      if (res.token) setStoredToken(res.token);
      router.replace(APP_PATH);
    } catch (err: unknown) {
      setPending(false);
      if (err instanceof ApiCallError) {
        setError(friendlyError(err.code, err.message));
      } else {
        setError("Sign in failed. Try again.");
      }
    }
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-muted px-4 py-10">
      <div className="flex w-full max-w-md flex-col gap-4">
        <Card>
          <CardContent className="flex flex-col gap-5">
            <div className="flex flex-col items-center gap-2 text-center">
              <BrandMark className="h-12 w-12" />
              <h1 className="text-xl font-semibold tracking-tight text-foreground">DE-CPM</h1>
              <p className="text-sm text-muted-foreground">DE-CPM Cloud</p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-700 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="saas-username">Username</Label>
                <Input
                  id="saas-username"
                  name="username"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Your work username"
                  className="h-11"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="saas-password">Password</Label>
                <Input
                  id="saas-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11"
                />
              </div>
              <Button type="submit" disabled={pending} className="min-h-11 w-full">
                {pending ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Signing in...
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
        <footer className="text-center text-xs text-muted-foreground">
          A product of Domain Expansion.{" "}
          <a href="/" className="underline underline-offset-4 hover:text-foreground">
            Back to home
          </a>
        </footer>
      </div>
    </div>
  );
}
