/**
 * One-shot dark-mode migration sweep.
 * Converts hardcoded light-only Tailwind classes to semantic tokens / dark-safe pairs.
 * Single-pass per pattern group so replacements never re-match themselves.
 * Run: bun run scripts/theme-migrate.ts
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "fs";
import path from "path";

const ROOTS = [path.join(process.cwd(), "src", "components", "app"), path.join(process.cwd(), "src", "app")];

// Files we never touch (shadcn primitives are already token-based)
const SKIP = new Set(["theme-migrate.ts"]);

const EXACT: Array<[string, string]> = [
  // stone neutrals -> semantic tokens (ordered: most specific first)
  ["bg-stone-50/60", "bg-muted/60"],
  ["hover:bg-stone-50", "hover:bg-muted"],
  ["bg-stone-50", "bg-muted/50"],
  ["hover:bg-stone-100", "hover:bg-muted"],
  ["bg-stone-100", "bg-muted"],
  ["bg-stone-200", "bg-muted"],
  ["bg-stone-300", "bg-muted-foreground/20"],
  ["bg-stone-400", "bg-muted-foreground/40"],
  ["text-stone-900", "text-foreground"],
  ["text-stone-800", "text-foreground"],
  ["text-stone-700", "text-foreground"],
  ["text-stone-600", "text-muted-foreground"],
  ["text-stone-500", "text-muted-foreground"],
  ["text-stone-400", "text-muted-foreground/70"],
  ["text-stone-300", "text-muted-foreground/50"],
  ["border-stone-300", "border-border"],
  ["border-stone-200", "border-border"],
  ["border-stone-100", "border-border/60"],
  ["divide-stone-200", "divide-border"],
  ["divide-stone-100", "divide-border/60"],
  // other cool neutral families -> same tokens
  ...["zinc", "slate", "gray", "neutral"].flatMap((c) => [
    [`bg-${c}-50/60`, "bg-muted/60"],
    [`hover:bg-${c}-50`, "hover:bg-muted"],
    [`bg-${c}-50`, "bg-muted/50"],
    [`hover:bg-${c}-100`, "hover:bg-muted"],
    [`bg-${c}-100`, "bg-muted"],
    [`bg-${c}-200`, "bg-muted"],
    [`bg-${c}-300`, "bg-muted-foreground/20"],
    [`text-${c}-900`, "text-foreground"],
    [`text-${c}-800`, "text-foreground"],
    [`text-${c}-700`, "text-foreground"],
    [`text-${c}-600`, "text-muted-foreground"],
    [`text-${c}-500`, "text-muted-foreground"],
    [`text-${c}-400`, "text-muted-foreground/70"],
    [`text-${c}-300`, "text-muted-foreground/50"],
    [`border-${c}-300`, "border-border"],
    [`border-${c}-200`, "border-border"],
    [`border-${c}-100`, "border-border/60"],
    [`divide-${c}-200`, "divide-border"],
    [`divide-${c}-100`, "divide-border/60"],
  ] as Array<[string, string]>),
];

// Single-pass regex groups per pastel family (never double-process)
const PASTELS = ["emerald", "amber", "red", "sky", "violet", "blue", "orange", "rose", "green", "yellow", "teal", "pink", "lime", "cyan", "indigo", "fuchsia"];
const PASTEL_RE = new RegExp(`\\b(bg|text|border|ring|divide)-(?:${PASTELS.join("|")})-(50|100|200|300|600|700|800|900)\\b`, "g");

function pastelReplacer(match: string, prop: string, shade: string): string {
  const family = match.split("-").find((w) => PASTELS.includes(w)) as string;
  // bg-blue-800/900/950 buttons and dark panels stay as-is (already dark-safe, white text)
  if (prop === "bg" && ["600", "700", "800", "900"].includes(shade)) return match;
  if (prop === "bg") {
    if (shade === "50") return `bg-${family}-500/10`;
    if (shade === "100") return `bg-${family}-500/15`;
    if (shade === "200") return `bg-${family}-500/25`;
    return match; // 300 bgs (rare) untouched
  }
  if (prop === "text") {
    if (shade === "800") return `text-${family}-700 dark:text-${family}-300`;
    if (shade === "900") return `text-${family}-800 dark:text-${family}-200`;
    if (shade === "700") return `text-${family}-700 dark:text-${family}-300`;
    if (shade === "600") return `text-${family}-600 dark:text-${family}-400`;
    return match; // 200/300 dark-on-light labels untouched (used on colored buttons)
  }
  if (prop === "border") {
    if (shade === "300") return `border-${family}-500/30`;
    if (shade === "200") return `border-${family}-500/30`;
    if (shade === "100") return `border-${family}-500/20`;
    return match;
  }
  return match; // ring/divide rare here
}

function walk(dir: string, files: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = path.join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, files);
    else if (/\.(tsx|ts)$/.test(name) && !name.endsWith(".css")) files.push(p);
  }
  return files;
}

let touched = 0;
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const src = readFileSync(file, "utf8");
    let out = src;
    for (const [from, to] of EXACT) out = out.split(from).join(to);
    out = out.replace(PASTEL_RE, pastelReplacer);
    // bg-white -> bg-card (but not bg-white/10 overlays on dark panels)
    out = out.replace(/\bbg-white(?!\/)/g, "bg-card");
    if (out !== src) {
      writeFileSync(file, out);
      touched++;
      console.log("migrated", path.relative(process.cwd(), file));
    }
  }
}
console.log(`done: ${touched} files updated`);
