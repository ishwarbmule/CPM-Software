/**
 * DE-CPM one-time license edition - issue a license key
 * =====================================================
 * Creates an UNACTIVATED license in db/one-time.db and prints the key.
 * Give the key (and the app URL) to the buyer; they activate at
 * /real/one-time/activate and set up their own company + admin account.
 *
 * Run:  bun run license:new "M/s Patil Constructions" ["note"]
 */
import { randomBytes } from "crypto";
import { getEditionClient } from "../../src/lib/db";

function key(): string {
  const chunk = () => randomBytes(2).toString("hex").toUpperCase().padStart(4, "0");
  return `DECPM-${chunk()}-${chunk()}-${chunk()}`;
}

async function main() {
  const company = process.argv[2];
  const note = process.argv[3];

  if (!company || !company.trim()) {
    console.error('Usage: bun run license:new "M/s Company Name" ["internal note"]');
    process.exit(1);
  }

  const client = getEditionClient("one-time");
  const license = await client.license.create({
    data: { key: key(), notes: note ?? `Issued for ${company.trim()}` },
  });

  console.log("");
  console.log("License issued (UNACTIVATED)");
  console.log(`  Key      : ${license.key}`);
  console.log(`  Buyer    : ${company.trim()}`);
  console.log(`  Issued   : ${license.createdAt.toISOString()}`);
  console.log("");
  console.log(`Send the buyer: ${license.key}`);
  console.log("They activate at:  <app-url>/real/one-time/activate");
  await client.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
