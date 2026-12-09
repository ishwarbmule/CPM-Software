/**
 * ppt-build/scripts/seed-demo.ts
 * ---------------------------------------------------------------
 * Tops up the public demo environment (cpm.domainexpansion.in)
 * with realistic, additive seed data through the app's own APIs,
 * so every admin section and every team-app screen has live,
 * believable data when the sales deck screenshots are captured.
 *
 * Everything created here is normal demo work: a material request
 * pipeline driven through engineer -> approval -> vendor dispatch,
 * broadcast tasks, verification questions, staff attendance, an
 * operator shift with a fuel-variance close, petty cash, progress
 * and workbook entries. Nothing is deleted.
 *
 * Run:  bun ppt-build/scripts/seed-demo.ts
 */
import { readFileSync } from "fs";

const BASE = "https://cpm.domainexpansion.in";
const PW = "1234";

type Json = any;

function j(v: unknown): Json {
  try { return JSON.parse(String(v)); } catch { return undefined; }
}

async function call(path: string, init?: RequestInit): Promise<Json> {
  const res = await fetch(`${BASE}${path}`, init);
  const text = await res.text();
  const data = j(text);
  if (!res.ok) {
    const msg = data?.error?.message ?? data?.error?.code ?? text.slice(0, 180);
    throw new Error(`${init?.method ?? "GET"} ${path} -> ${res.status}: ${msg}`);
  }
  return data;
}

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

async function login(username: string, password = PW): Promise<string> {
  const res = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const token = res?.token;
  if (!token) throw new Error(`no token for ${username}`);
  console.log(`  login ok: ${username}`);
  return token;
}

async function vendorLogin(username: string, password = PW): Promise<string> {
  const res = await call("/api/vendor-portal/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const token = res?.token;
  if (!token) throw new Error("no vendor token");
  console.log(`  vendor login ok: ${username} (${res?.vendor?.name ?? "?"})`);
  return token;
}

async function upload(token: string, filePath: string, mime = "image/jpeg"): Promise<string> {
  const buf = readFileSync(filePath);
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buf)], { type: mime }), filePath.split("/").pop());
  const res = await fetch(`${BASE}/api/uploads`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const text = await res.text();
  const data = j(text);
  if (!res.ok) throw new Error(`upload failed: ${text.slice(0, 160)}`);
  return data?.url;
}

const made: string[] = [];
const failed: string[] = [];
async function step(name: string, fn: () => Promise<void>) {
  try { await fn(); made.push(name); }
  catch (e) { failed.push(`${name}: ${(e as Error).message}`); console.log(`  !! ${name}: ${(e as Error).message}`); }
}

// ------------------------------------------------------------------
async function main() {
  console.log("Seeding demo data on", BASE);

  const ceo = await login("ishwar");
  const rahul = await login("rahul");
  const suresh = await login("suresh");
  const rajesh = await login("rajesh");
  const neha = await login("neha");
  const vendor = await vendorLogin("sharma");

  // --- reference data ---
  const usersRes = await call("/api/users", { headers: bearer(ceo) });
  const users: any[] = usersRes?.users ?? usersRes ?? [];
  const byName = (u: string) => users.find((x) => x.username === u || x.name === u);
  const rahulU = byName("rahul");
  const sureshU = byName("suresh");
  const rajeshU = byName("rajesh");
  const vikasU = users.find((x) => x.username === "vikas" || x.name === "Vikram Rao");

  const projRes = await call("/api/projects", { headers: bearer(ceo) });
  const projects: any[] = projRes?.projects ?? [];
  const skyline = projects.find((p) => p.name === "Skyline Tower") ?? projects[0];
  if (!skyline) throw new Error("no project found");
  console.log(`  project: ${skyline.name} (${skyline.id})`);

  const venRes = await call("/api/vendors", { headers: bearer(ceo) });
  const vendors: any[] = venRes?.vendors ?? venRes ?? [];
  const sharmaVendor = vendors.find((v) => (v.name ?? "").includes("Sharma")) ?? vendors[0];
  console.log(`  vendor: ${sharmaVendor?.name ?? "?"}`);

  // --- uploads used by dispatch + labor photo ---
  let vehicleUrl = "", materialUrl = "", huddleUrl = "";
  await step("uploads", async () => {
    vehicleUrl = await upload(vendor, "/tmp/deckcheck/vehicle.jpg");
    materialUrl = await upload(vendor, "/tmp/deckcheck/material.jpg");
    huddleUrl = await upload(rahul, "/tmp/deckcheck/huddle.jpg");
  });

  // --- material request pipeline ---------------------------------
  // Helper: CEO raises a request against Skyline Tower.
  async function raiseRequest(materialName: string, qty: number, unit: string, vendorId: string | null, urgency = "NORMAL") {
    const existing = await call(`/api/requests/material`, { headers: bearer(ceo) });
    const rows: any[] = existing?.requests ?? [];
    const dupe = rows.find((r) => r.materialName === materialName && r.status !== "CLOSED" && String(r.date ?? r.createdAt ?? "").slice(0, 10) === new Date().toISOString().slice(0, 10));
    if (dupe) { console.log(`  request exists: ${materialName}`); return dupe; }
    const res = await call("/api/requests/material", {
      method: "POST",
      headers: bearer(ceo),
      body: JSON.stringify({
        projectId: skyline.id, materialName, qty, unit, urgency,
        vendorId: vendorId ?? undefined,
        neededBy: new Date(Date.now() + 3 * 864e5).toISOString(),
        remark: "For Block B slab cycle - evening pour",
      }),
    });
    const reqObj = res?.request ?? res;
    console.log(`  request created: ${materialName} -> ${reqObj?.id}`);
    return reqObj;
  }

  async function approveRequest(requestId: string, comment: string) {
    const list = await call("/api/approvals", { headers: bearer(ceo) });
    const rows: any[] = list?.approvals ?? [];
    const row = rows.find((a) => a.status === "PENDING" && (a.refId === requestId || a.requestId === requestId || a.entityId === requestId || JSON.stringify(a).includes(requestId)));
    if (!row) { console.log(`  no pending approval found for ${requestId} (may be auto-approved)`); return; }
    await call("/api/approvals/decide", {
      method: "POST", headers: bearer(ceo),
      body: JSON.stringify({ approvalId: row.id, decision: "APPROVE", comment }),
    });
    console.log(`  approved: ${row.id}`);
  }

  const vendorRequests = async () => (await call("/api/vendor-portal/requests", { headers: bearer(vendor) }))?.requests ?? [];

  // r1: steel -> full pipeline to IN_TRANSIT (engineer sees it in deliveries)
  let r1: any;
  await step("request r1 TMT Steel", async () => {
    r1 = await raiseRequest("TMT Steel Fe500D 16mm", 8, "MT", sharmaVendor?.id, "URGENT");
    await approveRequest(r1.id, "Approved - match with PO-2026-0001 rate.");
    const vr = await vendorRequests();
    const mine = vr.find((x) => x.id === r1.id);
    if (mine && ["APPROVED", "SENT_TO_VENDOR", "NEW"].includes(mine.status)) {
      await call(`/api/vendor-portal/requests/${r1.id}/accept`, { method: "POST", headers: bearer(vendor) });
      await call(`/api/vendor-portal/requests/${r1.id}/dispatch`, {
        method: "POST", headers: bearer(vendor),
        body: JSON.stringify({
          driverName: "Sailas Kadam", driverPhone: "+91 97370 44125", vehicleNumber: "MH-12-AB-4417",
          fromLocation: "Sharma yard, Gokul Shirgaon", etaNote: "Reach site by 3:30 pm",
          vehiclePhotos: [vehicleUrl], materialPhotos: [materialUrl],
          invoiceNumber: "ST/26/1183", invoiceAmount: 496000,
        }),
      });
      console.log("  r1 dispatched -> IN_TRANSIT");
    }
  });

  // r2: cement -> accepted by vendor, waiting dispatch (vendor dispatch screen)
  let r2: any;
  await step("request r2 Cement", async () => {
    r2 = await raiseRequest("OPC 53 Grade Cement", 600, "Bags", sharmaVendor?.id);
    await approveRequest(r2.id, "Approved. Prefer Bharati Cement bags this time.");
    const vr = await vendorRequests();
    const mine = vr.find((x) => x.id === r2.id);
    if (mine && ["APPROVED", "SENT_TO_VENDOR", "NEW"].includes(mine.status)) {
      await call(`/api/vendor-portal/requests/${r2.id}/accept`, { method: "POST", headers: bearer(vendor) });
      console.log("  r2 accepted (awaiting dispatch)");
    }
  });

  // r3: bricks -> approved, still new for vendor (vendor requests screen)
  await step("request r3 Bricks", async () => {
    const r3 = await raiseRequest("Red Bricks Class A", 12000, "Nos", sharmaVendor?.id);
    await approveRequest(r3.id, "Approved - site gate entry after 7 am only.");
  });

  // r4: small paint order without vendor -> stays pending for manager delegation
  await step("request r4 Paint (pending)", async () => {
    await raiseRequest("Asian Paints Primer", 120, "Ltr", null);
  });

  // --- verification questions for the engineer -------------------
  await step("verifications", async () => {
    for (const q of [
      "Cube test result for Block B M25 pour - share the 7-day report photo.",
      "Check steel tag on the 16mm bundle from today's delivery - confirm Fe500D heat number.",
    ]) {
      await call("/api/verifications", {
        method: "POST", headers: bearer(ceo),
        body: JSON.stringify({ projectId: skyline.id, assignedToId: rahulU.id, question: q }),
      });
    }
    console.log("  2 verification questions sent to rahul");
  });

  // --- broadcast tasks --------------------------------------------
  const tasks: Array<[string, string, string]> = [
    ["rahul", "Pour slab - Block B Level 3", "URGENT"],
    ["rahul", "Shift TMT stock to Block C staging", "HIGH"],
    ["rahul", "Door frame check - Block A L2", "NORMAL"],
    ["suresh", "Excavation west wing - 6 hrs with JCB-04", "HIGH"],
    ["vikas", "Gate weighbridge calibration check, 6 AM", "NORMAL"],
    ["rajesh", "Follow up Sharma Traders on TMT rate contract", "LOW"],
  ];
  await step("broadcast tasks", async () => {
    for (const [uname, title, priority] of tasks) {
      const u = byName(uname);
      await call("/api/broadcast-tasks", {
        method: "POST", headers: bearer(ceo),
        body: JSON.stringify({
          projectId: skyline.id, title, priority,
          assigneeId: u?.id, dueDate: new Date(Date.now() + 864e5).toISOString(),
          description: "Logged from the office during morning planning.",
        }),
      });
    }
    console.log(`  ${tasks.length} tasks broadcast`);
  });

  // --- staff attendance (manager + finance check in) --------------
  await step("staff attendance", async () => {
    await call("/api/attendance/staff", { method: "POST", headers: bearer(rajesh), body: JSON.stringify({ mode: "SITE", action: "IN" }) });
    await call("/api/attendance/staff", { method: "POST", headers: bearer(neha), body: JSON.stringify({ mode: "OFFICE", action: "IN" }) });
    console.log("  rajesh + neha checked in");
  });

  // --- labor hazri from the field ---------------------------------
  await step("labor hazri", async () => {
    await call("/api/attendance", {
      method: "POST", headers: bearer(rahul),
      body: JSON.stringify({
        projectId: skyline.id, shift: "DAY",
        counts: { Mason: 22, Helper: 18, "Bar Bender": 9, Carpenter: 11 },
        groupPhotoUrl: huddleUrl, lat: 16.7050, lng: 74.2436,
        note: "Morning hazri at Block B gate - full shift present",
      }),
    });
    console.log("  labor hazri posted with group photo");
  });

  // --- operator shift: start now, close with variance -------------
  let machine: any;
  await step("operator shift start", async () => {
    const res = await call("/api/machines", { headers: bearer(suresh) });
    const machines: any[] = res?.machines ?? [];
    machine = machines.find((m) => (m.code ?? "").includes("JCB")) ?? machines[0];
    if (!machine) throw new Error("no machine visible to operator");
    await call("/api/machines/logs", {
      method: "POST", headers: bearer(suresh),
      body: JSON.stringify({ machineId: machine.id, action: "START", note: "West wing excavation - fuel full" }),
    });
    console.log(`  shift started on ${machine.code}`);
  });

  // --- petty cash from the field ----------------------------------
  await step("petty cash", async () => {
    await call("/api/petty-cash", {
      method: "POST", headers: bearer(rahul),
      body: JSON.stringify({ projectId: skyline.id, category: "TEA & SNACKS", amount: 450, description: "Morning tea + biscuits for 60 workers" }),
    });
    await call("/api/petty-cash", {
      method: "POST", headers: bearer(rahul),
      body: JSON.stringify({ projectId: skyline.id, category: "TOOLS", amount: 1250, description: "2 trowel sets + 1 level for mistry team" }),
    });
    console.log("  2 petty cash entries posted");
  });

  // --- progress entry ----------------------------------------------
  await step("progress entry", async () => {
    await call("/api/progress", {
      method: "POST", headers: bearer(rahul),
      body: JSON.stringify({ projectId: skyline.id, percent: 62, workDescription: "Block B Level 3 slab casting completed, deshuttering started" }),
    });
    console.log("  progress entry posted");
  });

  // --- daily workbook -----------------------------------------------
  await step("daily workbook", async () => {
    await call("/api/daily-workbook", {
      method: "POST", headers: bearer(rahul),
      body: JSON.stringify({ projectId: skyline.id, date: new Date().toISOString(), workType: "SITE_WORK", hoursWorked: 8, workDone: "Slab pour supervision Block B L3, steel check for Block C", location: "Block B" }),
    });
    await call("/api/daily-workbook", {
      method: "POST", headers: bearer(suresh),
      body: JSON.stringify({ projectId: skyline.id, date: new Date().toISOString(), workType: "MACHINERY", hoursWorked: 6.5, workDone: "JCB-04 excavation west wing, 2 truck loads moved", location: "West wing" }),
    });
    console.log("  workbook entries for rahul + suresh");
  });

  // --- delegation for the manager -----------------------------------
  await step("delegation", async () => {
    const del = await call("/api/delegations", { headers: bearer(ceo) });
    const rows: any[] = del?.delegations ?? [];
    const active = rows.find((d) => d.managerId === rajeshU?.id && d.status === "ACTIVE" && new Date(d.expiresAt) > new Date());
    if (active) { console.log("  delegation already active"); return; }
    await call("/api/delegations", {
      method: "POST", headers: bearer(ceo),
      body: JSON.stringify({
        managerId: rajeshU.id, maxAmount: 250000,
        projectIds: [skyline.id],
        expiresAt: new Date(Date.now() + 45 * 864e5).toISOString(),
      }),
    });
    console.log("  delegation granted to rajesh (₹2.5L, 45 days)");
  });

  // --- close the operator shift with a fuel variance ----------------
  await step("operator shift close (variance)", async () => {
    if (!machine) throw new Error("machine unavailable");
    await call("/api/machines/logs", {
      method: "POST", headers: bearer(suresh),
      body: JSON.stringify({
        machineId: machine.id, action: "CLOSE",
        hoursRun: 6.5, fuelLitres: 52,
        note: "Ended 5:40 pm - heavy cutting in laterite",
      }),
    });
    console.log(`  ${machine.code} closed: 6.5h / 52L (variance flagged)`);
  });

  console.log("\n=== SEED SUMMARY ===");
  console.log("done:", made.length, "| failed:", failed.length);
  failed.forEach((f) => console.log("  FAILED:", f));
}

main().catch((e) => { console.error("FATAL:", e); process.exit(1); });
