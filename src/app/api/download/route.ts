import { NextRequest } from "next/server";
import { createReadStream, existsSync, readdirSync, statSync } from "fs";
import path from "path";
import { Readable } from "stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DOWNLOAD_DIR = path.join(process.cwd(), "download");

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".mp4": "video/mp4",
  ".zip": "application/zip",
  ".html": "text/html; charset=utf-8",
  ".srt": "application/x-subrip; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

const FILE_LABELS: Record<string, string> = {
  "DE-CPM-Presentation.pdf": "Presentation (PDF)",
  "DE-CPM-Business-Proposal.pdf": "Client proposal (PDF)",
  "DE-CPM-Demo-Walkthrough.mp4": "10-minute product walkthrough (video)",
  "DE-CPM-Demo-Walkthrough.srt": "Walkthrough captions (SRT)",
  "DE-CPM-Demo-Chapters.txt": "Walkthrough chapter markers",
  "DE-CPM-Reels-10-Videos.zip": "10 LinkedIn reels pack (videos + captions)",
  "DE-CPM-Complete-Product-Documentation.md": "Complete product documentation (Markdown)",
};

const EXT_LABELS: Record<string, string> = {
  ".pdf": "User guide (document)",
  ".pptx": "Presentation (PowerPoint)",
  ".mp4": "Demo video",
  ".zip": "Screenshots pack",
  ".html": "User guide (web page)",
  ".srt": "Captions",
  ".txt": "Chapter list",
};

const DESCRIPTIONS: Record<string, string> = {
  "DE-CPM-Complete-Product-Documentation.md":
    "The whole DE-CPM project/product in one detailed markdown reference - all 47 sections, 9 portals, the 5 saleable apps, material-to-money pipeline, architecture, data model, security, editions and pricing.",
  "DE-CPM-Business-Proposal.pdf":
    "20-page client-facing commercial proposal - full scope of the web platform (INR 1,20,000) and the five Android + iOS apps (INR 1,00,000): modules, UI/UX, backend, security, 12-week timeline, payment milestones, warranty and sign-off terms.",
  "DE-CPM-User-Guide.pdf":
    "16-page illustrated manual — every door, every role, the material-to-money pipeline and quick fixes.",
  "DE-CPM-Presentation.pptx":
    "38-slide sales deck: every admin section, all nine team apps with real dark-mode phone screens, the 6-stage material flow and the value ledger.",
  "DE-CPM-Presentation.pdf":
    "The same 38-slide deck as a pixel-perfect PDF — the one to email or print.",
  "DE-CPM-Demo-Walkthrough.mp4":
    "10:00 narrated product walkthrough — the problem, the 6-step flow, all 47 admin sections in story order, procurement, billing/GST, all 9 role apps, trust and rollout. Voice + captions, 1080p.",
  "DE-CPM-Demo-Walkthrough.srt":
    "Closed captions for the walkthrough video — drop next to the MP4 or upload to YouTube.",
  "DE-CPM-Demo-Chapters.txt":
    "YouTube-ready chapter timestamps for the walkthrough video.",
  "DE-CPM-Screenshots.zip":
    "All 80+ full-resolution app screenshots used in the deck — every admin section plus every team app, all in dark mode.",
  "DE-CPM-Reels-10-Videos.zip":
    "All 10 LinkedIn reels (2 min each, 9:16 vertical, Hindi voice-over + BGM + burned-in captions) plus ready-made Hinglish LinkedIn captions, posting calendar and README — unzip, attach, post.",
  "DE-CPM-User-Guide.html":
    "The same illustrated guide as a single web page — open in any browser.",
};

function isServeable(name: string) {
  const ext = path.extname(name).toLowerCase();
  if (!MIME[ext]) return false;
  if (name !== path.basename(name) || name.includes("..") || name.includes("/")) return false;
  return existsSync(path.join(DOWNLOAD_DIR, name));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const file = searchParams.get("file");

  // ---- manifest ----
  if (!file) {
    let items: Array<Record<string, string | number>> = [];
    if (existsSync(DOWNLOAD_DIR)) {
      items = readdirSync(DOWNLOAD_DIR)
        .filter((n) => isServeable(n))
        .map((n) => {
          const st = statSync(path.join(DOWNLOAD_DIR, n));
          return {
            name: n,
            size: st.size,
            sizeLabel: formatSize(st.size),
            type:
              FILE_LABELS[n] ??
              EXT_LABELS[path.extname(n).toLowerCase()] ??
              "Download",
            description: DESCRIPTIONS[n] ?? "",
            modified: st.mtime.toISOString(),
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
    }
    return Response.json({ ok: true, items });
  }

  // ---- file download ----
  if (!isServeable(file)) {
    return Response.json({ ok: false, error: "File not found or not downloadable" }, { status: 404 });
  }

  const filePath = path.join(DOWNLOAD_DIR, file);
  const size = statSync(filePath).size;
  const nodeStream = createReadStream(filePath);
  const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;

  return new Response(webStream, {
    status: 200,
    headers: {
      "Content-Type": MIME[path.extname(file).toLowerCase()],
      "Content-Length": String(size),
      "Content-Disposition": `attachment; filename="${file}"`,
      "Cache-Control": "no-store",
    },
  });
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
