/**
 * Auto-translate remaining DE-CPM UI strings (English -> Marathi + Hindi)
 * using the z-ai-web-dev-sdk LLM, then write src/lib/i18n/dict-auto.ts.
 *
 * Resumable: progress is cached at scripts/i18n-progress.json, so re-running
 * continues where it stopped.
 *
 * Run: bun run scripts/auto-translate.ts
 */
import ZAI from "z-ai-web-dev-sdk";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";

const ROOT = "/home/z/my-project";
const PROGRESS = join(ROOT, "scripts/i18n-progress.json");

// ---------- 1. collect all t("...") strings ----------
import { readdirSync, statSync } from "fs";

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (name.endsWith(".tsx") || name.endsWith(".ts")) out.push(p);
  }
  return out;
}

const allFiles = [
  ...walk(join(ROOT, "src/components/app")),
  ...walk(join(ROOT, "src/app")),
].filter((f) => !f.includes("i18n"));

const used = new Set<string>();
for (const f of allFiles) {
  const s = readFileSync(f, "utf8");
  const re = /\bt\(\s*"((?:[^"\\]|\\.)*)"\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) used.add(m[1].replace(/\\"/g, '"'));
}

// ---------- 2. existing dictionary keys ----------
const dictFiles = ["dict-common", "dict-portals", "dict-admin", "dict-sections", "dict-sections2"];
const existing = new Set<string>();
for (const name of dictFiles) {
  const s = readFileSync(join(ROOT, `src/lib/i18n/${name}.ts`), "utf8");
  const re = /"((?:[^"\\]|\\.)*)"\s*:/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) existing.add(m[1]);
}

const missing = [...used].filter(
  (k) =>
    !existing.has(k) &&
    k.length <= 400 &&
    !/^[\d\s.,%()/:-]+$/.test(k), // pure numbers/symbols - skip
);
missing.sort();
console.log(`total used=${used.size}, missing=${missing.length}`);

// ---------- 3. translate in batches ----------
type Progress = Record<string, { mr: string; hi: string }>;
const progress: Progress = existsSync(PROGRESS) ? JSON.parse(readFileSync(PROGRESS, "utf8")) : {};

const todo = missing.filter((k) => !progress[k]);
console.log(`todo=${todo.length}`);

const BATCH = 30;
const SYSTEM = `You are a professional localizer for an Indian construction project-management web app (DE-CPM).
Translate English UI strings into Marathi (mr) and Hindi (hi).
Rules:
- Natural, concise construction-domain language (cement, steel, site, labour, vendor, bill, ledger...).
- Keep ALL placeholders exactly as-is: {x}, ${"{$}{n}"}, %s, <n>, numbers, units (MT, SqM, Rs, Kg, CuM, Brass, Nos, Bags, Ltr, Rm, CuM).
- Keep acronyms as-is: DE-CPM, GST, GSTIN, PO, GRN, BOQ, RA, TDS, EMD, WIP, EMI, PPT, GPS, PDF, ID, PIN, OTP, MIS, P&L, KYC, IFSC, UTR, GSTR, ITC, SE, PM, AM.
- Do NOT translate proper nouns (DE-CPM, Shiv, Skyline Tower, Bhor Cement Agency...).
- Keep leading/trailing spaces, punctuation, ellipses, & , / symbols.
- Keep it short like real UI copy; sentence case for hi/mr.
Respond with ONLY valid JSON: an object mapping each input string to {"mr": "...", "hi": "..."}. No markdown fences.`;

const zai = await ZAI.create();

async function createOnce(zaiInstance: Awaited<ReturnType<typeof ZAI.create>>, payload: Record<string, string>) {
  return zaiInstance.chat.completions.create({
    messages: [
      { role: "assistant", content: SYSTEM },
      { role: "user", content: JSON.stringify(payload) },
    ],
    thinking: { type: "disabled" },
  });
}

async function translateChunk(chunk: string[]): Promise<boolean> {
  const payload: Record<string, string> = {};
  for (const k of chunk) payload[k] = k;
  // Retry with backoff - the LLM endpoint occasionally rate-limits (429).
  let completion: Awaited<ReturnType<typeof createOnce>> | null = null;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      completion = await createOnce(zai, payload);
      break;
    } catch (e) {
      const msg = String(e);
      const retriable = msg.includes("429") || msg.includes("status 5");
      if (!retriable || attempt === 5) throw e;
      const waitMs = 20000 * attempt;
      console.log(`rate-limited, retry ${attempt}/5 after ${waitMs / 1000}s...`);
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
  try {
    const raw = completion!.choices[0]?.message?.content ?? "";
    const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    const parsed = JSON.parse(cleaned) as Record<string, { mr?: string; hi?: string }>;
    for (const k of chunk) {
      const tr = parsed[k];
      if (tr && typeof tr.mr === "string" && typeof tr.hi === "string" && tr.mr.trim() && tr.hi.trim()) {
        progress[k] = { mr: tr.mr, hi: tr.hi };
      }
    }
    return true;
  } catch (e: unknown) {
    return false;
  }
}

async function translateBatch(batch: string[], depth = 0): Promise<void> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (await translateChunk(batch)) return;
    await new Promise((r) => setTimeout(r, 1200 * attempt));
  }
  // still failing: split smaller and retry each half (max depth 3 -> single strings)
  if (batch.length > 1 && depth < 3) {
    const mid = Math.ceil(batch.length / 2);
    await translateBatch(batch.slice(0, mid), depth + 1);
    await translateBatch(batch.slice(mid), depth + 1);
  } else if (batch.length === 1 && depth < 4) {
    // final fallback: skip this key (it stays English via pass-through)
    console.error(`SKIPPED key: ${JSON.stringify(batch[0]).slice(0, 90)}`);
  }
}

let done = 0;
for (let i = 0; i < todo.length; i += BATCH) {
  const batch = todo.slice(i, i + BATCH);
  await translateBatch(batch);
  writeFileSync(PROGRESS, JSON.stringify(progress, null, 0));
  done += batch.length;
  console.log(`progress: ${Object.keys(progress).length}/${missing.length}`);
}

// ---------- 4. emit dict-auto.ts ----------
const entries = Object.entries(progress)
  .map(([k, v]) => {
    const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return `    ${JSON.stringify(k).replace(/"/g, '"')}: { mr: "${esc(v.mr)}", hi: "${esc(v.hi)}" },`;
  })
  .join("\n");

const out = `/**
 * AUTO-GENERATED translations (scripts/auto-translate.ts).
 * English key -> { mr, hi }. Merged last so curated dictionaries win.
 */

export const LANG_AUTO: { mr: Record<string, string>; hi: Record<string, string> } = {
  mr: {
${Object.entries(progress)
  .map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v.mr)},`)
  .join("\n")}
  },
  hi: {
${Object.entries(progress)
  .map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v.hi)},`)
  .join("\n")}
  },
};
`;
writeFileSync(join(ROOT, "src/lib/i18n/dict-auto.ts"), out);
console.log(`dict-auto.ts written with ${Object.keys(progress).length} keys`);
