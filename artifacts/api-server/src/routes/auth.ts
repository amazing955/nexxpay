import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword, verifyPasswordWithLegacyFallback, verifyPinWithLegacyFallback, createSession, destroySession } from "../lib/auth.js";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";
import { logEvent } from "../lib/systemLog.js";

const router = Router();

const MAX_AVATAR_BYTES = 600_000; // ~600 KB base64 limit

function shapeUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    balance: parseFloat(user.balance || "0"),
    createdAt: user.createdAt.toISOString(),
    phone: user.phone ?? undefined,
    avatarUrl: user.avatarUrl ?? undefined,
  };
}

router.post("/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    res.status(400).json({ error: "Bad Request", message: "Username and password required" });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, username));
  const { valid, legacy } = user
    ? await verifyPasswordWithLegacyFallback(password, user.passwordHash)
    : { valid: false, legacy: false };
  if (!user || !valid) {
    await logEvent({
      action: "LOGIN_FAILED",
      details: { username },
      ipAddress: req.ip,
    });
    res.status(401).json({ error: "Unauthorized", message: "Invalid credentials" });
    return;
  }
  if (legacy) {
    const newHash = await hashPassword(password);
    await db.update(usersTable).set({ passwordHash: newHash }).where(eq(usersTable.id, user.id));
  }
  if (user.status === "suspended") {
    res.status(403).json({ error: "Forbidden", message: "Account is suspended" });
    return;
  }
  const token = createSession(user.id, user.role);
  await logEvent({
    action: "LOGIN",
    performedBy: user.id,
    performedByName: user.fullName,
    details: { role: user.role },
    ipAddress: req.ip,
  });
  res.json({ user: shapeUser(user), token });
});

router.post("/logout", async (req, res) => {
  const auth = req.headers.authorization;
  if (auth?.startsWith("Bearer ")) {
    destroySession(auth.slice(7));
  }
  res.json({ message: "Logged out successfully" });
});

router.patch("/change-password", requireAuth(), async (req: AuthRequest, res) => {
  const { oldPassword, newPassword } = req.body;
  if (!oldPassword || !newPassword) {
    res.status(400).json({ error: "Bad Request", message: "Old password and new password are required" });
    return;
  }
  if (newPassword.length < 6) {
    res.status(400).json({ error: "Bad Request", message: "New password must be at least 6 characters" });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (!user) {
    res.status(404).json({ error: "Not Found", message: "User not found" });
    return;
  }
  const { valid: oldValid } = await verifyPasswordWithLegacyFallback(oldPassword, user.passwordHash);
  if (!oldValid) {
    res.status(401).json({ error: "Unauthorized", message: "Current password is incorrect" });
    return;
  }
  await db
    .update(usersTable)
    .set({ passwordHash: await hashPassword(newPassword) })
    .where(eq(usersTable.id, req.userId!));
  await logEvent({
    action: "PASSWORD_CHANGED",
    performedBy: user.id,
    performedByName: user.fullName,
    details: { username: user.username },
    ipAddress: req.ip,
  });
  res.json({ success: true, message: "Password changed successfully" });
});

router.patch("/change-pin", requireAuth(["agent", "seller"]), async (req: AuthRequest, res) => {
  const { currentPin, newPin } = req.body;
  if (!currentPin || !newPin) {
    res.status(400).json({ error: "Bad Request", message: "Current PIN and new PIN are required" });
    return;
  }
  if (!/^\d{4}$/.test(String(newPin))) {
    res.status(400).json({ error: "Bad Request", message: "New PIN must be exactly 4 digits" });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (!user) {
    res.status(404).json({ error: "Not Found", message: "User not found" });
    return;
  }
  if (!user.pin) {
    res.status(400).json({ error: "Bad Request", message: "No PIN is set on this account" });
    return;
  }
  const { valid, legacy } = await verifyPinWithLegacyFallback(String(currentPin), user.pin);
  if (!valid) {
    res.status(401).json({ error: "Unauthorized", message: "Current PIN is incorrect" });
    return;
  }
  if (!legacy && String(currentPin) === String(newPin)) {
    res.status(400).json({ error: "Bad Request", message: "New PIN must be different from current PIN" });
    return;
  }
  const newPinHash = await hashPassword(String(newPin));
  await db.update(usersTable).set({ pin: newPinHash }).where(eq(usersTable.id, req.userId!));
  await logEvent({
    action: "PIN_CHANGED",
    performedBy: user.id,
    performedByName: user.fullName,
    details: { username: user.username },
    ipAddress: req.ip,
  });
  res.json({ success: true, message: "PIN changed successfully" });
});

router.patch("/upload-avatar", requireAuth(), async (req: AuthRequest, res) => {
  const { avatarDataUrl } = req.body;
  if (!avatarDataUrl || typeof avatarDataUrl !== "string") {
    res.status(400).json({ error: "Bad Request", message: "avatarDataUrl is required" });
    return;
  }
  if (!avatarDataUrl.startsWith("data:image/")) {
    res.status(400).json({ error: "Bad Request", message: "Only image files are accepted" });
    return;
  }
  if (Buffer.byteLength(avatarDataUrl, "utf8") > MAX_AVATAR_BYTES) {
    res.status(413).json({ error: "Too Large", message: "Image must be under 450 KB after compression" });
    return;
  }

  const [updated] = await db
    .update(usersTable)
    .set({ avatarUrl: avatarDataUrl })
    .where(eq(usersTable.id, req.userId!))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Not Found", message: "User not found" });
    return;
  }

  await logEvent({
    action: "AVATAR_UPDATED",
    performedBy: updated.id,
    performedByName: updated.fullName,
    details: { username: updated.username },
    ipAddress: req.ip,
  });

  res.json({ success: true, avatarUrl: updated.avatarUrl });
});

router.delete("/avatar", requireAuth(), async (req: AuthRequest, res) => {
  await db
    .update(usersTable)
    .set({ avatarUrl: null })
    .where(eq(usersTable.id, req.userId!));
  res.json({ success: true, message: "Avatar removed" });
});

router.get("/me", requireAuth(), async (req: AuthRequest, res) => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (!user) {
    res.status(401).json({ error: "Unauthorized", message: "User not found" });
    return;
  }
  res.json(shapeUser(user));
});

export default router;
