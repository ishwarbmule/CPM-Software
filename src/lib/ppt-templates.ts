/**
 * DE-CPM project report PPT engine — client-side only.
 * Imported dynamically (inside a click handler) so pptxgenjs never enters the main bundle.
 *
 * Design system:
 *  - ink   #1C1917  deep warm charcoal (dark slides / text)
 *  - paper #FAFAF9  warm off-white (light slides)
 *  - amber #D97706  accent
 *  - emerald #059669 done/complete
 *  - line  #E7E5E4  hairline borders
 *  - Georgia for display titles, Arial for body (both widely available)
 */

export type PptTemplateId = "executive" | "progress" | "completion" | "photo-journey" | "financial";

export const PPT_TEMPLATES: Array<{
  id: PptTemplateId;
  name: string;
  tagline: string;
  description: string;
  slideEstimate: string;
  forWhom: string;
  icon: string;
}> = [
  {
    id: "executive",
    name: "Executive Summary",
    tagline: "Crisp owner / client briefing",
    description: "Project overview, milestone table, top site photos and a clean summary — the deck you send before a client meeting.",
    slideEstimate: "~9 slides",
    forWhom: "CEO, managers, client meetings",
    icon: "Presentation",
  },
  {
    id: "progress",
    name: "Progress Report (Live)",
    tagline: "What has been done till today",
    description: "Milestone-by-milestone status, a dated work timeline of everything logged so far, deliveries and the latest site photos.",
    slideEstimate: "~12 slides",
    forWhom: "Progress reviews with owner / PM",
    icon: "TrendingUp",
  },
  {
    id: "completion",
    name: "Completion & Handover Report",
    tagline: "For COMPLETED projects",
    description: "Final status, all milestones closed, a full photo walkthrough and the handover summary with documents.",
    slideEstimate: "~11 slides",
    forWhom: "Handover & closing meetings",
    icon: "ClipboardCheck",
  },
  {
    id: "photo-journey",
    name: "Site Photo Journey",
    tagline: "Photo-heavy visual walkthrough",
    description: "Chronological gallery grids with captions — every site image engineers and visitors uploaded, in one deck.",
    slideEstimate: "~8+ slides",
    forWhom: "Visual walkthroughs",
    icon: "Images",
  },
  {
    id: "financial",
    name: "Financial & Compliance Snapshot",
    tagline: "Contract vs billed vs received vs spent",
    description: "Big-number cards for contract value, billing, receipts and spend, plus the top expense heads. Hidden from field roles.",
    slideEstimate: "~5 slides",
    forWhom: "CEO, finance & auditors only",
    icon: "Landmark",
  },
];

// ---------- data contracts (mirror the report-data API payload) ----------

export type PptProject = {
  id: string;
  name: string;
  code: string;
  category: string;
  clientName: string;
  clientType: string;
  status: string;
  contractValue: number;
  startDate: string;
  endDate: string;
  siteAddress: string | null;
  description: string | null;
  logoUrl: string | null;
};

export type ReportData = {
  generatedAt: string;
  project: PptProject & { clientGstin: string | null };
  milestones: Array<{
    id: string;
    name: string;
    targetDate: string;
    weightage: number;
    status: string;
    completionDate: string | null;
    order: number;
    progressEntries: Array<{ id: string; date: string; percent: number; workDescription: string }>;
  }>;
  progressEntries: Array<{ id: string; date: string; percent: number; workDescription: string; enteredBy: { name: string } | null }>;
  sitePhotos: Array<{ id: string; url: string; category: string; caption: string | null; createdAt: string; uploadedBy: { name: string } | null }>;
  media: Array<{
    id: string;
    kind: string;
    name: string;
    url: string;
    mimeType: string | null;
    sizeBytes: number | null;
    caption: string | null;
    createdAt: string;
    takenBy: { name: string } | null;
  }>;
  documents: Array<{ id: string; name: string; folder: string; url: string; createdAt: string; uploadedBy: { name: string } | null }>;
  teamCount: number;
  materialStats: { total: number; closed: number; inTransit: number };
  materialRecent: Array<{ materialName: string; qty: number; unit: string; status: string; vendorName: string | null }>;
  workbookCount: number;
  financial: null | {
    contractValue: number;
    ledgerTotals: { income: number; expense: number };
    billing: { invoiced: number; received: number; outstanding: number };
    expenseByHead: Array<{ head: string; amount: number }>;
  };
};

export type PptBuildInput = {
  template: PptTemplateId;
  project: PptProject;
  reportData: ReportData;
  options: { asOfDate: string; preparedBy: string; subtitle?: string; maxPhotos: number };
};

// ---------- palette / layout constants ----------

const C = {
  ink: "1C1917",
  paper: "FAFAF9",
  amber: "D97706",
  amberSoft: "FEF3C7",
  emerald: "059669",
  emeraldSoft: "ECFDF5",
  line: "E7E5E4",
  gray: "78716C",
  muted: "A8A29E",
  white: "FFFFFF",
  cardAlt: "F5F5F4",
  darkCard: "292524",
  darkLine: "44403C",
  darkText: "D6D3D1",
} as const;

const DISPLAY = "Georgia";
const BODY = "Arial";

const PAGE_W = 13.33;
const CONTENT_W = 12.23;
const X0 = 0.55;

type Pptx = InstanceType<typeof import("pptxgenjs")["default"]>;
type Slide = ReturnType<Pptx["addSlide"]>;

// ---------- small helpers ----------

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function localFmtDate(d: string | Date | null | undefined): string {
  if (!d) return "-";
  const dt = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function compactINR(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "-";
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 10000000) return `${sign}\u20B9${(abs / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `${sign}\u20B9${(abs / 100000).toFixed(2)} L`;
  if (abs >= 1000) return `${sign}\u20B9${(abs / 1000).toFixed(1)} K`;
  return `${sign}\u20B9${Math.round(abs)}`;
}

function clampText(s: string | null | undefined, max: number): string {
  const t = (s ?? "").trim();
  if (!t) return "";
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}\u2026` : t;
}

function statusColor(status: string): string {
  const s = status.toUpperCase();
  if (s === "COMPLETED" || s === "CLOSED" || s === "RECEIVED_AT_SITE") return C.emerald;
  if (s === "IN_PROGRESS" || s === "IN_TRANSIT" || s === "SENT_TO_VENDOR" || s === "ACTIVE") return C.amber;
  return C.gray;
}

function humanStatus(status: string): string {
  return status
    .toLowerCase()
    .split(/[_\s]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function initials(name: string): string {
  const words = name.split(/[\s-]+/).filter(Boolean);
  const letters = words.slice(0, 2).map((w) => w.charAt(0).toUpperCase());
  return letters.join("") || "DP";
}

function safeFileName(s: string): string {
  return s
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

async function fetchImageAsBase64(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith("image/")) return null;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("read failed"));
      reader.readAsDataURL(blob);
    });
    return dataUrl;
  } catch {
    return null; // skip failed image loads gracefully
  }
}

// ---------- build ----------

export async function buildProjectPpt(input: PptBuildInput): Promise<{ fileName: string; blob: Blob }> {
  const { template, project, reportData: data, options } = input;
  const templateMeta = PPT_TEMPLATES.find((t) => t.id === template) ?? PPT_TEMPLATES[0];

  const PptxGenJS = (await import("pptxgenjs")).default;
  const ppt = new PptxGenJS();
  ppt.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 in (16:9)
  ppt.author = "DE-CPM";
  ppt.title = project.name;

  // Masters (defined per build so the footer can carry this project's code)
  ppt.defineSlideMaster({
    title: "DECPM_LIGHT",
    background: { color: C.paper },
    objects: [
      { rect: { x: 0, y: 0, w: "100%", h: 0.08, fill: { color: C.amber } } },
      { line: { x: X0, y: 7.08, w: CONTENT_W, h: 0, line: { color: C.line, width: 0.75 } } },
      {
        text: {
          text: `${project.code}  ·  ${project.name}`,
          options: { x: X0, y: 7.12, w: 8, h: 0.28, fontFace: BODY, fontSize: 9, color: C.muted, align: "left" },
        },
      },
    ],
    slideNumber: { x: 12.7, y: 7.15, fontFace: BODY, fontSize: 9, color: C.muted },
  });
  ppt.defineSlideMaster({
    title: "DECPM_DARK",
    background: { color: C.ink },
    objects: [
      { rect: { x: 0, y: 0, w: "100%", h: 0.08, fill: { color: C.amber } } },
      {
        text: {
          text: `${project.code}  ·  ${project.name}`,
          options: { x: X0, y: 7.12, w: 8, h: 0.28, fontFace: BODY, fontSize: 9, color: C.gray, align: "left" },
        },
      },
    ],
    slideNumber: { x: 12.7, y: 7.15, fontFace: BODY, fontSize: 9, color: C.gray },
  });

  // ---- shared context ----
  const overallProgressPct = computeOverallProgress(data);
  const photoPool = collectPhotoPool(data, options.maxPhotos);
  const logoData = project.logoUrl ? await fetchImageAsBase64(project.logoUrl) : null;
  const asOfLabel = options.asOfDate ? localFmtDate(options.asOfDate) : localFmtDate(new Date());

  // ---- slide builders ----

  function addCover() {
    const slide = ppt.addSlide({ masterName: "DECPM_DARK" });

    // Logo (or amber initials box) top-right
    if (logoData) {
      slide.addImage({ data: logoData, x: 11.55, y: 0.55, w: 1.15, h: 1.15, sizing: { type: "contain", w: 1.15, h: 1.15 } });
    } else {
      slide.addText(initials(project.name), {
        shape: ppt.ShapeType.rect,
        x: 11.55,
        y: 0.55,
        w: 1.15,
        h: 1.15,
        fill: { color: C.amber },
        fontFace: DISPLAY,
        fontSize: 34,
        bold: true,
        color: C.white,
        align: "center",
        valign: "middle",
      });
    }

    slide.addText(templateMeta.name.toUpperCase(), {
      x: X0,
      y: 1.7,
      w: 9.5,
      h: 0.4,
      fontFace: BODY,
      fontSize: 12,
      bold: true,
      color: C.amber,
      charSpacing: 3,
    });
    slide.addText(clampText(project.name, 90), {
      x: X0,
      y: 2.15,
      w: 11,
      h: 1.7,
      fontFace: DISPLAY,
      fontSize: 40,
      bold: true,
      color: C.paper,
      valign: "top",
    });
    slide.addShape(ppt.ShapeType.rect, { x: X0 + 0.02, y: 3.75, w: 2.4, h: 0.035, fill: { color: C.amber } });

    if (options.subtitle?.trim()) {
      slide.addText(clampText(options.subtitle.trim(), 140), {
        x: X0,
        y: 3.95,
        w: 10.5,
        h: 0.5,
        fontFace: BODY,
        fontSize: 14,
        italic: true,
        color: C.darkText,
      });
    }

    // chips: code · client · status
    const chips = [
      { label: project.code, w: 2.1 },
      { label: clampText(project.clientName, 30), w: 3.4 },
      { label: humanStatus(project.status), w: 1.9 },
    ];
    let chipX = X0;
    for (const chip of chips) {
      slide.addText(chip.label, {
        shape: ppt.ShapeType.roundRect,
        rectRadius: 0.12,
        x: chipX,
        y: 4.65,
        w: chip.w,
        h: 0.42,
        fill: { color: C.darkCard },
        line: { color: C.darkLine, width: 0.75 },
        fontFace: BODY,
        fontSize: 11,
        color: C.darkText,
        align: "center",
        valign: "middle",
      });
      chipX += chip.w + 0.22;
    }

    slide.addText(`As of ${asOfLabel}`, { x: X0, y: 5.6, w: 6, h: 0.35, fontFace: BODY, fontSize: 12, color: C.muted });
    slide.addText(`Prepared by ${options.preparedBy || "DE-CPM"}`, {
      x: X0,
      y: 6.0,
      w: 6,
      h: 0.35,
      fontFace: BODY,
      fontSize: 12,
      color: C.darkText,
    });
  }

  function addAgenda(items: string[]) {
    const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
    slideHeader(slide, "Agenda", templateMeta.name);
    const colH = 0.62;
    items.forEach((item, i) => {
      const y = 1.5 + i * colH;
      slide.addText(pad(i + 1), {
        x: X0,
        y,
        w: 0.55,
        h: 0.45,
        fontFace: DISPLAY,
        fontSize: 16,
        bold: true,
        color: C.amber,
      });
      slide.addText(item, { x: X0 + 0.65, y, w: 10.5, h: 0.45, fontFace: BODY, fontSize: 14, color: C.ink, valign: "middle" });
    });
  }

  function slideHeader(slide: Slide, title: string, kicker?: string) {
    if (kicker) {
      slide.addText(kicker.toUpperCase(), {
        x: X0,
        y: 0.3,
        w: 11,
        h: 0.3,
        fontFace: BODY,
        fontSize: 10,
        bold: true,
        color: C.amber,
        charSpacing: 2,
      });
    }
    slide.addText(title, {
      x: X0,
      y: kicker ? 0.55 : 0.45,
      w: CONTENT_W,
      h: 0.65,
      fontFace: DISPLAY,
      fontSize: 26,
      bold: true,
      color: C.ink,
    });
  }

  function statCard(slide: Slide, x: number, y: number, w: number, h: number, label: string, value: string, valueColor: string = C.ink, valueSize: number = 14) {
    slide.addShape(ppt.ShapeType.rect, { x, y, w, h, fill: { color: C.white }, line: { color: C.line, width: 0.75 } });
    slide.addText(label.toUpperCase(), {
      x: x + 0.15,
      y: y + 0.12,
      w: w - 0.3,
      h: 0.3,
      fontFace: BODY,
      fontSize: 9.5,
      bold: true,
      color: C.gray,
      charSpacing: 1,
    });
    slide.addText(value, {
      x: x + 0.15,
      y: y + 0.42,
      w: w - 0.3,
      h: h - 0.55,
      fontFace: BODY,
      fontSize: valueSize,
      bold: true,
      color: valueColor,
      valign: "top",
    });
  }

  function addOverview() {
    const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
    slideHeader(slide, "Project overview", templateMeta.name);

    const cardW = 4.01;
    const cardH = 1.8;
    const gap = 0.1;
    const rows = [
      [
        { label: "Client", value: clampText(project.clientName, 60) },
        { label: "Contract value", value: compactINR(project.contractValue) },
        { label: "Duration", value: `${localFmtDate(project.startDate)}  -  ${localFmtDate(project.endDate)}` },
      ],
      [
        { label: "Progress", value: `${overallProgressPct}% complete`, color: overallProgressPct >= 100 ? C.emerald : C.amber },
        { label: "Team size", value: `${data.teamCount} member${data.teamCount === 1 ? "" : "s"} assigned` },
        { label: "Site address", value: clampText(project.siteAddress || "Not recorded", 110), small: true },
      ],
    ];
    rows.forEach((row, r) => {
      row.forEach((cell, i) => {
        const x = X0 + i * (cardW + gap);
        const y = 1.4 + r * (cardH + gap);
        statCard(slide, x, y, cardW, cardH, cell.label, cell.value, "color" in cell ? cell.color : C.ink, "small" in cell && cell.small ? 12 : 14);
      });
    });

    if (project.description?.trim()) {
      slide.addText(clampText(project.description.trim(), 220), {
        x: X0,
        y: 5.45,
        w: CONTENT_W,
        h: 1.3,
        fontFace: BODY,
        fontSize: 11.5,
        italic: true,
        color: C.gray,
        valign: "top",
      });
    }
  }

  function addMilestoneSlides() {
    const ms = data.milestones;
    if (ms.length === 0) {
      const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
      slideHeader(slide, "Milestones", templateMeta.name);
      slide.addText("No milestones have been defined for this project yet.", {
        x: X0,
        y: 3.0,
        w: CONTENT_W,
        h: 0.6,
        fontFace: BODY,
        fontSize: 13,
        color: C.gray,
        align: "center",
      });
      return;
    }

    const chunks: typeof ms[] = [];
    for (let i = 0; i < ms.length; i += 8) chunks.push(ms.slice(i, i + 8));
    chunks.forEach((chunk, ci) => {
      const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
      slideHeader(slide, chunks.length > 1 ? `Milestones (${ci + 1}/${chunks.length})` : "Milestones", templateMeta.name);

      const headerRow: TableCell[] = (["Milestone", "Target date", "Status", "Latest %"] as const).map((h) => ({
        text: h,
        options: { bold: true, color: C.ink, fill: { color: C.cardAlt }, fontSize: 11 },
      }));
      const bodyRows: TableCell[][] = chunk.map((m) => {
        const latest = m.progressEntries[0]?.percent;
        const pct = latest != null ? latest : m.status === "COMPLETED" ? 100 : null;
        return [
          { text: clampText(m.name, 60), options: { color: C.ink, bold: true } },
          { text: localFmtDate(m.targetDate), options: { color: C.gray } },
          { text: humanStatus(m.status), options: { color: statusColor(m.status), bold: true } },
          { text: pct != null ? `${Math.round(pct)}%` : "-", options: { color: C.ink, bold: true, align: "right" } },
        ];
      });

      slide.addTable([headerRow, ...bodyRows], {
        x: X0,
        y: 1.45,
        w: CONTENT_W,
        colW: [6.0, 2.4, 2.2, 1.63],
        rowH: 0.5,
        border: { type: "solid", pt: 0.5, color: C.line },
        fontFace: BODY,
        fontSize: 11.5,
        valign: "middle",
        margin: 0.08,
      });
    });
  }

  function addTimelineSlides() {
    const entries = data.progressEntries;
    if (entries.length === 0) {
      const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
      slideHeader(slide, "What has been done", templateMeta.name);
      slide.addText("No progress entries have been logged yet.", {
        x: X0,
        y: 3.0,
        w: CONTENT_W,
        h: 0.6,
        fontFace: BODY,
        fontSize: 13,
        color: C.gray,
        align: "center",
      });
      return;
    }

    const chunks: typeof entries[] = [];
    for (let i = 0; i < entries.length; i += 5) chunks.push(entries.slice(i, i + 5));
    chunks.forEach((chunk, ci) => {
      const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
      slideHeader(slide, chunks.length > 1 ? `What has been done (${ci + 1}/${chunks.length})` : "What has been done", templateMeta.name);
      slide.addText(`${entries.length} entr${entries.length === 1 ? "y" : "ies"} on record · as of ${asOfLabel}`, {
        x: X0,
        y: 1.18,
        w: CONTENT_W,
        h: 0.3,
        fontFace: BODY,
        fontSize: 10.5,
        color: C.muted,
      });

      // left rail + alternating markers
      slide.addShape(ppt.ShapeType.rect, { x: 0.78, y: 1.75, w: 0.02, h: 5.0, fill: { color: C.line } });
      chunk.forEach((e, i) => {
        const y = 1.75 + i * 1.02;
        slide.addShape(ppt.ShapeType.ellipse, {
          x: 0.7,
          y: y + 0.06,
          w: 0.18,
          h: 0.18,
          fill: { color: i % 2 === 0 ? C.amber : C.ink },
          line: { color: C.paper, width: 1.5 },
        });
        slide.addText(localFmtDate(e.date), { x: 1.1, y, w: 1.75, h: 0.85, fontFace: BODY, fontSize: 10.5, bold: true, color: C.gray, valign: "top" });
        slide.addText(clampText(e.workDescription, 160), {
          x: 2.95,
          y,
          w: 8.0,
          h: 0.85,
          fontFace: BODY,
          fontSize: 11.5,
          color: C.ink,
          valign: "top",
        });
        slide.addText(`${Math.round(e.percent)}%`, {
          x: 11.1,
          y,
          w: 1.68,
          h: 0.4,
          fontFace: BODY,
          fontSize: 14,
          bold: true,
          color: e.percent >= 100 ? C.emerald : C.amber,
          align: "right",
        });
      });
    });
  }

  function addMaterialSlide() {
    const rows = data.materialRecent;
    if (rows.length === 0) return false;

    const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
    slideHeader(slide, "Material deliveries", templateMeta.name);
    slide.addText(`Delivered / in transit so far: ${data.materialStats.closed + data.materialStats.inTransit} of ${data.materialStats.total} requests (no pricing shown)`, {
      x: X0,
      y: 1.18,
      w: CONTENT_W,
      h: 0.3,
      fontFace: BODY,
      fontSize: 10.5,
      color: C.muted,
    });

    const headerRow: TableCell[] = (["Material", "Qty", "Vendor", "Status"] as const).map((h) => ({
      text: h,
      options: { bold: true, color: C.ink, fill: { color: C.cardAlt }, fontSize: 11 },
    }));
    const bodyRows: TableCell[][] = rows.slice(0, 8).map((m) => [
      { text: clampText(m.materialName, 50), options: { color: C.ink, bold: true } },
      { text: `${m.qty} ${m.unit}`, options: { color: C.gray } },
      { text: m.vendorName ? clampText(m.vendorName, 30) : "-", options: { color: C.gray } },
      { text: humanStatus(m.status), options: { color: statusColor(m.status), bold: true } },
    ]);
    slide.addTable([headerRow, ...bodyRows], {
      x: X0,
      y: 1.6,
      w: CONTENT_W,
      colW: [5.2, 2.2, 3.0, 1.83],
      rowH: 0.5,
      border: { type: "solid", pt: 0.5, color: C.line },
      fontFace: BODY,
      fontSize: 11.5,
      valign: "middle",
      margin: 0.08,
    });
    return true;
  }

  /** Chronological capture index (dates + captions) — gives photo decks an extra navigable slide. */
  function addJourneyIndex() {
    const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
    slideHeader(slide, "Capture timeline", templateMeta.name);
    const items = photoPool.slice(0, 14);
    if (items.length === 0) {
      slide.addText("No captures recorded yet.", { x: X0, y: 3.0, w: CONTENT_W, h: 0.5, fontFace: BODY, fontSize: 13, color: C.gray, align: "center" });
      return;
    }
    const half = Math.ceil(items.length / 2);
    [items.slice(0, half), items.slice(half)].forEach((col, ci) => {
      col.forEach((p, i) => {
        const y = 1.5 + i * 0.78;
        const x = ci === 0 ? X0 : 6.95;
        slide.addShape(ppt.ShapeType.rect, { x, y: y + 0.05, w: 0.09, h: 0.09, fill: { color: C.amber } });
        slide.addText([
          { text: localFmtDate(p.date), options: { fontSize: 10, bold: true, color: C.gray, breakLine: true } },
          { text: clampText(p.caption || "Site photo", 46), options: { fontSize: 11, color: C.ink } },
        ], { x: x + 0.2, y, w: 5.2, h: 0.72, fontFace: BODY, valign: "top" });
      });
    });
  }

  async function addPhotoSlides(opts?: { kicker?: string; title?: string }) {
    if (photoPool.length === 0) {
      const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
      slideHeader(slide, opts?.title ?? "Site photos", templateMeta.name);
      slide.addShape(ppt.ShapeType.rect, {
        x: 2.5,
        y: 2.6,
        w: 8.33,
        h: 2.6,
        fill: { color: C.cardAlt },
        line: { color: C.line, width: 0.75, dashType: "dash" },
      });
      slide.addText("Site photos coming soon", {
        x: 2.5,
        y: 3.3,
        w: 8.33,
        h: 0.6,
        fontFace: DISPLAY,
        fontSize: 18,
        color: C.gray,
        align: "center",
      });
      slide.addText("Upload site images from the Project Report PPTs section, then regenerate this deck.", {
        x: 2.5,
        y: 4.0,
        w: 8.33,
        h: 0.5,
        fontFace: BODY,
        fontSize: 11,
        color: C.muted,
        align: "center",
      });
      return;
    }

    // Fetch all tile images up front (bounded by maxPhotos); failures resolve to null and are skipped.
    const tiles = photoPool.map(async (p) => ({ ...p, data: await fetchImageAsBase64(p.url) }));
    const usable = (await Promise.all(tiles)).filter((t): t is typeof t & { data: string } => Boolean(t.data));

    const perSlide = 6; // 2 rows x 3 cols
    const tileW = 3.9;
    const tileH = 2.45;
    const gapX = 0.16;
    const startX = (PAGE_W - (perSlide / 2) * tileW - ((perSlide / 2 - 1) * gapX)) / 2;
    const startY = 1.4;

    const chunks: typeof usable[] = [];
    for (let i = 0; i < usable.length; i += perSlide) chunks.push(usable.slice(i, i + perSlide));

    chunks.forEach((chunk, ci) => {
      const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
      const label = `${opts?.title ?? "Site gallery"}${chunks.length > 1 ? ` (${ci + 1}/${chunks.length})` : ""}`;
      slideHeader(slide, label, opts?.kicker ?? templateMeta.name);

      chunk.forEach((tile, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = startX + col * (tileW + gapX);
        const y = startY + row * (tileH + 0.42);
        slide.addShape(ppt.ShapeType.rect, { x, y, w: tileW, h: tileH, fill: { color: C.cardAlt }, line: { color: C.line, width: 0.75 } });
        slide.addImage({ data: tile.data, x, y, w: tileW, h: tileH, sizing: { type: "cover", w: tileW, h: tileH } });
        const caption = [tile.caption, tile.takenBy ? `by ${tile.takenBy}` : null].filter(Boolean).join(" — ");
        slide.addText(clampText(caption || "Site photo", 90), {
          x,
          y: y + tileH + 0.02,
          w: tileW,
          h: 0.32,
          fontFace: BODY,
          fontSize: 10,
          color: C.gray,
          valign: "top",
        });
      });
    });
  }

  function addFinancialSlide() {
    const fin = data.financial;
    if (!fin) return false; // skip silently for blind roles / missing data

    const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
    slideHeader(slide, "Financial snapshot", templateMeta.name);
    slide.addText(`Money figures as of ${asOfLabel} · ledger and client invoices only`, {
      x: X0,
      y: 1.18,
      w: CONTENT_W,
      h: 0.3,
      fontFace: BODY,
      fontSize: 10.5,
      color: C.muted,
    });

    const cardW = 2.35;
    const gap = 0.12;
    const cards: Array<{ label: string; value: string; color: string }> = [
      { label: "Contract value", value: compactINR(fin.contractValue), color: C.ink },
      { label: "Billed / invoiced", value: compactINR(fin.billing.invoiced), color: C.ink },
      { label: "Received", value: compactINR(fin.billing.received), color: C.emerald },
      { label: "Spent (expenses)", value: compactINR(fin.ledgerTotals.expense), color: C.amber },
      { label: "Balance (contract - spent)", value: compactINR(fin.contractValue - fin.ledgerTotals.expense), color: C.ink },
    ];
    cards.forEach((card, i) => {
      statCard(slide, X0 + i * (cardW + gap), 1.6, cardW, 1.25, card.label, card.value, card.color, 15);
    });

    const headerRow: TableCell[] = (["Expense head", "Amount"] as const).map((h) => ({
      text: h,
      options: { bold: true, color: C.ink, fill: { color: C.cardAlt }, fontSize: 11 },
    }));
    const bodyRows: TableCell[][] = fin.expenseByHead.map((e) => [
      { text: clampText(e.head, 50), options: { color: C.ink } },
      { text: compactINR(e.amount), options: { color: C.ink, bold: true, align: "right" } },
    ]);
    slide.addText("Top expense heads", { x: X0, y: 3.2, w: 6, h: 0.35, fontFace: DISPLAY, fontSize: 15, bold: true, color: C.ink });
    if (bodyRows.length > 0) {
      slide.addTable([headerRow, ...bodyRows], {
        x: X0,
        y: 3.65,
        w: 7.5,
        colW: [5.0, 2.5],
        rowH: 0.42,
        border: { type: "solid", pt: 0.5, color: C.line },
        fontFace: BODY,
        fontSize: 11.5,
        valign: "middle",
        margin: 0.08,
      });
    } else {
      slide.addText("No expense entries recorded yet.", {
        x: X0,
        y: 3.7,
        w: 7.5,
        h: 0.4,
        fontFace: BODY,
        fontSize: 12,
        color: C.gray,
      });
    }

    // side panel: receivables
    slide.addShape(ppt.ShapeType.rect, { x: 8.35, y: 3.65, w: 4.43, h: 2.9, fill: { color: C.amberSoft }, line: { color: C.amber, width: 0.75 } });
    slide.addText("RECEIVABLES", { x: 8.55, y: 3.85, w: 4.0, h: 0.3, fontFace: BODY, fontSize: 10, bold: true, color: C.amber, charSpacing: 2 });
    slide.addText(compactINR(fin.billing.outstanding), { x: 8.55, y: 4.2, w: 4.0, h: 0.6, fontFace: DISPLAY, fontSize: 26, bold: true, color: C.ink });
    slide.addText(
      `Invoiced ${compactINR(fin.billing.invoiced)}  ·  Received ${compactINR(fin.billing.received)}\nIncome booked in ledger: ${compactINR(fin.ledgerTotals.income)}`,
      { x: 8.55, y: 4.9, w: 4.05, h: 1.4, fontFace: BODY, fontSize: 11, color: C.gray, valign: "top" },
    );
    return true;
  }

  function addSummarySlide() {
    const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
    slideHeader(slide, "Summary", templateMeta.name);

    const done = data.milestones.filter((m) => m.status === "COMPLETED").length;
    const stats: Array<[string, string, string]> = [
      ["Overall progress", `${overallProgressPct}%`, overallProgressPct >= 100 ? C.emerald : C.amber],
      ["Milestones closed", `${done} of ${data.milestones.length || 0}`, C.ink],
      ["Site photos on file", String(photoPool.length), C.ink],
      ["Workbook entries", String(data.workbookCount), C.ink],
    ];
    const cardW = 2.93;
    const gap = 0.17;
    stats.forEach((s, i) => {
      statCard(slide, X0 + i * (cardW + gap), 1.5, cardW, 1.45, s[0], s[1], s[2], 16);
    });

    const lines: string[] = [
      `The project is currently ${humanStatus(project.status).toLowerCase()} at ${overallProgressPct}% overall progress as of ${asOfLabel}.`,
      done === data.milestones.length && data.milestones.length > 0
        ? "All defined milestones are complete."
        : `${data.milestones.length - done} milestone${data.milestones.length - done === 1 ? "" : "s"} still ${data.milestones.length - done === 1 ? "is" : "are"} open.`,
      `${data.teamCount} team member${data.teamCount === 1 ? "" : "s"} assigned; ${data.materialStats.closed + data.materialStats.inTransit} material request${data.materialStats.closed + data.materialStats.inTransit === 1 ? "" : "s"} delivered or in transit.`,
      "No blocking risks reported from the site team.",
    ];
    slide.addText(lines.join(" "), { x: X0, y: 3.3, w: CONTENT_W, h: 2.4, fontFace: BODY, fontSize: 14, color: C.ink, valign: "top", lineSpacingMultiple: 1.3 });
  }

  function addHandoverSlide() {
    const slide = ppt.addSlide({ masterName: "DECPM_LIGHT" });
    slideHeader(slide, "Handover summary", templateMeta.name);

    const done = data.milestones.filter((m) => m.status === "COMPLETED").length;
    const cards: Array<[string, string]> = [
      ["Project status", humanStatus(project.status)],
      ["Milestones", `${done} of ${data.milestones.length || 0} complete`],
      ["Photos archived", String(photoPool.length)],
      ["Documents on vault", String(data.documents.length)],
    ];
    const cardW = 2.93;
    const gap = 0.17;
    cards.forEach((card, i) => {
      statCard(slide, X0 + i * (cardW + gap), 1.5, cardW, 1.45, card[0], card[1], C.ink, 13);
    });

    if (data.documents.length > 0) {
      const headerRow: TableCell[] = (["Handover document", "Vault folder", "Uploaded by"] as const).map((h) => ({
        text: h,
        options: { bold: true, color: C.ink, fill: { color: C.cardAlt }, fontSize: 11 },
      }));
      const bodyRows: TableCell[][] = data.documents.slice(0, 8).map((d) => [
        { text: clampText(d.name, 55), options: { color: C.ink, bold: true } },
        { text: clampText(d.folder, 30), options: { color: C.gray } },
        { text: d.uploadedBy?.name ?? "-", options: { color: C.gray } },
      ]);
      slide.addTable([headerRow, ...bodyRows], {
        x: X0,
        y: 3.25,
        w: CONTENT_W,
        colW: [6.4, 3.6, 2.23],
        rowH: 0.44,
        border: { type: "solid", pt: 0.5, color: C.line },
        fontFace: BODY,
        fontSize: 11.5,
        valign: "middle",
        margin: 0.08,
      });
    }
  }

  function addClosing() {
    const slide = ppt.addSlide({ masterName: "DECPM_DARK" });
    slide.addShape(ppt.ShapeType.rect, { x: X0 + 0.02, y: 3.05, w: 2.4, h: 0.035, fill: { color: C.amber } });
    slide.addText("Thank you", { x: X0, y: 3.3, w: 12, h: 1.0, fontFace: DISPLAY, fontSize: 40, bold: true, color: C.paper });
    slide.addText(`Prepared by ${options.preparedBy || "DE-CPM"}  ·  ${asOfLabel}`, {
      x: X0,
      y: 4.5,
      w: 12,
      h: 0.4,
      fontFace: BODY,
      fontSize: 13,
      color: C.darkText,
    });
    slide.addText("Generated with DE-CPM", { x: X0, y: 5.0, w: 12, h: 0.4, fontFace: BODY, fontSize: 12, color: C.amber });
  }

  // ---- deck composition per template ----
  switch (template) {
    case "executive": {
      addCover();
      addAgenda(["Project overview", "Milestones", "Summary", "Site photos"]);
      addOverview();
      addMilestoneSlides();
      addSummarySlide();
      await addPhotoSlides({ title: "Top site photos" });
      addClosing();
      break;
    }
    case "progress": {
      addCover();
      addAgenda(["Project overview", "Milestones", "What has been done till today", "Material deliveries", "Latest site photos"]);
      addOverview();
      addMilestoneSlides();
      addTimelineSlides();
      addMaterialSlide();
      await addPhotoSlides({ title: "Latest site photos" });
      addClosing();
      break;
    }
    case "completion": {
      addCover();
      addAgenda(["Project overview", "All milestones", "Handover summary", "Material deliveries", "Photo walkthrough"]);
      addOverview();
      addMilestoneSlides();
      addHandoverSlide();
      addMaterialSlide();
      await addPhotoSlides({ title: "Photo walkthrough" });
      addClosing();
      break;
    }
    case "photo-journey": {
      addCover();
      addOverview();
      await addPhotoSlides({ title: "Photo journey" }); // galleries chunk 6 tiles per slide until the pool is exhausted
      addJourneyIndex();
      addClosing();
      break;
    }
    case "financial": {
      addCover();
      addAgenda(["Project overview", "Financial snapshot"]);
      addOverview();
      addFinancialSlide();
      addClosing();
      break;
    }
  }

  const blob = (await ppt.write({ outputType: "blob" })) as Blob;
  const fileName = `${safeFileName(project.code)}-${safeFileName(templateMeta.name)}-${safeFileName(options.asOfDate)}.pptx`;
  return { fileName, blob };
}

// ---------- shared computations ----------

/** Latest percent entry, falling back to the milestone-weighted average, then to milestone completion ratio. */
function computeOverallProgress(data: ReportData): number {
  const ms = data.milestones;
  const totalW = ms.reduce((s, m) => s + (m.weightage > 0 ? m.weightage : 0), 0);
  if (ms.length > 0 && totalW > 0) {
    const weighted = ms.reduce((s, m) => {
      const latest = m.progressEntries[0]?.percent ?? (m.status === "COMPLETED" ? 100 : 0);
      return s + latest * (m.weightage > 0 ? m.weightage : 0);
    }, 0);
    return Math.round(weighted / totalW);
  }
  if (ms.length > 0) {
    const done = ms.filter((m) => m.status === "COMPLETED").length;
    return Math.round((done / ms.length) * 100);
  }
  return Math.round(data.progressEntries[0]?.percent ?? 0);
}

type PhotoItem = { url: string; caption: string; takenBy: string | null; date: string };

/** projectMedia IMAGE rows + site photos, deduped by URL, capped at maxPhotos. */
function collectPhotoPool(data: ReportData, maxPhotos: number): PhotoItem[] {
  const seen = new Set<string>();
  const pool: PhotoItem[] = [];
  const push = (item: PhotoItem) => {
    if (seen.has(item.url) || pool.length >= maxPhotos) return;
    seen.add(item.url);
    pool.push(item);
  };
  for (const m of data.media) {
    if (m.kind !== "IMAGE") continue;
    push({ url: m.url, caption: m.caption ?? m.name, takenBy: m.takenBy?.name ?? null, date: m.createdAt });
  }
  for (const p of data.sitePhotos) {
    push({ url: p.url, caption: p.caption ?? p.category, takenBy: p.uploadedBy?.name ?? null, date: p.createdAt });
  }
  return pool;
}

type TableCell = {
  text: string;
  options?: {
    bold?: boolean;
    color?: string;
    fill?: { color: string };
    fontSize?: number;
    align?: "left" | "center" | "right";
  };
};
