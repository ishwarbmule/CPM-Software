/**
 * DE-CPM demo seed script
 * =======================
 * Populates the Neon Postgres database with realistic, internally-consistent
 * Indian construction demo data (Firm A "Domain Expansion" - GST, Firm B
 * "Domain Expansion 2" - NON_GST).
 *
 * Run:  bun run src/scripts/seed.ts
 *
 * Wipes all tables first (children before parents), then re-creates everything.
 * Idempotent: safe to re-run any number of times.
 */
import { PrismaClient } from "@prisma/client";
// NOTE: plain bun execution does not reliably resolve the "@" path alias,
// so we import via a relative path. Hash format stays identical to the app.
import { hashPassword } from "../lib/password";
import { syncProjectMirrorWith } from "../lib/mirror";

// Plain `bun run` does not auto-load .env; load it explicitly. Values from
// .env WIN here because some sandboxes inject a stale DATABASE_URL pointing
// at the old SQLite file, and .env (Neon Postgres) must take precedence.
import { readFileSync } from "fs";
for (const line of readFileSync(new URL("../../.env", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)="(.*)"$/);
  if (m) process.env[m[1]] = m[2];
}
if (!process.env.DATABASE_URL?.startsWith("postgresql")) {
  throw new Error("DATABASE_URL must point to Neon Postgres (postgresql://...). Check .env");
}

const prisma = new PrismaClient();

// ---------- demo media (Cloudinary, folder decpm/demo) ----------
// Images are delivered via /image/upload. PDFs via /raw/upload stay blocked
// until the account enables Settings > Security > "Allow delivery of PDF and
// ZIP files" in the Cloudinary console; the URLs below are correct either way.
const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const demo = (name: string) =>
  CLOUD_NAME ? `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/decpm/demo/${name}` : `/uploads/demo/${name}`;
const demoDoc = (name: string) =>
  CLOUD_NAME ? `https://res.cloudinary.com/${CLOUD_NAME}/raw/upload/decpm/demo/${name}` : `/uploads/demo/${name}`;

// ---------- date helpers ----------
const DAY = 86_400_000;
const NOW = Date.now();
const daysAgo = (n: number) => new Date(NOW - n * DAY);
const daysAhead = (n: number) => new Date(NOW + n * DAY);
/** offsetDays=0 -> today, set specific local hour/minute (for deadlines). */
const todayAt = (offsetDays: number, h: number, m: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(h, m, 0, 0);
  return d;
};
/** Deterministic calendar date (UTC) for contract/milestone dates. */
const utcDate = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

const PW_A = "1234"; // Firm A
const PW_B = "0987"; // Firm B

// =====================================================================
// 1. WIPE (children before parents, FK-safe order)
// =====================================================================
async function wipe() {
  await prisma.vendorInvoice.deleteMany();
  await prisma.goodsReceipt.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.gatePass.deleteMany();
  await prisma.scrapSale.deleteMany();
  await prisma.fileTracker.deleteMany();
  await prisma.broadcastTask.deleteMany();
  await prisma.dailyWorkbookEntry.deleteMany();
  await prisma.loanEmi.deleteMany();
  await prisma.loan.deleteMany();
  await prisma.bankAccount.deleteMany();
  await prisma.subcontractorBill.deleteMany();
  await prisma.subcontractor.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.briefingLog.deleteMany();
  await prisma.staffAttendance.deleteMany();
  await prisma.taskAssignment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.verificationRequest.deleteMany();
  await prisma.progressEntry.deleteMany();
  await prisma.sitePhoto.deleteMany();
  await prisma.pettyCashEntry.deleteMany();
  await prisma.attendanceRecord.deleteMany();
  await prisma.machineLog.deleteMany();
  await prisma.approval.deleteMany();
  await prisma.delegation.deleteMany();
  await prisma.clientInvoice.deleteMany();
  await prisma.ledgerEntry.deleteMany();
  await prisma.materialReceipt.deleteMany();
  await prisma.materialDispatch.deleteMany();
  await prisma.materialRequest.deleteMany();
  await prisma.machine.deleteMany();
  await prisma.projectAssignment.deleteMany();
  await prisma.document.deleteMany();
  await prisma.boqItem.deleteMany();
  await prisma.milestone.deleteMany();
  await prisma.projectSite.deleteMany();
  await prisma.vendorProject.deleteMany();
  await prisma.projectMedia.deleteMany();
  await prisma.materialSource.deleteMany();
  await prisma.project.deleteMany();
  await prisma.vendorMaster.deleteMany();
  await prisma.machineryMaster.deleteMany();
  await prisma.laborCategoryMaster.deleteMany();
  await prisma.materialMaster.deleteMany();
  await prisma.user.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.license.deleteMany();
  await prisma.firm.deleteMany();
}

// =====================================================================
// 2. SEED
// =====================================================================
async function seed() {
  // ---------------- FIRM A ----------------
  const firmA = await prisma.firm.create({
    data: {
      name: "Domain Expansion",
      taxType: "GST",
      gstin: "27ABCDE1234F1Z5",
      pan: "ABCDE1234F",
      state: "Maharashtra",
      address: "Plot 14, MIDC Bhosari, Pune 411026",
    },
  });

  // ---------------- FIRM B ----------------
  const firmB = await prisma.firm.create({
    data: {
      name: "Domain Expansion 2",
      taxType: "NON_GST",
      pan: "ABCDE1234F",
      state: "Maharashtra",
      exemptionReason: "Agricultural produce warehousing for APMC",
      exemptionReference: "Notification No. 12/2017-CT (R)",
      address: "Survey 88, Kagal-Hatkanangale Industrial Area, Kolhapur 416236",
    },
  });

  // ---------------- USERS ----------------
  const mkUser = (firmId: string, username: string, name: string, role: string, pw: string, phone?: string) =>
    ({ firmId, username, name, role, passwordHash: hashPassword(pw), phone: phone ?? null });

  const kunal = await prisma.user.create({ data: mkUser(firmA.id, "ishwar", "Ishwar Mule", "CEO", PW_A, "+91 98220 10001") });
  const rajesh = await prisma.user.create({ data: mkUser(firmA.id, "rajesh", "Rajesh Iyer", "MANAGER", PW_A, "+91 98220 10002") });
  const rahul = await prisma.user.create({ data: mkUser(firmA.id, "rahul", "Rahul Sharma", "SITE_ENGINEER", PW_A, "+91 98220 10003") });
  const amit = await prisma.user.create({ data: mkUser(firmA.id, "amit", "Amit Patil", "SITE_ENGINEER", PW_A, "+91 98220 10004") });
  const suresh = await prisma.user.create({ data: mkUser(firmA.id, "suresh", "Suresh Yadav", "MACHINE_OPERATOR", PW_A, "+91 98220 10005") });
  const ravi = await prisma.user.create({ data: mkUser(firmA.id, "ravi", "Ravi Kadam", "MACHINE_OPERATOR", PW_A, "+91 98220 10006") });
  const neha = await prisma.user.create({ data: mkUser(firmA.id, "neha", "Neha Joshi", "FINANCE", PW_A, "+91 98220 10007") });
  const mehta = await prisma.user.create({ data: mkUser(firmA.id, "mehta", "CA Mehta", "AUDITOR", PW_A, "+91 98220 10008") });
  const vikas = await prisma.user.create({ data: mkUser(firmA.id, "vikas", "Vikram Rao", "SUPERVISOR", PW_A, "+91 98220 10009") });

  const kunal2 = await prisma.user.create({ data: mkUser(firmB.id, "ishwar2", "Ishwar Mule", "CEO", PW_B, "+91 98330 20001") });
  const vikram2 = await prisma.user.create({ data: mkUser(firmB.id, "vikram2", "Vikram Rao", "MANAGER", PW_B, "+91 98330 20002") });
  const prakash = await prisma.user.create({ data: mkUser(firmB.id, "prakash", "Prakash Jadhav", "SITE_ENGINEER", PW_B, "+91 98330 20003") });
  const mangesh = await prisma.user.create({ data: mkUser(firmB.id, "mangesh", "Mangesh Sutar", "MACHINE_OPERATOR", PW_B, "+91 98330 20004") });

  // Reports & Analysis portal account (read-only money view, own firm scope).
  const analyst = await prisma.user.create({ data: mkUser(firmA.id, "CPM Analyst", "CPM Analyst", "ANALYST", PW_A) });

  // ---------------- PROJECTS (Firm A) ----------------
  const p1 = await prisma.project.create({
    data: {
      firmId: firmA.id,
      name: "Skyline Tower",
      code: "DE-GST-001",
      category: "Residential High-Rise",
      clientName: "Meridian Developers Pvt Ltd",
      clientType: "PRIVATE",
      clientGstin: "27AACCM9823K1Z4",
      contactPerson: "Arun Mehta",
      contactPhone: "+91 98200 34521",
      contractValue: 1_820_000_000,
      startDate: utcDate(2024, 6, 1),
      endDate: utcDate(2026, 12, 31),
      siteAddress: "Baner Road, Pune",
      siteLat: 18.5642,
      siteLng: 73.7769,
      status: "ACTIVE",
      description: "G+14 premium residential tower with 2 basements, podium parking and clubhouse.",
      createdById: kunal.id,
    },
  });

  const p2 = await prisma.project.create({
    data: {
      firmId: firmA.id,
      name: "NH-48 Highway Package 3",
      code: "DE-GST-002",
      category: "Road & Highway",
      clientName: "NHAI",
      clientType: "GOVERNMENT",
      contactPerson: "Er. S. Patil (PIU Kolhapur)",
      contactPhone: "+91 94220 11234",
      contractValue: 960_000_000,
      startDate: utcDate(2024, 2, 15),
      endDate: utcDate(2026, 2, 14),
      siteAddress: "Kolhapur belt",
      siteLat: 16.705,
      siteLng: 74.2433,
      status: "ACTIVE",
      description: "4-laning of NH-48 Km 18+000 to Km 26+500 including 12 RCC box culverts and road furniture.",
      createdById: kunal.id,
    },
  });

  const p3 = await prisma.project.create({
    data: {
      firmId: firmA.id,
      name: "Shivaji Nagar Municipal School",
      code: "DE-GST-003",
      category: "Government Building",
      clientName: "Pune Municipal Corporation",
      clientType: "GOVERNMENT",
      contactPerson: "Executive Engineer, PMC",
      contactPhone: "+91 97650 44210",
      contractValue: 14_500_000,
      startDate: utcDate(2025, 1, 10),
      endDate: utcDate(2025, 12, 20),
      siteAddress: "Shivaji Nagar, Pune",
      siteLat: 18.5266,
      siteLng: 73.8627,
      status: "ACTIVE",
      description: "G+1 municipal school building, 12 classrooms, RCC frame with brick infill.",
      createdById: kunal.id,
    },
  });

  const p4 = await prisma.project.create({
    data: {
      firmId: firmA.id,
      name: "Metro Station U-4",
      code: "DE-GST-004",
      category: "Metro Infrastructure",
      clientName: "MahaMetro",
      clientType: "GOVERNMENT",
      contactPerson: "Dy. Chief Engineer, MahaMetro",
      contactPhone: "+91 90210 55678",
      contractValue: 580_000_000,
      startDate: utcDate(2024, 9, 1),
      endDate: utcDate(2027, 3, 31),
      siteAddress: "Reach-3 elevated corridor, Pune",
      siteLat: 18.515,
      siteLng: 73.85,
      status: "ACTIVE",
      description: "Elevated metro station U-4 - piling, pile caps, portal frames and roofing.",
      createdById: kunal.id,
    },
  });

  // ---------------- PROJECTS (Firm B) ----------------
  const p5 = await prisma.project.create({
    data: {
      firmId: firmB.id,
      name: "Riverdale Villas",
      code: "DE-NG-001",
      category: "Residential Villas",
      clientName: "Riverdale Lifestyle LLP",
      clientType: "PRIVATE",
      contactPerson: "Saurabh Kagwade",
      contactPhone: "+91 97300 22145",
      contractValue: 86_000_000,
      startDate: utcDate(2025, 2, 1),
      endDate: utcDate(2026, 8, 31),
      siteAddress: "Kolhapur",
      siteLat: 16.7028,
      siteLng: 74.24,
      status: "ACTIVE",
      description: "12 premium villas with compound walls, landscaping and club amenities.",
      createdById: kunal2.id,
    },
  });

  const p6 = await prisma.project.create({
    data: {
      firmId: firmB.id,
      name: "Kagal Industrial Shed",
      code: "DE-NG-002",
      category: "Industrial Shed",
      clientName: "Kagwade Agro Exports",
      clientType: "PRIVATE",
      contactPerson: "R. Kagwade",
      contactPhone: "+91 99700 33412",
      contractValue: 32_000_000,
      startDate: utcDate(2025, 4, 1),
      endDate: utcDate(2025, 11, 30),
      siteAddress: "Kagal-Hatkanangale Industrial Area, Kolhapur",
      siteLat: 16.5408,
      siteLng: 74.227,
      status: "ACTIVE",
      description: "PEB warehouse shed 60m x 40m with VDF flooring and cold-store foundation provisions.",
      createdById: kunal2.id,
    },
  });

  // ---------------- PROJECT SITES ----------------
  await prisma.projectSite.createMany({
    data: [
      { firmId: firmA.id, projectId: p1.id, name: "Skyline Tower - Baner", lat: 18.5642, lng: 73.7769, geofenceRadius: 250 },
      { firmId: firmA.id, projectId: p2.id, name: "NH-48 Package 3 - Kolhapur Belt", lat: 16.705, lng: 74.2433, geofenceRadius: 500 },
      { firmId: firmA.id, projectId: p3.id, name: "Shivaji Nagar School", lat: 18.5266, lng: 73.8627, geofenceRadius: 150 },
      { firmId: firmA.id, projectId: p4.id, name: "Metro U-4 Station Box", lat: 18.515, lng: 73.85, geofenceRadius: 200 },
      { firmId: firmB.id, projectId: p5.id, name: "Riverdale Villas Estate", lat: 16.7028, lng: 74.24, geofenceRadius: 300 },
      { firmId: firmB.id, projectId: p6.id, name: "Kagal Industrial Shed", lat: 16.5408, lng: 74.227, geofenceRadius: 250 },
    ],
  });

  // ---------------- MILESTONES ----------------
  const mkMs = (firmId: string, projectId: string, rows: Array<[string, number, string, Date, Date | null]>) =>
    prisma.milestone.createMany({
      data: rows.map(([name, weightage, status, targetDate, completionDate], i) => ({
        firmId,
        projectId,
        name,
        weightage,
        status,
        targetDate,
        completionDate,
        order: i + 1,
      })),
    });

  await mkMs(firmA.id, p1.id, [
    ["Foundation", 15, "COMPLETED", utcDate(2024, 11, 30), utcDate(2024, 11, 28)],
    ["Structure Floor 1-6", 25, "IN_PROGRESS", utcDate(2025, 6, 30), null],
    ["Structure Floor 7-14", 25, "PENDING", utcDate(2025, 12, 31), null],
    ["Finishing", 25, "PENDING", utcDate(2026, 9, 30), null],
    ["Handover", 10, "PENDING", utcDate(2026, 12, 15), null],
  ]);
  await mkMs(firmA.id, p2.id, [
    ["Earthwork", 20, "COMPLETED", utcDate(2024, 8, 31), utcDate(2024, 8, 20)],
    ["GSB Layer", 20, "COMPLETED", utcDate(2024, 12, 31), utcDate(2024, 12, 18)],
    ["WMM Layer", 25, "IN_PROGRESS", utcDate(2025, 7, 31), null],
    ["DBM + BC", 25, "PENDING", utcDate(2025, 11, 30), null],
    ["Safety & Signage", 10, "PENDING", utcDate(2026, 1, 31), null],
  ]);
  await mkMs(firmA.id, p3.id, [
    ["Plinth", 20, "COMPLETED", utcDate(2025, 4, 15), utcDate(2025, 4, 10)],
    ["Ground Floor Structure", 35, "IN_PROGRESS", utcDate(2025, 8, 31), null],
    ["First Floor", 30, "PENDING", utcDate(2025, 10, 31), null],
    ["Painting & Handover", 15, "PENDING", utcDate(2025, 12, 10), null],
  ]);
  await mkMs(firmA.id, p4.id, [
    ["Piling", 25, "COMPLETED", utcDate(2025, 2, 28), utcDate(2025, 2, 20)],
    ["Pile Caps", 20, "IN_PROGRESS", utcDate(2025, 7, 31), null],
    ["Portal Frame", 30, "PENDING", utcDate(2026, 1, 31), null],
    ["Roofing", 15, "PENDING", utcDate(2026, 8, 31), null],
    ["Finishing", 10, "PENDING", utcDate(2027, 2, 28), null],
  ]);
  await mkMs(firmB.id, p5.id, [
    ["Plinth & Foundations", 25, "COMPLETED", utcDate(2025, 5, 31), utcDate(2025, 5, 28)],
    ["Villa Structures", 35, "IN_PROGRESS", utcDate(2025, 11, 30), null],
    ["Finishes & Services", 25, "PENDING", utcDate(2026, 6, 30), null],
    ["Handover", 15, "PENDING", utcDate(2026, 8, 15), null],
  ]);
  await mkMs(firmB.id, p6.id, [
    ["Foundation & Plinth", 30, "COMPLETED", utcDate(2025, 6, 15), utcDate(2025, 6, 12)],
    ["Steel Structure & Roofing", 45, "IN_PROGRESS", utcDate(2025, 9, 30), null],
    ["Flooring & Handover", 25, "PENDING", utcDate(2025, 11, 20), null],
  ]);

  // Milestone id lookups (for progress entries)
  const msP1 = await prisma.milestone.findFirst({ where: { projectId: p1.id, name: "Structure Floor 1-6" } });
  const msP2 = await prisma.milestone.findFirst({ where: { projectId: p2.id, name: "WMM Layer" } });

  // ---------------- BOQ ITEMS ----------------
  const boq = (
    firmId: string,
    projectId: string,
    rows: Array<[string, string, string, number, number, string | null, number, number, string]>
  ) =>
    prisma.boqItem.createMany({
      data: rows.map(([itemNo, description, unit, estQty, rate, category, executedQty, billedQty, status]) => ({
        firmId,
        projectId,
        itemNo,
        description,
        unit,
        estQty,
        rate,
        amount: Math.round(estQty * rate),
        category,
        executedQty,
        billedQty,
        status,
      })),
    });

  await boq(firmA.id, p1.id, [
    ["4.2.1", "Providing and laying M25 grade cement concrete for foundation using graded metal", "CuM", 1500, 6850, "Concrete", 1500, 1500, "COMPLETED"],
    ["4.2.2", "Providing and laying M25 grade RCC for columns, beams and slabs above plinth", "CuM", 3200, 7150, "Concrete", 1150, 900, "IN_PROGRESS"],
    ["6.1.2", "Supply and fixing TMT steel reinforcement Fe500D including binding wire and cover blocks", "MT", 420, 68200, "Steel", 260, 240, "IN_PROGRESS"],
    ["8.1.1", "AAC block masonry 200mm thick in CM 1:4 with polymer adhesive mortar", "CuM", 2400, 5400, "Masonry", 640, 480, "IN_PROGRESS"],
    ["9.3.1", "Providing and applying cement based waterproofing to toilets, terraces and lift pit", "SqM", 4200, 890, "Waterproofing", 0, 0, "PENDING"],
    ["12.2.1", "Internal plastering 12mm thick in CMP 1:4 including scaffolding", "SqM", 18500, 385, "Finishing", 0, 0, "PENDING"],
    ["13.1.1", "Supply and laying vitrified tiles 600x600 flooring over 20mm bed mortar", "SqM", 9800, 1250, "Finishing", 0, 0, "PENDING"],
    ["14.1.1", "Internal emulsion and external acrylic weather-coat painting including primer", "SqM", 24500, 210, "Finishing", 0, 0, "PENDING"],
    ["15.1.1", "Supply and laying PVC drainage and pressure lines including fittings and testing", "Rm", 6800, 480, "Plumbing", 900, 700, "IN_PROGRESS"],
  ]);

  await boq(firmA.id, p2.id, [
    ["2.1", "Earthwork in embankment with borrow area material including compaction to MDD", "CuM", 145000, 180, "Roadwork", 145000, 145000, "COMPLETED"],
    ["3.1", "Granular sub-base (GSB) layer 200mm compacted to specification", "SqM", 85000, 320, "Roadwork", 85000, 85000, "COMPLETED"],
    ["4.1", "Wet mix macadam (WMM) layer 150mm compacted with proctor control", "CuM", 42000, 1150, "Roadwork", 26500, 22000, "IN_PROGRESS"],
    ["5.1", "Dense bituminous macadam (DBM) course with VG-30 binder", "CuM", 18000, 4200, "Roadwork", 0, 0, "PENDING"],
    ["5.2", "Bituminous concrete (BC) wearing course 40mm thick", "CuM", 9500, 6850, "Roadwork", 0, 0, "PENDING"],
    ["7.1", "RCC box culvert complete with wing walls, aprons and approach slabs", "Nos", 12, 1850000, "Structures", 12, 12, "COMPLETED"],
    ["9.1", "Thermoplastic road marking with studs and delineators", "Rm", 42000, 95, "Roadwork", 0, 0, "PENDING"],
  ]);

  await boq(firmA.id, p3.id, [
    ["1.1", "Earthwork in excavation for foundations and disposal within 50m lead", "CuM", 920, 320, "Civil Works", 920, 920, "COMPLETED"],
    ["2.1", "PCC 1:4:8 bed concrete below foundations", "CuM", 78, 5400, "Concrete", 78, 78, "COMPLETED"],
    ["3.1", "RCC M20 for columns, beams and slabs including shuttering and reinforcement", "CuM", 310, 7800, "Concrete", 140, 100, "IN_PROGRESS"],
    ["4.1", "Brick masonry 230mm thick in CM 1:6 in superstructure", "CuM", 240, 6100, "Masonry", 90, 0, "IN_PROGRESS"],
    ["5.1", "Internal cement plastering 12mm and painting with primer", "SqM", 3400, 320, "Finishing", 0, 0, "PENDING"],
  ]);

  await boq(firmA.id, p4.id, [
    ["1.1", "Bored cast in-situ piles 1000mm dia including casing, rebar and M35 concrete", "Nos", 148, 38500, "Foundations", 148, 148, "COMPLETED"],
    ["2.1", "Pile caps M30 grade including excavation, dewatering and shuttering", "CuM", 1850, 8900, "Foundations", 740, 600, "IN_PROGRESS"],
    ["3.1", "Portal frame RCC M40 for station box including formwork and staging", "CuM", 5200, 9450, "Structures", 0, 0, "PENDING"],
    ["4.1", "Structural steel roof truss fabrication, supply and erection", "MT", 620, 98500, "Structures", 0, 0, "PENDING"],
    ["6.1", "Platform finishes - granite flooring, tiling and tactile pavers", "SqM", 7800, 2150, "Finishing", 0, 0, "PENDING"],
  ]);

  await boq(firmB.id, p5.id, [
    ["1.1", "Earthwork excavation for villa footings and plinth beams", "CuM", 3400, 260, "Civil Works", 3400, 3400, "COMPLETED"],
    ["2.1", "RCC M25 footings, columns and roof slabs for villas", "CuM", 2850, 6900, "Concrete", 1200, 950, "IN_PROGRESS"],
    ["3.1", "Brick masonry in CM 1:6 for superstructure walls", "CuM", 1750, 5800, "Masonry", 520, 300, "IN_PROGRESS"],
    ["4.1", "Vitrified tile flooring and skirting for villas", "SqM", 4900, 1180, "Finishing", 0, 0, "PENDING"],
    ["5.1", "Compound wall 1.8m high with grill and main gate", "Rm", 1250, 4650, "Civil Works", 0, 0, "PENDING"],
  ]);

  await boq(firmB.id, p6.id, [
    ["1.1", "Excavation, PCC and isolated footings with anchor bolt pockets", "CuM", 1150, 480, "Foundations", 1150, 1150, "COMPLETED"],
    ["2.1", "Pre-engineered building steel structure supply and erection including painting", "MT", 420, 48500, "Structural", 210, 150, "IN_PROGRESS"],
    ["3.1", "Metal roofing sheets 0.5mm with 50mm insulation and gutters", "SqM", 7200, 780, "Roofing", 0, 0, "PENDING"],
    ["4.1", "VDF flooring with vacuum dewatering and surface hardener", "SqM", 5600, 640, "Finishing", 0, 0, "PENDING"],
  ]);

  // ---------------- PROJECT ASSIGNMENTS ----------------
  await prisma.projectAssignment.createMany({
    data: [
      { firmId: firmA.id, userId: rajesh.id, projectId: p1.id, assignedById: kunal.id },
      { firmId: firmA.id, userId: rajesh.id, projectId: p2.id, assignedById: kunal.id },
      { firmId: firmA.id, userId: rajesh.id, projectId: p4.id, assignedById: kunal.id },
      { firmId: firmA.id, userId: rahul.id, projectId: p1.id, assignedById: kunal.id },
      { firmId: firmA.id, userId: rahul.id, projectId: p3.id, assignedById: kunal.id },
      { firmId: firmA.id, userId: amit.id, projectId: p2.id, assignedById: kunal.id },
      { firmId: firmA.id, userId: amit.id, projectId: p4.id, assignedById: kunal.id },
      { firmId: firmA.id, userId: vikas.id, projectId: p1.id, assignedById: kunal.id },
      { firmId: firmA.id, userId: vikas.id, projectId: p2.id, assignedById: kunal.id },
      { firmId: firmA.id, userId: vikas.id, projectId: p3.id, assignedById: kunal.id },
      { firmId: firmB.id, userId: prakash.id, projectId: p5.id, assignedById: kunal2.id },
      { firmId: firmB.id, userId: prakash.id, projectId: p6.id, assignedById: kunal2.id },
    ],
  });

  // ---------------- MATERIAL MASTER (28 rows) ----------------
  await prisma.materialMaster.createMany({
    data: [
      { name: "OPC 53 Grade Cement", category: "Cement", primaryUom: "Bags", secondaryUom: "MT", hsnCode: "2523" },
      { name: "PPC Cement", category: "Cement", primaryUom: "Bags", secondaryUom: "MT", hsnCode: "2523" },
      { name: "Ready Mix Concrete M20", category: "Cement", primaryUom: "CuM", hsnCode: "3824" },
      { name: "Ready Mix Concrete M25", category: "Cement", primaryUom: "CuM", hsnCode: "3824" },
      { name: "TMT Steel Fe500D 8mm", category: "Steel", primaryUom: "MT", hsnCode: "7214" },
      { name: "TMT Steel Fe500D 12mm", category: "Steel", primaryUom: "MT", hsnCode: "7214" },
      { name: "TMT Steel Fe500D 16mm", category: "Steel", primaryUom: "MT", hsnCode: "7214" },
      { name: "TMT Steel Fe500D 25mm", category: "Steel", primaryUom: "MT", hsnCode: "7214" },
      { name: "Binding Wire", category: "Steel", primaryUom: "Kg", hsnCode: "7217" },
      { name: "M-Sand", category: "Aggregates", primaryUom: "CuM", secondaryUom: "Brass", hsnCode: "2505" },
      { name: "20mm Aggregate", category: "Aggregates", primaryUom: "CuM", secondaryUom: "Brass", hsnCode: "2517" },
      { name: "10mm Aggregate", category: "Aggregates", primaryUom: "CuM", secondaryUom: "Brass", hsnCode: "2517" },
      { name: "GSB", category: "Aggregates", primaryUom: "CuM", hsnCode: "2517" },
      { name: "WMM", category: "Aggregates", primaryUom: "CuM", hsnCode: "2517" },
      { name: "Bitumen VG-30", category: "Aggregates", primaryUom: "MT", hsnCode: "2713" },
      { name: "Red Bricks", category: "Bricks & Blocks", primaryUom: "Nos", hsnCode: "6904" },
      { name: "AAC Blocks 200mm", category: "Bricks & Blocks", primaryUom: "Nos", secondaryUom: "CuM", hsnCode: "6810" },
      { name: "Cover Blocks", category: "Bricks & Blocks", primaryUom: "Nos", hsnCode: "6810" },
      { name: "Waterproofing Compound (Acrylic)", category: "Waterproofing", primaryUom: "Kg", hsnCode: "3214" },
      { name: "Membrane - APP Torch On", category: "Waterproofing", primaryUom: "SqM", hsnCode: "3925" },
      { name: "Vitrified Tiles 600x600", category: "Finishing", primaryUom: "SqM", hsnCode: "6907" },
      { name: "Emulsion Paint (Interior)", category: "Finishing", primaryUom: "Ltr", hsnCode: "3209" },
      { name: "Wall Putty (White Cement Based)", category: "Finishing", primaryUom: "Kg", hsnCode: "3214" },
      { name: "Fevicol SH", category: "Finishing", primaryUom: "Kg", hsnCode: "3506" },
      { name: "PVC Pipe 4 inch", category: "MEP", primaryUom: "Rm", hsnCode: "3917" },
      { name: "CPVC Fittings", category: "MEP", primaryUom: "Nos", hsnCode: "3917" },
      { name: "Electrical Cable 2.5 sqmm", category: "MEP", primaryUom: "Rm", hsnCode: "8544" },
      { name: "Modular Switch", category: "MEP", primaryUom: "Nos", hsnCode: "8536" },
      { name: "Steel Shuttering Plates", category: "Finishing", primaryUom: "SqM", hsnCode: "7308" },
    ],
  });

  // ---------------- LABOR CATEGORY MASTER (20) ----------------
  await prisma.laborCategoryMaster.createMany({
    data: [
      { name: "Mistri", subCategory: "Skilled" },
      { name: "Helper", subCategory: "Unskilled" },
      { name: "Mazdoor", subCategory: "Unskilled" },
      { name: "Bar Bender", subCategory: "Skilled" },
      { name: "Shuttering Carpenter", subCategory: "Skilled" },
      { name: "Concrete Carpenter", subCategory: "Skilled" },
      { name: "Mason", subCategory: "Skilled" },
      { name: "Fitter", subCategory: "Skilled" },
      { name: "Welder", subCategory: "Skilled" },
      { name: "Electrician", subCategory: "Skilled" },
      { name: "Plumber", subCategory: "Skilled" },
      { name: "Painter", subCategory: "Skilled" },
      { name: "Pop Applicator", subCategory: "Semi-Skilled" },
      { name: "Tile Fitter", subCategory: "Skilled" },
      { name: "Mechanic", subCategory: "Skilled" },
      { name: "Operator", subCategory: "Skilled" },
      { name: "Rigger", subCategory: "Semi-Skilled" },
      { name: "Gardner", subCategory: "Semi-Skilled" },
      { name: "Housekeeping", subCategory: "Unskilled" },
      { name: "Security Guard", subCategory: "Unskilled" },
    ],
  });

  // ---------------- MACHINERY MASTER (12) ----------------
  await prisma.machineryMaster.createMany({
    data: [
      { type: "JCB 3DX Backhoe Loader", avgFuelPerHour: 6 },
      { type: "Excavator CAT 320", avgFuelPerHour: 13 },
      { type: "Transit Mixer 6CuM", avgFuelPerHour: 7 },
      { type: "Boom Pump 32m", avgFuelPerHour: 9 },
      { type: "Concrete Batching Plant 30CuM", avgFuelPerHour: 16 },
      { type: "Tower Hoist", avgFuelPerHour: 2.5 },
      { type: "Tractor Trolley", avgFuelPerHour: 3.5 },
      { type: "Tipper Truck 10CuM", avgFuelPerHour: 7 },
      { type: "Water Tanker 10KL", avgFuelPerHour: 3 },
      { type: "Roller - Vibratory", avgFuelPerHour: 5 },
      { type: "Plate Compactor", avgFuelPerHour: 1 },
      { type: "Concrete Mixer 10/7", avgFuelPerHour: 1.5 },
    ],
  });

  // ---------------- VENDOR MASTERS ----------------
  // Two vendors carry Vendor App portal logins (see User Guide):
  //   Firm A: sharma / 1234   Firm B: patil2 / 0987
  await prisma.vendorMaster.createMany({
    data: [
      { firmId: firmA.id, name: "Bhor Cement Agency", category: "Cement & Binding", gstin: "27AAACB1234C1ZQ", phone: "+91 98220 31101", paymentTerms: "15 days PDC" },
      { firmId: firmA.id, name: "Shree TMT Steel Traders", category: "Steel", gstin: "27AAECS5678D1ZR", phone: "+91 98220 31102", paymentTerms: "20 days", portalUsername: "sharma", portalPassword: hashPassword(PW_A) },
      { firmId: firmA.id, name: "Konkan M-Sand Suppliers", category: "Aggregates", gstin: "27AAFCK9012G1ZT", phone: "+91 98220 31103", paymentTerms: "7 days" },
      { firmId: firmA.id, name: "Ambojiraje Bricks Works", category: "Bricks & Blocks", gstin: "27AABCJ2345D1ZK", phone: "+91 98220 31104", paymentTerms: "10 days" },
      { firmId: firmA.id, name: "Sanghvi RMC Pvt Ltd", category: "Ready Mix Concrete", gstin: "27AABCS9876E1ZP", phone: "+91 98220 31105", paymentTerms: "30 days" },
      { firmId: firmA.id, name: "Vishwa Equipment Rentals", category: "Machinery Rental", gstin: "27AAJCV4567H1ZM", phone: "+91 98220 31106", paymentTerms: "Monthly" },
      { firmId: firmA.id, name: "Shakti Transport Services", category: "Transport", gstin: "27AAGFS7890J1ZB", phone: "+91 98220 31107", paymentTerms: "Per trip" },
      { firmId: firmA.id, name: "Laxmi Fuel Bunk", category: "Fuel", gstin: "27AAKFL1122K1ZW", phone: "+91 98220 31108", paymentTerms: "Weekly" },
      { firmId: firmB.id, name: "Kolhapur Build Mart", category: "General Supply", phone: "+91 98330 41101", paymentTerms: "Cash / 7 days", portalUsername: "patil2", portalPassword: hashPassword(PW_B) },
      { firmId: firmB.id, name: "Gagan Agro Infra", category: "Civil Works", phone: "+91 98330 41102", paymentTerms: "30 days" },
    ],
  });

  // ---------------- MACHINES ----------------
  const jcb04 = await prisma.machine.create({
    data: {
      firmId: firmA.id,
      code: "JCB-04",
      type: "JCB 3DX Backhoe Loader",
      makeModel: "JCB 3DX Xtra EcoMaster 2022",
      ownership: "OWNED",
      avgFuelPerHour: 6,
      status: "IDLE",
      currentProjectId: p1.id,
      operatorId: suresh.id,
    },
  });
  const exc01 = await prisma.machine.create({
    data: {
      firmId: firmA.id,
      code: "EXC-01",
      type: "Excavator CAT 320",
      makeModel: "Caterpillar 320GC 2021",
      ownership: "RENTED",
      avgFuelPerHour: 13,
      status: "IDLE",
      currentProjectId: p2.id,
      operatorId: ravi.id,
    },
  });
  await prisma.machine.create({
    data: {
      firmId: firmA.id,
      code: "TM-01",
      type: "Transit Mixer 6CuM",
      makeModel: "Greaves(TM) 6CuM 2019",
      ownership: "OWNED",
      avgFuelPerHour: 7,
      status: "IDLE",
      currentProjectId: p1.id,
      operatorId: null,
    },
  });
  await prisma.machine.create({
    data: {
      firmId: firmA.id,
      code: "TH-07",
      type: "Tower Hoist",
      makeModel: "Badger Tower Hoist 1.5T",
      ownership: "OWNED",
      avgFuelPerHour: 2.5,
      status: "IDLE",
      currentProjectId: p3.id,
      operatorId: null,
    },
  });
  await prisma.machine.create({
    data: {
      firmId: firmB.id,
      code: "TR-02",
      type: "Tractor Trolley",
      makeModel: "Mahindra 575 DI + trolley",
      ownership: "OWNED",
      avgFuelPerHour: 3.5,
      status: "IDLE",
      currentProjectId: p5.id,
      operatorId: mangesh.id,
    },
  });

  // ---------------- MACHINE LOGS (support the fuel-variance story) ----------------
  await prisma.machineLog.createMany({
    data: [
      {
        firmId: firmA.id,
        machineId: jcb04.id,
        operatorId: suresh.id,
        projectId: p1.id,
        date: daysAgo(1),
        shiftStart: todayAt(-1, 8, 0),
        shiftEnd: todayAt(-1, 14, 30),
        totalHours: 6.5,
        expectedFuel: 39,
        actualFuel: 52,
        variancePercent: 33.3,
        varianceFlag: true,
        status: "COMPLETED",
        note: "Long idling with high RPM during loading gaps - flagged in daily briefing",
      },
      {
        firmId: firmA.id,
        machineId: exc01.id,
        operatorId: ravi.id,
        projectId: p2.id,
        date: daysAgo(2),
        shiftStart: todayAt(-2, 7, 30),
        shiftEnd: todayAt(-2, 15, 30),
        totalHours: 8,
        expectedFuel: 104,
        actualFuel: 98,
        variancePercent: -5.8,
        varianceFlag: false,
        status: "COMPLETED",
        note: "Normal digging cycle at chainage 13+200",
      },
    ],
  });

  // ---------------- MATERIAL REQUESTS (full vendor delivery flow) ----------------
  // One live row for EVERY stage of the pipeline so each screen in the demo has
  // something real to show:
  //   PENDING (approvals queue) -> SENT_TO_VENDOR (vendor app: new request)
  //   -> ACCEPTED_BY_VENDOR (vendor app: ready to dispatch) -> IN_TRANSIT
  //   (vendor journey with photos) -> RECEIVED_AT_SITE (unload confirmation)
  //   -> CLOSED (admin posts GRN + ledger).
  const vendorBhor = await prisma.vendorMaster.findFirst({ where: { firmId: firmA.id, name: "Bhor Cement Agency" } });
  const vendorSteelCo = await prisma.vendorMaster.findFirst({ where: { firmId: firmA.id, name: "Shree TMT Steel Traders" } });
  const vendorKonkan = await prisma.vendorMaster.findFirst({ where: { firmId: firmA.id, name: "Konkan M-Sand Suppliers" } });
  const vendorAmbojiraje = await prisma.vendorMaster.findFirst({ where: { firmId: firmA.id, name: "Ambojiraje Bricks Works" } });
  const vendorKolhapurBM = await prisma.vendorMaster.findFirst({ where: { firmId: firmB.id, name: "Kolhapur Build Mart" } });
  if (!vendorBhor || !vendorSteelCo || !vendorKonkan || !vendorAmbojiraje || !vendorKolhapurBM) {
    throw new Error("Vendor master rows missing - seed order broken");
  }

  // Stage: PENDING - waiting in the CEO approvals queue (no vendor yet)
  const mrSteel = await prisma.materialRequest.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      requestedById: rahul.id,
      materialName: "TMT Steel Fe500D 12mm",
      qty: 8,
      unit: "MT",
      urgency: "URGENT",
      neededBy: daysAhead(3),
      remark: "Slab shuttering closing this week",
      status: "PENDING",
      createdAt: daysAgo(0),
    },
  });

  // Stage: SENT_TO_VENDOR - approved & routed to a vendor's app
  const mrCement = await prisma.materialRequest.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      requestedById: rahul.id,
      vendorId: vendorBhor.id,
      materialName: "OPC 53 Grade Cement",
      qty: 600,
      unit: "Bags",
      urgency: "CRITICAL",
      neededBy: daysAhead(2),
      remark: "For Block B level 3 columns - stock exhausted",
      approvedQty: 600,
      status: "SENT_TO_VENDOR",
      createdAt: daysAgo(2),
    },
  });
  const mrSteel8 = await prisma.materialRequest.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      requestedById: rahul.id,
      vendorId: vendorSteelCo.id,
      materialName: "TMT Steel Fe500D 8mm",
      qty: 5,
      unit: "MT",
      urgency: "NORMAL",
      neededBy: daysAhead(6),
      remark: "Stirrups and chairs for Block C slab",
      approvedQty: 5,
      status: "SENT_TO_VENDOR",
      createdAt: daysAgo(1),
    },
  });
  const mrAAC = await prisma.materialRequest.create({
    data: {
      firmId: firmB.id,
      projectId: p5.id,
      requestedById: prakash.id,
      vendorId: vendorKolhapurBM.id,
      materialName: "AAC Blocks 200mm",
      qty: 1200,
      unit: "Nos",
      urgency: "NORMAL",
      neededBy: daysAhead(4),
      remark: "Villa 3 and 4 walling - starts Monday",
      approvedQty: 1200,
      status: "SENT_TO_VENDOR",
      createdAt: daysAgo(1),
    },
  });

  // Stage: ACCEPTED_BY_VENDOR - vendor tapped Accept, ready to start journey
  const mrMsand = await prisma.materialRequest.create({
    data: {
      firmId: firmA.id,
      projectId: p2.id,
      requestedById: amit.id,
      vendorId: vendorKonkan.id,
      materialName: "M-Sand",
      qty: 120,
      unit: "Brass",
      urgency: "NORMAL",
      neededBy: daysAhead(4),
      remark: "Culvert backfilling chainage 12+200",
      approvedQty: 120,
      status: "ACCEPTED_BY_VENDOR",
      createdAt: daysAgo(3),
    },
  });
  const mrSteel25 = await prisma.materialRequest.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      requestedById: rahul.id,
      vendorId: vendorSteelCo.id,
      materialName: "TMT Steel Fe500D 25mm",
      qty: 6,
      unit: "MT",
      urgency: "URGENT",
      neededBy: daysAhead(3),
      remark: "Transfer girder reinforcement Block B",
      approvedQty: 6,
      status: "ACCEPTED_BY_VENDOR",
      createdAt: daysAgo(2),
    },
  });

  // Stage: IN_TRANSIT - vendor started the vehicle journey with photos
  const mrSteel16 = await prisma.materialRequest.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      requestedById: rahul.id,
      vendorId: vendorSteelCo.id,
      materialName: "TMT Steel Fe500D 16mm",
      qty: 12,
      unit: "MT",
      urgency: "URGENT",
      neededBy: daysAhead(1),
      remark: "Level 3 slab bottom mat - pour on Saturday",
      approvedQty: 12,
      status: "IN_TRANSIT",
      createdAt: daysAgo(3),
    },
  });
  await prisma.materialDispatch.create({
    data: {
      firmId: firmA.id,
      requestId: mrSteel16.id,
      driverName: "Salim Shaikh",
      driverPhone: "+91 97300 77145",
      vehicleNumber: "MH-12 AB 4455",
      fromLocation: "Shree TMT steel yard, Wagholi, Pune",
      etaNote: "Reach site gate 4:30 PM",
      vehiclePhotos: JSON.stringify([demo("steel-truck.jpg")]),
      materialPhotos: JSON.stringify([demo("steel-bundles.jpg")]),
      invoicePhotos: JSON.stringify([demo("invoice-photo.jpg")]),
      invoiceNumber: "STT/2526/0871",
      invoiceAmount: 913320,
      notes: "8 bundles Fe500D 16mm, full load, tarpaulin covered",
      dispatchedAt: daysAgo(1),
    },
  });

  // Stage: RECEIVED_AT_SITE - site confirmed unloading (shortage reported),
  // admin can now Close & Post to see the final step of the flow.
  const mrBricksA = await prisma.materialRequest.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      requestedById: rahul.id,
      vendorId: vendorAmbojiraje.id,
      materialName: "Red Bricks",
      qty: 50000,
      unit: "Nos",
      urgency: "NORMAL",
      neededBy: daysAhead(2),
      remark: "Block C masonry - 2 tractor trips",
      approvedQty: 50000,
      status: "RECEIVED_AT_SITE",
      createdAt: daysAgo(5),
    },
  });
  await prisma.materialDispatch.create({
    data: {
      firmId: firmA.id,
      requestId: mrBricksA.id,
      driverName: "Ramesh Pawar",
      driverPhone: "+91 99220 44310",
      vehicleNumber: "MH-10 GT 2380",
      fromLocation: "Ambojiraje brickworks, Solapur",
      etaNote: "Morning slot 9 AM",
      vehiclePhotos: JSON.stringify([demo("brick-truck.jpg")]),
      materialPhotos: JSON.stringify([demo("brick-truck.jpg")]),
      invoicePhotos: JSON.stringify([demo("invoice-photo.jpg")]),
      invoiceNumber: "ABW/2526/1054",
      invoiceAmount: 737500,
      notes: "Trip 1 of 2 - 25k bricks per tractor trailer",
      dispatchedAt: daysAgo(2),
    },
  });
  await prisma.materialReceipt.create({
    data: {
      firmId: firmA.id,
      requestId: mrBricksA.id,
      receivedById: vikas.id,
      receivedQty: 48500,
      qtyOk: false,
      shortageNote: "1,500 bricks broken on arrival - noted in gate register",
      unloadPhotos: JSON.stringify([demo("unload-bricks-1.jpg")]),
      notes: "Unloaded near Block C hoist, counted at gate",
      receivedAt: daysAgo(1),
    },
  });
  await prisma.materialRequest.update({
    where: { id: mrBricksA.id },
    data: { receivedQty: 48500, receivedAt: daysAgo(1), receivedById: vikas.id },
  });

  // Stage: CLOSED - complete history incl. GRN + auto-posted ledger expense
  const mrRmcClosed = await prisma.materialRequest.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      requestedById: rahul.id,
      vendorId: vendorBhor.id,
      materialName: "PPC Cement",
      qty: 400,
      unit: "Bags",
      urgency: "NORMAL",
      neededBy: daysAgo(3),
      remark: "Plaster mortar - Block A internal walls",
      approvedQty: 400,
      status: "CLOSED",
      receivedQty: 400,
      receivedAt: daysAgo(2),
      receivedById: rahul.id,
      closedAt: daysAgo(2),
      closedById: kunal.id,
      createdAt: daysAgo(6),
    },
  });
  await prisma.materialDispatch.create({
    data: {
      firmId: firmA.id,
      requestId: mrRmcClosed.id,
      driverName: "Iqbal Khan",
      driverPhone: "+91 98901 22776",
      vehicleNumber: "MH-14 JK 9012",
      fromLocation: "Bhor Cement Agency depot, Pune",
      etaNote: "Evening slot 6 PM",
      vehiclePhotos: JSON.stringify([demo("brick-truck.jpg")]),
      materialPhotos: JSON.stringify([demo("unload-cement-1.jpg")]),
      invoicePhotos: JSON.stringify([demo("invoice-photo.jpg")]),
      invoiceNumber: "BCA/2526/2210",
      invoiceAmount: 193520,
      notes: "400 bags PPC on pallets, shrink wrapped",
      dispatchedAt: daysAgo(3),
    },
  });
  await prisma.materialReceipt.create({
    data: {
      firmId: firmA.id,
      requestId: mrRmcClosed.id,
      receivedById: rahul.id,
      receivedQty: 400,
      qtyOk: true,
      unloadPhotos: JSON.stringify([demo("unload-cement-1.jpg")]),
      notes: "Stacked in main store, count verified at gate",
      receivedAt: daysAgo(2),
    },
  });
  await prisma.goodsReceipt.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      grnNumber: "GRN-2026-0004",
      vendorName: "Bhor Cement Agency",
      materialName: "PPC Cement",
      qtyReceived: 400,
      unit: "Bags",
      invoiceNumber: "BCA/2526/2210",
      invoiceAmount: 193520,
      note: "Closed from vendor delivery flow - counted at gate, no damage",
      receivedById: rahul.id,
      createdAt: daysAgo(2),
    },
  });
  await prisma.vendorInvoice.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      vendorName: "Bhor Cement Agency",
      invoiceNumber: "BCA/2526/2210",
      invoiceDate: daysAgo(2),
      baseAmount: 193520,
      gstAmount: 0,
      totalAmount: 193520,
      status: "APPROVED",
      matchNote: "Auto-matched from vendor delivery confirmation (GRN-2026-0004)",
      paidAmount: 0,
      createdById: kunal.id,
      createdAt: daysAgo(2),
    },
  });

  // Firm B: IN_TRANSIT for the patil2 vendor app demo
  const mrTiles = await prisma.materialRequest.create({
    data: {
      firmId: firmB.id,
      projectId: p5.id,
      requestedById: prakash.id,
      vendorId: vendorKolhapurBM.id,
      materialName: "Vitrified Tiles 600x600",
      qty: 850,
      unit: "SqM",
      urgency: "NORMAL",
      neededBy: daysAhead(2),
      remark: "Villa 1 flooring - starting after plaster cure",
      approvedQty: 850,
      status: "IN_TRANSIT",
      createdAt: daysAgo(2),
    },
  });
  await prisma.materialDispatch.create({
    data: {
      firmId: firmB.id,
      requestId: mrTiles.id,
      driverName: "Ganesh More",
      driverPhone: "+91 96730 55118",
      vehicleNumber: "MH-09 CV 5521",
      fromLocation: "Kolhapur Build Mart warehouse",
      etaNote: "Reach villa site by 3 PM",
      vehiclePhotos: JSON.stringify([demo("tiles-crates.jpg")]),
      materialPhotos: JSON.stringify([demo("tiles-crates.jpg")]),
      invoicePhotos: JSON.stringify([demo("invoice-photo.jpg")]),
      invoiceNumber: "KBM/2526/0332",
      invoiceAmount: 544000,
      notes: "34 crates, wooden packing, unload with forklift",
      dispatchedAt: daysAgo(0),
    },
  });

  // Approval decisions for the vendor-flow requests (PENDING ones above are
  // seeded in the APPROVALS section below).
  await prisma.approval.createMany({
    data: [
      {
        firmId: firmA.id, projectId: p1.id, type: "MATERIAL_REQUEST",
        title: "OPC 53 Grade Cement - 600 Bags",
        payload: JSON.stringify({ materialName: "OPC 53 Grade Cement", qty: 600, unit: "Bags", urgency: "CRITICAL", projectName: "Skyline Tower", requesterName: "Rahul Sharma" }),
        status: "APPROVED", requestedById: rahul.id, decidedById: kunal.id, decidedAt: daysAgo(2),
        comment: "Assign Bhor Cement Agency - 15 day PDC terms", sourceType: "MATERIAL_REQUEST", sourceId: mrCement.id,
      },
      {
        firmId: firmA.id, projectId: p1.id, type: "MATERIAL_REQUEST",
        title: "TMT Steel Fe500D 8mm - 5 MT",
        payload: JSON.stringify({ materialName: "TMT Steel Fe500D 8mm", qty: 5, unit: "MT", urgency: "NORMAL", projectName: "Skyline Tower", requesterName: "Rahul Sharma" }),
        status: "APPROVED", requestedById: rahul.id, decidedById: kunal.id, decidedAt: daysAgo(1),
        comment: "Shree TMT rates are fine", sourceType: "MATERIAL_REQUEST", sourceId: mrSteel8.id,
      },
      {
        firmId: firmA.id, projectId: p2.id, type: "MATERIAL_REQUEST",
        title: "M-Sand - 120 Brass",
        payload: JSON.stringify({ materialName: "M-Sand", qty: 120, unit: "Brass", urgency: "NORMAL", projectName: "NH-48 Highway Package 3", requesterName: "Amit Patil" }),
        status: "APPROVED", requestedById: amit.id, decidedById: kunal.id, decidedAt: daysAgo(3),
        comment: "Konkan M-Sand - approved rate", sourceType: "MATERIAL_REQUEST", sourceId: mrMsand.id,
      },
      {
        firmId: firmA.id, projectId: p1.id, type: "MATERIAL_REQUEST",
        title: "TMT Steel Fe500D 25mm - 6 MT",
        payload: JSON.stringify({ materialName: "TMT Steel Fe500D 25mm", qty: 6, unit: "MT", urgency: "URGENT", projectName: "Skyline Tower", requesterName: "Rahul Sharma" }),
        status: "APPROVED", requestedById: rahul.id, decidedById: kunal.id, decidedAt: daysAgo(2),
        comment: "Transfer girder - do not delay", sourceType: "MATERIAL_REQUEST", sourceId: mrSteel25.id,
      },
      {
        firmId: firmA.id, projectId: p1.id, type: "MATERIAL_REQUEST",
        title: "TMT Steel Fe500D 16mm - 12 MT",
        payload: JSON.stringify({ materialName: "TMT Steel Fe500D 16mm", qty: 12, unit: "MT", urgency: "URGENT", projectName: "Skyline Tower", requesterName: "Rahul Sharma" }),
        status: "APPROVED", requestedById: rahul.id, decidedById: kunal.id, decidedAt: daysAgo(3),
        comment: "Pour on Saturday - delivery by Friday", sourceType: "MATERIAL_REQUEST", sourceId: mrSteel16.id,
      },
      {
        firmId: firmA.id, projectId: p1.id, type: "MATERIAL_REQUEST",
        title: "Red Bricks - 50000 Nos",
        payload: JSON.stringify({ materialName: "Red Bricks", qty: 50000, unit: "Nos", urgency: "NORMAL", projectName: "Skyline Tower", requesterName: "Rahul Sharma" }),
        status: "APPROVED", requestedById: rahul.id, decidedById: kunal.id, decidedAt: daysAgo(5),
        comment: "Ambojiraje - first class only", sourceType: "MATERIAL_REQUEST", sourceId: mrBricksA.id,
      },
      {
        firmId: firmA.id, projectId: p1.id, type: "MATERIAL_REQUEST",
        title: "PPC Cement - 400 Bags",
        payload: JSON.stringify({ materialName: "PPC Cement", qty: 400, unit: "Bags", urgency: "NORMAL", projectName: "Skyline Tower", requesterName: "Rahul Sharma" }),
        status: "APPROVED", requestedById: rahul.id, decidedById: kunal.id, decidedAt: daysAgo(6),
        comment: "Plaster mortar stock", sourceType: "MATERIAL_REQUEST", sourceId: mrRmcClosed.id,
      },
      {
        firmId: firmB.id, projectId: p5.id, type: "MATERIAL_REQUEST",
        title: "AAC Blocks 200mm - 1200 Nos",
        payload: JSON.stringify({ materialName: "AAC Blocks 200mm", qty: 1200, unit: "Nos", urgency: "NORMAL", projectName: "Riverdale Villas", requesterName: "Prakash Jadhav" }),
        status: "APPROVED", requestedById: prakash.id, decidedById: kunal2.id, decidedAt: daysAgo(1),
        comment: "Kolhapur Build Mart quote accepted", sourceType: "MATERIAL_REQUEST", sourceId: mrAAC.id,
      },
      {
        firmId: firmB.id, projectId: p5.id, type: "MATERIAL_REQUEST",
        title: "Vitrified Tiles 600x600 - 850 SqM",
        payload: JSON.stringify({ materialName: "Vitrified Tiles 600x600", qty: 850, unit: "SqM", urgency: "NORMAL", projectName: "Riverdale Villas", requesterName: "Prakash Jadhav" }),
        status: "APPROVED", requestedById: prakash.id, decidedById: kunal2.id, decidedAt: daysAgo(2),
        comment: "Double charged body only", sourceType: "MATERIAL_REQUEST", sourceId: mrTiles.id,
      },
    ],
  });

  // ---------------- APPROVALS (all PENDING) ----------------
  await prisma.approval.createMany({
    data: [
      {
        firmId: firmA.id,
        projectId: p1.id,
        type: "MATERIAL_REQUEST",
        title: "TMT Steel Fe500D 12mm - 8 MT",
        amount: null,
        payload: JSON.stringify({
          materialName: "TMT Steel Fe500D 12mm",
          qty: 8,
          unit: "MT",
          urgency: "URGENT",
          projectName: "Skyline Tower",
          requesterName: "Rahul Sharma",
        }),
        status: "PENDING",
        requestedById: rahul.id,
        sourceType: "MATERIAL_REQUEST",
        sourceId: mrSteel.id,
      },
      {
        firmId: firmA.id,
        projectId: p1.id,
        type: "PETTY_CASH_REFILL",
        title: "Petty cash refill - 15,000 (Skyline Tower)",
        amount: 15000,
        payload: JSON.stringify({
          projectName: "Skyline Tower",
          amount: 15000,
          reason: "Site canteen and chai paani expenses",
          requestedBy: "Vikram Rao",
        }),
        status: "PENDING",
        requestedById: vikas.id,
      },
      {
        firmId: firmA.id,
        projectId: p2.id,
        type: "PETTY_CASH_REFILL",
        title: "Petty cash refill - 8,000 (NH-48 Highway Package 3)",
        amount: 8000,
        payload: JSON.stringify({
          projectName: "NH-48 Highway Package 3",
          amount: 8000,
          reason: "Site canteen and chai paani expenses",
          requestedBy: "Amit Patil",
        }),
        status: "PENDING",
        requestedById: amit.id,
      },
      {
        firmId: firmA.id,
        projectId: p1.id,
        type: "FUEL_REQUEST",
        title: "Diesel refill 120L - JCB-04",
        amount: 9600,
        payload: JSON.stringify({
          machineCode: "JCB-04",
          liters: 120,
          ratePerLtr: 80,
          projectName: "Skyline Tower",
        }),
        status: "PENDING",
        requestedById: suresh.id,
      },
    ],
  });
  // ---------------- LEDGER ENTRIES ----------------
  // Targets: Skyline net (INFLOW - OUTFLOW) = +21,000,000 (~ +2.1 Cr)
  //          NH-48 net                    = -5,500,000  (~ -55 L)
  const accHead: Record<string, string> = {
    MATERIAL: "Material Purchase",
    LABOR: "Labour",
    MACHINERY: "Machinery & Hire",
    FUEL: "Fuel",
    PETTY: "Petty Cash",
    SUBCONTRACTOR: "Subcontractor",
    CLIENT_RECEIPT: "Client Receipt",
  };
  const led = (
    firmId: string,
    projectId: string,
    rows: Array<[number, "INFLOW" | "OUTFLOW", string, number, string, string, string]>
  ) =>
    rows.map(([days, type, category, amount, narration, voucherNo, createdById]) => ({
      firmId,
      projectId,
      date: daysAgo(days),
      accountHead: accHead[category],
      type,
      category,
      amount,
      narration,
      voucherNo,
      createdById,
    }));

  const ledgerA: Array<Record<string, unknown>> = [
    ...led(firmA.id, p1.id, [
      [12, "INFLOW", "CLIENT_RECEIPT", 35000000, "RA Bill 14 part payment received - Meridian Developers Pvt Ltd", "RCT-2025-0012", neha.id],
      [30, "INFLOW", "CLIENT_RECEIPT", 22000000, "RA Bill 13 receipt against invoice - Meridian Developers Pvt Ltd", "RCT-2025-0008", neha.id],
      [20, "OUTFLOW", "MATERIAL", 9500000, "M25 RMC pour - Block B Level 3 slab - Sanghvi RMC Pvt Ltd", "PAY-2025-0028", neha.id],
      [33, "OUTFLOW", "MATERIAL", 7200000, "TMT Fe500D steel 105 MT - Shree TMT Steel Traders", "PAY-2025-0019", neha.id],
      [10, "OUTFLOW", "MATERIAL", 3900000, "AAC blocks 200mm - 7200 nos - Ambojiraje Bricks Works", "PAY-2025-0034", neha.id],
      [26, "OUTFLOW", "MATERIAL", 745550, "OPC 53 cement 1450 bags, M-sand and 20mm aggregate", "PAY-2025-0023", neha.id],
      [15, "OUTFLOW", "LABOR", 4900000, "Weekly labour settlement - Block B & C crews", "PAY-2025-0030", neha.id],
      [29, "OUTFLOW", "LABOR", 3300000, "Fortnightly labour settlement - Block A & rebar crew", "PAY-2025-0021", neha.id],
      [18, "OUTFLOW", "MACHINERY", 1900000, "Boom pump 32m hire - Vishwa Equipment Rentals", "PAY-2025-0026", neha.id],
      [36, "OUTFLOW", "MACHINERY", 950000, "Tower hoist maintenance & spare parts", "PAY-2025-0014", neha.id],
      [8, "OUTFLOW", "FUEL", 620000, "Weekly diesel - JCB-04, TM-01 & water tanker", "PAY-2025-0035", neha.id],
      [22, "OUTFLOW", "FUEL", 380000, "Weekly diesel - JCB-04 & TH-07", "PAY-2025-0024", neha.id],
      [13, "OUTFLOW", "SUBCONTRACTOR", 2600000, "Shuttering subcontractor RA 05 - Block B slab work", "PAY-2025-0029", neha.id],
      [0, "OUTFLOW", "PETTY", 850, "Petty cash - morning tea for 40 workers", "PAY-2025-0041", vikas.id],
      [1, "OUTFLOW", "PETTY", 1400, "Petty cash - auto fare for sample delivery", "PAY-2025-0039", vikas.id],
      [5, "OUTFLOW", "PETTY", 2200, "Petty cash - consumables for plaster crew", "PAY-2025-0036", vikas.id],
    ]),
    ...led(firmA.id, p2.id, [
      [25, "INFLOW", "CLIENT_RECEIPT", 41000000, "RA Bill 8 receipt - NHAI PIU Kolhapur", "RCT-2025-0010", neha.id],
      [17, "OUTFLOW", "MATERIAL", 14800000, "Bitumen VG-30 bulk supply - 62 MT with OMC", "PAY-2025-0042", neha.id],
      [31, "OUTFLOW", "MATERIAL", 11200000, "WMM & DBM aggregate stockpile - Konkan M-Sand Suppliers", "PAY-2025-0037", neha.id],
      [9, "OUTFLOW", "MATERIAL", 3346750, "Culvert P1-P4 materials - cement, steel & shuttering consumables", "PAY-2025-0043", neha.id],
      [14, "OUTFLOW", "LABOR", 6800000, "Fortnightly road crew settlement - chainage 11+000 to 14+500", "PAY-2025-0038", neha.id],
      [21, "OUTFLOW", "MACHINERY", 3250000, "Excavator EXC-01 monthly rent - Vishwa Equipment Rentals", "PAY-2025-0031", neha.id],
      [7, "OUTFLOW", "FUEL", 2100000, "Diesel bulk indent - EXC-01, tippers, roller & water tanker", "PAY-2025-0040", neha.id],
      [34, "OUTFLOW", "SUBCONTRACTOR", 5000000, "Culvert construction subcontractor RA 02", "PAY-2025-0025", neha.id],
      [2, "OUTFLOW", "PETTY", 3250, "Petty cash - diesel can for plate compactor", "PAY-2025-0044", amit.id],
    ]),
    ...led(firmA.id, p3.id, [
      [16, "INFLOW", "CLIENT_RECEIPT", 1000000, "RA Bill 2 part receipt - Pune Municipal Corporation", "RCT-2025-0011", neha.id],
      [11, "OUTFLOW", "MATERIAL", 1850000, "Cement, TMT steel & bricks - ground floor columns", "PAY-2025-0045", neha.id],
      [19, "OUTFLOW", "MATERIAL", 640000, "Shuttering plates hire & consumables", "PAY-2025-0032", neha.id],
      [13, "OUTFLOW", "LABOR", 720000, "Weekly mason & helper crew settlement", "PAY-2025-0046", neha.id],
      [23, "OUTFLOW", "MACHINERY", 95000, "Concrete mixer & tower hoist hire - local", "PAY-2025-0033", neha.id],
      [4, "OUTFLOW", "FUEL", 48000, "Diesel - TH-07 & mixer engine", "PAY-2025-0047", neha.id],
      [0, "OUTFLOW", "PETTY", 650, "Petty cash - chai paani & site odds", "PAY-2025-0048", vikas.id],
    ]),
    ...led(firmA.id, p4.id, [
      [18, "INFLOW", "CLIENT_RECEIPT", 33040000, "RA Bill 5 full receipt - MahaMetro", "RCT-2025-0013", neha.id],
      [16, "OUTFLOW", "MATERIAL", 14200000, "Pile cap M30 concrete & rebar - Sanghvi RMC", "PAY-2025-0049", neha.id],
      [12, "OUTFLOW", "LABOR", 5600000, "Piling & pile cap crew fortnightly settlement", "PAY-2025-0050", neha.id],
      [20, "OUTFLOW", "MACHINERY", 3400000, "Boom pump & boring rig support - Vishwa Equipment Rentals", "PAY-2025-0051", neha.id],
      [6, "OUTFLOW", "FUEL", 1850000, "Diesel - piling rig & site fleet", "PAY-2025-0052", neha.id],
      [24, "OUTFLOW", "SUBCONTRACTOR", 4800000, "Piling subcontractor RA 04", "PAY-2025-0053", neha.id],
      [2, "OUTFLOW", "PETTY", 1250, "Petty cash - survey team refreshments", "PAY-2025-0054", vikas.id],
    ]),
  ];
  await prisma.ledgerEntry.createMany({ data: ledgerA as never });

  const ledgerB: Array<Record<string, unknown>> = [
    ...led(firmB.id, p5.id, [
      [10, "INFLOW", "CLIENT_RECEIPT", 2400000, "Invoice 7 part receipt - Riverdale Lifestyle LLP", "RCT-2025-0090", vikram2.id],
      [12, "OUTFLOW", "MATERIAL", 1450000, "RMC M20 & TMT steel - Villa 5-6 roof slabs", "PAY-2025-0090", vikram2.id],
      [25, "OUTFLOW", "MATERIAL", 480000, "Red bricks - 22,000 nos - Kolhapur Build Mart", "PAY-2025-0091", vikram2.id],
      [9, "OUTFLOW", "LABOR", 560000, "Weekly masonry & concreting crew settlement", "PAY-2025-0092", vikram2.id],
      [18, "OUTFLOW", "MACHINERY", 85000, "Tractor trolley & concrete mixer running charges", "PAY-2025-0093", vikram2.id],
      [5, "OUTFLOW", "FUEL", 42000, "Diesel - TR-02 & water pump set", "PAY-2025-0094", vikram2.id],
      [0, "OUTFLOW", "PETTY", 350, "Petty cash - courier for site documents", "PAY-2025-0095", prakash.id],
    ]),
    ...led(firmB.id, p6.id, [
      [14, "OUTFLOW", "MATERIAL", 2950000, "PEB steel structure phase 1 - Gagan Agro Infra", "PAY-2025-0096", vikram2.id],
      [8, "OUTFLOW", "LABOR", 410000, "Weekly erection crew settlement", "PAY-2025-0097", vikram2.id],
      [3, "OUTFLOW", "FUEL", 28000, "Diesel - welding sets & tractor trolley", "PAY-2025-0098", vikram2.id],
      [6, "OUTFLOW", "PETTY", 550, "Petty cash - site canteen supplies", "PAY-2025-0099", prakash.id],
    ]),
  ];
  await prisma.ledgerEntry.createMany({ data: ledgerB as never });

  // ---------------- CLIENT INVOICES ----------------
  await prisma.clientInvoice.createMany({
    data: [
      {
        firmId: firmA.id,
        projectId: p1.id,
        invoiceNo: "DE-GST-001/RA-14",
        invoiceDate: daysAgo(12),
        dueDate: daysAhead(20),
        baseAmount: 62000000,
        gstAmount: 11160000,
        totalAmount: 73160000,
        amountReceived: 35000000,
        tdsAmount: 1240000,
        retentionAmount: 3100000,
        status: "PART_PAID",
        notes: "RA 14 - structure work up to Level 3, Block B",
      },
      {
        firmId: firmA.id,
        projectId: p2.id,
        invoiceNo: "DE-GST-002/RA-09",
        invoiceDate: daysAgo(36),
        dueDate: daysAgo(6),
        baseAmount: 41000000,
        gstAmount: 7380000,
        totalAmount: 48380000,
        amountReceived: 0,
        tdsAmount: 820000,
        retentionAmount: 2050000,
        status: "OVERDUE",
        notes: "RA 09 - WMM layer & culvert works",
      },
      {
        firmId: firmA.id,
        projectId: p4.id,
        invoiceNo: "DE-GST-004/RA-05",
        invoiceDate: daysAgo(28),
        dueDate: daysAgo(8),
        baseAmount: 28000000,
        gstAmount: 5040000,
        totalAmount: 33040000,
        amountReceived: 33040000,
        tdsAmount: 560000,
        retentionAmount: 0,
        status: "PAID",
        notes: "RA 05 - piling completion & pile caps 60%",
      },
      {
        firmId: firmA.id,
        projectId: p3.id,
        invoiceNo: "DE-GST-003/RA-02",
        invoiceDate: daysAgo(18),
        dueDate: daysAhead(12),
        baseAmount: 2200000,
        gstAmount: 396000,
        totalAmount: 2596000,
        amountReceived: 1000000,
        tdsAmount: 44000,
        retentionAmount: 110000,
        status: "PART_PAID",
        notes: "RA 02 - plinth & ground floor structure",
      },
      {
        firmId: firmB.id,
        projectId: p5.id,
        invoiceNo: "DE-NG-001/INV-07",
        invoiceDate: daysAgo(10),
        dueDate: daysAhead(25),
        baseAmount: 4800000,
        gstAmount: 0,
        totalAmount: 4800000,
        amountReceived: 2400000,
        tdsAmount: 0,
        retentionAmount: 0,
        status: "PART_PAID",
        notes: "Invoice 7 - Villa 4 & 5 structure milestone",
      },
      {
        firmId: firmB.id,
        projectId: p6.id,
        invoiceNo: "DE-NG-002/INV-03",
        invoiceDate: daysAgo(5),
        dueDate: daysAhead(18),
        baseAmount: 1250000,
        gstAmount: 0,
        totalAmount: 1250000,
        amountReceived: 0,
        tdsAmount: 0,
        retentionAmount: 0,
        status: "ISSUED",
        notes: "Invoice 3 - steel erection phase progress",
      },
    ],
  });

  // ---------------- PETTY CASH ----------------
  await prisma.pettyCashEntry.createMany({
    data: [
      { firmId: firmA.id, projectId: p1.id, date: daysAgo(10), category: "Wallet Refill", amount: 20000, description: "Petty cash wallet refill", type: "REFILL", enteredById: vikas.id },
      { firmId: firmA.id, projectId: p1.id, date: daysAgo(0), category: "Tea & Snacks", amount: 850, description: "Morning tea for 40 workers", type: "EXPENSE", enteredById: vikas.id },
      { firmId: firmA.id, projectId: p1.id, date: daysAgo(1), category: "Transport", amount: 1400, description: "Auto fare for sample delivery", type: "EXPENSE", enteredById: vikas.id },
      { firmId: firmA.id, projectId: p1.id, date: daysAgo(5), category: "Consumables", amount: 2200, description: "Consumables for plaster crew - trowels, floats & thread", type: "EXPENSE", enteredById: vikas.id },
      { firmId: firmA.id, projectId: p2.id, date: daysAgo(5), category: "Wallet Refill", amount: 10000, description: "Petty cash wallet refill", type: "REFILL", enteredById: amit.id },
      { firmId: firmA.id, projectId: p2.id, date: daysAgo(2), category: "Fuel", amount: 3250, description: "Diesel can for plate compactor & chain saw", type: "EXPENSE", enteredById: amit.id },
      { firmId: firmB.id, projectId: p5.id, date: daysAgo(8), category: "Wallet Refill", amount: 5000, description: "Petty cash wallet refill", type: "REFILL", enteredById: prakash.id },
      { firmId: firmB.id, projectId: p5.id, date: daysAgo(0), category: "Courier", amount: 350, description: "Courier for site documents", type: "EXPENSE", enteredById: prakash.id },
    ],
  });

  // ---------------- ATTENDANCE RECORDS ----------------
  await prisma.attendanceRecord.createMany({
    data: [
      {
        firmId: firmA.id,
        projectId: p1.id,
        date: daysAgo(0),
        shift: "DAY",
        countsJson: JSON.stringify({ Mistri: 6, Helper: 12, Mazdoor: 8, "Bar Bender": 4 }),
        totalWorkers: 30,
        groupPhotoUrl: demo("attendance-group.jpg"),
        lat: 18.5646,
        lng: 73.7772,
        note: "Block B & C zones - slab preparation",
        enteredById: rahul.id,
      },
      {
        firmId: firmA.id,
        projectId: p1.id,
        date: daysAgo(1),
        shift: "DAY",
        countsJson: JSON.stringify({ Mistri: 5, Helper: 11, Mazdoor: 9, "Bar Bender": 5 }),
        totalWorkers: 30,
        groupPhotoUrl: demo("attendance-group.jpg"),
        lat: 18.5646,
        lng: 73.7772,
        note: "Block B slab rebar & shuttering",
        enteredById: rahul.id,
      },
      {
        firmId: firmA.id,
        projectId: p2.id,
        date: daysAgo(1),
        shift: "DAY",
        countsJson: JSON.stringify({ Mazdoor: 10, Operator: 3, Fitter: 2, Helper: 6 }),
        totalWorkers: 21,
        groupPhotoUrl: demo("attendance-group.jpg"),
        lat: 16.7065,
        lng: 74.2455,
        note: "WMM laying crew - chainage 13+000",
        enteredById: amit.id,
      },
      {
        firmId: firmB.id,
        projectId: p5.id,
        date: daysAgo(0),
        shift: "DAY",
        countsJson: JSON.stringify({ Mistri: 4, Mason: 6, Helper: 8 }),
        totalWorkers: 18,
        groupPhotoUrl: demo("attendance-group.jpg"),
        lat: 16.7031,
        lng: 74.2388,
        note: "Villa 5-7 masonry & plaster crews",
        enteredById: prakash.id,
      },
    ],
  });

  // ---------------- STAFF ATTENDANCE ----------------
  await prisma.staffAttendance.createMany({
    data: [
      { firmId: firmA.id, userId: rajesh.id, date: daysAgo(0), mode: "SITE", checkInAt: todayAt(0, 8, 40) },
      { firmId: firmA.id, userId: vikas.id, date: daysAgo(0), mode: "OFFICE", checkInAt: todayAt(0, 9, 5) },
    ],
  });

  // ---------------- PROGRESS ENTRIES ----------------
  await prisma.progressEntry.createMany({
    data: [
      {
        firmId: firmA.id,
        projectId: p1.id,
        milestoneId: msP1?.id ?? null,
        date: daysAgo(0),
        percent: 3,
        workDescription: "Columns cast up to level 3 lintel, Block B",
        enteredById: rahul.id,
      },
      {
        firmId: firmA.id,
        projectId: p2.id,
        milestoneId: msP2?.id ?? null,
        date: daysAgo(1),
        percent: 1.5,
        workDescription: "WMM laying chainage 12+400 to 13+200",
        enteredById: amit.id,
      },
    ],
  });

  // ---------------- SITE PHOTOS ----------------
  await prisma.sitePhoto.createMany({
    data: [
      { firmId: firmA.id, projectId: p1.id, url: demo("skyline-slab-pour.jpg"), lat: 18.5648, lng: 73.7774, category: "SLAB", caption: "Block B Level 3 slab - pour in progress zone 2", uploadedById: rahul.id, createdAt: daysAgo(0) },
      { firmId: firmA.id, projectId: p1.id, url: demo("skyline-steel-staging.jpg"), lat: 18.5639, lng: 73.7765, category: "STEEL", caption: "Rebar staging area Block A - Fe500D 16mm bundles", uploadedById: rahul.id, createdAt: daysAgo(3) },
      { firmId: firmA.id, projectId: p1.id, url: demo("skyline-safety-meeting.jpg"), lat: 18.5642, lng: 73.7769, category: "SAFETY", caption: "Weekly safety toolbox meeting - all crews", uploadedById: vikas.id, createdAt: daysAgo(6) },
      { firmId: firmA.id, projectId: p2.id, url: demo("nh48-wmm-laying.jpg"), lat: 16.7062, lng: 74.2441, category: "PROGRESS", caption: "WMM laying chainage 13+000 - cross section ready for checks", uploadedById: amit.id, createdAt: daysAgo(1) },
      { firmId: firmB.id, projectId: p5.id, url: demo("riverdale-brickwork.jpg"), lat: 16.703, lng: 74.2391, category: "PROGRESS", caption: "Villa 5 brick work in progress - ground floor", uploadedById: prakash.id, createdAt: daysAgo(2) },
    ],
  });

  // ---------------- DOCUMENTS ----------------
  await prisma.document.createMany({
    data: [
      { firmId: firmA.id, projectId: p1.id, name: "Approvals/Commencement Certificate v2.pdf", folder: "Approvals", version: 2, url: demoDoc("doc-cc-v2.pdf"), mimeType: "application/pdf", sizeBytes: 412640, uploadedById: rajesh.id, createdAt: utcDate(2024, 5, 20) },
      { firmId: firmA.id, projectId: p1.id, name: "Contracts/Main Agreement signed.pdf", folder: "Contracts", version: 1, url: demoDoc("doc-main-agreement.pdf"), mimeType: "application/pdf", sizeBytes: 1054300, uploadedById: rajesh.id, createdAt: utcDate(2024, 6, 1) },
      { firmId: firmA.id, projectId: p1.id, name: "Insurance/CAR Policy.pdf", folder: "Insurance", version: 1, url: demoDoc("doc-car-policy.pdf"), mimeType: "application/pdf", sizeBytes: 884210, expiryDate: daysAhead(120), uploadedById: rajesh.id, createdAt: utcDate(2024, 6, 15) },
      { firmId: firmA.id, projectId: p1.id, name: "Consents/PCB Consent.pdf", folder: "Consents", version: 1, url: demoDoc("doc-pcb-consent.pdf"), mimeType: "application/pdf", sizeBytes: 226090, expiryDate: daysAhead(18), uploadedById: rajesh.id, createdAt: utcDate(2025, 3, 10) },
      { firmId: firmA.id, projectId: p2.id, name: "Contracts/Contract Agreement.pdf", folder: "Contracts", version: 1, url: demoDoc("doc-nh48-agreement.pdf"), mimeType: "application/pdf", sizeBytes: 1732540, uploadedById: rajesh.id, createdAt: utcDate(2024, 2, 15) },
      { firmId: firmA.id, projectId: p2.id, name: "Insurance/CAR Policy.pdf", folder: "Insurance", version: 1, url: demoDoc("doc-nh48-car-policy.pdf"), mimeType: "application/pdf", sizeBytes: 965320, expiryDate: daysAhead(45), uploadedById: rajesh.id, createdAt: utcDate(2024, 2, 20) },
    ],
  });

  // ---------------- TASKS + ASSIGNMENTS ----------------
  const t1 = await prisma.task.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      title: "Pour slab - Block B Level 3",
      description: "Coordinate with RMC plant, ensure vibrator and standby pump available. Photo proof after finish.",
      priority: "HIGH",
      deadline: todayAt(0, 17, 0),
      photoProofRequired: true,
      createdById: rajesh.id,
      status: "OPEN",
    },
  });
  const t2 = await prisma.task.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      title: "Arrange 50 bags cement for plaster crew",
      description: "Issue from main store againstindent slip; plaster crew works Block C 2nd floor.",
      priority: "NORMAL",
      deadline: todayAt(0, 12, 0),
      photoProofRequired: true,
      createdById: rajesh.id,
      status: "OPEN",
    },
  });
  const t3 = await prisma.task.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      title: "Check shuttering material stock at Block C",
      description: "Count steel shuttering plates and props; report shortfall against next pour plan.",
      priority: "LOW",
      deadline: todayAt(-1, 17, 0),
      photoProofRequired: true,
      createdById: rajesh.id,
      status: "COMPLETED",
    },
  });
  const t4 = await prisma.task.create({
    data: {
      firmId: firmB.id,
      projectId: p5.id,
      title: "Mark setting out for Villa 7 foundation",
      description: "Mark footing centres per approved GAD, get level check from Vikram before excavation.",
      priority: "NORMAL",
      deadline: todayAt(1, 17, 0),
      photoProofRequired: true,
      createdById: vikram2.id,
      status: "OPEN",
    },
  });

  await prisma.taskAssignment.createMany({
    data: [
      { firmId: firmA.id, taskId: t1.id, userId: rahul.id, status: "PENDING" },
      { firmId: firmA.id, taskId: t2.id, userId: rahul.id, status: "PENDING" },
      {
        firmId: firmA.id,
        taskId: t3.id,
        userId: amit.id,
        status: "COMPLETED",
        proofPhotoUrl: demo("task-proof.jpg"),
        completedAt: daysAgo(1),
        verifiedById: rajesh.id,
        verifiedAt: daysAgo(1),
      },
      { firmId: firmB.id, taskId: t4.id, userId: prakash.id, status: "PENDING" },
    ],
  });

  // ---------------- VERIFICATION REQUEST ----------------
  await prisma.verificationRequest.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      requestedById: rajesh.id,
      assignedToId: rahul.id,
      question: "Confirm current rebar stock at Block A staging area",
      status: "OPEN",
    },
  });

  // ---------------- DELEGATION ----------------
  await prisma.delegation.create({
    data: {
      firmId: firmA.id,
      managerId: rajesh.id,
      maxAmount: 500000,
      projectIds: JSON.stringify([p1.id, p2.id]),
      expiresAt: daysAhead(3),
      active: true,
      grantedById: kunal.id,
    },
  });

  // =====================================================================
  //  PROCUREMENT, BANKING & GROUND REALITY (new modules)
  //  Purchase orders / GRNs / Vendor invoices / Gate passes / Banks &
  //  loans / Subcontractors & bills / Scrap sales / Govt file tracker
  // =====================================================================

  // Vendor id lookups (VendorMaster rows created above via createMany)
  const vendorRows = await prisma.vendorMaster.findMany();
  const vendorIdOf = (firmId: string, name: string) => {
    const v = vendorRows.find((x) => x.firmId === firmId && x.name === name);
    if (!v) throw new Error(`VendorMaster row not found: ${name}`);
    return v.id;
  };

  // ---------------- PURCHASE ORDERS (Firm A) ----------------
  const poSteel = await prisma.purchaseOrder.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      poNumber: "PO-2026-0001",
      vendorId: vendorIdOf(firmA.id, "Shree TMT Steel Traders"),
      vendorName: "Shree TMT Steel Traders",
      materialName: "TMT Steel Fe500D 16mm",
      qty: 40,
      unit: "MT",
      rate: 64500,
      totalAmount: 2_580_000,
      gstAmount: 464_400,
      status: "PENDING",
      expectedDate: daysAhead(12),
      notes: "Slab rebar requirement - Block C levels 4 to 6",
      createdById: rajesh.id,
      createdAt: daysAgo(2),
    },
  });
  const poCement = await prisma.purchaseOrder.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      poNumber: "PO-2026-0002",
      vendorId: vendorIdOf(firmA.id, "Bhor Cement Agency"),
      vendorName: "Bhor Cement Agency",
      materialName: "OPC 53 Grade Cement",
      qty: 3000,
      unit: "Bags",
      rate: 405,
      totalAmount: 1_215_000,
      gstAmount: 218_700,
      status: "PENDING",
      expectedDate: daysAhead(7),
      notes: "Cement for Block B slab pours & masonry - 15 days PDC terms",
      createdById: rahul.id,
      createdAt: daysAgo(1),
    },
  });
  const poMsand = await prisma.purchaseOrder.create({
    data: {
      firmId: firmA.id,
      projectId: p2.id,
      poNumber: "PO-2026-0003",
      vendorId: vendorIdOf(firmA.id, "Konkan M-Sand Suppliers"),
      vendorName: "Konkan M-Sand Suppliers",
      materialName: "M-Sand",
      qty: 160,
      unit: "Brass",
      rate: 4150,
      totalAmount: 664_000,
      gstAmount: 119_520,
      status: "APPROVED",
      expectedDate: daysAhead(4),
      notes: "M-Sand for WMM shoulders & culvert backfilling",
      createdById: amit.id,
      createdAt: daysAgo(12),
    },
  });
  const poRmc = await prisma.purchaseOrder.create({
    data: {
      firmId: firmA.id,
      projectId: p4.id,
      poNumber: "PO-2026-0004",
      vendorId: vendorIdOf(firmA.id, "Sanghvi RMC Pvt Ltd"),
      vendorName: "Sanghvi RMC Pvt Ltd",
      materialName: "Ready Mix Concrete M30",
      qty: 800,
      unit: "CuM",
      rate: 4900,
      totalAmount: 3_920_000,
      gstAmount: 705_600,
      status: "APPROVED",
      expectedDate: daysAgo(9),
      notes: "Pile cap M30 pours - phase 2 pour schedule agreed with batching plant",
      createdById: rajesh.id,
      createdAt: daysAgo(14),
    },
  });
  const poCementSchool = await prisma.purchaseOrder.create({
    data: {
      firmId: firmA.id,
      projectId: p3.id,
      poNumber: "PO-2026-0005",
      vendorId: vendorIdOf(firmA.id, "Bhor Cement Agency"),
      vendorName: "Bhor Cement Agency",
      materialName: "OPC 53 Grade Cement",
      qty: 1200,
      unit: "Bags",
      rate: 400,
      totalAmount: 480_000,
      gstAmount: 86_400,
      status: "DELIVERED",
      expectedDate: daysAgo(15),
      notes: "Ground floor columns & slab - full receipt confirmed at gate",
      createdById: rahul.id,
      createdAt: daysAgo(20),
    },
  });
  await prisma.purchaseOrder.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      poNumber: "PO-2026-0006",
      vendorId: vendorIdOf(firmA.id, "Ambojiraje Bricks Works"),
      vendorName: "Ambojiraje Bricks Works",
      materialName: "Red Bricks",
      qty: 50000,
      unit: "Nos",
      rate: 12.5,
      totalAmount: 625_000,
      gstAmount: 112_500,
      status: "REJECTED",
      expectedDate: daysAhead(6),
      notes: "Rejected - rate above market benchmark; revised quotation called for",
      createdById: rajesh.id,
      createdAt: daysAgo(4),
    },
  });

  // ---------------- GATE PASSES (Firm A: 3 inward + 2 outward) ----------------
  const gpInSteel = await prisma.gatePass.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      type: "INWARD",
      passNumber: "GP-IN-2026-0001",
      vehicleNumber: "MH 12 AB 4521",
      party: "Shree TMT Steel Traders",
      material: "TMT Steel Fe500D 16mm - 12 MT",
      purpose: "Site delivery - Block C rebar",
      grossWeight: 19.48,
      tareWeight: 7.46,
      netWeight: 12.02,
      weighbridgePhotoUrl: demo("gp-in-0001-weighbridge.jpg"),
      status: "REGISTERED",
      createdById: vikas.id,
      createdAt: daysAgo(3),
    },
  });
  const gpInCement = await prisma.gatePass.create({
    data: {
      firmId: firmA.id,
      projectId: p3.id,
      type: "INWARD",
      passNumber: "GP-IN-2026-0002",
      vehicleNumber: "MH 14 CD 8873",
      party: "Bhor Cement Agency",
      material: "OPC 53 Grade Cement - 1200 Bags",
      purpose: "Site delivery - ground floor columns",
      grossWeight: 72.4,
      tareWeight: 12.2,
      netWeight: 60.2,
      weighbridgePhotoUrl: null,
      status: "REGISTERED",
      createdById: rahul.id,
      createdAt: daysAgo(16),
    },
  });
  const gpInMsand = await prisma.gatePass.create({
    data: {
      firmId: firmA.id,
      projectId: p2.id,
      type: "INWARD",
      passNumber: "GP-IN-2026-0003",
      vehicleNumber: "MH 42 KL 4418",
      party: "Konkan M-Sand Suppliers",
      material: "M-Sand - tipper load 6 Brass",
      purpose: "WMM shoulder & backfill material",
      grossWeight: 36.8,
      tareWeight: 9.6,
      netWeight: 27.2,
      weighbridgePhotoUrl: demo("gp-in-0003-weighbridge.jpg"),
      status: "REGISTERED",
      createdById: amit.id,
      createdAt: daysAgo(8),
    },
  });
  const gpOutScrap = await prisma.gatePass.create({
    data: {
      firmId: firmA.id,
      projectId: p2.id,
      type: "OUTWARD",
      passNumber: "GP-OUT-2026-0001",
      vehicleNumber: "MH 42 TR 9032",
      party: "Kolhapur Steel & Scrap Mart",
      material: "Scrap steel - cut pieces & binding wire - 3.4 MT",
      purpose: "Sale of scrap material to approved buyer",
      grossWeight: 14.9,
      tareWeight: 11.5,
      netWeight: 3.4,
      weighbridgePhotoUrl: demo("gp-out-0001-weighbridge.jpg"),
      status: "APPROVED",
      decidedById: kunal.id,
      decidedAt: daysAgo(2),
      createdById: amit.id,
      createdAt: daysAgo(3),
    },
  });
  const gpOutBags = await prisma.gatePass.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      type: "OUTWARD",
      passNumber: "GP-OUT-2026-0002",
      vehicleNumber: "MH 12 QP 7788",
      party: "Sai Scrap Traders",
      material: "Empty cement bags - 1800 Nos",
      purpose: "Sale of empty bags - scrap disposal",
      grossWeight: 0.35,
      tareWeight: 0.15,
      netWeight: 0.2,
      weighbridgePhotoUrl: demo("gp-out-0002-weighbridge.jpg"),
      status: "PENDING_APPROVAL",
      createdById: rahul.id,
      createdAt: daysAgo(0),
    },
  });

  // ---------------- GOODS RECEIPTS (Firm A) ----------------
  const grnCement = await prisma.goodsReceipt.create({
    data: {
      firmId: firmA.id,
      projectId: p3.id,
      poId: poCementSchool.id,
      grnNumber: "GRN-2026-0001",
      vendorName: "Bhor Cement Agency",
      materialName: "OPC 53 Grade Cement",
      qtyReceived: 1200,
      unit: "Bags",
      invoiceNumber: "VSI/2526/0126",
      invoiceAmount: 566_400,
      gatePassId: gpInCement.id,
      note: "Full receipt against PO-2026-0005; weighment slip & bag count verified",
      receivedById: rahul.id,
      createdAt: daysAgo(15),
    },
  });
  const grnMsand = await prisma.goodsReceipt.create({
    data: {
      firmId: firmA.id,
      projectId: p2.id,
      poId: poMsand.id,
      grnNumber: "GRN-2026-0002",
      vendorName: "Konkan M-Sand Suppliers",
      materialName: "M-Sand",
      qtyReceived: 105,
      unit: "Brass",
      invoiceNumber: "VSI/2526/0151",
      invoiceAmount: 783_520,
      gatePassId: null,
      note: "Part receipt 105 Brass against PO-2026-0003 (160 Brass ordered); vendor billed full quantity - mismatch flagged",
      receivedById: amit.id,
      createdAt: daysAgo(5),
    },
  });
  const grnRmc = await prisma.goodsReceipt.create({
    data: {
      firmId: firmA.id,
      projectId: p4.id,
      poId: poRmc.id,
      grnNumber: "GRN-2026-0003",
      vendorName: "Sanghvi RMC Pvt Ltd",
      materialName: "Ready Mix Concrete M30",
      qtyReceived: 800,
      unit: "CuM",
      invoiceNumber: "VSI/2526/0143",
      invoiceAmount: 4_625_600,
      gatePassId: null,
      note: "Full receipt across 27 transit mixer trips; batch slips & cube test reports attached",
      receivedById: amit.id,
      createdAt: daysAgo(9),
    },
  });

  // ---------------- VENDOR INVOICES (Firm A) ----------------
  await prisma.vendorInvoice.createMany({
    data: [
      {
        firmId: firmA.id,
        projectId: p4.id,
        poId: poRmc.id,
        grnId: grnRmc.id,
        vendorName: "Sanghvi RMC Pvt Ltd",
        invoiceNumber: "VSI/2526/0143",
        invoiceDate: daysAgo(9),
        baseAmount: 3_920_000,
        gstAmount: 705_600,
        totalAmount: 4_625_600,
        status: "MATCHED",
        matchNote: "3-way match OK - PO-2026-0004 / GRN-2026-0003 / invoice total within tolerance",
        paidAmount: 0,
        createdById: neha.id,
        createdAt: daysAgo(9),
      },
      {
        firmId: firmA.id,
        projectId: p2.id,
        poId: poMsand.id,
        grnId: grnMsand.id,
        vendorName: "Konkan M-Sand Suppliers",
        invoiceNumber: "VSI/2526/0151",
        invoiceDate: daysAgo(6),
        baseAmount: 664_000,
        gstAmount: 119_520,
        totalAmount: 783_520,
        status: "MISMATCH",
        matchNote: "Qty mismatch - invoice billed 160 Brass vs GRN-2026-0002 received 105 Brass; debit note proposed",
        paidAmount: 0,
        createdById: neha.id,
        createdAt: daysAgo(6),
      },
      {
        firmId: firmA.id,
        projectId: p3.id,
        poId: poCementSchool.id,
        grnId: grnCement.id,
        vendorName: "Bhor Cement Agency",
        invoiceNumber: "VSI/2526/0126",
        invoiceDate: daysAgo(14),
        baseAmount: 480_000,
        gstAmount: 86_400,
        totalAmount: 566_400,
        status: "PART_PAID",
        matchNote: "Matched with PO-2026-0005 / GRN-2026-0001; 50% paid via PDC, balance on 15-day terms",
        paidAmount: 283_200,
        createdById: neha.id,
        createdAt: daysAgo(14),
      },
      {
        firmId: firmA.id,
        projectId: p2.id,
        poId: null,
        grnId: null,
        vendorName: "Shakti Transport Services",
        invoiceNumber: "VSI/2526/0157",
        invoiceDate: daysAgo(3),
        baseAmount: 185_000,
        gstAmount: 33_300,
        totalAmount: 218_300,
        status: "PENDING",
        matchNote: "Tipper fleet hire for WMM & culvert work - awaiting trip-sheet reconciliation",
        paidAmount: 0,
        createdById: neha.id,
        createdAt: daysAgo(3),
      },
    ],
  });

  // ---------------- PURCHASE ORDER (Firm B, non-GST) ----------------
  await prisma.purchaseOrder.create({
    data: {
      firmId: firmB.id,
      projectId: p6.id,
      poNumber: "PO-2026-0007",
      vendorId: vendorIdOf(firmB.id, "Kolhapur Build Mart"),
      vendorName: "Kolhapur Build Mart",
      materialName: "Metal Roofing Sheets 0.5mm",
      qty: 3600,
      unit: "SqM",
      rate: 745,
      totalAmount: 2_682_000,
      gstAmount: 0,
      status: "APPROVED",
      expectedDate: daysAhead(10),
      notes: "Roofing sheets & gutters - north bay supply for Kagal shed",
      createdById: vikram2.id,
      createdAt: daysAgo(3),
    },
  });

  // ---------------- BANK ACCOUNTS ----------------
  await prisma.bankAccount.createMany({
    data: [
      { firmId: firmA.id, bankName: "HDFC Bank", accountNumber: "50200045891234", ifsc: "HDFC0000123", accountType: "CURRENT", openingBalance: 5_000_000, currentBalance: 8_452_300 },
      { firmId: firmA.id, bankName: "State Bank of India", accountNumber: "38471056293", ifsc: "SBIN0003847", accountType: "CURRENT", openingBalance: 2_000_000, currentBalance: 3_118_900 },
      { firmId: firmA.id, bankName: "ICICI Bank", accountNumber: "004205012233", ifsc: "ICIC0000042", accountType: "OVERDRAFT", openingBalance: 0, currentBalance: -1_865_400 },
      { firmId: firmB.id, bankName: "Bank of Maharashtra", accountNumber: "601220458901", ifsc: "MAHB0000601", accountType: "CURRENT", openingBalance: 500_000, currentBalance: 1_864_200 },
    ],
  });

  // ---------------- LOANS + EMI SCHEDULES (Firm A) ----------------
  // Creates the loan, generates the full reducing-balance EMI schedule and
  // syncs emiAmount/outstanding back onto the loan row.
  const mkLoanWithEmis = async (opts: {
    firmId: string;
    name: string;
    loanType: string;
    bankName: string;
    linkedProjectId: string | null;
    sanctionedAmount: number;
    interestRate: number;
    emiDueDay: number;
    startDate: Date;
    tenureMonths: number;
    collateral: string;
    notes: string;
    firstDueDaysAgo: number;
    paidCount: number;
  }) => {
    const loan = await prisma.loan.create({
      data: {
        firmId: opts.firmId,
        name: opts.name,
        loanType: opts.loanType,
        bankName: opts.bankName,
        linkedProjectId: opts.linkedProjectId,
        sanctionedAmount: opts.sanctionedAmount,
        outstanding: opts.sanctionedAmount,
        interestRate: opts.interestRate,
        emiAmount: 0,
        emiDueDay: opts.emiDueDay,
        startDate: opts.startDate,
        tenureMonths: opts.tenureMonths,
        status: "ACTIVE",
        collateral: opts.collateral,
        notes: opts.notes,
      },
    });
    const r = opts.interestRate / 1200;
    const emi = Math.round(
      (opts.sanctionedAmount * r * Math.pow(1 + r, opts.tenureMonths)) /
        (Math.pow(1 + r, opts.tenureMonths) - 1),
    );
    let scheduleBalance = opts.sanctionedAmount; // projected balance for split
    let paidPrincipal = 0; // principal actually settled (for loan outstanding)
    const emis: Array<Record<string, unknown>> = [];
    for (let i = 1; i <= opts.tenureMonths; i++) {
      const interestPart = Math.round(scheduleBalance * r);
      let principalPart = emi - interestPart;
      let amount = emi;
      if (i === opts.tenureMonths) {
        principalPart = scheduleBalance;
        amount = principalPart + interestPart;
      }
      scheduleBalance -= principalPart;
      const dueDate = daysAgo(opts.firstDueDaysAgo - (i - 1) * 30);
      const isPaid = i <= opts.paidCount;
      if (isPaid) paidPrincipal += principalPart;
      emis.push({
        firmId: opts.firmId,
        loanId: loan.id,
        emiNumber: i,
        dueDate,
        amount,
        principalPart,
        interestPart,
        isPaid,
        paidDate: isPaid ? new Date(dueDate.getTime() + 2 * DAY) : null,
      });
    }
    await prisma.loanEmi.createMany({ data: emis as never });
    await prisma.loan.update({
      where: { id: loan.id },
      data: { emiAmount: emi, outstanding: opts.sanctionedAmount - paidPrincipal },
    });
    return loan;
  };

  // Term loan Rs 2.5 Cr @ 9.6% for 60 months (reducing balance EMI ~ Rs 5.26 L)
  await mkLoanWithEmis({
    firmId: firmA.id,
    name: "HDFC Term Loan - Skyline Tower",
    loanType: "TERM_LOAN",
    bankName: "HDFC Bank",
    linkedProjectId: p1.id,
    sanctionedAmount: 25_000_000,
    interestRate: 9.6,
    emiDueDay: 5,
    startDate: daysAgo(200),
    tenureMonths: 60,
    collateral: "Equitable mortgage of Skyline Tower project land, Baner Pune",
    notes: "Project-linked term loan for Skyline Tower structure package. Reducing-balance EMI schedule; first 6 EMIs paid.",
    firstDueDaysAgo: 170,
    paidCount: 6,
  });
  // Equipment loan Rs 85 L @ 10.5% for 48 months for JCB-04
  await mkLoanWithEmis({
    firmId: firmA.id,
    name: "Equipment Loan - JCB 3DX (JCB-04)",
    loanType: "EQUIPMENT",
    bankName: "Cholamandalam Investment & Finance",
    linkedProjectId: p1.id,
    sanctionedAmount: 8_500_000,
    interestRate: 10.5,
    emiDueDay: 10,
    startDate: daysAgo(130),
    tenureMonths: 48,
    collateral: "Hypothecation of JCB 3DX Xtra EcoMaster (machine JCB-04)",
    notes: "Equipment loan for JCB-04 purchase. First 3 EMIs paid; next EMI due this month.",
    firstDueDaysAgo: 100,
    paidCount: 3,
  });

  // ---------------- SUBCONTRACTORS ----------------
  const subRaj = await prisma.subcontractor.create({
    data: { firmId: firmA.id, name: "Raj Mistri & Co", trade: "Masonry", phone: "+91 98220 52101", gstin: "27AAJPR1234M1Z8", pan: "AAJPR1234M", tdsRate: 1, retentionPercent: 5 },
  });
  const subShuttering = await prisma.subcontractor.create({
    data: { firmId: firmA.id, name: "Shuttering Associates", trade: "Shuttering", phone: "+91 98220 52102", gstin: "27AAGFS2211P1Z9", pan: "AAGFS2211P", tdsRate: 2, retentionPercent: 7.5 },
  });
  const subJalsingh = await prisma.subcontractor.create({
    data: { firmId: firmA.id, name: "Jalsingh Electricals", trade: "Electrical", phone: "+91 98220 52103", gstin: "27AAKCJ9087L1Z4", pan: "AAKCJ9087L", tdsRate: 1, retentionPercent: 5 },
  });
  const subPatankar = await prisma.subcontractor.create({
    data: { firmId: firmB.id, name: "Patankar Constructions", trade: "Civil & Masonry", phone: "+91 98330 52111", pan: "AAFPC4451K", tdsRate: 1, retentionPercent: 5 },
  });

  // ---------------- SUBCONTRACTOR BILLS ----------------
  // netWork = gross - deductions; tds = netWork*tdsRate/100;
  // retention = netWork*retentionPercent/100; netPayable = netWork - tds - retention
  await prisma.subcontractorBill.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      subcontractorId: subRaj.id,
      month: "2025-12",
      grossWork: 1_850_000,
      materialDeduction: 120_000,
      machineryDeduction: 45_000,
      advanceDeduction: 0,
      tdsAmount: 16_850,
      retentionAmount: 84_250,
      netPayable: 1_583_900,
      status: "APPROVED",
      approvedById: kunal.id,
      note: "RA 12 - Block B & C masonry, plaster starts",
    },
  });
  const scbShuttering = await prisma.subcontractorBill.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      subcontractorId: subShuttering.id,
      month: "2026-01",
      grossWork: 2_240_000,
      materialDeduction: 0,
      machineryDeduction: 210_000,
      advanceDeduction: 150_000,
      tdsAmount: 37_600,
      retentionAmount: 141_000,
      netPayable: 1_701_400,
      status: "PENDING",
      note: "RA 13 - slab shuttering & staging, Block B Level 3",
    },
  });
  await prisma.subcontractorBill.create({
    data: {
      firmId: firmA.id,
      projectId: p3.id,
      subcontractorId: subJalsingh.id,
      month: "2025-12",
      grossWork: 640_000,
      materialDeduction: 85_000,
      machineryDeduction: 0,
      advanceDeduction: 0,
      tdsAmount: 5_550,
      retentionAmount: 27_750,
      netPayable: 521_700,
      status: "PAID",
      approvedById: kunal.id,
      note: "Conduit & wiring first fix - ground floor, paid via NEFT",
    },
  });
  await prisma.subcontractorBill.create({
    data: {
      firmId: firmB.id,
      projectId: p5.id,
      subcontractorId: subPatankar.id,
      month: "2026-01",
      grossWork: 780_000,
      materialDeduction: 60_000,
      machineryDeduction: 25_000,
      advanceDeduction: 0,
      tdsAmount: 6_950,
      retentionAmount: 34_750,
      netPayable: 653_300,
      status: "APPROVED",
      approvedById: kunal2.id,
      note: "Villa 6-7 structure & internal plaster",
    },
  });

  // ---------------- SCRAP SALES (Firm A) ----------------
  const scrapSteel = await prisma.scrapSale.create({
    data: {
      firmId: firmA.id,
      projectId: p2.id,
      category: "Scrap Steel",
      buyerName: "Kolhapur Steel & Scrap Mart",
      amount: 218_500,
      invoiceNumber: "SS/2026/0011",
      saleDate: daysAgo(2),
      gatePassId: gpOutScrap.id,
      status: "APPROVED",
      note: "Scrap steel & binding wire sold against outward gate pass GP-OUT-2026-0001",
      createdById: amit.id,
    },
  });
  const scrapBags = await prisma.scrapSale.create({
    data: {
      firmId: firmA.id,
      projectId: p1.id,
      category: "Empty Cement Bags",
      buyerName: "Sai Scrap Traders",
      amount: 27_000,
      saleDate: daysAgo(0),
      gatePassId: gpOutBags.id,
      status: "PENDING",
      note: "1800 empty bags @ Rs 15 per bag - outward gate pass awaiting approval",
      createdById: rahul.id,
    },
  });

  // ---------------- LEDGER ENTRIES (linked to new modules) ----------------
  await prisma.ledgerEntry.createMany({
    data: [
      {
        firmId: firmA.id,
        projectId: p3.id,
        date: daysAgo(7),
        accountHead: "Vendor Payment",
        type: "OUTFLOW",
        category: "VENDOR_PAYMENT",
        amount: 283_200,
        narration: "50% part payment - Bhor Cement Agency inv VSI/2526/0126 (PO-2026-0005 / GRN-2026-0001)",
        voucherNo: "PAY-2026-0001",
        createdById: neha.id,
      },
      {
        firmId: firmA.id,
        projectId: p2.id,
        date: daysAgo(2),
        accountHead: "Scrap Income",
        type: "INFLOW",
        category: "SCRAP_SALE",
        amount: 218_500,
        narration: "Scrap steel sale - Kolhapur Steel & Scrap Mart (GP-OUT-2026-0001)",
        voucherNo: "RCT-2026-0001",
        createdById: neha.id,
      },
    ],
  });

  // ---------------- APPROVALS (linked to new modules) ----------------
  await prisma.approval.createMany({
    data: [
      {
        firmId: firmA.id,
        projectId: p1.id,
        type: "PURCHASE_ORDER",
        title: "PO-2026-0001 - TMT Steel Fe500D 16mm 40 MT (Shree TMT Steel Traders)",
        amount: 2_580_000,
        payload: JSON.stringify({
          poNumber: "PO-2026-0001",
          vendorName: "Shree TMT Steel Traders",
          materialName: "TMT Steel Fe500D 16mm",
          qty: 40,
          unit: "MT",
          rate: 64500,
          totalAmount: 2580000,
          gstAmount: 464400,
          projectName: "Skyline Tower",
          requesterName: "Rajesh Iyer",
        }),
        status: "PENDING",
        requestedById: rajesh.id,
        sourceType: "PURCHASE_ORDER",
        sourceId: poSteel.id,
      },
      {
        firmId: firmA.id,
        projectId: p1.id,
        type: "PURCHASE_ORDER",
        title: "PO-2026-0002 - OPC 53 Cement 3000 Bags (Bhor Cement Agency)",
        amount: 1_215_000,
        payload: JSON.stringify({
          poNumber: "PO-2026-0002",
          vendorName: "Bhor Cement Agency",
          materialName: "OPC 53 Grade Cement",
          qty: 3000,
          unit: "Bags",
          rate: 405,
          totalAmount: 1215000,
          gstAmount: 218700,
          projectName: "Skyline Tower",
          requesterName: "Rahul Sharma",
        }),
        status: "PENDING",
        requestedById: rahul.id,
        sourceType: "PURCHASE_ORDER",
        sourceId: poCement.id,
      },
      {
        firmId: firmA.id,
        projectId: p1.id,
        type: "GATE_PASS_OUT",
        title: "GP-OUT-2026-0002 - Empty cement bags 1800 Nos (Sai Scrap Traders)",
        amount: null,
        payload: JSON.stringify({
          passNumber: "GP-OUT-2026-0002",
          vehicleNumber: "MH 12 QP 7788",
          party: "Sai Scrap Traders",
          material: "Empty cement bags - 1800 Nos",
          netWeight: 0.2,
          projectName: "Skyline Tower",
          requesterName: "Rahul Sharma",
        }),
        status: "PENDING",
        requestedById: rahul.id,
        sourceType: "GATE_PASS_OUT",
        sourceId: gpOutBags.id,
      },
      {
        firmId: firmA.id,
        projectId: p1.id,
        type: "SUBCONTRACTOR_BILL",
        title: "Subcontractor bill Jan 2026 - Shuttering Associates (Rs 17,01,400)",
        amount: 1_701_400,
        payload: JSON.stringify({
          subcontractorName: "Shuttering Associates",
          month: "2026-01",
          grossWork: 2240000,
          deductions: { material: 0, machinery: 210000, advance: 150000 },
          tdsAmount: 37600,
          retentionAmount: 141000,
          netPayable: 1701400,
          projectName: "Skyline Tower",
          requesterName: "Rajesh Iyer",
        }),
        status: "PENDING",
        requestedById: rajesh.id,
        sourceType: "SUBCONTRACTOR_BILL",
        sourceId: scbShuttering.id,
      },
      {
        firmId: firmA.id,
        projectId: p1.id,
        type: "SCRAP_SALE",
        title: "Scrap sale - Empty Cement Bags Rs 27,000 (Sai Scrap Traders)",
        amount: 27_000,
        payload: JSON.stringify({
          category: "Empty Cement Bags",
          buyerName: "Sai Scrap Traders",
          amount: 27000,
          gatePassNumber: "GP-OUT-2026-0002",
          projectName: "Skyline Tower",
          requesterName: "Rahul Sharma",
        }),
        status: "PENDING",
        requestedById: rahul.id,
        sourceType: "SCRAP_SALE",
        sourceId: scrapBags.id,
      },
    ],
  });

  // ---------------- GOVT FILE TRACKER (Firm A government projects) ----------------
  const invNh48RA09 = await prisma.clientInvoice.findFirst({
    where: { firmId: firmA.id, invoiceNo: "DE-GST-002/RA-09" },
  });
  await prisma.fileTracker.createMany({
    data: [
      {
        firmId: firmA.id,
        projectId: p2.id,
        title: "RA Bill 12 - NH-48 Package 3",
        stage: 2,
        officerName: "JE S. Kulkarni",
        officerPhone: "+91 94220 11241",
        historyJson: JSON.stringify([
          { stage: 1, note: "RA bill submitted at PIU Kolhapur with SCR & test reports", date: daysAgo(18).toISOString() },
          { stage: 2, note: "Under JE measurement book (MB) check at chainage 12-14", date: daysAgo(6).toISOString() },
        ]),
        updatedById: amit.id,
      },
      {
        firmId: firmA.id,
        projectId: p2.id,
        invoiceId: invNh48RA09?.id ?? null,
        title: "RA Bill 09 - NH-48 Package 3",
        stage: 3,
        officerName: "AE R. Mane",
        officerPhone: "+91 94220 11242",
        historyJson: JSON.stringify([
          { stage: 1, note: "Bill submitted with duly filled measurement sheets", date: daysAgo(40).toISOString() },
          { stage: 2, note: "JE MB entries verified & signed", date: daysAgo(28).toISOString() },
          { stage: 3, note: "Forwarded to Assistant Engineer for bill verification", date: daysAgo(12).toISOString() },
        ]),
        updatedById: amit.id,
      },
      {
        firmId: firmA.id,
        projectId: p3.id,
        title: "RA Bill 03 - Shivaji Nagar School",
        stage: 4,
        officerName: "EE V. Deshmukh",
        officerPhone: "+91 97650 44211",
        historyJson: JSON.stringify([
          { stage: 1, note: "Bill submitted at PMC building department", date: daysAgo(30).toISOString() },
          { stage: 2, note: "JE site measurement completed", date: daysAgo(21).toISOString() },
          { stage: 3, note: "AE verification completed", date: daysAgo(13).toISOString() },
          { stage: 4, note: "With Executive Engineer for technical approval", date: daysAgo(4).toISOString() },
        ]),
        updatedById: rahul.id,
      },
      {
        firmId: firmA.id,
        projectId: p4.id,
        title: "RA Bill 06 - Metro U-4 Station Box",
        stage: 6,
        officerName: "Dy CE R. Iqbal",
        officerPhone: "+91 90210 55679",
        historyJson: JSON.stringify([
          { stage: 1, note: "Bill submitted at MahaMetro measurements cell", date: daysAgo(45).toISOString() },
          { stage: 2, note: "JE measurement certification done", date: daysAgo(34).toISOString() },
          { stage: 3, note: "AE bill verification completed", date: daysAgo(26).toISOString() },
          { stage: 4, note: "Executive Engineer technical approval received", date: daysAgo(15).toISOString() },
          { stage: 5, note: "Finance & accounts clearance obtained", date: daysAgo(8).toISOString() },
          { stage: 6, note: "Ready for payment - cheque generation in progress", date: daysAgo(2).toISOString() },
        ]),
        updatedById: rajesh.id,
      },
    ],
  });

  // ---------------- DAILY WORKBOOK (Firm A: which member did what, on which date) ----------------
  const wb = (
    projectId: string,
    userId: string,
    offsetDays: number,
    workType: string,
    hours: number,
    workDone: string,
    location?: string,
    remarks?: string
  ) => ({
    firmId: firmA.id,
    projectId,
    userId,
    date: (() => {
      const d = daysAgo(offsetDays);
      d.setHours(0, 0, 0, 0);
      return d;
    })(),
    workType,
    hoursWorked: hours,
    workDone,
    location: location ?? null,
    remarks: remarks ?? null,
  });
  await prisma.dailyWorkbookEntry.createMany({
    data: [
      // Skyline Tower - last 3 days
      wb(p1.id, rahul.id, 0, "SITE_WORK", 8, "Supervised Block B Level 3 slab shuttering; 62 sqm closed for pour clearance.", "Block B, L3", "Pour clearance requested for tomorrow 7 AM"),
      wb(p1.id, amit.id, 0, "SUPERVISION", 8, "Checked reinforcement spacing at podium P2 against structural drawing S-14.", "Podium P2"),
      wb(p1.id, vikas.id, 0, "SITE_WORK", 9, "Managed labor gangs: 3 masons + 6 helpers on Block A brickwork.", "Block A"),
      wb(p1.id, rahul.id, 1, "SITE_WORK", 8.5, "Rebar tying for L3 slab; 4.2 MT steel consumed, covered 55% area.", "Block B, L3"),
      wb(p1.id, vikas.id, 1, "SITE_WORK", 8, "De-watering of basement sump and curing shifts arranged.", "Basement"),
      wb(p1.id, amit.id, 2, "PLANNING", 7, "Prepared weekly material plan for concrete, steel and shuttering plywood.", "Site office"),
      // NH-48 Highway - last 2 days
      wb(p2.id, amit.id, 0, "SITE_WORK", 9, "Chainage 18+400 to 19+100: GSB layer spread and graded, 640 cum laid.", "Ch 18+400-19+100"),
      wb(p2.id, vikas.id, 0, "SITE_WORK", 9, "Box culvert 3 concreting supervision; 28 cum M30 poured.", "Culvert BC-3"),
      wb(p2.id, rahul.id, 1, "SITE_WORK", 8, "Field density tests on WMM layer, 6 tests passed and logged.", "Ch 20+000"),
      // Metro U-4
      wb(p4.id, rahul.id, 0, "SUPERVISION", 8, "Pile cap PC-4 formwork inspection completed and cleared for concreting.", "Pier P-14"),
      // School
      wb(p3.id, amit.id, 1, "SITE_WORK", 8, "Brickwork of classroom block 2nd floor completed up to lintel level.", "Block 2"),
    ],
  });

  // ---------------- DAILY WORKBOOK (Firm B) ----------------
  await prisma.dailyWorkbookEntry.createMany({
    data: [
      {
        firmId: firmB.id,
        projectId: p5.id,
        userId: prakash.id,
        date: daysAgo(0),
        workType: "SITE_WORK",
        hoursWorked: 8,
        workDone: "Villa B-4 plinth beam shuttering completed; excavation for B-5 started.",
        location: "Villa B-4",
        remarks: null,
      },
    ],
  });

  // ---------------- BROADCAST TASKS (Firm A: admin assigns to member or whole team) ----------------
  const bt = (
    projectId: string,
    title: string,
    description: string | null,
    priority: string,
    assigneeId: string | null,
    dueOffset: number,
    status: string,
    createdById: string
  ) => ({
    firmId: firmA.id,
    projectId,
    title,
    description,
    priority,
    assigneeId,
    dueDate: dueOffset === 0 ? null : daysAhead(dueOffset),
    status,
    completedAt: status === "COMPLETED" ? daysAgo(1) : null,
    completionNote: status === "COMPLETED" ? "Completed and verified on site." : null,
    createdById,
  });
  await prisma.broadcastTask.createMany({
    data: [
      bt(p1.id, "Pour slab Block B Level 3", "Morning pour 7 AM, 48 cum M25. Arrange pump and extra vibrator.", "HIGH", rahul.id, 0, "OPEN", rajesh.id),
      bt(p1.id, "Submit weekly progress photos", "All blocks, minimum 8 photos with location tags.", "NORMAL", null, 2, "OPEN", kunal.id),
      bt(p2.id, "Close chainage 19+200 GSB patch", "Patch before the next NE check.", "URGENT", vikas.id, 1, "IN_PROGRESS", rajesh.id),
      bt(p2.id, "Update culvert casting register", "Entries for BC-2 and BC-3 with slump and cube ids.", "NORMAL", amit.id, 3, "OPEN", rajesh.id),
      bt(p4.id, "Pile cap PC-4 concreting prep", "Formwork clearance, standby pump, ice blocks for hot weather.", "HIGH", rahul.id, 1, "OPEN", kunal.id),
      bt(p3.id, "Door frame inspection with PMC JE", "Fixed schedules and joint measurement.", "NORMAL", amit.id, 4, "COMPLETED", rajesh.id),
      bt(p1.id, "Housekeeping drive before client visit", "Whole team - clear debris from podium and arrange safety signage.", "NORMAL", null, 5, "OPEN", kunal.id),
    ],
  });

  // ---------------- BROADCAST TASKS (Firm B) ----------------
  await prisma.broadcastTask.createMany({
    data: [
      {
        firmId: firmB.id,
        projectId: p5.id,
        title: "Villa B-5 excavation levels check",
        description: "Match cuts with surveyor before fancy reading.",
        priority: "HIGH",
        assigneeId: prakash.id,
        dueDate: daysAhead(2),
        status: "OPEN",
        createdById: vikram2.id,
        completedAt: null,
        completionNote: null,
      },
    ],
  });

  // ---------------- NOTIFICATIONS ----------------
  await prisma.notification.createMany({
    data: [
      {
        firmId: firmA.id,
        userId: null,
        audienceRole: "CEO",
        type: "FUEL_VARIANCE",
        title: "Fuel variance flagged: JCB-04 logged 52L vs expected 39L (+33%)",
        message: "JCB-04 shift log (yesterday) shows 52L actual vs 39L expected for 6.5h. Review idle running and refills with operator Suresh Yadav.",
        createdAt: daysAgo(1),
      },
      { firmId: firmA.id, userId: null, audienceRole: "CEO", type: "GST_DUE", title: "GSTR-1 filing due on the 11th", message: "GSTR-1 for the current tax period is due on the 11th. Reconcile client invoices and vendor purchase registers." },
      { firmId: firmA.id, userId: null, audienceRole: "CEO", type: "TDS_DUE", title: "TDS deposit due on the 7th", message: "TDS deducted last month must be deposited by the 7th of this month to avoid interest." },
      { firmId: firmA.id, userId: null, audienceRole: "CEO", type: "DOC_EXPIRY", title: "Insurance/CAR Policy expires in 120 days", message: "Insurance/CAR Policy for Skyline Tower expires in 120 days. Plan renewal with CA Mehta." },
      {
        firmId: firmA.id,
        userId: rahul.id,
        audienceRole: null,
        type: "TASK_ASSIGNED",
        title: "New task assigned: Pour slab - Block B Level 3",
        message: "Priority HIGH - due today 5:00 PM. Photo proof required on completion.",
      },
      {
        firmId: firmA.id,
        userId: suresh.id,
        audienceRole: null,
        type: "FUEL_REQUEST",
        title: "Diesel refill request submitted",
        message: "Diesel refill 120L for JCB-04 (Rs 9,600) submitted for approval.",
      },
      // ---- Vendor delivery flow notifications (mirror live app behaviour) ----
      {
        firmId: firmA.id,
        userId: null,
        audienceRole: "CEO",
        type: "MATERIAL_DISPATCHED",
        title: "Vehicle dispatched to site",
        message: "Shree TMT Steel Traders dispatched vehicle MH-12 AB 4455 (driver Salim Shaikh, +91 97300 77145) with 12 MT TMT Steel Fe500D 16mm for Skyline Tower - ETA: Reach site gate 4:30 PM",
        createdAt: daysAgo(1),
      },
      {
        firmId: firmA.id,
        userId: null,
        audienceRole: "MANAGER",
        type: "MATERIAL_DISPATCHED",
        title: "Vehicle dispatched to site",
        message: "Shree TMT Steel Traders dispatched vehicle MH-12 AB 4455 (driver Salim Shaikh, +91 97300 77145) with 12 MT TMT Steel Fe500D 16mm for Skyline Tower - ETA: Reach site gate 4:30 PM",
        createdAt: daysAgo(1),
      },
      {
        firmId: firmA.id,
        userId: rahul.id,
        audienceRole: null,
        type: "MATERIAL_DISPATCHED",
        title: "Material vehicle heading to your site",
        message: "TMT Steel Fe500D 16mm (12 MT) from Shree TMT Steel Traders, vehicle MH-12 AB 4455, driver Salim Shaikh +91 97300 77145",
        linkSection: "material-requests",
        createdAt: daysAgo(1),
      },
      {
        firmId: firmA.id,
        userId: null,
        audienceRole: "CEO",
        type: "MATERIAL_RECEIVED",
        title: "Material received at site",
        message: "Red Bricks (50000 Nos) delivered by Ambojiraje Bricks Works at Skyline Tower, confirmed by Vikram Rao with unload photos - SHORTAGE reported: 1,500 bricks broken. Close & post when ready.",
        createdAt: daysAgo(1),
      },
      {
        firmId: firmA.id,
        userId: null,
        audienceRole: "CEO",
        type: "MATERIAL_CLOSED",
        title: "Material request closed",
        message: "PPC Cement (400 Bags) for Skyline Tower is closed. GRN GRN-2026-0004 recorded and posted to the ledger.",
        createdAt: daysAgo(2),
      },
      {
        firmId: firmA.id,
        userId: null,
        audienceRole: "MANAGER",
        type: "MATERIAL_CLOSED",
        title: "Material request closed",
        message: "PPC Cement (400 Bags) for Skyline Tower is closed. GRN GRN-2026-0004 recorded and posted to the ledger.",
        createdAt: daysAgo(2),
      },
      {
        firmId: firmB.id,
        userId: vikram2.id,
        audienceRole: null,
        type: "MATERIAL_DISPATCHED",
        title: "Material vehicle heading to your site",
        message: "Vitrified Tiles 600x600 (850 SqM) from Kolhapur Build Mart, vehicle MH-09 CV 5521, driver Ganesh More +91 96730 55118",
        linkSection: "material-requests",
        createdAt: daysAgo(0),
      },
      {
        firmId: firmB.id,
        userId: prakash.id,
        audienceRole: null,
        type: "MATERIAL_DISPATCHED",
        title: "Material vehicle heading to your site",
        message: "Vitrified Tiles 600x600 (850 SqM) from Kolhapur Build Mart, vehicle MH-09 CV 5521, driver Ganesh More +91 96730 55118",
        linkSection: "material-requests",
        createdAt: daysAgo(0),
      },
    ],
  });

  // ---------------- AUDIT LOGS ----------------
  await prisma.auditLog.createMany({
    data: [
      { firmId: firmA.id, userId: kunal.id, userName: "Ishwar Mule", action: "LOGIN", entityType: "USER", entityId: kunal.id, detail: "Logged in", createdAt: daysAgo(0) },
      { firmId: firmA.id, userId: rajesh.id, userName: "Rajesh Iyer", action: "LOGIN", entityType: "USER", entityId: rajesh.id, detail: "Logged in", createdAt: daysAgo(0) },
      { firmId: firmA.id, userId: kunal.id, userName: "Ishwar Mule", action: "PROJECT_CREATE", entityType: "PROJECT", entityId: p1.id, detail: "Created project Skyline Tower (DE-GST-001)", createdAt: utcDate(2024, 6, 1) },
      { firmId: firmA.id, userId: kunal.id, userName: "Ishwar Mule", action: "APPROVAL_DECIDE", entityType: "MATERIAL_REQUEST", entityId: mrCement.id, detail: "APPROVED - OPC 53 Grade Cement 600 Bags (CRITICAL) assigned to Bhor Cement Agency for Block B slab", createdAt: daysAgo(2) },
      { firmId: firmA.id, userId: suresh.id, userName: "Suresh Yadav", action: "MACHINE_STOP", entityType: "MACHINE", entityId: jcb04.id, detail: "6.5h, 52L diesel, variance +33%", createdAt: daysAgo(1) },
      { firmId: firmA.id, userId: kunal.id, userName: "Ishwar Mule", action: "APPROVAL_DECIDE", entityType: "MATERIAL_REQUEST", entityId: mrSteel16.id, detail: "APPROVED - TMT Steel Fe500D 16mm 12 MT assigned to Shree TMT Steel Traders", createdAt: daysAgo(3) },
      { firmId: firmA.id, userId: kunal.id, userName: "Ishwar Mule", action: "APPROVAL_DECIDE", entityType: "MATERIAL_REQUEST", entityId: mrBricksA.id, detail: "APPROVED - Red Bricks 50000 Nos assigned to Ambojiraje Bricks Works", createdAt: daysAgo(5) },
      { firmId: firmA.id, userId: kunal.id, userName: "Ishwar Mule", action: "APPROVAL_DECIDE", entityType: "MATERIAL_REQUEST", entityId: mrRmcClosed.id, detail: "APPROVED - PPC Cement 400 Bags assigned to Bhor Cement Agency", createdAt: daysAgo(6) },
      { firmId: firmA.id, userId: vikas.id, userName: "Vikram Rao", action: "MATERIAL_RECEIVE", entityType: "MATERIAL_REQUEST", entityId: mrBricksA.id, detail: "Received 48,500 of 50,000 Nos Red Bricks - shortage 1,500 broken, unload photos attached", createdAt: daysAgo(1) },
      { firmId: firmA.id, userId: kunal.id, userName: "Ishwar Mule", action: "MATERIAL_CLOSE", entityType: "MATERIAL_REQUEST", entityId: mrRmcClosed.id, detail: "CLOSED - GRN-2026-0004 posted, Rs 193,520 to Material Purchase ledger", createdAt: daysAgo(2) },
      { firmId: firmB.id, userId: kunal2.id, userName: "Ishwar Mule", action: "APPROVAL_DECIDE", entityType: "MATERIAL_REQUEST", entityId: mrTiles.id, detail: "APPROVED - Vitrified Tiles 850 SqM assigned to Kolhapur Build Mart", createdAt: daysAgo(2) },
    ],
  });

  // =====================================================================
  // ONE-WAY PROJECT MIRROR: GST firm -> non-GST firm
  // Every GST-firm project is reflected into the non-GST firm with all
  // details, tasks and material requests - without monetary or GST data.
  // Non-GST projects (Riverdale Villas, Kagal Industrial Shed) are never
  // mirrored back into the GST firm.
  // =====================================================================
  console.log('\n' + String.fromCodePoint(0x1F9EC) + '  Mirroring GST-firm projects into the non-GST firm ...');
  const gstProjects = await prisma.project.findMany({
    where: { firm: { taxType: 'GST' } },
    select: { id: true, name: true },
  });
  let mirroredCount = 0;
  for (const gp of gstProjects) {
    const mirrorId = await syncProjectMirrorWith(prisma, gp.id);
    if (mirrorId) {
      mirroredCount++;
      console.log('    mirrored: ' + gp.name);
    }
  }
  console.log('    ' + mirroredCount + ' project(s) now visible in the non-GST firm (read-only, no money/GST).');
}

// =====================================================================
// 3. SUMMARY
// =====================================================================
async function printSummary() {
  const models = [
    "firm", "user", "project", "projectSite", "milestone", "projectAssignment", "boqItem",
    "document", "materialMaster", "laborCategoryMaster", "machineryMaster", "vendorMaster",
    "materialRequest", "machine", "machineLog", "pettyCashEntry", "attendanceRecord",
    "staffAttendance", "progressEntry", "sitePhoto", "task", "taskAssignment",
    "verificationRequest", "approval", "delegation", "ledgerEntry", "clientInvoice",
    "purchaseOrder", "goodsReceipt", "vendorInvoice", "gatePass", "bankAccount",
    "loan", "loanEmi", "subcontractor", "subcontractorBill", "scrapSale", "fileTracker",
    "dailyWorkbookEntry", "broadcastTask",
    "materialDispatch", "materialReceipt",
    "auditLog", "notification", "briefingLog",
  ] as const;

  console.log("\n========== SEED SUMMARY ==========");
  const rows: Array<[string, number]> = [];
  for (const m of models) {
    rows.push([m, await (prisma as unknown as Record<string, { count(): Promise<number> }>)[m].count()]);
  }
  const w = Math.max(...rows.map(([m]) => m.length));
  for (const [m, c] of rows) console.log(`${m.padEnd(w + 2)}${String(c).padStart(6)}`);
  const total = rows.reduce((a, [, c]) => a + c, 0);
  console.log(`${"TOTAL".padEnd(w + 2)}${String(total).padStart(6)}`);

  // Cash position check (INFLOW - OUTFLOW per project)
  // NOTE: LedgerEntry.projectId is a plain string (no Prisma relation), so we
  // fetch projects separately for names.
  const led = await prisma.ledgerEntry.findMany({
    select: { projectId: true, type: true, amount: true },
  });
  const projects = await prisma.project.findMany({ select: { id: true, name: true } });
  const net = new Map<string, number>();
  for (const e of led) {
    if (!e.projectId) continue;
    const sign = e.type === "INFLOW" ? 1 : -1;
    net.set(e.projectId, (net.get(e.projectId) ?? 0) + sign * e.amount);
  }
  console.log("\n---------- Net cash per project (INFLOW - OUTFLOW) ----------");
  for (const [pid, v] of net) {
    const name = projects.find((p) => p.id === pid)?.name ?? pid;
    console.log(`${name.padEnd(32)} Rs ${(v >= 0 ? "+" : "") + v.toLocaleString("en-IN")}`);
  }
  console.log("=================================================\n");
}

async function main() {
  console.log("🧹  Wiping existing data ...");
  await wipe();
  console.log("📦  Seeding demo data ...");
  await seed();
  await printSummary();
  await prisma.$disconnect();
  console.log("✅  Seed complete.");
}

main().catch(async (e) => {
  console.error("❌ Seed failed:", e);
  await prisma.$disconnect();
  process.exit(1);
});
