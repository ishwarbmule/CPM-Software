import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit, err, handleError, notify, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  projectId: z.string().trim().optional(),
  type: z.enum(["INWARD", "OUTWARD"]).optional(),
});

const createSchema = z.object({
  projectId: z.string().min(1),
  type: z.enum(["INWARD", "OUTWARD"]),
  vehicleNumber: z.string().min(3, "Vehicle number is required").trim(),
  party: z.string().min(2, "Party is required").trim(),
  material: z.string().min(2, "Material is required").trim(),
  purpose: z.string().trim().max(300).optional(),
  grossWeight: z.coerce.number().nonnegative("Gross weight cannot be negative").optional(),
  tareWeight: z.coerce.number().nonnegative("Tare weight cannot be negative").optional(),
  netWeight: z.coerce.number().nonnegative("Net weight cannot be negative").optional(),
  weighbridgePhotoUrl: z.string().trim().optional(),
});

/** Yearly per-firm sequence per type: GP-IN-2026-0001 / GP-OUT-2026-0001. */
async function nextPassNumber(firmId: string, type: "INWARD" | "OUTWARD"): Promise<string> {
  const year = new Date().getFullYear();
  const yearStart = new Date(year, 0, 1);
  const count = await db.gatePass.count({ where: { firmId, type, createdAt: { gte: yearStart } } });
  const prefix = type === "INWARD" ? "GP-IN" : "GP-OUT";
  return `${prefix}-${year}-${String(count + 1).padStart(4, "0")}`;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "MANAGER", "FINANCE", "AUDITOR");
    const { searchParams } = new URL(req.url);
    const query = querySchema.parse(Object.fromEntries(searchParams));
    const rows = await db.gatePass.findMany({
      where: { firmId: auth.firm.id, ...(query.projectId ? { projectId: query.projectId } : {}), ...(query.type ? { type: query.type } : {}) },
      orderBy: { createdAt: "desc" },
    });
    const projects = await db.project.findMany({ where: { firmId: auth.firm.id }, select: { id: true, name: true } });
    const projectNames = new Map<string, string>(projects.map((p) => [p.id, p.name]));
    return NextResponse.json({
      gatePasses: rows.map((pass) => ({ ...pass, projectName: projectNames.get(pass.projectId) ?? null })),
    });
  } catch (e) {
    return handleError(e);
  }
}

/** INWARD passes register directly; OUTWARD passes need CEO approval via /api/approvals/decide. */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO", "FINANCE", "MANAGER");
    const body = createSchema.parse(await req.json());
    const project = await db.project.findFirst({ where: { id: body.projectId, firmId: auth.firm.id } });
    if (!project) return err("NOT_FOUND", "Project not found", 404);

    const passNumber = await nextPassNumber(auth.firm.id, body.type);
    const gatePass = await db.gatePass.create({
      data: {
        firmId: auth.firm.id,
        projectId: body.projectId,
        type: body.type,
        passNumber,
        vehicleNumber: body.vehicleNumber,
        party: body.party,
        material: body.material,
        purpose: body.purpose ?? null,
        grossWeight: body.grossWeight ?? null,
        tareWeight: body.tareWeight ?? null,
        netWeight: body.netWeight ?? null,
        weighbridgePhotoUrl: body.weighbridgePhotoUrl ?? null,
        status: body.type === "INWARD" ? "REGISTERED" : "PENDING_APPROVAL",
        createdById: auth.user.id,
      },
    });

    if (body.type === "OUTWARD") {
      await db.approval.create({
        data: {
          firmId: auth.firm.id,
          projectId: body.projectId,
          type: "GATE_PASS",
          title: `Outward Gate Pass ${passNumber} - ${body.material} to ${body.party}`,
          payload: JSON.stringify({ purpose: body.purpose ?? null }),
          status: "PENDING",
          requestedById: auth.user.id,
          sourceType: "GATE_PASS_OUT",
          sourceId: gatePass.id,
        },
      });
      await notify({
        firmId: auth.firm.id,
        audienceRole: "CEO",
        type: "APPROVAL_REQUEST",
        title: "Outward gate pass needs approval",
        message: `${auth.user.name} requested outward pass ${passNumber} - ${body.material} to ${body.party}`,
      });
    }

    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "GATE_PASS_CREATE",
      entityType: "GATE_PASS",
      entityId: gatePass.id,
      detail: `${passNumber} (${body.type}) - ${body.material} via ${body.vehicleNumber} / ${body.party}`,
    });
    return NextResponse.json({ gatePass }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
