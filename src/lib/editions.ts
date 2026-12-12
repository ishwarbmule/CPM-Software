/**
 * DE-CPM commercial editions
 * ==========================
 * One codebase, three saleable editions. Every edition has:
 *   - its own SQLite database file (clean, no cross-edition data mixing)
 *   - its own session cookie name (parallel sign-ins never collide)
 *   - its own login URL
 *
 *   demo      -> /login                    db/demo.db      seeded showcase data
 *   one-time  -> /real/one-time/login      db/one-time.db  clean; buyer activates a
 *                                             license key and sets up their own firm
 *   saas      -> /real/saas/login          db/saas.db      clean tenants, provisioned
 *                                             by the super admin at /real/saas/super
 *
 * Server code resolves the edition from the signed session token ("ed" claim);
 * db requests are routed to the right SQLite file via AsyncLocalStorage (lib/db.ts).
 */

export type Edition = "demo" | "one-time" | "saas";

export const EDITIONS: Edition[] = ["demo", "one-time", "saas"];

export function isEdition(value: unknown): value is Edition {
  return value === "demo" || value === "one-time" || value === "saas";
}

/** Session cookie per edition (demo keeps the legacy name so old sessions stay valid). */
export const EDITION_COOKIE: Record<Edition, string> = {
  demo: "decpm_session",
  "one-time": "decpm_ot_session",
  saas: "decpm_saas_session",
};

/** Super admin (DE-CPM Cloud operator) cookie - independent of firm sessions. */
export const SAAS_SUPER_COOKIE = "decpm_saas_super_session";

/** Sign-in URL per edition. */
export const EDITION_LOGIN_PATH: Record<Edition, string> = {
  demo: "/login",
  "one-time": "/real/one-time/login",
  saas: "/real/saas/login",
};

/** Workspace URL per edition. */
export const EDITION_APP_PATH: Record<Edition, string> = {
  demo: "/app",
  "one-time": "/real/one-time/app",
  saas: "/real/saas/app",
};

/** Absolute path of the SQLite file backing an edition. */
export function editionDbUrl(edition: Edition): string {
  return `file:${process.cwd()}/db/${edition === "demo" ? "demo" : edition}.db`;
}

/** Map a URL path prefix to the edition it belongs to (client + server safe). */
export function editionFromPath(pathname: string): Edition {
  if (pathname.startsWith("/real/one-time")) return "one-time";
  if (pathname.startsWith("/real/saas")) return "saas";
  return "demo";
}

export const EDITION_LABEL: Record<Edition, string> = {
  demo: "Live Demo",
  "one-time": "One-Time License",
  saas: "Subscription Cloud",
};
