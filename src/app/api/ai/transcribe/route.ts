import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import ZAI from "z-ai-web-dev-sdk";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { verifySessionToken, resolveSessionToken } from "@/lib/session";
import { enterEdition } from "@/lib/db";

export const dynamic = "force-dynamic";

const MAX_AUDIO_BYTES = 8 * 1024 * 1024; // 8MB

type AuthOk = { user: User; error: null };
type AuthErr = { user: null; error: NextResponse };

/**
 * Any logged-in (active) user may transcribe; role is unrestricted.
 */
async function authorizeAnyRole(): Promise<AuthOk | AuthErr> {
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

  return { user, error: null };
}

function jsonError(code: string, message: string, status: number): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(request: Request) {
  const { user, error } = await authorizeAnyRole();
  if (error) return error;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError("INVALID_INPUT", "Expected multipart/form-data with an 'file' audio field", 400);
  }

  const fileField = formData.get("file");
  if (!(fileField instanceof File)) {
    return jsonError("INVALID_INPUT", "Missing audio file field 'file'", 400);
  }

  if (fileField.size === 0) {
    return jsonError("INVALID_INPUT", "Audio file is empty", 400);
  }

  if (fileField.size > MAX_AUDIO_BYTES) {
    return jsonError("FILE_TOO_LARGE", "Audio file exceeds the 8MB limit", 413);
  }

  try {
    const buffer = Buffer.from(await fileField.arrayBuffer());
    const fileBase64 = buffer.toString("base64");

    const zai = await ZAI.create();
    const result: unknown = await zai.audio.asr.create({ file_base64: fileBase64 });

    const text = (result as { text?: unknown } | null)?.text;
    if (typeof text !== "string" || text.trim().length === 0) {
      throw new Error("EMPTY_TRANSCRIPT");
    }

    return NextResponse.json({ text: text.trim() });
  } catch (err) {
    console.error(
      "Transcription failed:",
      err instanceof Error ? err.message : "unknown error"
    );
    return jsonError("AI_UNAVAILABLE", "Could not transcribe audio", 502);
  }
}
