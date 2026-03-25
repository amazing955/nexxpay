import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, and, like, SQL } from "drizzle-orm";
import { hashPassword } from "../lib/auth.js";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";

const router = Router();

function formatUser(user: any) {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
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
  const { username, password, fullName, role, pin } = req.body;
  if (!username || !password || !fullName || !role) {
    res.status(400).json({ error: "Bad Request", message: "Missing required fields" });
    return;
  }
  const existing = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (existing.length > 0) {
    res.status(400).json({ error: "Bad Request", message: "Username already exists" });
    return;
  }
  const [user] = await db.insert(usersTable).values({
    username,
    passwordHash: hashPassword(password),
    fullName,
    role,
    status: "active",
    pin: pin || null,
  }).returning();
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
  if (password) updates.passwordHash = hashPassword(password);
  if (pin !== undefined) updates.pin = pin;
  const [user] = await db.update(usersTable).set(updates).where(eq(usersTable.id, parseInt(req.params.id))).returning();
  if (!user) {
    res.status(404).json({ error: "Not Found", message: "User not found" });
    return;
  }
  res.json(formatUser(user));
});

router.delete("/:id", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  if (id === req.userId) {
    res.status(400).json({ error: "Bad Request", message: "Cannot delete your own account" });
    return;
  }
  await db.delete(usersTable).where(eq(usersTable.id, id));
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
  res.json(formatUser(user));
});

export default router;
