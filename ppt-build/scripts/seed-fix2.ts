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
  return j(await r.text())?.url;
}
async function main() {
  const ceo = await login("ishwar"); const vendor = await vlogin("sharma");
  for (const title of ["Ambuja OPC 53 Cement", "Binding Wire"]) {
    const approvals = (await call("/api/approvals", ceo)).approvals ?? [];
    const row = approvals.find((a: any) => a.status === "PENDING" && a.type === "MATERIAL_REQUEST" && (a.title ?? "").includes(title));
    if (!row) { console.log(`still missing approval for ${title}:`, approvals.filter((a: any) => a.type === "MATERIAL_REQUEST").map((a: any) => `${a.title}|${a.sourceId ?? "noSrc"}`).slice(0, 10)); continue; }
    await call("/api/approvals/decide", ceo, { method: "POST", body: JSON.stringify({ approvalId: row.id, decision: "APPROVE", comment: "Approved - agreed rate stands." }) });
    console.log("approved:", title);
  }
  const vehicleUrl = await up(vendor, "/tmp/deckcheck/vehicle.jpg");
  const materialUrl = await up(vendor, "/tmp/deckcheck/material.jpg");
  let vreqs = (await call("/api/vendor-portal/requests", vendor)).requests ?? [];
  console.log("vendor sees:", vreqs.map((r: any) => `${(r.materialName ?? "?").slice(0, 26)}|${r.status}`).join("  "));
  for (const name of ["Ambuja", "Binding"]) {
    const r = vreqs.find((x: any) => (x.materialName ?? "").includes(name) && x.status === "SENT_TO_VENDOR");
    if (r) { await call(`/api/vendor-portal/requests/${r.id}/accept`, vendor, { method: "POST" }); console.log("accepted:", r.materialName); }
  }
  vreqs = (await call("/api/vendor-portal/requests", vendor)).requests ?? [];
  const cement = vreqs.find((x: any) => (x.materialName ?? "").includes("Ambuja") && x.status === "ACCEPTED_BY_VENDOR");
  if (cement) {
    await call(`/api/vendor-portal/requests/${cement.id}/dispatch`, vendor, { method: "POST", body: JSON.stringify({
      driverName: "Sailas Kadam", driverPhone: "+91 97370 44125", vehicleNumber: "MH-12-AB-4417",
      fromLocation: "Ambuja depot, Kolhapur", etaNote: "Reach site by 4:00 pm, 3 trips",
      vehiclePhotos: [vehicleUrl], materialPhotos: [materialUrl],
      invoiceNumber: "AB/26/0913", invoiceAmount: 238800 }) });
    console.log("cement dispatched -> IN_TRANSIT");
  }
  vreqs = (await call("/api/vendor-portal/requests", vendor)).requests ?? [];
  console.log("VENDOR FINAL:", vreqs.map((r: any) => `${(r.materialName ?? "?").slice(0, 26)}|${r.status}`).join("  "));
}
main().catch((e) => { console.error("FATAL", e); process.exit(1); });
