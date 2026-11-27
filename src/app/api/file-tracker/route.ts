import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, parseJson, requireRoles, visibleProjectIds } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

/** Government file movement stages (1..7). */
export const FILE_STAGE_LABELS = [
  "Drafted & Submitted",
  "JE Verified & Measured",
  "EE Approved",
  "SE/CE Approved",
  "Audit/Accounts Passed",
  "Treasury/Bank Release",
  "Money in Bank",
] as const;

type FileHistoryEntry = {
  at: string;
  by: string;
  note?: string;
  stage?: number;
  from?: number;
  to?: number;
};

type FileTrackerRow = Awaited<ReturnType<typeof db.fileTracker.findFirstOrThrow>>;

function serializeFile(f: FileTrackerRow, projectName: string) {
  return {
    id: f.id,
    projectId: f.projectId,
    projectName,
    invoiceId: f.invoiceId,
    title: f.title,
    stage: f.stage,
    stageLabel: FILE_STAGE_LABELS[Math.min(Math.max(f.stage, 1), 7) - 1],
    officerName: f.officerName,
    officerPhone: f.officerPhone,
    history: parseJson<FileHistoryEntry[]>(f.historyJson, []),
    createdAt: f.createdAt,
    updatedAt: f.updatedAt,
  };
}

const createSchema = z.object({
  projectId: z.string().min(1, "Project is required"),
  invoiceId: z.string().min(1).optional(),
  title: z.string().min(1, "Title is required").trim(),
  stage: z.coerce
    .number()
    .int("Stage must be a whole number")
    .min(1, "Stage must be between 1 and 7")
    .max(7, "Stage must be between 1 and 7"),
  officerName: z.string().trim().max(120).optional(),
  officerPhone: z.string().trim().max(20).optional(),
});

/** GET /api/file-tracker?projectId=<optional> — list govt file movements, newest activity first. */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "AUDITOR");
    const scope = await visibleProjectIds(auth);
    const url = new URL(req.url);
    const projectIdParam = url.searchParams.get("projectId");
    if (projectIdParam) {
      const project = await db.project.findFirst({
        where: { id: projectIdParam, firmId: auth.firm.id },
        select: { id: true },
      });
      if (!project || (scope !== "ALL" && !scope.includes(projectIdParam))) {
        return err("FORBIDDEN", "Project not found in your firm", 403);
      }
    }

    const where = projectIdParam
      ? { firmId: auth.firm.id, projectId: projectIdParam }
      : scope === "ALL"
        ? { firmId: auth.firm.id }
        : { firmId: auth.firm.id, projectId: { in: scope } };

    const [files, projects] = await Promise.all([
      db.fileTracker.findMany({ where, orderBy: { updatedAt: "desc" } }),
      db.project.findMany({ where: { firmId: auth.firm.id }, select: { id: true, name: true } }),
    ]);
    const projectNameById = new Map(projects.map((p) => [p.id, p.name]));

    return NextResponse.json({ files: files.map((f) => serializeFile(f, projectNameById.get(f.projectId) ?? "Unknown Project")) });
  } catch (e) {
    return handleError(e);
  }
}

/** POST /api/file-tracker — open a file in the movement tracker (CEO/FINANCE/MANAGER — managers can create files, not money receipts). */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "MANAGER");
    const body = createSchema.parse(await req.json());

    const project = await db.project.findFirst({
      where: { id: body.projectId, firmId: auth.firm.id },
      select: { id: true, name: true },
    });
    if (!project) return err("FORBIDDEN", "Project not found in your firm", 403);

    if (body.invoiceId) {
      const invoice = await db.clientInvoice.findFirst({
        where: { id: body.invoiceId, firmId: auth.firm.id },
        select: { id: true },
      });
      if (!invoice) return err("FORBIDDEN", "Invoice not found in your firm", 403);
    }

    const now = new Date();
    const history: FileHistoryEntry[] = [
      { at: now.toISOString(), stage: body.stage, by: auth.user.name, note: "Created" },
    ];
    const file = await db.fileTracker.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        invoiceId: body.invoiceId ?? null,
        title: body.title,
        stage: body.stage,
        officerName: body.officerName || null,
        officerPhone: body.officerPhone || null,
        historyJson: JSON.stringify(history),
        updatedById: auth.user.id,
        createdAt: now,
        updatedAt: now,
      },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "FILE_TRACKER_CREATE",
      entityType: "FILE_TRACKER",
      entityId: file.id,
      detail: `${file.title} opened at stage ${file.stage} for ${project.name}`,
    });

    return NextResponse.json({ file: serializeFile(file, project.name) }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
