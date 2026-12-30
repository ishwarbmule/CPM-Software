import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { getEditionClient, enterEdition } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import {
  createSuperToken,
  verifySuperToken,
  sessionCookieOptions,
  requestProto,
  SAAS_SUPER_COOKIE,
} from "@/lib/session";
import { err, handleError } from "@/lib/server";

export const dynamic = "force-dynamic";

/**
 * DE-CPM Cloud super admin session (operator account in db/saas.db).
 *
 * POST   {username, password}  -> sign in, sets the super admin cookie
 * GET    -> { authenticated, operator? }
 * DELETE -> sign out (clears the cookie)
 *
 * The super admin provisions tenant firms, plans and subscription status from
 * /real/saas/super. It is NOT a firm user and cannot access firm data routes.
 */

const bodySchema = z.object({
  username: z.string().min(1).trim(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    enterEdition("saas");
    const client = getEditionClient("saas");
    const { username, password } = bodySchema.parse(await req.json());

    const operator = await client.saasOperator.findUnique({ where: { username } });
    if (!operator || !operator.active || !verifyPassword(password, operator.passwordHash)) {
      return err("INVALID_CREDENTIALS", "Invalid super admin credentials", 401);
    }

    const token = createSuperToken(operator.id);
    const res = NextResponse.json({
      authenticated: true,
      operator: { id: operator.id, name: operator.name, username: operator.username },
      token,
    });
    res.cookies.set(SAAS_SUPER_COOKIE, token, sessionCookieOptions(requestProto(req)));
    return res;
  } catch (e) {
    return handleError(e);
  }
}

export async function GET() {
  try {
    const store = await cookies();
    const session = verifySuperToken(store.get(SAAS_SUPER_COOKIE)?.value);
    if (!session) return NextResponse.json({ authenticated: false });

    enterEdition("saas");
    const client = getEditionClient("saas");
    const operator = await client.saasOperator.findUnique({
      where: { id: session.oid },
      select: { id: true, name: true, username: true, active: true },
    });
    if (!operator || !operator.active) return NextResponse.json({ authenticated: false });

    return NextResponse.json({
      authenticated: true,
      operator: { id: operator.id, name: operator.name, username: operator.username },
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SAAS_SUPER_COOKIE, "", { ...sessionCookieOptions(requestProto(req)), maxAge: 0 });
  return res;
}
