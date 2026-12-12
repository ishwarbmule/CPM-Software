import { NextRequest, NextResponse } from "next/server";
import { sessionCookieOptions, requestProto, SESSION_COOKIE, SAAS_SUPER_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Clear every edition's session cookie (demo, one-time, saas, super admin). */
const COOKIE_NAMES = [
  SESSION_COOKIE, // decpm_session (demo)
  "decpm_ot_session", // one-time license edition
  "decpm_saas_session", // subscription cloud edition
  SAAS_SUPER_COOKIE, // DE-CPM Cloud super admin
];

export async function POST(req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  for (const name of COOKIE_NAMES) {
    res.cookies.set(name, "", { ...sessionCookieOptions(requestProto(req)), maxAge: 0 });
  }
  return res;
}
