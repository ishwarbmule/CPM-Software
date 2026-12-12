import { PrismaClient } from "@prisma/client";
import { AsyncLocalStorage } from "node:async_hooks";
import { editionDbUrl, EDITIONS, type Edition } from "./editions";

/**
 * Edition-aware database layer
 * ============================
 * Three SQLite files, one Prisma schema:
 *   db/demo.db     (live demo, seeded showcase data)
 *   db/one-time.db (one-time license edition, clean)
 *   db/saas.db     (subscription cloud edition, clean tenants)
 *
 * `db` is a proxy: on every property access it resolves the PrismaClient that
 * belongs to the CURRENT request's edition. The edition is established by
 * `enterEdition()` - called inside getAuth()/login routes after the signed
 * session token (which carries the "ed" claim) is verified. AsyncLocalStorage
 * keeps requests isolated: two concurrent requests on different editions each
 * hit their own database file.
 *
 * Outside a request (seed scripts, CLI tools) call `getEditionClient(edition)`
 * or wrap code in `runInEdition(edition, () => { ... })`.
 */

const globalForPrisma = globalThis as unknown as {
  decpmEditionClients: Partial<Record<Edition, PrismaClient>> | undefined;
};

function buildClient(edition: Edition): PrismaClient {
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

/** Editions whose database file must exist before the app queries them. */
export const ALL_EDITIONS: Edition[] = EDITIONS;
