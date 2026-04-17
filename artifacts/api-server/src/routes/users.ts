import { Router } from "express";
import { db, usersTable, transactionsTable, withdrawalRequestsTable, systemLogsTable, studentsTable, parentTopupsTable } from "@workspace/db";
import { eq, and, SQL, isNotNull } from "drizzle-orm";
import { hashPassword, verifyPassword } from "../lib/auth.js";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";
import { logEvent } from "../lib/systemLog.js";
import { syncUser } from "../lib/mysqlLog.js";

const router = Router();

function formatUser(user: any) {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    balance: parseFloat(user.balance || "0"),
    phone: user.phone || null,
    createdAt: user.createdAt instanceof Date ? user.createdAt.toISOString() : user.createdAt,
  };
}

router.get("/", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const { role, search, status } = req.query as Record<string, string>;
  const conditions: SQL[] = [];
  if (role) conditions.push(eq(usersTable.role, role as any));
  if (status) conditions.push(eq(usersTable.status, status as any));
  const users = await db.select().from(usersTable).where(conditions.length ? and(...conditions) : undefined);
  const filtered = search
    ? users.filter(u => u.fullName.toLowerCase().includes(search.toLowerCase()) || u.username.toLowerCase().includes(search.toLowerCase()))
    : users;
  res.json(filtered.map(formatUser));
});

router.post("/", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const { username, password, fullName, role, pin, phone } = req.body;
  if (!username || !password || !fullName || !role) {
    res.status(400).json({ error: "Bad Request", message: "Missing required fields" });
    return;
  }
  if ((role === "agent" || role === "seller") && !phone?.trim()) {
    res.status(400).json({ error: "Bad Request", message: "Phone number is required for agents and sellers" });
    return;
  }
  const existing = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (existing.length > 0) {
    res.status(400).json({ error: "Bad Request", message: "Username already exists" });
    return;
  }
  const pinHash = pin ? await hashPassword(String(pin)) : null;
  const [user] = await db.insert(usersTable).values({
    username,
    passwordHash: await hashPassword(password),
    fullName,
    role,
    status: "active",
    pin: pinHash,
    phone: phone?.trim() || null,
  }).returning();
  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  await logEvent({
    action: "USER_CREATED",
    performedBy: req.userId,
    performedByName: admin?.fullName,
    target: `user:${user.id}`,
    details: { username, fullName, role },
    ipAddress: req.ip,
  });
  syncUser(user);
  res.status(201).json(formatUser(user));
});

router.get("/:id", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, parseInt(req.params.id)));
  if (!user) {
    res.status(404).json({ error: "Not Found", message: "User not found" });
    return;
  }
  res.json(formatUser(user));
});

router.put("/:id", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const { username, fullName, role, password, pin } = req.body;
  const updates: any = {};
  if (username) updates.username = username;
  if (fullName) updates.fullName = fullName;
  if (role) updates.role = role;
  if (password) updates.passwordHash = await hashPassword(password);
  if (pin !== undefined) updates.pin = pin ? await hashPassword(String(pin)) : null;
  const [user] = await db.update(usersTable).set(updates).where(eq(usersTable.id, parseInt(req.params.id))).returning();
  if (!user) {
    res.status(404).json({ error: "Not Found", message: "User not found" });
    return;
  }
  syncUser(user);
  res.json(formatUser(user));
});

router.delete("/:id", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  if (id === req.userId) {
    res.status(400).json({ error: "Bad Request", message: "Cannot delete your own account" });
    return;
  }
  const [target] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!target) {
    res.status(404).json({ error: "Not Found", message: "User not found" });
    return;
  }

  const [txCheck] = await db.select({ id: transactionsTable.id }).from(transactionsTable).where(eq(transactionsTable.performedBy, id)).limit(1);
  const [wrCheck] = await db.select({ id: withdrawalRequestsTable.id }).from(withdrawalRequestsTable).where(eq(withdrawalRequestsTable.userId, id)).limit(1);
  if (txCheck || wrCheck) {
    res.status(409).json({ error: "Conflict", message: `Cannot delete ${target.fullName} — they have existing transaction records. Suspend the account instead.` });
    return;
  }

  await db.update(systemLogsTable).set({ performedBy: null }).where(eq(systemLogsTable.performedBy, id));
  await db.update(studentsTable).set({ registeredBy: null }).where(eq(studentsTable.registeredBy, id));
  await db.update(parentTopupsTable).set({ reviewedBy: null }).where(eq(parentTopupsTable.reviewedBy, id));
  await db.update(withdrawalRequestsTable).set({ processedBy: null }).where(eq(withdrawalRequestsTable.processedBy, id));

  await db.delete(usersTable).where(eq(usersTable.id, id));
  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  await logEvent({
    action: "USER_DELETED",
    performedBy: req.userId,
    performedByName: admin?.fullName,
    target: `user:${id}`,
    details: { username: target?.username, role: target?.role },
    ipAddress: req.ip,
  });
  res.json({ message: "User deleted successfully" });
});

router.patch("/:id/status", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const { status } = req.body;
  if (!status || !["active", "suspended"].includes(status)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid status" });
    return;
  }
  const [user] = await db.update(usersTable).set({ status }).where(eq(usersTable.id, parseInt(req.params.id))).returning();
  if (!user) {
    res.status(404).json({ error: "Not Found", message: "User not found" });
    return;
  }
  syncUser(user);
  res.json(formatUser(user));
});

router.patch("/:id/reset-credentials", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const { newPassword, newPin } = req.body;
  if (!newPassword && !newPin) {
    res.status(400).json({ error: "Bad Request", message: "Provide newPassword and/or newPin" });
    return;
  }
  const [target] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!target) {
    res.status(404).json({ error: "Not Found", message: "User not found" });
    return;
  }
  const updates: any = {};
  if (newPassword) updates.passwordHash = await hashPassword(newPassword);
  if (newPin !== undefined) updates.pin = await hashPassword(String(newPin));
  await db.update(usersTable).set(updates).where(eq(usersTable.id, id));
  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  await logEvent({
    action: "CREDENTIALS_RESET",
    performedBy: req.userId,
    performedByName: admin?.fullName,
    target: `user:${id}`,
    details: { username: target.username, role: target.role, changedPassword: !!newPassword, changedPin: !!newPin },
    ipAddress: req.ip,
  });
  res.json({ message: `Credentials updated for ${target.fullName}` });
});

export default router;
