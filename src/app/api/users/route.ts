import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { audit, err, handleError, requireRoles } from "@/lib/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters").trim(),
  name: z.string().min(2, "Name is required").trim(),
  role: z.enum(["CEO", "MANAGER", "SITE_ENGINEER", "SUPERVISOR", "MACHINE_OPERATOR", "FINANCE", "AUDITOR"]),
  password: z.string().min(4, "Password must be at least 4 characters"),
  phone: z.string().trim().optional(),
});

export async function GET() {
  try {
    const auth = await requireRoles("CEO");
    const users = await db.user.findMany({
      where: { firmId: auth.firm.id },
      orderBy: [{ role: "asc" }, { name: "asc" }],
      select: { id: true, username: true, name: true, role: true, phone: true, active: true, createdAt: true },
    });
    const assignments = await db.projectAssignment.findMany({
      where: { firmId: auth.firm.id, active: true },
      include: { project: { select: { name: true } } },
    });
    return NextResponse.json({
      users,
      assignments: assignments.map((a) => ({ userId: a.userId, projectId: a.projectId, projectName: a.project.name })),
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO");
    const body = createSchema.parse(await req.json());
    const dupe = await db.user.findFirst({ where: { firmId: auth.firm.id, username: body.username } });
    if (dupe) return err("CONFLICT", "This username already exists in your firm", 409);
    if (body.role === "CEO") return err("INVALID_INPUT", "The firm can have only one CEO account per firm login", 400);

    const user = await db.user.create({
      data: {
        firmId: auth.firm.id,
        username: body.username,
        name: body.name,
        role: body.role,
        phone: body.phone ?? null,
        passwordHash: hashPassword(body.password),
      },
      select: { id: true, username: true, name: true, role: true },
    });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: "USER_CREATE",
      entityType: "USER",
      entityId: user.id,
      detail: `${user.name} (${user.role})`,
    });
    return NextResponse.json({ user }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireRoles("CEO");
    const body = z.object({ userId: z.string().min(1), active: z.boolean() }).parse(await req.json());
    const user = await db.user.findFirst({ where: { id: body.userId, firmId: auth.firm.id } });
    if (!user) return err("NOT_FOUND", "User not found", 404);
    if (user.id === auth.user.id) return err("INVALID_INPUT", "You cannot deactivate your own account", 400);
    await db.user.update({ where: { id: user.id }, data: { active: body.active } });
    await audit({
      firmId: auth.firm.id,
      userId: auth.user.id,
      userName: auth.user.name,
      action: body.active ? "USER_ACTIVATE" : "USER_DEACTIVATE",
      entityType: "USER",
      entityId: user.id,
      detail: user.name,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
