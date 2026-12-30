/**
 * DE-CPM one-time license edition - database reset (MVP)
 * ======================================================
 * Rebuilds the dedicated "one_time" schema on Neon Postgres EMPTY: tables
 * only, no firms, no users, no licenses. The buyer activates their license
 * key at /real/one-time/activate, which provisions their firm + first CEO
 * account.
 *
 * Run:  bun run seed:one-time
 * Sell: create a license key for the customer with  bun run license:new "Company Name"
 */
import { execSync } from "child_process";
import { readFileSync } from "fs";

// Plain `bun run` does not reliably auto-load .env; load it explicitly.
for (const line of readFileSync(new URL("../../.env", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)="(.*)"$/);
  if (m) process.env[m[1]] = m[2];
}

const direct = process.env.DIRECT_DATABASE_URL;
if (!direct?.startsWith("postgresql")) {
  throw new Error("DIRECT_DATABASE_URL must point to Neon Postgres (postgresql://...). Check .env");
}

// Dedicated schema for the one-time edition (direct, non-pooled connection).
const schemaUrl = `${direct}${direct.includes("?") ? "&" : "?"}schema=one_time`;

// 1. Ensure the schema exists, then push the current Prisma schema into it
//    (drops + recreates every table, so the edition always starts from zero).
execSync(`bunx prisma db push --accept-data-loss --skip-generate`, {
  env: { ...process.env, DATABASE_URL: schemaUrl, DIRECT_DATABASE_URL: schemaUrl },
  stdio: "inherit",
});

console.log("");
console.log('Neon schema "one_time" is ready: tables in place, zero data.');
console.log('Next: issue the buyer\'s key ->  bun run license:new "<Company Name>"');
