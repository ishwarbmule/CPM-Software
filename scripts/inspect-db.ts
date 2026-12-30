import { PrismaClient } from "@prisma/client";

const target = process.argv[2] || process.env.DATABASE_URL || "";
const db = new PrismaClient({ datasourceUrl: target });

async function main() {
  const firms = await db.firm.findMany({ select: { id: true, name: true, taxType: true } });
  console.log("FIRMS:", JSON.stringify(firms, null, 1));
  const users = await db.user.findMany({
    select: { username: true, name: true, role: true, firmId: true, active: true },
    take: 20,
  });
  console.log("USERS (" + users.length + "):");
  for (const u of users) console.log(` - ${u.username} | ${u.role} | firm=${u.firmId} | active=${u.active}`);
  const licenses = await db.license.findMany().catch(() => []);
  console.log("LICENSES:", licenses.length);
  const subs = await db.subscription.findMany().catch(() => []);
  console.log("SUBSCRIPTIONS:", subs.length);
  const projects = await db.project.findMany({ select: { name: true, contractValue: true }, take: 10 }).catch(() => []);
  console.log("PROJECTS:", JSON.stringify(projects));
  await db.$disconnect();
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
