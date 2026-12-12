/**
 * DE-CPM Cloud (subscription edition) - database reset + super admin seed
 * ======================================================================
 * Rebuilds db/saas.db EMPTY and creates only the super admin operator.
 * No tenant firms: every tenant is provisioned from the super admin panel at
 * /real/saas/super (create tenant -> firm + CEO + subscription in one action).
 *
 * Run:  bun run seed:saas
 *
 * Super admin credentials (change immediately after first sign-in):
 *   username: superadmin
 *   password: DeCPM-Super-2026
 *   (override with SAAS_SUPER_USERNAME / SAAS_SUPER_PASSWORD env vars)
 */
import { execSync } from "child_process";
import { existsSync, rmSync } from "fs";
import { hashPassword } from "../../src/lib/password";

const dbPath = `${process.cwd()}/db/saas.db`;

// 1. Remove the old file so the schema push starts from zero.
if (existsSync(dbPath)) rmSync(dbPath);

// 2. Push the current Prisma schema into the fresh SQLite file.
execSync(`bunx prisma db push --accept-data-loss --skip-generate`, {
  env: { ...process.env, DATABASE_URL: `file:${dbPath}` },
  stdio: "inherit",
});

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
  console.log("db/saas.db is ready: schema in place, super admin created, zero tenants.");
  console.log(`  Super admin : ${username}  (change this password after first sign-in)`);
  console.log(`  Tenants     : ${tenants}`);
  console.log("Next: open /real/saas/super and provision tenant firms there.");
  await client.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
