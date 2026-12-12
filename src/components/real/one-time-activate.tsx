"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiCallError } from "@/lib/client";
import { BrandMark } from "@/components/app/brand";

const LICENSE_URL = "/api/real/one-time/license";
const LOGIN_PATH = "/real/one-time/login";

type LicenseInfo = {
  activated: boolean;
  company: string | null;
  activatedAt: string | null;
};

type ActivationResponse = {
  ok: boolean;
  company: string;
  username: string;
  activatedAt: string;
};

type Phase = "loading" | "available" | "activated" | "done";

type DoneInfo = { company: string; username: string };

/**
 * One-time license edition activation screen. Redeems the
 * DECPM-XXXX-XXXX-XXXX key, provisions the buyer's firm and its admin
 * account in one call, then points them at the sign-in screen.
 */
export default function OneTimeActivate() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [licensedTo, setLicensedTo] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [licenseKey, setLicenseKey] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<DoneInfo | null>(null);

  const checkLicense = useCallback(async () => {
    setLoadError(null);
    try {
      const info = await api<LicenseInfo>(LICENSE_URL);
      setLicensedTo(info.company);
      setPhase(info.activated ? "activated" : "available");
    } catch (err: unknown) {
      setLoadError(err instanceof ApiCallError ? err.message : "Could not reach the license service.");
    }
  }, []);

  useEffect(() => {
    void checkLicense();
  }, [checkLicense]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await api<ActivationResponse>(LICENSE_URL, {
        method: "POST",
        body: JSON.stringify({
          licenseKey: licenseKey.trim(),
          companyName: companyName.trim(),
          adminName: adminName.trim(),
          adminUsername: adminUsername.trim(),
          adminPassword,
        }),
      });
      setDone({ company: res.company, username: res.username });
      setPhase("done");
    } catch (err: unknown) {
      setError(err instanceof ApiCallError ? err.message : "Activation failed. Try again.");
    } finally {
      setPending(false);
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
              <p className="text-sm text-muted-foreground">One-Time License Activation</p>
            </div>

            {phase === "activated" ? (
              <div className="flex flex-col gap-4 text-center">
                <h2 className="text-lg font-semibold text-foreground">
                  This copy is already activated
                </h2>
                <p className="text-sm text-muted-foreground">
                  {licensedTo
                    ? `Licensed to ${licensedTo}.`
                    : "Sign in to continue using this copy."}
                </p>
                <Button asChild className="min-h-11 w-full">
                  <Link href={LOGIN_PATH}>Go to sign in</Link>
                </Button>
              </div>
            ) : phase === "done" && done ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <span className="flex size-12 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10">
                  <CheckCircle2
                    className="size-6 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                </span>
                <h2 className="text-lg font-semibold text-foreground">License activated</h2>
                <p className="text-sm text-muted-foreground">
                  {done.company} is ready to use. Admin username{" "}
                  <span className="font-medium text-foreground">{done.username}</span>.
                </p>
                <Button asChild className="min-h-11 w-full">
                  <Link href={LOGIN_PATH}>Sign in now</Link>
                </Button>
              </div>
            ) : (
              <>
                {loadError && (
                  <div
                    role="alert"
                    className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-700 dark:text-red-300"
                  >
                    <p>{loadError}</p>
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-2 min-h-11"
                      onClick={() => void checkLicense()}
                    >
                      Retry
                    </Button>
                  </div>
                )}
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
                    <Label htmlFor="activate-key">License key</Label>
                    <Input
                      id="activate-key"
                      name="licenseKey"
                      required
                      value={licenseKey}
                      onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
                      placeholder="DECPM-XXXX-XXXX-XXXX"
                      maxLength={20}
                      autoComplete="off"
                      spellCheck={false}
                      autoCapitalize="characters"
                      className="h-11 font-mono"
                    />
                    <p className="text-xs text-muted-foreground">
                      The key looks like DECPM-9F3A-12BC-88DE and comes with your purchase.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="activate-company">Company name</Label>
                    <Input
                      id="activate-company"
                      name="companyName"
                      required
                      minLength={2}
                      maxLength={80}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Meridian Infra Projects"
                      className="h-11"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="activate-admin-name">Admin name</Label>
                    <Input
                      id="activate-admin-name"
                      name="adminName"
                      required
                      minLength={2}
                      maxLength={60}
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="Full name of the firm admin"
                      className="h-11"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="activate-admin-username">Admin username</Label>
                    <Input
                      id="activate-admin-username"
                      name="adminUsername"
                      required
                      minLength={3}
                      maxLength={30}
                      autoComplete="username"
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      placeholder="Letters, numbers, dot, dash, underscore"
                      className="h-11"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="activate-admin-password">Admin password</Label>
                    <Input
                      id="activate-admin-password"
                      name="adminPassword"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={72}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      className="h-11"
                    />
                    <p className="text-xs text-muted-foreground">Minimum 8 characters.</p>
                  </div>
                  <Button type="submit" disabled={pending} className="min-h-11 w-full">
                    {pending ? (
                      <>
                        <Loader2 className="animate-spin" aria-hidden="true" />
                        Activating...
                      </>
                    ) : (
                      "Activate license"
                    )}
                  </Button>
                </form>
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
