import { createHmac, createHash, timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";

const SECRET = process.env.SESSION_SECRET || "nexpay_secret_key_v1_change_in_production";
const BCRYPT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** SHA-256 used by the original system before bcrypt migration. */
function legacySha256(password: string): string {
  return createHash("sha256").update(password + "nexpay_salt_v1").digest("hex");
}

/**
 * Verify a password against either a modern bcrypt hash OR the legacy SHA-256 hash.
 * Returns { valid: boolean, legacy: boolean } so callers can re-hash on success.
 */
export async function verifyPasswordWithLegacyFallback(
  password: string,
  storedHash: string
): Promise<{ valid: boolean; legacy: boolean }> {
  // bcrypt hashes always start with $2b$ or $2a$
  if (storedHash.startsWith("$2")) {
    const valid = await bcrypt.compare(password, storedHash);
    return { valid, legacy: false };
  }
  // Legacy SHA-256 — constant-time comparison
  const expected = legacySha256(password);
  try {
    const valid = timingSafeEqual(Buffer.from(storedHash, "hex"), Buffer.from(expected, "hex"));
    return { valid, legacy: valid };
  } catch {
    return { valid: false, legacy: false };
  }
}

/**
 * Verify a PIN against a bcrypt hash OR a plaintext stored value (legacy).
 * Returns { valid: boolean, legacy: boolean }.
 */
export async function verifyPinWithLegacyFallback(
  pin: string,
  storedPin: string
): Promise<{ valid: boolean; legacy: boolean }> {
  if (storedPin.startsWith("$2")) {
    const valid = await bcrypt.compare(pin, storedPin);
    return { valid, legacy: false };
  }
  // Legacy: PIN stored as plaintext digits
  const valid = storedPin === String(pin);
  return { valid, legacy: valid };
}

function sign(payload: string): string {
  return createHmac("sha256", SECRET).update(payload).digest("hex");
}

export function createSession(userId: number, role: string): string {
  const exp = Date.now() + 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ userId, role, exp })).toString("base64url");
  const sig = sign(payload);
  return `${payload}.${sig}`;
}

export function validateSession(token: string): { userId: number; role: string } | null {
  if (!token) return null;
  const dotIndex = token.lastIndexOf(".");
  if (dotIndex === -1) return null;

  const payload = token.slice(0, dotIndex);
  const sig = token.slice(dotIndex + 1);
  const expectedSig = sign(payload);

  try {
    if (!timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expectedSig, "hex"))) {
      return null;
    }
  } catch {
    return null;
  }

  let data: { userId: number; role: string; exp: number };
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return null;
  }

  if (!data.exp || data.exp < Date.now()) return null;
  return { userId: data.userId, role: data.role };
}

export function destroySession(_token: string): void {
  // Stateless tokens — nothing to destroy server-side.
  // Client clears the token from localStorage.
}
