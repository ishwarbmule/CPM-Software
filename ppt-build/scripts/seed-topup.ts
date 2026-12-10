/**
 * seed-topup.ts — tops up the demo data so no screen in the deck looks empty.
 * 1. Site-confirms (receives) the IN_TRANSIT vendor delivery so the vendor
 *    app's History tab shows a completed delivery with a receipt.
 * 2. Prints the resulting vendor state.
 * Run: bun ppt-build/scripts/seed-topup.ts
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
  return j(t)?.url ?? j(t)?.fileUrl ?? j(t);
}

async function main() {
  const ceo = (await call("/api/auth/login", undefined, {
    method: "POST",
    body: JSON.stringify({ username: "ishwar", password: "1234" }),
  })).token;

  const unloadUrl = await up(ceo, "ppt-build/assets/photos/pump-pour.jpg");
  console.log("uploaded unload photo:", unloadUrl);

  const rq = await call("/api/requests/material", ceo);
  const requests = rq.requests ?? [];
  const inTransit = requests.filter((r: any) => r.status === "IN_TRANSIT");
  console.log("IN_TRANSIT deliveries:", inTransit.map((r: any) => `${r.materialName}|${r.id}`).join("  ") || "none");

  for (const r of inTransit) {
    try {
      await call(`/api/requests/material/${r.id}/receive`, ceo, {
        method: "POST",
        body: JSON.stringify({
          qtyOk: true,
          unloadPhotos: [unloadUrl],
          notes: "Unloaded at site gate; count verified against challan.",
        }),
      });
      console.log("received:", r.materialName);
    } catch (e) {
      console.log("receive fail:", r.materialName, (e as Error).message.slice(0, 120));
    }
  }

  const vendor = (await call("/api/vendor-portal/login", undefined, {
    method: "POST",
    body: JSON.stringify({ username: "sharma", password: "1234" }),
  })).token;
  const vreqs = (await call("/api/vendor-portal/requests", vendor)).requests ?? [];
  console.log("VENDOR STATE:", vreqs.map((r: any) => `${(r.materialName ?? "?").slice(0, 20)}|${r.status}`).join("  "));
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
