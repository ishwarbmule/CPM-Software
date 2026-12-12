import { createHmac, timingSafeEqual } from "crypto";
import type { Edition } from "./editions";

/**
 * HMAC-signed session cookie. Payload: {uid, fid, role, ed, exp} - the "ed"
 * claim pins the commercial edition (demo | one-time | saas) so every request
 * is routed to that edition's database. httpOnly + sameSite=lax, set by the
 * edition's login API, cleared by /api/auth/logout.
 * Server-only module (uses node:crypto).
 */
const SECRET = process.env.AUTH_SECRET || "decpm-dev-secret-change-me";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12h

export type SessionPayload = {
  uid: string;
  fid: string;
  role: string;
  /** Commercial edition this session belongs to (legacy tokens: demo). */
  ed?: Edition;
  exp: number;
};

function b64url(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

/** Legacy export: the demo edition's cookie name (kept for existing call sites). */
export const SESSION_COOKIE = "decpm_session";

/**
 * Find the session token for a request. The Authorization: Bearer header wins
 * (embedded previews where cookies are blocked), otherwise the first edition
 * cookie present. The token's "ed" claim then routes the request to the right
 * database via enterEdition().
 */
export function resolveSessionToken(
  store: { get(name: string): string | undefined | null },
  bearer: string | null,
): string | null {
  if (bearer) return bearer;
  const demo = store.get(SESSION_COOKIE)?.value;
  if (demo) return demo;
  const ot = store.get("decpm_ot_session")?.value;
  if (ot) return ot;
  const saas = store.get("decpm_saas_session")?.value;
  if (saas) return saas;
  return null;
}

function sign(data: string): string {
  return createHmac("sha256", SECRET).update(data).digest("base64url");
}

export function createSessionToken(uid: string, fid: string, role: string, edition: Edition = "demo"): string {
  const payload: SessionPayload = {
    uid,
    fid,
    role,
    ed: edition,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const body = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = sign(body);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.uid || !payload.fid || !payload.role || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sessionCookieOptions(forwardedProto?: string) {
  // The app can be embedded in a cross-site preview iframe. Cookies with
  // SameSite=Lax are rejected there, so behind an HTTPS gateway we widen to
  // SameSite=None; Secure. Plain-HTTP local dev keeps Lax (no Secure, so
  // curl/local tooling keeps working).
  const proto = (forwardedProto ?? "http").split(",")[0].trim().toLowerCase();
  const isHttps = proto === "https";
  return {
    httpOnly: true,
    sameSite: (isHttps ? "none" : "lax") as "none" | "lax",
    secure: isHttps,
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
}

export function requestProto(req: { headers: { get(name: string): string | null } }): string {
  return req.headers.get("x-forwarded-proto") ?? "http";
}

// ============ DE-CPM CLOUD SUPER ADMIN SESSIONS ============

export const SAAS_SUPER_COOKIE = "decpm_saas_super_session";

export type SuperSessionPayload = {
  oid: string; // SaasOperator.id
  exp: number;
};

export function createSuperToken(oid: string): string {
  const payload: SuperSessionPayload = { oid, exp: Date.now() + SESSION_TTL_MS };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

export function verifySuperToken(token: string | undefined | null): SuperSessionPayload | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const body = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = sign(body);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SuperSessionPayload;
    if (!payload.oid || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

// ============ VENDOR PARTNER SESSIONS ============

export const VENDOR_COOKIE = "decpm_vendor_session";

export type VendorSessionPayload = {
  vid: string; // VendorMaster.id
  fid: string; // firm id the vendor belongs to
  exp: number;
};

export function createVendorToken(vid: string, fid: string): string {
  const payload: VendorSessionPayload = {
    vid,
    fid,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

export function verifyVendorToken(token: string | undefined | null): VendorSessionPayload | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const body = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = sign(body);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as VendorSessionPayload;
    if (!payload.vid || !payload.fid || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
