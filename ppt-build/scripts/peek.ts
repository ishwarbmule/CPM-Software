import { readFileSync } from "fs";
const BASE = "https://cpm.domainexpansion.in";
async function call(path: string, token?: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, { ...init, headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}` } });
  const t = await res.text();
  if (!res.ok) return { _err: `${res.status} ${t.slice(0, 120)}` };
  return JSON.parse(t);
}
const ceo = (await call("/api/auth/login", undefined, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "ishwar", password: "1234" }) })).token;
const vendor = (await call("/api/vendor-portal/login", undefined, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "sharma", password: "1234" }) })).token;
const rq = await call("/api/requests/material", ceo);
console.log("REQUESTS:", (rq.requests ?? []).slice(0, 8).map((r: any) => `${r.materialName}|${r.status}|${(r.date ?? "").slice(0, 10)}`));
const vr = await call("/api/vendor-portal/requests", vendor);
console.log("VENDOR REQUESTS:", (vr.requests ?? []).slice(0, 8).map((r: any) => `${(r.materialName ?? r.material ?? "?")}|${r.status}`));
const ap = await call("/api/approvals", ceo);
console.log("APPROVALS pending:", (ap.approvals ?? []).filter((a: any) => a.status === "PENDING").length, "types:", [...new Set((ap.approvals ?? []).map((a: any) => a.type))].slice(0, 12));
