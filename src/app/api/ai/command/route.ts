import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import ZAI from "z-ai-web-dev-sdk";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { verifySessionToken, resolveSessionToken } from "@/lib/session";
import { enterEdition } from "@/lib/db";
import { buildFirmContext, buildProjectContext } from "@/lib/ai-context";

export const dynamic = "force-dynamic";

const COMMAND_ROLES = ["CEO", "FINANCE", "AUDITOR"];

const COMMAND_SYSTEM_PROMPT =
  "You are Shiv, the AI site assistant of an Indian construction firm, answering the admin's question about the firm's live system data. " +
  "STRICT: answer only from the provided context; if the answer is not in it, reply exactly: " +
  "'I do not have that data in the system yet.' Never invent numbers. Keep answers under 120 words. " +
  "Money in Indian format. Never use the em-dash character.";

const bodySchema = z.object({
  question: z.string().min(2, "Question must be at least 2 characters"),
  projectId: z.string().trim().optional(),
});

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
        { error: { code: "FORBIDDEN", message: "Your role does not have access to AI commands" } },
        { status: 403 }
      ),
    };
  }

  return { user, error: null };
}

export async function POST(request: Request) {
  const { user, error } = await authorize(COMMAND_ROLES);
  if (error) return error;

  const rawBody: unknown = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_INPUT",
          message: parsed.error.issues[0]?.message ?? "Invalid request body",
        },
      },
      { status: 400 }
    );
  }

  const firm = await db.firm.findUnique({ where: { id: user.firmId } });
  if (!firm) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in required" } },
      { status: 401 }
    );
  }

  let context: string;
  try {
    // When a projectId is supplied (Shiv drawer), scope every number to that project only.
    if (parsed.data.projectId) {
      const project = await db.project.findFirst({ where: { id: parsed.data.projectId, firmId: user.firmId } });
      if (!project) {
        return NextResponse.json(
          { error: { code: "NOT_FOUND", message: "Project not found" } },
          { status: 404 }
        );
      }
      context = await buildProjectContext(user.firmId, project.id);
    } else {
      context = await buildFirmContext(user.firmId);
    }
  } catch (err) {
    console.error("Command context build failed:", err instanceof Error ? err.message : "unknown error");
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "Could not load firm data" } },
      { status: 500 }
    );
  }

  try {
    const zai = await ZAI.create();
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "system", content: COMMAND_SYSTEM_PROMPT },
        {
          role: "user",
          content: `CONTEXT DIGEST (live system data):\n\n${context}\n\nQuestion: ${parsed.data.question}`,
        },
      ],
      thinking: { type: "disabled" },
    });

    const content: unknown = completion?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.trim().length === 0) {
      throw new Error("EMPTY_AI_RESPONSE");
    }

    const answer = String(content).trim().replace(/[\u2014\u2013]/g, "-");
    return NextResponse.json({ answer });
  } catch (err) {
    console.error("AI command failed:", err instanceof Error ? err.message : "unknown error");
    return NextResponse.json(
      { error: { code: "AI_UNAVAILABLE", message: "AI service unavailable. Try again shortly." } },
      { status: 502 }
    );
  }
}
