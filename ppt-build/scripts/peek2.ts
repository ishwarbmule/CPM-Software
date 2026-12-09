import { readFileSync } from "fs";
const BASE = "https://cpm.domainexpansion.in";
async function call(path: string, token?: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, { ...init, headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  const t = await res.text();
  if (!res.ok) return { _err: `${res.status} ${t.slice(0, 200)}` };
  return JSON.parse(t);
}
const ceo = (await call("/api/auth/login", undefined, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "ishwar", password: "1234" }) })).token;
const ap = await call("/api/approvals", ceo);
const mine = (ap.approvals ?? []).find((a: any) => JSON.stringify(a).includes("cmxh44uxt0007l3085mtw58pf"));
console.log("APPROVAL for steel:", JSON.stringify(mine, null, 1)?.slice(0, 700));
const r = await call("/api/attendance/staff", ceo, { method: "POST", body: JSON.stringify({ mode: "OFFICE", action: "IN" }) });
console.log("CEO staff attendance:", JSON.stringify(r).slice(0, 200));
