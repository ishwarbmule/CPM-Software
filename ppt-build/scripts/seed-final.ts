import { readFileSync } from "fs";
const BASE = "https://cpm.domainexpansion.in";
const j = (v: unknown) => { try { return JSON.parse(String(v)); } catch { return undefined; } };
async function call(path: string, token?: string, init?: RequestInit): Promise<any> {
  const res = await fetch(`${BASE}${path}`, { ...init, headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  const t = await res.text(); const d = j(t);
  if (!res.ok) throw new Error(`${path} -> ${res.status}: ${d?.error?.message ?? t.slice(0, 140)}`);
  return d;
}
const login = async (u: string, p = "1234") => (await call("/api/auth/login", undefined, { method: "POST", body: JSON.stringify({ username: u, password: p }) })).token;
const vlogin = async (u: string, p = "1234") => (await call("/api/vendor-portal/login", undefined, { method: "POST", body: JSON.stringify({ username: u, password: p }) })).token;
async function up(token: string, f: string) {
  const buf = readFileSync(f); const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buf)], { type: "image/jpeg" }), f.split("/").pop());
  const r = await fetch(`${BASE}/api/uploads`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const t = await r.text(); if (!r.ok) throw new Error(t.slice(0, 120)); return j(t)?.url;
}
async function main() {
  const ceo = await login("ishwar"); const vendor = await vlogin("sharma");
  const users = (await call("/api/users", ceo)).users ?? [];
  const sureshU = users.find((u: any) => u.username === "suresh");
  const projects = (await call("/api/projects", ceo)).projects ?? [];
  const skyline = projects.find((p: any) => p.name === "Skyline Tower") ?? projects[0];

  // workbook for suresh logged by CEO on his behalf
  try {
    await call("/api/daily-workbook", ceo, { method: "POST", body: JSON.stringify({ projectId: skyline.id, userId: sureshU.id, date: new Date().toISOString(), workType: "MACHINE_WORK", hoursWorked: 6.5, workDone: "JCB-04 excavation west wing, 2 truck loads moved to embankment", location: "West wing" }) });
    console.log("suresh workbook ok");
  } catch (e) { console.log("suresh workbook:", (e as Error).message); }

  // vendor: fresh state, then accept steel+cement, dispatch steel
  const vreqs = (await call("/api/vendor-portal/requests", vendor)).requests ?? [];
  console.log("vendor sees:", vreqs.map((r: any) => `${(r.materialName ?? "?").slice(0, 24)}|${r.status}`).join("  "));
  const vehicleUrl = await up(vendor, "/tmp/deckcheck/vehicle.jpg");
  const materialUrl = await up(vendor, "/tmp/deckcheck/material.jpg");
  const acceptables = vreqs.filter((r: any) => r.status === "SENT_TO_VENDOR");
  for (const r of acceptables.slice(0, 2)) {
    try { await call(`/api/vendor-portal/requests/${r.id}/accept`, vendor, { method: "POST" }); console.log("accepted:", r.materialName); }
    catch (e) { console.log("accept fail:", (e as Error).message); }
  }
  const steel = (await call("/api/vendor-portal/requests", vendor)).requests?.find((r: any) => (r.materialName ?? "").includes("16mm") && r.status === "ACCEPTED_BY_VENDOR");
  if (steel) {
    try {
      await call(`/api/vendor-portal/requests/${steel.id}/dispatch`, vendor, { method: "POST", body: JSON.stringify({
        driverName: "Sailas Kadam", driverPhone: "+91 97370 44125", vehicleNumber: "MH-12-AB-4417",
        fromLocation: "Sharma yard, Gokul Shirgaon", etaNote: "Reach site by 3:30 pm",
        vehiclePhotos: [vehicleUrl], materialPhotos: [materialUrl],
        invoiceNumber: "ST/26/1183", invoiceAmount: 496000 }) });
      console.log("steel dispatched -> IN_TRANSIT");
    } catch (e) { console.log("dispatch fail:", (e as Error).message); }
  }
  const fin = (await call("/api/vendor-portal/requests", vendor)).requests ?? [];
  console.log("VENDOR FINAL:", fin.map((r: any) => `${(r.materialName ?? "?").slice(0, 24)}|${r.status}`).join("  "));
  const rq = await call("/api/requests/material", ceo);
  console.log("CEO FINAL:", (rq.requests ?? []).slice(0, 6).map((r: any) => `${(r.materialName ?? "").slice(0, 24)}|${r.status}`).join("  "));
}
main().catch((e) => { console.error("FATAL", e); process.exit(1); });
