import { createHmac, timingSafeEqual } from "crypto";

/**
 * HMAC-signed session cookie. Payload: {uid, fid, role, exp}.
 * httpOnly + sameSite=lax, set by /api/auth/login, cleared by /api/auth/logout.
 * Server-only module (uses node:crypto).
 */
const SECRET = process.env.AUTH_SECRET || "decpm-dev-secret-change-me";
export const SESSION_COOKIE = "decpm_session";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12h

export type SessionPayload = {
  uid: string;
  fid: string;
  role: string;
  exp: number;
};

function b64url(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function sign(data: string): string {
  return createHmac("sha256", SECRET).update(data).digest("base64url");
}

export function createSessionToken(uid: string, fid: string, role: string): string {
  const payload: SessionPayload = {
    uid,
    fid,
    role,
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
