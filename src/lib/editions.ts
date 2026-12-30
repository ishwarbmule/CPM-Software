/**
 * DE-CPM commercial editions
 * ==========================
 * One codebase, three saleable editions, ONE Neon Postgres database. Every
 * edition is isolated in its own Postgres schema (clean, no cross-edition data
 * mixing) and has its own session cookie name and login URL:
 *
 *   demo      -> /login                 DATABASE_URL as-is      seeded showcase data
 *   one-time  -> /real/one-time/login   DATABASE_URL&schema=one_time  clean; buyer
 *                                          activates a license key and sets up their firm
 *   saas      -> /real/saas/login       DATABASE_URL&schema=saas      clean tenants,
 *                                          provisioned by the super admin at /real/saas/super
 *
 * Server code resolves the edition from the signed session token ("ed" claim);
 * db requests are routed to the right Postgres schema via AsyncLocalStorage
 * (lib/db.ts).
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

/**
 * Connection string backing an edition on Neon Postgres.
 *
 * The demo edition uses DATABASE_URL as-is (default "public" schema) so the
 * standard `prisma db push` + `bun run db:seed` flow targets it directly.
 * The one-time and subscription editions get dedicated schemas appended to the
 * same connection string - same database, fully isolated tables.
 */
export function editionDbUrl(edition: Edition): string {
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error("DATABASE_URL is not set - check .env / Vercel env vars");
  if (edition === "demo") return base;
  const schema = edition === "one-time" ? "one_time" : "saas";
  return `${base}${base.includes("?") ? "&" : "?"}schema=${schema}`;
}

/** Direct (non-pooled) connection string for `prisma db push` against an edition schema. */
export function editionDirectUrl(edition: Edition): string {
  const base = process.env.DIRECT_DATABASE_URL;
  if (!base) throw new Error("DIRECT_DATABASE_URL is not set - check .env / Vercel env vars");
  if (edition === "demo") return base;
  const schema = edition === "one-time" ? "one_time" : "saas";
  return `${base}${base.includes("?") ? "&" : "?"}schema=${schema}`;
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
