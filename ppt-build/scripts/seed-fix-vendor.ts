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
  const vendors = (await call("/api/vendors", ceo)).vendors ?? (await call("/api/vendors", ceo));
  const list: any[] = Array.isArray(vendors) ? vendors : vendors?.vendors ?? [];
  console.log("vendors:", list.map((v: any) => `${v.name}|${v.portalUsername ?? "-"}`).join("  "));
  const shree = list.find((v: any) => (v.name ?? "").includes("Shree TMT") || v.portalUsername === "sharma");
  if (!shree) throw new Error("Shree TMT vendor not found");
  console.log("target vendor:", shree.name, shree.id);

  const projects = (await call("/api/projects", ceo)).projects ?? [];
  const skyline = projects.find((p: any) => p.name === "Skyline Tower") ?? projects[0];

  // two fresh requests routed to the correct vendor
  const mk = async (materialName: string, qty: number, unit: string, urgency = "NORMAL") => {
    const res = await call("/api/requests/material", ceo, { method: "POST", body: JSON.stringify({
      projectId: skyline.id, materialName, qty, unit, urgency, vendorId: shree.id,
      neededBy: new Date(Date.now() + 3 * 864e5).toISOString(), remark: "Block B slab cycle - confirm rate on PO" }) });
    const obj = res?.request ?? res; console.log(`created: ${materialName} -> ${obj.id}`); return obj;
  };
  const rA = await mk("Ambuja OPC 53 Cement", 600, "Bags", "URGENT");
  const rB = await mk("Binding Wire 19 Gauge", 120, "Kg");
  for (const r of [rA, rB]) {
    const approvals = (await call("/api/approvals", ceo)).approvals ?? [];
    const row = approvals.find((a: any) => a.status === "PENDING" && a.type === "MATERIAL_REQUEST" && a.sourceId === r.id);
    if (row) { await call("/api/approvals/decide", ceo, { method: "POST", body: JSON.stringify({ approvalId: row.id, decision: "APPROVE", comment: "Approved - agreed rate stands." }) }); console.log("approved", r.id); }
    else console.log("approval missing for", r.id);
  }

  // vendor: accept cement + binding wire, dispatch cement
  const vehicleUrl = await up(vendor, "/tmp/deckcheck/vehicle.jpg");
  const materialUrl = await up(vendor, "/tmp/deckcheck/material.jpg");
  let vreqs = (await call("/api/vendor-portal/requests", vendor)).requests ?? [];
  console.log("vendor now sees:", vreqs.map((r: any) => `${(r.materialName ?? "?").slice(0, 26)}|${r.status}`).join("  "));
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
  const rq = await call("/api/requests/material", ceo);
  console.log("CEO FINAL:", (rq.requests ?? []).slice(0, 8).map((r: any) => `${(r.materialName ?? "").slice(0, 26)}|${r.status}`).join("  "));
}
main().catch((e) => { console.error("FATAL", e); process.exit(1); });
