import { NextRequest, NextResponse } from "next/server";
import { sessionCookieOptions, requestProto, VENDOR_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(VENDOR_COOKIE, "", { ...sessionCookieOptions(requestProto(req)), maxAge: 0 });
  return res;
}
