/**
 * Verify the Neon Postgres setup for all three editions.
 * Run:  bun run scripts/verify-neon.ts
 */
import { readFileSync } from "fs";
import { getEditionClient } from "../src/lib/db";

// Plain `bun run` does not reliably auto-load .env; load it explicitly.
for (const line of readFileSync(new URL("../.env", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)="(.*)"$/);
  if (m) process.env[m[1]] = m[2];
}

async function main() {
  const demo = getEditionClient("demo");
  const oneTime = getEditionClient("one-time");
  const saas = getEditionClient("saas");

  const dFirms = await demo.firm.findMany({ select: { name: true, taxType: true } });
  const dUsers = await demo.user.count();
  const dProjects = await demo.project.findMany({ select: { name: true } });
  const dVendors = await demo.vendorMaster.count();

  const otFirms = await oneTime.firm.count();
  const otUsers = await oneTime.user.count();
  const otLicenses = await oneTime.license.count();

  const sFirms = await saas.firm.count();
  const sSubs = await saas.subscription.count();
  const sOps = await saas.saasOperator.findMany({ select: { username: true, name: true } });

  console.log("=== Neon Postgres: edition isolation check ===");
  console.log("[demo / public]");
  console.log(`  Firms     : ${dFirms.length} -> ${dFirms.map((f) => `${f.name} (${f.taxType})`).join(", ")}`);
  console.log(`  Users     : ${dUsers}`);
  console.log(`  Projects  : ${dProjects.length} -> ${dProjects.map((p) => p.name).join(", ")}`);
  console.log(`  Vendors   : ${dVendors}`);
  console.log("[one-time / one_time schema]");
  console.log(`  Firms     : ${otFirms}  Users: ${otUsers}  Licenses: ${otLicenses}`);
  console.log("[saas / saas schema]");
  console.log(`  Firms     : ${sFirms}  Subscriptions: ${sSubs}`);
  console.log(`  Operators : ${sOps.map((o) => o.username).join(", ")}`);
  console.log("================================================");

  await demo.$disconnect();
  await oneTime.$disconnect();
  await saas.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
