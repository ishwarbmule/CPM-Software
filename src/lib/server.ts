import { NextRequest, NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { verifySessionToken, resolveSessionToken, SESSION_COOKIE, SessionPayload } from "./session";
import { enterEdition, currentEdition } from "./db";
import type { Edition } from "./editions";
import { db } from "./db";
import { ZodError } from "zod";

export type Role =
  | "CEO"
  | "MANAGER"
  | "SITE_ENGINEER"
  | "SUPERVISOR"
  | "MACHINE_OPERATOR"
  | "FINANCE"
  | "AUDITOR"
  | "ANALYST";

export const FINANCIAL_ROLES: Role[] = ["CEO", "FINANCE", "AUDITOR"];
export const BLIND_ROLES: Role[] = ["SITE_ENGINEER", "SUPERVISOR", "MACHINE_OPERATOR"];
export const OPS_ENTRY_ROLES: Role[] = ["CEO", "MANAGER", "SITE_ENGINEER", "SUPERVISOR", "MACHINE_OPERATOR", "FINANCE"];

export function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export type AuthContext = {
  session: SessionPayload;
  edition: Edition;
  user: { id: string; firmId: string; name: string; role: Role; username: string };
  firm: { id: string; name: string; taxType: "GST" | "NON_GST" };
};

export async function getAuth(): Promise<AuthContext | null> {
  // Auth token can arrive as a cookie or as an Authorization: Bearer header.
  // The bearer path keeps sessions alive in embedded contexts where the
  // browser refuses to store cookies (cross-site preview iframes with
  // third-party cookies blocked). Any edition's cookie is accepted; the
  // token's "ed" claim decides which database every db.* call hits.
  const store = await cookies();
  const h = await headers();
  const authHeader = h.get("authorization");
  const bearer = authHeader?.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : null;
  const token = resolveSessionToken(store, bearer);
  const session = verifySessionToken(token);
  if (!session) return null;
  // Route this request's async context (and therefore every db.* access) to
  // the edition encoded in the session token.
  enterEdition(session.ed ?? "demo");
  const user = await db.user.findUnique({
    where: { id: session.uid },
    select: { id: true, firmId: true, name: true, role: true, username: true, active: true },
  });
  if (!user || !user.active) return null;
  const firm = await db.firm.findUnique({
    where: { id: user.firmId },
    select: { id: true, name: true, taxType: true },
  });
  if (!firm) return null;
  return {
    session,
    edition: currentEdition(),
    user: { ...user, role: user.role as Role },
    firm: { ...firm, taxType: firm.taxType as "GST" | "NON_GST" },
  };
}

export async function requireAuth(): Promise<AuthContext> {
  const auth = await getAuth();
  if (!auth) throw new HttpError("UNAUTHORIZED", "Sign in required", 401);
  return auth;
}

export async function requireRoles(...roles: Role[]): Promise<AuthContext> {
  const auth = await requireAuth();
  if (!roles.includes(auth.user.role)) {
    throw new HttpError("FORBIDDEN", "You do not have access to this action", 403);
  }
  return auth;
}

export class HttpError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function handleError(e: unknown) {
  if (e instanceof HttpError) return err(e.code, e.message, e.status);
  if (e instanceof ZodError) {
    const first = e.issues[0];
    return err("INVALID_INPUT", first ? `${first.path.join(".") || "Input"}: ${first.message}` : "Invalid input", 400);
  }
  console.error("[api]", e);
  return err("SERVER_ERROR", "Something went wrong on our end. Try again.", 500);
}

export async function audit(input: {
  firmId?: string;
  userId?: string;
  userName?: string;
  action: string;
  entityType: string;
  entityId?: string;
  detail?: string;
}) {
  await db.auditLog.create({
    data: {
      firmId: input.firmId ?? null,
      userId: input.userId ?? null,
      userName: input.userName ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      detail: input.detail ?? null,
    },
  });
}

export async function notify(input: {
  firmId: string;
  userId?: string;
  audienceRole?: string;
  type: string;
  title: string;
  message: string;
}) {
  await db.notification.create({
    data: {
      firmId: input.firmId,
      userId: input.userId ?? null,
      audienceRole: input.audienceRole ?? null,
      type: input.type,
      title: input.title,
      message: input.message,
    },
  });
}

/** Projects visible to a user: CEO/FINANCE/AUDITOR see all in firm; others only assigned+active. */
export async function visibleProjectIds(auth: AuthContext): Promise<string[] | "ALL"> {
  if (["CEO", "FINANCE", "AUDITOR"].includes(auth.user.role)) return "ALL";
  const rows = await db.projectAssignment.findMany({
    where: { firmId: auth.firm.id, userId: auth.user.id, active: true },
    select: { projectId: true },
  });
  return rows.map((r) => r.projectId);
}

export async function canAccessProject(auth: AuthContext, projectId: string): Promise<boolean> {
  const scope = await visibleProjectIds(auth);
  if (scope === "ALL") return true;
  return scope.includes(projectId);
}

/** Financial blindness: strip money fields for blind roles at the server edge. */
export function isBlind(role: Role): boolean {
  return BLIND_ROLES.includes(role);
}

export function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function readReq<T>(json: unknown): T {
  return json as T;
}
