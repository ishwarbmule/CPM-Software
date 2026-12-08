"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Smartphone, Share, Plus, MoreVertical, Chrome } from "lucide-react";
import { useT } from "@/lib/i18n";

/**
 * Per-portal PWA plumbing: every DE-CPM team app (vendor, manager, engineer,
 * operator, admin...) installs to the phone's home screen as its own app with
 * its own name, icon and bottom-tab navigation - no app store needed.
 */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let capturedPrompt: InstallEvent | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    capturedPrompt = e as InstallEvent;
    notifyListeners();
  });
  window.addEventListener("appinstalled", () => {
    capturedPrompt = null;
    notifyListeners();
  });
}

/** Registers the service worker once (makes every portal installable). */
export function PwaRegister() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const url = "/sw.js";
    navigator.serviceWorker.getRegistrations().then((regs) => {
      if (!regs.some((r) => r.active?.scriptURL.endsWith(url))) {
        navigator.serviceWorker.register(url).catch(() => {
          /* installability is progressive - ignore failures */
        });
      }
    });
  }, []);
  return null;
}

/** Injects this portal's manifest + theme color so the browser offers the right app identity. */
export function PortalManifest({ portal }: { portal: string }) {
  useEffect(() => {
    const doc = document;
    doc.querySelectorAll('link[rel="manifest"]').forEach((el) => el.remove());
    const link = doc.createElement("link");
    link.rel = "manifest";
    link.href = `/manifest/${portal}`;
    doc.head.appendChild(link);

    let meta = doc.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = doc.createElement("meta");
      meta.setAttribute("name", "theme-color");
      doc.head.appendChild(meta);
    }
    meta.setAttribute("content", "#1E40AF");
  }, [portal]);
  return null;
}

/** Install button state shared across login pages (no setState-in-effect). */
const subscribeInstall = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

export function useAppInstall() {
  const canInstall = useSyncExternalStore(
    subscribeInstall,
    () => !!capturedPrompt,
    () => false
  );
  const install = useCallback(async (): Promise<"installed" | "dismissed" | "unavailable"> => {
    if (!capturedPrompt) return "unavailable";
    await capturedPrompt.prompt();
    const choice = await capturedPrompt.userChoice;
    if (choice.outcome === "accepted") {
      capturedPrompt = null;
      notifyListeners();
      return "installed";
    }
    return "dismissed";
  }, []);
  return { canInstall, install };
}

const neverChange = () => () => {};

function getPlatform(): "ios" | "android" | "other" {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document)) return "ios";
  if (/android/i.test(ua)) return "android";
  return "other";
}

/**
 * "Get the app" card shown on every team's sign-in page: one tap install on
 * Android (Chrome adds the real app to the home screen), clear steps on iOS.
 */
export function InstallAppCard({ portalTitle, compact }: { portalTitle: string; compact?: boolean }) {
  const t = useT();
  const { canInstall, install } = useAppInstall();
  const [done, setDone] = useState(false);
  const platform = useSyncExternalStore(neverChange, getPlatform, () => "other" as const);
  const ios = platform === "ios";
  const android = platform === "android";

  async function onInstall() {
    const res = await install();
    if (res === "installed") setDone(true);
  }

  return (
    <div className="rounded-xl border border-border bg-muted/40 px-4 py-3.5" data-portal={portalTitle}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-800/10 text-blue-800 dark:bg-white/10 dark:text-blue-300">
          <Smartphone className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground leading-tight">
            {t("Install the app on your phone")}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {t("Own app icon, full-screen, bottom tabs - works like a store app. No app store needed.")}
          </p>
        </div>
      </div>

      {done ? (
        <p className="mt-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {t("App installed. Find DE-CPM on your home screen.")}
        </p>
      ) : canInstall ? (
        <Button size="sm" className="mt-2.5 w-full gap-1.5 bg-blue-800 hover:bg-blue-900" onClick={onInstall}>
          <Smartphone className="h-3.5 w-3.5" /> {t("Install")} {portalTitle}
        </Button>
      ) : (
        <ol className="mt-2.5 space-y-1 text-[11px] text-muted-foreground leading-relaxed" aria-label="Install steps">
          {ios ? (
            <>
              <li className="flex items-center gap-1.5"><Share className="h-3 w-3 shrink-0" /> {t("Open this page in Safari")} &rarr; {t("tap Share")}</li>
              <li className="flex items-center gap-1.5"><Plus className="h-3 w-3 shrink-0" /> {t("Add to Home Screen")} &rarr; {t("Add")}</li>
            </>
          ) : (
            <>
              <li className="flex items-center gap-1.5"><Chrome className="h-3 w-3 shrink-0" /> {t("Open this page in Chrome on your phone")}</li>
              <li className="flex items-center gap-1.5"><MoreVertical className="h-3 w-3 shrink-0" /> {t("Menu (three dots)")} &rarr; {android ? t("Install app / Add to Home screen") : t("Cast, save and share")} &rarr; {t("Install app")}</li>
            </>
          )}
        </ol>
      )}
      {!compact && (
        <p className="mt-2 text-[10px] text-muted-foreground/70 leading-relaxed">
          {t("Every DE-CPM team installs its own app from its own sign-in page: vendor, manager, site engineer, supervisor, operator, finance, auditor, analyst and the CEO admin panel.")}
        </p>
      )}
    </div>
  );
}
