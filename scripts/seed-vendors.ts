/**
 * Seed vendor portal accounts (Vendor Partner App logins).
 * Run: bun run scripts/seed-vendors.ts   (from /home/z/my-project)
 *
 * Ensures each firm has the demo vendors with portal credentials:
 *   GST firm:     sharma / 1234, patil / 1234, balaji / 1234
 *   Non-GST firm: patil2 / 1234, balaji2 / 1234 (sharma optional, skipped here)
 * portalUsername is globally unique, so the Non-GST firm uses suffixed usernames.
 * Existing vendors and their credentials are never clobbered.
 */
import { readFileSync, existsSync } from "fs";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

// Bun auto-loads .env, but be explicit for other runtimes.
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

type Spec = { name: string; category: string; username: string; phone: string };

const GST_SPECS: Spec[] = [
  { name: "Sharma Transport & Suppliers", category: "Material Transport", username: "sharma", phone: "+91 98200 11001" },
  { name: "Patil Cement Agency", category: "Cement & Steel", username: "patil", phone: "+91 98200 11002" },
  { name: "Balaji Steel Traders", category: "Steel & Fabrication", username: "balaji", phone: "+91 98200 11003" },
];

const NON_GST_SPECS: Spec[] = [
  { name: "Patil Cement Agency", category: "Cement & Steel", username: "patil2", phone: "+91 98210 22002" },
  { name: "Balaji Steel Traders", category: "Steel & Fabrication", username: "balaji2", phone: "+91 98210 22003" },
];

async function freeUsername(desired: string): Promise<string | null> {
  const taken = await db.vendorMaster.findUnique({ where: { portalUsername: desired } });
  return taken ? null : desired;
}

async function seedVendor(firmId: string, firmName: string, spec: Spec) {
  // Match by exact name inside this firm, then case-insensitive fallback (SQLite has no `mode`).
  const firmVendors = await db.vendorMaster.findMany({ where: { firmId } });
  let vendor =
    firmVendors.find((v) => v.name === spec.name) ??
    firmVendors.find((v) => v.name.toLowerCase() === spec.name.toLowerCase());

  if (!vendor) {
    const username = await freeUsername(spec.username);
    vendor = await db.vendorMaster.create({
      data: {
        firmId,
        name: spec.name,
        category: spec.category,
        phone: spec.phone,
        contactPerson: spec.name.split(" ")[0],
        portalUsername: username,
        portalPassword: hashPassword("1234"),
      },
    });
    return { firmName, vendor, username: vendor.portalUsername, created: true };
  }

  // Existing vendor: fill missing portal fields only.
  let username = vendor.portalUsername;
  let passwordSet = false;
  if (!username) {
    username = await freeUsername(spec.username);
    if (username) {
      await db.vendorMaster.update({ where: { id: vendor.id }, data: { portalUsername: username } });
    }
  }
  if (!vendor.portalPassword) {
    await db.vendorMaster.update({ where: { id: vendor.id }, data: { portalPassword: hashPassword("1234") } });
    passwordSet = true;
  }
  return { firmName, vendor, username, created: false, passwordSet };
}

async function main() {
  const firms = await db.firm.findMany({ orderBy: { createdAt: "asc" } });
  if (firms.length === 0) {
    console.log("No firms found - nothing to seed.");
    return;
  }

  const results: Array<{ firm: string; vendor: string; category: string; username: string | null; password: string; created: boolean }> = [];

  for (const firm of firms) {
    const specs = firm.taxType === "NON_GST" ? NON_GST_SPECS : GST_SPECS;
    for (const spec of specs) {
      const r = await seedVendor(firm.id, firm.name, spec);
      results.push({
        firm: r.firmName,
        vendor: r.vendor.name,
        category: r.vendor.category,
        username: r.username,
        password: r.username ? "1234" : "-",
        created: r.created,
      });
    }
  }

  console.log("\n=== Vendor portal credentials ===");
  console.table(
    results.map((r) => ({
      Firm: r.firm,
      Vendor: r.vendor,
      Category: r.category,
      Username: r.username ?? "(unavailable)",
      Password: r.password,
      "Created/Existing": r.created ? "created" : "existing",
    }))
  );
  const unusable = results.filter((r) => !r.username);
  if (unusable.length) {
    console.log(
      `Note: ${unusable.map((u) => u.vendor).join(", ")} could not get the desired username (taken). Assign portal usernames manually.`
    );
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
