import { readFileSync } from "fs";
const BASE = "https://cpm.domainexpansion.in";
const j = (v: unknown) => { try { return JSON.parse(String(v)); } catch { return undefined; } };
async function call(path: string, token?: string, init?: RequestInit): Promise<any> {
  const res = await fetch(`${BASE}${path}`, { ...init, headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  const t = await res.text(); const d = j(t);
  if (!res.ok) throw new Error(`${path} -> ${res.status}: ${d?.error?.message ?? t.slice(0, 140)}`);
  return d;
}
async function main() {
  const ceo = (await call("/api/auth/login", undefined, { method: "POST", body: JSON.stringify({ username: "ishwar", password: "1234" }) })).token;
  const projects = (await call("/api/projects", ceo)).projects ?? [];
  const skyline = projects.find((p: any) => p.name === "Skyline Tower") ?? projects[0];
  const SHREE = "cmx6bq66b0053t5uurjzc078k"; // Shree TMT Steel Traders (portal user: sharma)
  const mk = async (materialName: string, qty: number, unit: string, urgency = "NORMAL") => {
    const res = await call("/api/requests/material", ceo, { method: "POST", body: JSON.stringify({
      projectId: skyline.id, materialName, qty, unit, urgency, vendorId: SHREE,
      neededBy: new Date(Date.now() + 3 * 864e5).toISOString(),
      remark: "Block B slab cycle - confirm vehicle and ETA on the app" }) });
    return res?.request ?? res;
  };
  const orders: Array<[string, number, string, string]> = [
    ["TMT Steel Fe500D 12mm", 4, "MT", "URGENT"],
    ["TMT Steel Fe500D 20mm", 6, "MT", "NORMAL"],
  ];
  for (const [m, q, u, urg] of orders) {
    const r = await mk(m, q, u, urg);
    const approvals = (await call("/api/approvals", ceo)).approvals ?? [];
    const row = approvals.find((a: any) => a.status === "PENDING" && a.type === "MATERIAL_REQUEST" && (a.title ?? "").includes(m));
    if (row) { await call("/api/approvals/decide", ceo, { method: "POST", body: JSON.stringify({ approvalId: row.id, decision: "APPROVE", comment: "Approved - agreed contract rate." }) }); console.log(`approved + sent: ${m}`); }
    else console.log(`approval row missing for ${m}`);
  }
}
main().catch((e) => { console.error("FATAL", e); process.exit(1); });
