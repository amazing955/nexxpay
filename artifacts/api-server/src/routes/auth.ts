import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword, createSession, destroySession } from "../lib/auth.js";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";
import { logEvent } from "../lib/systemLog.js";

const router = Router();

router.post("/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    res.status(400).json({ error: "Bad Request", message: "Username and password required" });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (!user || user.passwordHash !== hashPassword(password)) {
    await logEvent({
      action: "LOGIN_FAILED",
      details: { username },
      ipAddress: req.ip,
    });
    res.status(401).json({ error: "Unauthorized", message: "Invalid credentials" });
    return;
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
  res.json({
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      status: user.status,
      balance: parseFloat(user.balance || "0"),
      createdAt: user.createdAt.toISOString(),
    },
    token,
  });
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
  if (user.passwordHash !== hashPassword(oldPassword)) {
    res.status(401).json({ error: "Unauthorized", message: "Current password is incorrect" });
    return;
  }
  await db
    .update(usersTable)
    .set({ passwordHash: hashPassword(newPassword) })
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

router.get("/me", requireAuth(), async (req: AuthRequest, res) => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (!user) {
    res.status(401).json({ error: "Unauthorized", message: "User not found" });
    return;
  }
  res.json({
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    balance: parseFloat(user.balance || "0"),
    createdAt: user.createdAt.toISOString(),
  });
});

export default router;
