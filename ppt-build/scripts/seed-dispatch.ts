/**
 * seed-dispatch.ts — dispatches one ACCEPTED_BY_VENDOR delivery (Ambuja OPC)
 * as the vendor, so the live demo keeps an IN-TRANSIT journey and the
 * engineer/operator apps keep a live delivery card.
 * Run: bun ppt-build/scripts/seed-dispatch.ts
 */
import { readFileSync } from "fs";

const BASE = "https://cpm.domainexpansion.in";
const j = (v: unknown) => { try { return JSON.parse(String(v)); } catch { return undefined; } };

async function call(path: string, token?: string, init?: RequestInit): Promise<any> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  const t = await res.text();
  const d = j(t);
  if (!res.ok) throw new Error(`${path} -> ${res.status}: ${String(t).slice(0, 160)}`);
  return d;
}

async function up(token: string, f: string): Promise<string> {
  const buf = readFileSync(f);
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buf)], { type: "image/jpeg" }), f.split("/").pop());
  const res = await fetch(`${BASE}/api/uploads`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const t = await res.text();
  if (!res.ok) throw new Error(`upload -> ${res.status}: ${t.slice(0, 140)}`);
  return j(t)?.url ?? j(t);
}

async function main() {
  const vendor = (await call("/api/vendor-portal/login", undefined, {
    method: "POST",
    body: JSON.stringify({ username: "sharma", password: "1234" }),
  })).token;

  const reqs = (await call("/api/vendor-portal/requests", vendor)).requests ?? [];
  const target = reqs.find((r: any) => (r.materialName ?? "").includes("Ambuja") && r.status === "ACCEPTED_BY_VENDOR")
    ?? reqs.find((r: any) => r.status === "ACCEPTED_BY_VENDOR");
  if (!target) { console.log("nothing to dispatch"); return; }

  const vehicleUrl = await up(vendor, "ppt-build/assets/photos/rebar-yard.jpg");
  const materialUrl = await up(vendor, "ppt-build/assets/photos/pump-pour.jpg");

  await call(`/api/vendor-portal/requests/${target.id}/dispatch`, vendor, {
    method: "POST",
    body: JSON.stringify({
      driverName: "Ramesh Powar",
      driverPhone: "+91 98220 77416",
      vehicleNumber: "MH-09-QC-2281",
      fromLocation: "Kolhapur plant, MLB colony",
      etaNote: "Reach site by 11 am, weighbridge slip attached",
      vehiclePhotos: [vehicleUrl],
      materialPhotos: [materialUrl],
      invoiceNumber: "AC/1189/26-27",
      invoiceAmount: 214500,
      notes: "43 bags loaded, sealed truck.",
    }),
  });
  console.log("dispatched:", target.materialName, "-> IN_TRANSIT");

  const after = (await call("/api/vendor-portal/requests", vendor)).requests ?? [];
  console.log("VENDOR STATE:", after.map((r: any) => `${(r.materialName ?? "?").slice(0, 20)}|${r.status}`).join("  "));
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
