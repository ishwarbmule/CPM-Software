"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiCallError, setStoredToken } from "@/lib/client";
import { BrandMark } from "@/components/app/brand";

const LICENSE_URL = "/api/real/one-time/license";
const LOGIN_URL = "/api/real/one-time/auth/login";
const ACTIVATE_PATH = "/real/one-time/activate";

type LicenseInfo = {
  activated: boolean;
  company: string | null;
  activatedAt: string | null;
};

type OneTimeLoginResponse = {
  user: { id: string; name: string; role: string; username: string };
  firm: { id: string; name: string; taxType: string };
  edition: string;
  token: string;
};

type Phase = "loading" | "inactive" | "ready";

/**
 * One-time license edition sign-in screen. Gates on license activation
 * status: unactivated copies are pointed at the activation screen instead
 * of showing the username/password form.
 */
export default function OneTimeLogin() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("loading");
  const [company, setCompany] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsActivation, setNeedsActivation] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<LicenseInfo>(LICENSE_URL)
      .then((info) => {
        if (cancelled) return;
        setCompany(info.company);
        setPhase(info.activated ? "ready" : "inactive");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof ApiCallError ? err.message : "Could not reach the license service.");
        setPhase("inactive");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setNeedsActivation(false);
    try {
      const res = await api<OneTimeLoginResponse>(LOGIN_URL, {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      if (res.token) setStoredToken(res.token);
      router.replace("/real/one-time/app");
    } catch (err: unknown) {
      setPending(false);
      if (err instanceof ApiCallError) {
        setError(err.message);
        setNeedsActivation(err.code === "LICENSE_NOT_ACTIVATED");
      } else {
        setError("Sign in failed. Try again.");
      }
    }
  }

  if (phase === "loading") {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-muted px-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Checking license status...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-muted px-4 py-10">
      <div className="flex w-full max-w-md flex-col gap-4">
        <Card>
          <CardContent className="flex flex-col gap-5">
            <div className="flex flex-col items-center gap-2 text-center">
              <BrandMark className="h-12 w-12" />
              <h1 className="text-xl font-semibold tracking-tight text-foreground">DE-CPM</h1>
              <p className="text-sm text-muted-foreground">
                {phase === "ready" && company ? `Licensed to ${company}` : "One-Time License"}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-700 dark:text-red-300"
              >
                <p>{error}</p>
                {needsActivation && (
                  <Link
                    href={ACTIVATE_PATH}
                    className="mt-1 inline-block font-medium underline underline-offset-4"
                  >
                    Activate this copy
                  </Link>
                )}
              </div>
            )}

            {phase === "inactive" ? (
              <div className="flex flex-col gap-4 text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10">
                  <KeyRound className="size-6 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-1.5">
                  <h2 className="text-lg font-semibold text-foreground">
                    This copy is not activated
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Activate it with the license key you received from DE-CPM.
                  </p>
                </div>
                <Button asChild className="min-h-11 w-full">
                  <Link href={ACTIVATE_PATH}>Activate this copy</Link>
                </Button>
              </div>
            ) : (
              <>
                <form onSubmit={onSubmit} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="one-time-username">Username</Label>
                    <Input
                      id="one-time-username"
                      name="username"
                      autoComplete="username"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Your admin username"
                      className="h-11"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="one-time-password">Password</Label>
                    <Input
                      id="one-time-password"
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
                <p className="text-center text-sm text-muted-foreground">
                  Have a new license key?{" "}
                  <Link
                    href={ACTIVATE_PATH}
                    className="font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
                  >
                    Activate a new license
                  </Link>
                </p>
              </>
            )}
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
