import { Router } from "express";
import { db, withdrawalRequestsTable, usersTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";
import { logEvent } from "../lib/systemLog.js";
import { broadcast } from "../lib/eventBus.js";
import { verifyPinWithLegacyFallback, hashPassword } from "../lib/auth.js";
import { syncWithdrawal, syncUser } from "../lib/mysqlLog.js";

const router = Router();

function formatRequest(r: any, userName?: string, processedByName?: string, userPhone?: string) {
  return {
    id: r.id,
    userId: r.userId,
    userName: userName || null,
    userPhone: userPhone || null,
    amount: parseFloat(r.amount || "0"),
    note: r.note || null,
    status: r.status,
    processedBy: r.processedBy || null,
    processedByName: processedByName || null,
    processedAt: r.processedAt instanceof Date ? r.processedAt.toISOString() : r.processedAt || null,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
  };
}

router.get("/", requireAuth(["admin", "agent", "seller"]), async (req: AuthRequest, res) => {
  const isAdmin = req.userRole === "admin";
  const rows = await db.select().from(withdrawalRequestsTable)
    .where(isAdmin ? undefined : eq(withdrawalRequestsTable.userId, req.userId!))
    .orderBy(desc(withdrawalRequestsTable.createdAt));

  const userIds = [...new Set(rows.flatMap(r => [r.userId, r.processedBy].filter(Boolean) as number[]))];
  const users = userIds.length ? await db.select().from(usersTable).where(
    userIds.length === 1
      ? eq(usersTable.id, userIds[0])
      : undefined
  ) : [];
  const allUsers = userIds.length > 0
    ? await db.select({ id: usersTable.id, fullName: usersTable.fullName, phone: usersTable.phone }).from(usersTable)
    : [];
  const userMap = new Map(allUsers.map(u => [u.id, u]));

  res.json(rows.map(r => {
    const requester = userMap.get(r.userId);
    const processor = r.processedBy ? userMap.get(r.processedBy) : null;
    return formatRequest(r, requester?.fullName, processor?.fullName ?? null, requester?.phone ?? undefined);
  }));
});

router.post("/", requireAuth(["agent", "seller"]), async (req: AuthRequest, res) => {
  const { amount, note, pin } = req.body;
  if (!amount || parseFloat(amount) <= 0) {
    res.status(400).json({ error: "Bad Request", message: "Valid amount is required" });
    return;
  }
  if (!pin) {
    res.status(400).json({ error: "Bad Request", message: "Your PIN is required to submit a withdrawal request" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (!user) {
    res.status(404).json({ error: "Not Found", message: "User not found" });
    return;
  }

  // Verify requester's own PIN
  const { valid: pinValid, legacy: pinLegacy } = user.pin
    ? await verifyPinWithLegacyFallback(String(pin), user.pin)
    : { valid: false, legacy: false };
  if (!pinValid) {
    res.status(403).json({ error: "Forbidden", message: "Invalid PIN" });
    return;
  }
  if (pinLegacy) {
    await db.update(usersTable).set({ pin: await hashPassword(String(pin)) }).where(eq(usersTable.id, user.id));
  }

  const currentBalance = parseFloat(user.balance || "0");
  const requestAmount = parseFloat(amount.toString());
  if (requestAmount > currentBalance) {
    res.status(400).json({ error: "Bad Request", message: "Requested amount exceeds your wallet balance" });
    return;
  }

  const [request] = await db.insert(withdrawalRequestsTable).values({
    userId: req.userId!,
    amount: requestAmount.toString(),
    note: note || null,
    status: "pending",
  }).returning();

  await logEvent({
    action: "WITHDRAWAL_REQUESTED",
    performedBy: req.userId,
    performedByName: user.fullName,
    target: `withdrawal_request:${request.id}`,
    details: { amount: requestAmount, note: note || "" },
    ipAddress: req.ip,
  });

  syncWithdrawal(request);

  broadcast({ type: "WITHDRAWAL_REQUEST" });
  res.status(201).json(formatRequest(request, user.fullName));
});

router.patch("/:id/approve", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const [request] = await db.select().from(withdrawalRequestsTable).where(eq(withdrawalRequestsTable.id, id));
  if (!request) {
    res.status(404).json({ error: "Not Found", message: "Withdrawal request not found" });
    return;
  }
  if (request.status !== "pending") {
    res.status(400).json({ error: "Bad Request", message: "Request is not pending" });
    return;
  }

  const [requester] = await db.select().from(usersTable).where(eq(usersTable.id, request.userId));
  if (!requester) {
    res.status(404).json({ error: "Not Found", message: "Requester not found" });
    return;
  }

  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (!admin) {
    res.status(404).json({ error: "Not Found", message: "Admin not found" });
    return;
  }

  const requestAmount = parseFloat(request.amount || "0");
  const requesterBalance = parseFloat(requester.balance || "0");
  const adminBalance = parseFloat(admin.balance || "0");

  if (requestAmount > requesterBalance) {
    res.status(400).json({ error: "Bad Request", message: "Requester has insufficient balance" });
    return;
  }

  const newRequesterBalance = requesterBalance - requestAmount;
  const newAdminBalance = adminBalance + requestAmount;

  await db.update(usersTable).set({ balance: newRequesterBalance.toFixed(2) }).where(eq(usersTable.id, requester.id));
  await db.update(usersTable).set({ balance: newAdminBalance.toFixed(2) }).where(eq(usersTable.id, admin.id));
  const [updated] = await db.update(withdrawalRequestsTable).set({
    status: "approved",
    processedBy: req.userId!,
    processedAt: new Date(),
  }).where(eq(withdrawalRequestsTable.id, id)).returning();

  await logEvent({
    action: "WITHDRAWAL_APPROVED",
    performedBy: req.userId,
    performedByName: admin.fullName,
    target: `withdrawal_request:${id}`,
    details: { amount: requestAmount, requester: requester.fullName, newRequesterBalance, newAdminBalance },
    ipAddress: req.ip,
  });

  syncWithdrawal(updated);
  syncUser({ ...requester, balance: newRequesterBalance.toFixed(2) });
  syncUser({ ...admin, balance: newAdminBalance.toFixed(2) });

  broadcast({ type: "WITHDRAWAL_REQUEST" });
  broadcast({ type: "USER" });
  res.json(formatRequest(updated, requester.fullName, admin.fullName));
});

router.patch("/:id/reject", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const [request] = await db.select().from(withdrawalRequestsTable).where(eq(withdrawalRequestsTable.id, id));
  if (!request) {
    res.status(404).json({ error: "Not Found", message: "Withdrawal request not found" });
    return;
  }
  if (request.status !== "pending") {
    res.status(400).json({ error: "Bad Request", message: "Request is not pending" });
    return;
  }

  const [requester] = await db.select().from(usersTable).where(eq(usersTable.id, request.userId));
  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));

  const [updated] = await db.update(withdrawalRequestsTable).set({
    status: "rejected",
    processedBy: req.userId!,
    processedAt: new Date(),
  }).where(eq(withdrawalRequestsTable.id, id)).returning();

  await logEvent({
    action: "WITHDRAWAL_REJECTED",
    performedBy: req.userId,
    performedByName: admin?.fullName,
    target: `withdrawal_request:${id}`,
    details: { amount: parseFloat(request.amount || "0"), requester: requester?.fullName },
    ipAddress: req.ip,
  });

  syncWithdrawal(updated);

  broadcast({ type: "WITHDRAWAL_REQUEST" });
  res.json(formatRequest(updated, requester?.fullName, admin?.fullName));
});

export default router;
