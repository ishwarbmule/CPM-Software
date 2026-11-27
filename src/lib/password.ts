import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

/**
 * Password hashing (scrypt, salted). Stored format: "salt:hash" (hex).
 * Used by the auth engine and the seed script so both stay compatible.
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, hash] = parts;
  try {
    const test = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, "hex");
    if (expected.length !== test.length) return false;
    return timingSafeEqual(expected, test);
  } catch {
    return false;
  }
}
