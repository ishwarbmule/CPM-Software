/**
 * One-time Neon setup: create the dedicated Postgres schemas used by the
 * commercial editions.
 *
 *   public    -> Live Demo edition (default schema of DATABASE_URL)
 *   one_time  -> One-Time License edition
 *   saas      -> Subscription Cloud edition
 *
 * Run:  bun run scripts/create-schemas.ts
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";

// Plain `bun run` does not reliably auto-load .env; load it explicitly.
for (const line of readFileSync(new URL("../.env", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)="(.*)"$/);
  if (m) process.env[m[1]] = m[2];
}

const direct = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
if (!direct?.startsWith("postgresql")) {
  throw new Error("DIRECT_DATABASE_URL / DATABASE_URL must point to Neon Postgres (postgresql://...). Check .env");
}

const prisma = new PrismaClient({ datasourceUrl: direct });

async function main() {
  // public exists by default on Neon; created defensively for empty projects.
  await prisma.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS public`);
  await prisma.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS one_time`);
  await prisma.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS saas`);
  console.log("Neon schemas ready: public (demo), one_time, saas");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
