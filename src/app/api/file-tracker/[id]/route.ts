import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, parseJson, requireRoles, visibleProjectIds } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

type FileHistoryEntry = {
  at: string;
  by: string;
  note?: string;
  stage?: number;
  from?: number;
  to?: number;
};

const patchSchema = z.object({
  stage: z.coerce
    .number()
    .int("Stage must be a whole number")
    .min(1, "Stage must be between 1 and 7")
    .max(7, "Stage must be between 1 and 7")
    .optional(),
  officerName: z.string().trim().max(120).optional(),
  officerPhone: z.string().trim().max(20).optional(),
});

/** PATCH /api/file-tracker/[id] — move a file's stage / update officer contact (CEO/FINANCE/MANAGER). */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "MANAGER");
    const { id } = await params;
    const file = await db.fileTracker.findFirst({ where: { id, firmId: auth.firm.id } });
    if (!file) return err("NOT_FOUND", "File not found", 404);

    // Managers only touch files of projects assigned to them.
    if (auth.user.role === "MANAGER") {
      const scope = await visibleProjectIds(auth);
      if (scope !== "ALL" && !scope.includes(file.projectId)) {
        return err("FORBIDDEN", "You do not have access to this project", 403);
      }
    }

    const body = patchSchema.parse(await req.json());
    const now = new Date();

    const history = parseJson<FileHistoryEntry[]>(file.historyJson, []);
    const stageChanged = body.stage != null && body.stage !== file.stage;
    if (stageChanged) {
      history.push({ at: now.toISOString(), from: file.stage, to: body.stage, by: auth.user.name });
    }

    const updated = await db.fileTracker.update({
      where: { id: file.id },
      data: {
        stage: body.stage ?? file.stage,
        officerName: body.officerName !== undefined ? body.officerName || null : file.officerName,
        officerPhone: body.officerPhone !== undefined ? body.officerPhone || null : file.officerPhone,
        historyJson: JSON.stringify(history),
        updatedById: auth.user.id,
        updatedAt: now,
      },
    });

    const project = await db.project.findFirst({
      where: { id: updated.projectId, firmId: auth.firm.id },
      select: { name: true },
    });

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: stageChanged ? "FILE_TRACKER_STAGE" : "FILE_TRACKER_UPDATE",
      entityType: "FILE_TRACKER",
      entityId: file.id,
      detail: stageChanged
        ? `${file.title}: stage ${file.stage} -> ${body.stage}`
        : `${file.title}: officer/contact updated`,
    });

    return NextResponse.json({
      file: {
        id: updated.id,
        projectId: updated.projectId,
        projectName: project?.name ?? "Unknown Project",
        invoiceId: updated.invoiceId,
        title: updated.title,
        stage: updated.stage,
        officerName: updated.officerName,
        officerPhone: updated.officerPhone,
        history: parseJson<FileHistoryEntry[]>(updated.historyJson, []),
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
