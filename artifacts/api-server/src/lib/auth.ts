import { createHash, createHmac, timingSafeEqual } from "crypto";

const SECRET = process.env.SESSION_SECRET || "nexpay_secret_key_v1_change_in_production";

export function hashPassword(password: string): string {
  const salt = "nexpay_salt_v1";
  return createHash("sha256").update(password + salt).digest("hex");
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
