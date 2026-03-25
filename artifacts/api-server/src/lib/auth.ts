import { createHash, randomBytes } from "crypto";

export function hashPassword(password: string): string {
  const salt = "nexpay_salt_v1";
  return createHash("sha256").update(password + salt).digest("hex");
}

export function generateToken(): string {
  return randomBytes(32).toString("hex");
}

const tokenStore = new Map<string, { userId: number; role: string; expires: number }>();

export function createSession(userId: number, role: string): string {
  const token = generateToken();
  tokenStore.set(token, {
    userId,
    role,
    expires: Date.now() + 24 * 60 * 60 * 1000,
  });
  return token;
}

export function validateSession(token: string): { userId: number; role: string } | null {
  const session = tokenStore.get(token);
  if (!session) return null;
  if (session.expires < Date.now()) {
    tokenStore.delete(token);
    return null;
  }
  return { userId: session.userId, role: session.role };
}

export function destroySession(token: string): void {
  tokenStore.delete(token);
}
