/**
 * DE-CPM one-time license edition - database reset (MVP)
 * ======================================================
 * Rebuilds db/one-time.db EMPTY: schema only, no firms, no users, no licenses.
 * The buyer activates their license key at /real/one-time/activate, which
 * provisions their firm + first CEO account.
 *
 * Run:  bun run seed:one-time
 * Sell: create a license key for the customer with  bun run license:new "Company Name"
 */
import { execSync } from "child_process";
import { existsSync, rmSync } from "fs";

const dbPath = `${process.cwd()}/db/one-time.db`;

// 1. Remove the old file so the schema push starts from zero.
if (existsSync(dbPath)) rmSync(dbPath);

// 2. Push the current Prisma schema into the fresh SQLite file.
execSync(`bunx prisma db push --accept-data-loss --skip-generate`, {
  env: { ...process.env, DATABASE_URL: `file:${dbPath}` },
  stdio: "inherit",
});

console.log("");
console.log("db/one-time.db is ready: schema in place, zero data.");
console.log("Next: issue the buyer's key ->  bun run license:new \"<Company Name>\"");
