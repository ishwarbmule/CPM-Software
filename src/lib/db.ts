import { PrismaClient } from "@prisma/client";
import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { editionDbUrl, EDITIONS, type Edition } from "./editions";

/**
 * Edition-aware database layer
 * ============================
 * One Neon Postgres database, three isolated schemas:
 *   DATABASE_URL                  (demo, seeded showcase data)
 *   DATABASE_URL&schema=one_time  (one-time license edition, clean)
 *   DATABASE_URL&schema=saas      (subscription cloud edition, clean tenants)
 *
 * `db` is a proxy: on every property access it resolves the PrismaClient that
 * belongs to the CURRENT request's edition. The edition is established by
 * `enterEdition()` - called inside getAuth()/login routes after the signed
 * session token (which carries the "ed" claim) is verified. AsyncLocalStorage
 * keeps requests isolated: two concurrent requests on different editions each
 * hit their own Postgres schema.
 *
 * Outside a request (seed scripts, CLI tools) call `getEditionClient(edition)`
 * or wrap code in `runInEdition(edition, () => { ... })`.
 */

const globalForPrisma = globalThis as unknown as {
  decpmEditionClients: Partial<Record<Edition, PrismaClient>> | undefined;
  decpmEnvChecked: boolean | undefined;
};

/**
 * Ensure the DATABASE_URL / DIRECT_DATABASE_URL env vars actually point at
 * Neon Postgres. Some sandboxes inject a stale process-level DATABASE_URL
 * (e.g. `file:...`) that would override .env; in that case the project .env
 * wins. On Vercel the platform env vars are already correct and no .env file
 * exists, so this is a no-op there.
 */
function ensurePostgresEnv(): void {
  if (globalForPrisma.decpmEnvChecked) return;
  globalForPrisma.decpmEnvChecked = true;

  const isPostgres = (v?: string) => !!v && /^postgres(ql)?:\/\//.test(v);
  const needsFix = !isPostgres(process.env.DATABASE_URL) || !isPostgres(process.env.DIRECT_DATABASE_URL);
  if (!needsFix) return;

  try {
    for (const line of readFileSync(join(process.cwd(), ".env"), "utf8").split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)="(.*)"$/);
      if (m && (m[1] === "DATABASE_URL" || m[1] === "DIRECT_DATABASE_URL")) {
        if (isPostgres(m[2])) process.env[m[1]] = m[2];
      }
    }
  } catch {
    // No .env file (production platform) - keep whatever env vars exist.
  }
}

function buildClient(edition: Edition): PrismaClient {
  ensurePostgresEnv();
  return new PrismaClient({
    datasourceUrl: editionDbUrl(edition),
    log: ["error"],
  });
}

function clientFor(edition: Edition): PrismaClient {
  const cache = (globalForPrisma.decpmEditionClients ??= {});
  let client = cache[edition];
  if (!client) {
    client = buildClient(edition);
    cache[edition] = client;
  }
  return client;
}

const als = new AsyncLocalStorage<Edition>();

/**
 * Switch the current async context to an edition. MUST be called after the
 * session token is verified and BEFORE the first db access in the request.
 */
export function enterEdition(edition: Edition): void {
  als.enterWith(edition);
}

/** The edition active in the current async context (demo as fallback). */
export function currentEdition(): Edition {
  return als.getStore() ?? "demo";
}

/** Explicit client for scripts/seeds - bypasses the request context entirely. */
export function getEditionClient(edition: Edition): PrismaClient {
  return clientFor(edition);
}

/** Run a block of code against a specific edition's database. */
export function runInEdition<T>(edition: Edition, fn: () => T): T {
  return als.run(edition, fn);
}

/**
 * The shared Prisma entry point. Same call sites as before (`db.user.findMany`),
 * but every access resolves against the caller's edition database.
 */
export const db = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = clientFor(currentEdition());
    // Plain property access (no receiver forwarding) so Prisma's internal
    // getters always run with the real client as `this`.
    const value = (client as unknown as Record<string | symbol, unknown>)[prop];
    return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(client) : value;
  },
});

/** Editions whose database schema must exist before the app queries them. */
export const ALL_EDITIONS: Edition[] = EDITIONS;
