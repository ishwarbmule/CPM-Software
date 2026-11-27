/**
 * Seed the ANALYST account for the Reports & Analysis portal.
 * Run: bun run scripts/seed-analyst.ts   (from /home/z/my-project)
 *
 * Creates (idempotently) one analyst login per firm:
 *   GST firm:     username "CPM Analyst"  password 1234
 *   Non-GST firm: username "CPM Analyst 2" password 0987
 * The analyst signs in at /?portal=analyst and gets a read-only monetary
 * analysis console across that firm's projects. Existing accounts are kept.
 */
import { readFileSync, existsSync } from "fs";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

if (!process.env.DATABASE_URL) {
  const envPath = new URL("../../.env", import.meta.url).pathname;
  const altPath = "/home/z/my-project/.env";
  const path = existsSync(envPath) ? envPath : altPath;
  try {
    const raw = readFileSync(path, "utf8");
    const match = raw.match(/^DATABASE_URL=(.+)$/m);
    if (match) process.env.DATABASE_URL = match[1].trim();
  } catch {
    /* fall through - Prisma will error with a clear message */
  }
}

const db = new PrismaClient();

async function main() {
  const firms = await db.firm.findMany({ orderBy: { createdAt: "asc" } });
  if (firms.length === 0) {
    console.log("No firms yet - start the app and create a firm first.");
    return;
  }

  let n = 0;
  for (const firm of firms) {
    const username = n === 0 ? "CPM Analyst" : `CPM Analyst ${n + 1}`;
    const password = firm.taxType === "GST" ? "1234" : "0987";
    const existing = await db.user.findFirst({ where: { firmId: firm.id, role: "ANALYST" } });
    if (existing) {
      console.log(`Analyst exists for ${firm.name}: ${existing.username}`);
    } else {
      await db.user.create({
        data: {
          firmId: firm.id,
          username,
          name: "CPM Analyst",
          role: "ANALYST",
          passwordHash: hashPassword(password),
        },
      });
      console.log(`Created analyst for ${firm.name}: ${username} / ${password}`);
    }
    n += 1;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
