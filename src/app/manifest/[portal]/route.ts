import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-static";

/**
 * Per-team web app manifest - every portal installs as its own app with its
 * own name on the phone's home screen (Vendor, Manager, Engineer, Operator...).
 * Injected per page via <link rel="manifest" href="/manifest/{portal}">.
 */

type AppDef = { name: string; short: string; start: string };

const APPS: Record<string, AppDef> = {
  admin: { name: "DE-CPM Admin Panel", short: "DE-CPM Admin", start: "/login/admin" },
  analyst: { name: "DE-CPM Analyst", short: "DE-CPM Analyst", start: "/login/analyst" },
  vendor: { name: "DE-CPM Vendor App", short: "DE-CPM Vendor", start: "/login/vendor" },
  "site-engineer": { name: "DE-CPM Engineer App", short: "DE-CPM Engineer", start: "/login/site-engineer" },
  manager: { name: "DE-CPM Manager App", short: "DE-CPM Manager", start: "/login/manager" },
  supervisor: { name: "DE-CPM Supervisor App", short: "DE-CPM Supervisor", start: "/login/supervisor" },
  operator: { name: "DE-CPM Operator App", short: "DE-CPM Operator", start: "/login/operator" },
  finance: { name: "DE-CPM Finance App", short: "DE-CPM Finance", start: "/login/finance" },
  auditor: { name: "DE-CPM Auditor App", short: "DE-CPM Auditor", start: "/login/auditor" },
  app: { name: "DE-CPM", short: "DE-CPM", start: "/app" },
};

export async function GET(_req: NextRequest, { params }: { params: Promise<{ portal: string }> }) {
  const { portal } = await params;
  const app = APPS[portal] ?? APPS.app;

  const manifest = {
    name: app.name,
    short_name: app.short,
    description: "DE-CPM Construction Project Management - one system for the site, the ledger and the file.",
    start_url: app.start,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#172554",
    theme_color: "#1E40AF",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
