/**
 * DE-CPM Cloud (subscription edition) - database reset + super admin seed
 * ======================================================================
 * Rebuilds the dedicated "saas" schema on Neon Postgres EMPTY and creates
 * only the super admin operator. No tenant firms: every tenant is
 * provisioned from the super admin panel at /real/saas/super
 * (create tenant -> firm + CEO + subscription in one action).
 *
 * Run:  bun run seed:saas
 *
 * Super admin credentials (change immediately after first sign-in):
 *   username: superadmin
 *   password: DeCPM-Super-2026
 *   (override with SAAS_SUPER_USERNAME / SAAS_SUPER_PASSWORD env vars)
 */
import { execSync } from "child_process";
import { readFileSync } from "fs";
import { hashPassword } from "../../src/lib/password";

// Plain `bun run` does not reliably auto-load .env; load it explicitly.
for (const line of readFileSync(new URL("../../.env", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)="(.*)"$/);
  if (m) process.env[m[1]] = m[2];
}

const direct = process.env.DIRECT_DATABASE_URL;
if (!direct?.startsWith("postgresql")) {
  throw new Error("DIRECT_DATABASE_URL must point to Neon Postgres (postgresql://...). Check .env");
}

// Dedicated schema for the subscription edition (direct, non-pooled connection).
const schemaUrl = `${direct}${direct.includes("?") ? "&" : "?"}schema=saas`;

// 1. Ensure the schema exists, then push the current Prisma schema into it
//    (drops + recreates every table, so the edition always starts from zero).
execSync(`bunx prisma db push --accept-data-loss --skip-generate`, {
  env: { ...process.env, DATABASE_URL: schemaUrl, DIRECT_DATABASE_URL: schemaUrl },
  stdio: "inherit",
});

// 2. Create the super admin operator inside the saas schema.
async function main() {
  const { getEditionClient } = await import("../../src/lib/db");
  const client = getEditionClient("saas");

  const username = process.env.SAAS_SUPER_USERNAME || "superadmin";
  const password = process.env.SAAS_SUPER_PASSWORD || "DeCPM-Super-2026";

  const existing = await client.saasOperator.findUnique({ where: { username } });
  if (!existing) {
    await client.saasOperator.create({
      data: {
        username,
        passwordHash: hashPassword(password),
        name: "DE-CPM Cloud Operator",
      },
    });
  }

  const tenants = await client.firm.count();
  console.log("");
  console.log('Neon schema "saas" is ready: tables in place, super admin created, zero tenants.');
  console.log(`  Super admin : ${username}  (change this password after first sign-in)`);
  console.log(`  Tenants     : ${tenants}`);
  console.log("Next: open /real/saas/super and provision tenant firms there.");
  await client.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
