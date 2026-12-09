/** Patch: finish seeding steps that needed corrected schemas. */
import { readFileSync } from "fs";

const BASE = "https://cpm.domainexpansion.in";
type Json = any;
const j = (v: unknown) => { try { return JSON.parse(String(v)); } catch { return undefined; } };
async function call(path: string, token?: string, init?: RequestInit): Promise<Json> {
  const res = await fetch(`${BASE}${path}`, { ...init, headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  const t = await res.text();
  const d = j(t);
  if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${path} -> ${res.status}: ${d?.error?.message ?? t.slice(0, 160)}`);
  return d;
}
async function login(u: string, p = "1234") { return (await call("/api/auth/login", undefined, { method: "POST", body: JSON.stringify({ username: u, password: p }) })).token; }
async function vlogin(u: string, p = "1234") { return (await call("/api/vendor-portal/login", undefined, { method: "POST", body: JSON.stringify({ username: u, password: p }) })).token; }
async function upload(token: string, filePath: string): Promise<string> {
  const buf = readFileSync(filePath);
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buf)], { type: "image/jpeg" }), filePath.split("/").pop());
  const res = await fetch(`${BASE}/api/uploads`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const t = await res.text();
  if (!res.ok) throw new Error(`upload: ${t.slice(0, 120)}`);
  return j(t)?.url;
}

async function main() {
  const ceo = await login("ishwar");
  const rahul = await login("rahul");
  const suresh = await login("suresh");
  const rajesh = await login("rajesh");
  const vendor = await vlogin("sharma");

  const projects = (await call("/api/projects", ceo)).projects ?? [];
  const skyline = projects.find((p: any) => p.name === "Skyline Tower") ?? projects[0];

  // 1) approve the three new material requests via sourceId
  const approvals = (await call("/api/approvals", ceo)).approvals ?? [];
  const pendingMR = approvals.filter((a: any) => a.status === "PENDING" && a.type === "MATERIAL_REQUEST");
  console.log("pending MATERIAL_REQUEST approvals:", pendingMR.length, pendingMR.map((a: any) => a.title?.slice(0, 30)));
  const wanted = ["TMT Steel Fe500D 16mm", "OPC 53 Grade Cement", "Red Bricks Class A"];
  for (const title of wanted) {
    const row = pendingMR.find((a: any) => (a.title ?? "").includes(title));
    if (!row) { console.log(`  approval not found for ${title}`); continue; }
    await call("/api/approvals/decide", ceo, { method: "POST", body: JSON.stringify({ approvalId: row.id, decision: "APPROVE", comment: "Approved - proceed on agreed rate." }) });
    console.log(`  approved: ${title}`);
  }

  // 2) vendor accepts + dispatches steel; accepts cement (leave for dispatch screenshot)
  const vehicleUrl = await upload(vendor, "/tmp/deckcheck/vehicle.jpg");
  const materialUrl = await upload(vendor, "/tmp/deckcheck/material.jpg");
  const vreqs = (await call("/api/vendor-portal/requests", vendor)).requests ?? [];
  console.log("vendor requests:", vreqs.map((r: any) => `${(r.materialName ?? "?").slice(0, 26)}|${r.status}`));
  const steel = vreqs.find((r: any) => (r.materialName ?? "").includes("16mm") && r.status !== "IN_TRANSIT");
  if (steel) {
    try {
      await call(`/api/vendor-portal/requests/${steel.id}/accept`, vendor, { method: "POST" });
      await call(`/api/vendor-portal/requests/${steel.id}/dispatch`, vendor, {
        method: "POST",
        body: JSON.stringify({
          driverName: "Sailas Kadam", driverPhone: "+91 97370 44125", vehicleNumber: "MH-12-AB-4417",
          fromLocation: "Sharma yard, Gokul Shirgaon", etaNote: "Reach site by 3:30 pm",
          vehiclePhotos: [vehicleUrl], materialPhotos: [materialUrl],
          invoiceNumber: "ST/26/1183", invoiceAmount: 496000,
        }),
      });
      console.log(`  steel dispatched -> IN_TRANSIT (${steel.id})`);
    } catch (e) { console.log(`  steel pipeline: ${(e as Error).message}`); }
  } else console.log("  steel already in transit");
  const cement = vreqs.find((r: any) => (r.materialName ?? "").includes("Cement") && r.status !== "IN_TRANSIT");
  if (cement) {
    try { await call(`/api/vendor-portal/requests/${cement.id}/accept`, vendor, { method: "POST" }); console.log(`  cement accepted (awaiting dispatch)`); }
    catch (e) { console.log(`  cement accept: ${(e as Error).message}`); }
  }

  // 3) staff attendance: rajesh (MANAGER) checks in
  try {
    await call("/api/attendance/staff", rajesh, { method: "POST", body: JSON.stringify({ mode: "SITE", action: "IN" }) });
    console.log("  rajesh checked in");
  } catch (e) { console.log(`  rajesh attendance: ${(e as Error).message}`); }

  // 4) daily workbook entries with valid workType
  try {
    await call("/api/daily-workbook", suresh, { method: "POST", body: JSON.stringify({ projectId: skyline.id, date: new Date().toISOString(), workType: "MACHINE_WORK", hoursWorked: 6.5, workDone: "JCB-04 excavation west wing, 2 truck loads moved to embankment", location: "West wing" }) });
    console.log("  suresh workbook entry added");
  } catch (e) { console.log(`  suresh workbook: ${(e as Error).message}`); }

  // 5) machine: STOP the short live shift, then ADMIN_LOG a full shift with variance
  const machines = (await call("/api/machines", suresh)).machines ?? [];
  const machine = machines.find((m: any) => (m.code ?? "").includes("JCB")) ?? machines[0];
  try {
    await call("/api/machines/logs", suresh, { method: "POST", body: JSON.stringify({ machineId: machine.id, action: "STOP", actualFuel: 3, note: "Test run before main shift" }) });
    console.log(`  ${machine.code} test shift stopped`);
  } catch (e) { console.log(`  stop: ${(e as Error).message}`); }
  try {
    await call("/api/machines/logs", ceo, { method: "POST", body: JSON.stringify({ machineId: machine.id, action: "ADMIN_LOG", totalHours: 6.5, actualFuel: 52, date: new Date().toISOString(), projectId: skyline.id, note: "West wing excavation - heavy cutting in laterite" }) });
    console.log(`  ${machine.code} full shift logged (6.5h / 52L, variance flagged)`);
  } catch (e) { console.log(`  admin_log: ${(e as Error).message}`); }

  // final state check
  const rq = await call("/api/requests/material", ceo);
  console.log("FINAL REQUESTS:", (rq.requests ?? []).slice(0, 6).map((r: any) => `${(r.materialName ?? "").slice(0, 24)}|${r.status}`));
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
