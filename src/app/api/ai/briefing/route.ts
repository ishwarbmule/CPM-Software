import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import ZAI from "z-ai-web-dev-sdk";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { verifySessionToken, resolveSessionToken } from "@/lib/session";
import { enterEdition } from "@/lib/db";
import { buildFirmContext, buildProjectContext } from "@/lib/ai-context";

export const dynamic = "force-dynamic";

const BRIEFING_ROLES = ["CEO", "FINANCE", "AUDITOR", "MANAGER"];

const BRIEFING_SYSTEM_PROMPT =
  "You are Shiv, the AI site assistant for an Indian construction firm's admin. " +
  "Write the daily briefing. STRICT RULE: use ONLY the numbers provided in the context; " +
  "never invent or estimate figures; if a section has no data say so in one short sentence. " +
  "Tone: crisp, direct, professional. Structure exactly: GREETING (one line), then sections: " +
  "1) Projects 2) Money 3) Site Activity 4) Approvals Waiting 5) Machines " +
  "6) Risks & Deadlines (compliance dates, expiring documents, overdue receivables, fuel variance flags) " +
  "7) Top 3 Actions (imperative, one line each). Never use the em-dash character; use commas or periods.";

type AuthOk = { user: User; error: null };
type AuthErr = { user: null; error: NextResponse };

async function authorize(allowedRoles: string[]): Promise<AuthOk | AuthErr> {
  const store = await cookies();
  const token = resolveSessionToken(store, null);
  const session = verifySessionToken(token);
  if (!session) {
    return {
      user: null,
      error: NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Sign in required" } },
        { status: 401 }
      ),
    };
  }

  enterEdition(session.ed ?? "demo");

  const user = await db.user.findUnique({ where: { id: session.uid } });
  if (!user || !user.active || user.firmId !== session.fid) {
    return {
      user: null,
      error: NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Sign in required" } },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(user.role)) {
    return {
      user: null,
      error: NextResponse.json(
        { error: { code: "FORBIDDEN", message: "Your role does not have access to the AI briefing" } },
        { status: 403 }
      ),
    };
  }

  return { user, error: null };
}

/** YYYY-MM-DD for the server's current calendar day. */
function todayISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

async function generateBriefing(
  firmName: string,
  taxType: string,
  firmId: string,
  projectId?: string
): Promise<string> {
  const context = projectId ? await buildProjectContext(firmId, projectId) : await buildFirmContext(firmId);

  const complianceNote =
    taxType === "GST"
      ? `${firmName} is a GST firm. GST filing calendar: GSTR-1 on the 11th, GSTR-3B on the 20th.`
      : `${firmName} is a NON-GST firm. Compliance calendar: TDS deposit on the 7th; advance tax instalments on 15 Jun, 15 Sep, 15 Dec and 15 Mar. NEVER use GST vocabulary (no GST, GSTR, GSTIN, input tax credit).`;

  const zai = await ZAI.create();
  const completion = await zai.chat.completions.create({
    messages: [
      { role: "system", content: BRIEFING_SYSTEM_PROMPT },
      { role: "user", content: `CONTEXT DIGEST (live system data):\n\n${context}\n\nCOMPLIANCE NOTE: ${complianceNote}` },
    ],
    thinking: { type: "disabled" },
  });

  const content: unknown = completion?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.trim().length === 0) {
    throw new Error("EMPTY_AI_RESPONSE");
  }
  return sanitize(content.trim());
}

function sanitize(text: string): string {
  // Enforce the no-em-dash rule deterministically regardless of model behavior.
  return text.replace(/[—–]/g, "-");
}

export async function GET(req: NextRequest) {
  const { user, error } = await authorize(BRIEFING_ROLES);
  if (error) return error;

  const firm = await db.firm.findUnique({ where: { id: user.firmId } });
  if (!firm) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in required" } },
      { status: 401 }
    );
  }

  // Optional project scope: /api/ai/briefing?projectId=...
  const projectId = req.nextUrl.searchParams.get("projectId") ?? undefined;
  let projectName: string | null = null;
  if (projectId) {
    const project = await db.project.findFirst({ where: { id: projectId, firmId: user.firmId } });
    if (!project) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Project not found" } },
        { status: 404 }
      );
    }
    projectName = project.name;
  }

  const today = todayISO();

  const cached = await db.briefingLog.findFirst({
    where: { firmId: user.firmId, date: today, projectId: projectId ?? null },
    orderBy: { createdAt: "desc" },
  });
  if (cached) {
    return NextResponse.json({ briefing: cached.text, cached: true });
  }

  let briefing: string;
  try {
    briefing = await generateBriefing(firm.name, firm.taxType, user.firmId, projectId);
  } catch (err) {
    console.error("AI briefing generation failed:", err instanceof Error ? err.message : "unknown error");
    return NextResponse.json(
      { error: { code: "AI_UNAVAILABLE", message: "AI service unavailable. Try again shortly." } },
      { status: 502 }
    );
  }

  try {
    await db.briefingLog.create({
      data: { firmId: user.firmId, projectId: projectId ?? null, date: today, text: briefing },
    });
  } catch (err) {
    console.error("Briefing save failed:", err instanceof Error ? err.message : "unknown error");
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "Briefing generated but could not be cached" } },
      { status: 500 }
    );
  }

  return NextResponse.json({ briefing, cached: false, project: projectName });
}

export async function POST(req: NextRequest) {
  const { user, error } = await authorize(BRIEFING_ROLES);
  if (error) return error;

  const firm = await db.firm.findUnique({ where: { id: user.firmId } });
  if (!firm) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in required" } },
      { status: 401 }
    );
  }

  const projectId = req.nextUrl.searchParams.get("projectId") ?? undefined;
  if (projectId) {
    const project = await db.project.findFirst({ where: { id: projectId, firmId: user.firmId } });
    if (!project) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Project not found" } },
        { status: 404 }
      );
    }
  }

  const today = todayISO();

  let briefing: string;
  try {
    briefing = await generateBriefing(firm.name, firm.taxType, user.firmId, projectId);
  } catch (err) {
    console.error("AI briefing regeneration failed:", err instanceof Error ? err.message : "unknown error");
    return NextResponse.json(
      { error: { code: "AI_UNAVAILABLE", message: "AI service unavailable. Try again shortly." } },
      { status: 502 }
    );
  }

  try {
    const existing = await db.briefingLog.findFirst({
      where: { firmId: user.firmId, date: today, projectId: projectId ?? null },
      orderBy: { createdAt: "desc" },
    });
    if (existing) {
      await db.briefingLog.update({ where: { id: existing.id }, data: { text: briefing } });
    } else {
      await db.briefingLog.create({
        data: { firmId: user.firmId, projectId: projectId ?? null, date: today, text: briefing },
      });
    }
  } catch (err) {
    console.error("Briefing overwrite failed:", err instanceof Error ? err.message : "unknown error");
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "Briefing regenerated but could not be saved" } },
      { status: 500 }
    );
  }

  return NextResponse.json({ briefing, cached: false });
}
