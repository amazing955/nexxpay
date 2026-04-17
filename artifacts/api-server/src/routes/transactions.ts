import { Router } from "express";
import { hashPassword, verifyPinWithLegacyFallback } from "../lib/auth.js";
import { db, studentsTable, transactionsTable, usersTable } from "@workspace/db";
import { eq, and, desc, sql, SQL } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";
import { logEvent } from "../lib/systemLog.js";
import { getDailyResetKey } from "../lib/dailyReset.js";
import { broadcast } from "../lib/eventBus.js";
import { syncTransaction, syncStudent, syncUser } from "../lib/mysqlLog.js";

const router = Router();

function formatTx(tx: any, studentName: string, studentCode: string, performedByName: string) {
  return {
    id: tx.id,
    studentId: tx.studentId,
    studentName,
    studentCode,
    type: tx.type,
    amount: parseFloat(tx.amount),
    balanceBefore: parseFloat(tx.balanceBefore),
    balanceAfter: parseFloat(tx.balanceAfter),
    performedBy: tx.performedBy,
    performedByName,
    note: tx.note || "",
    reversed: tx.reversed ?? false,
    reversalOf: tx.reversalOf ?? null,
    createdAt: tx.createdAt instanceof Date ? tx.createdAt.toISOString() : tx.createdAt,
  };
}

router.get("/", requireAuth(["admin", "agent", "seller"]), async (req: AuthRequest, res) => {
  const { studentId, type, startDate, endDate, limit, period } = req.query as Record<string, string>;
  const conditions: SQL[] = [];
  if (studentId) conditions.push(eq(transactionsTable.studentId, parseInt(studentId)));
  if (type) conditions.push(eq(transactionsTable.type, type as any));

  const allTx = await db.select().from(transactionsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(transactionsTable.createdAt))
    .limit(parseInt(limit || "500"));

  const studentIds = [...new Set(allTx.map(t => t.studentId))];
  const userIds = [...new Set(allTx.map(t => t.performedBy))];
  const studentsMap: Record<number, any> = {};
  for (const sid of studentIds) {
    const [s] = await db.select().from(studentsTable).where(eq(studentsTable.id, sid));
    if (s) studentsMap[sid] = s;
  }
  const usersMap: Record<number, any> = {};
  for (const uid of userIds) {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, uid));
    if (u) usersMap[uid] = u;
  }

  let filtered = allTx;
  if (startDate) {
    const start = new Date(startDate);
    filtered = filtered.filter(t => new Date(t.createdAt) >= start);
  }
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    filtered = filtered.filter(t => new Date(t.createdAt) <= end);
  }
  if (period) {
    const now = new Date();
    if (period === "today") {
      const start = new Date(now); start.setHours(0, 0, 0, 0);
      filtered = filtered.filter(t => new Date(t.createdAt) >= start);
    } else if (period === "week") {
      const start = new Date(now); start.setDate(start.getDate() - 7);
      filtered = filtered.filter(t => new Date(t.createdAt) >= start);
    } else if (period === "month") {
      const start = new Date(now); start.setDate(start.getDate() - 30);
      filtered = filtered.filter(t => new Date(t.createdAt) >= start);
    }
  }

  res.json(filtered.map(tx => {
    const s = studentsMap[tx.studentId];
    const u = usersMap[tx.performedBy];
    return formatTx(tx, s?.fullName || "Unknown", s?.studentId || "", u?.fullName || "Unknown");
  }));
});

router.post("/deposit", requireAuth(["admin", "agent"]), async (req: AuthRequest, res) => {
  const { studentId, amount, note, pin } = req.body;
  if (!studentId || !amount || amount <= 0 || !pin) {
    res.status(400).json({ error: "Bad Request", message: "Invalid deposit data — PIN is required" });
    return;
  }
  const [performer] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (!performer) {
    res.status(404).json({ error: "Not Found", message: "Agent not found" });
    return;
  }

  // Verify performer's PIN
  const { valid: pinValid, legacy: pinLegacy } = performer?.pin
    ? await verifyPinWithLegacyFallback(String(pin), performer.pin)
    : { valid: false, legacy: false };
  if (!pinValid) {
    res.status(403).json({ error: "Forbidden", message: "Invalid PIN" });
    return;
  }
  if (pinLegacy) {
    await db.update(usersTable).set({ pin: await hashPassword(String(pin)) }).where(eq(usersTable.id, performer.id));
  }

  const depositAmount = parseFloat(amount.toString());

  // Agents must have sufficient balance to deposit
  if (performer.role === "agent") {
    const agentBalance = parseFloat(performer.balance || "0");
    if (agentBalance < depositAmount) {
      res.status(400).json({ error: "Bad Request", message: `Insufficient agent wallet balance. Available: UGX ${agentBalance.toLocaleString()}` });
      return;
    }
  }

  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }
  if (student.status === "blocked") {
    res.status(403).json({ error: "Forbidden", message: "This card is blocked and cannot accept transactions" });
    return;
  }
  if (student.status === "suspended") {
    res.status(400).json({ error: "Bad Request", message: "Student account is suspended" });
    return;
  }

  const balanceBefore = parseFloat(student.balance);
  const balanceAfter = balanceBefore + depositAmount;

  const [tx] = await db.insert(transactionsTable).values({
    studentId,
    type: "deposit",
    amount: depositAmount.toString(),
    balanceBefore: balanceBefore.toString(),
    balanceAfter: balanceAfter.toString(),
    performedBy: req.userId!,
    note: note || null,
  }).returning();

  await db.update(studentsTable).set({ balance: balanceAfter.toString() }).where(eq(studentsTable.id, studentId));

  // Deduct from agent wallet
  if (performer.role === "agent") {
    const newAgentBalance = parseFloat(performer.balance || "0") - depositAmount;
    await db.update(usersTable).set({ balance: newAgentBalance.toString() }).where(eq(usersTable.id, req.userId!));
  }

  await logEvent({
    action: "DEPOSIT",
    performedBy: req.userId,
    performedByName: performer?.fullName,
    target: `student:${studentId}`,
    details: { amount: depositAmount, studentName: student.fullName, balanceAfter },
    ipAddress: req.ip,
  });

  syncTransaction(tx);
  syncStudent({ ...student, balance: balanceAfter.toString() });
  if (performer.role === "agent") {
    syncUser({ ...performer, balance: (parseFloat(performer.balance || "0") - depositAmount).toString() });
  }

  broadcast({ type: "TRANSACTION", studentId });
  res.status(201).json({
    transaction: formatTx(tx, student.fullName, student.studentId, performer?.fullName || ""),
    newBalance: balanceAfter,
    message: `Deposit of UGX ${depositAmount.toLocaleString()} successful`,
  });
});

router.post("/withdraw", requireAuth(["admin", "agent"]), async (req: AuthRequest, res) => {
  const { studentId, amount, pin, note } = req.body;
  if (!studentId || !amount || amount <= 0 || !pin) {
    res.status(400).json({ error: "Bad Request", message: "Invalid withdrawal data — student PIN is required" });
    return;
  }
  const [performer] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (!performer) {
    res.status(404).json({ error: "Not Found", message: "Performer not found" });
    return;
  }
  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }
  // Verify the STUDENT's PIN (entered by student at agent device, like ATM)
  if (!student.pin) {
    res.status(403).json({ error: "Forbidden", message: "This student has no PIN set. Ask an admin or agent to set one first." });
    return;
  }
  const { valid: pinValid, legacy: pinLegacy } = await verifyPinWithLegacyFallback(String(pin), student.pin);
  if (!pinValid) {
    res.status(403).json({ error: "Forbidden", message: "Invalid student PIN" });
    return;
  }
  if (pinLegacy) {
    await db.update(studentsTable).set({ pin: await hashPassword(String(pin)) }).where(eq(studentsTable.id, student.id));
  }
  if (student.status === "blocked") {
    res.status(403).json({ error: "Forbidden", message: "This card is blocked and cannot accept transactions" });
    return;
  }
  if (student.status === "suspended") {
    res.status(400).json({ error: "Bad Request", message: "Student account is suspended" });
    return;
  }
  const balanceBefore = parseFloat(student.balance);
  const withdrawAmount = parseFloat(amount.toString());
  if (balanceBefore < withdrawAmount) {
    res.status(400).json({ error: "Bad Request", message: "Insufficient funds" });
    return;
  }
  const balanceAfter = balanceBefore - withdrawAmount;

  const [tx] = await db.insert(transactionsTable).values({
    studentId,
    type: "withdraw",
    amount: withdrawAmount.toString(),
    balanceBefore: balanceBefore.toString(),
    balanceAfter: balanceAfter.toString(),
    performedBy: req.userId!,
    note: note || null,
  }).returning();

  await db.update(studentsTable).set({ balance: balanceAfter.toString() }).where(eq(studentsTable.id, studentId));

  // Credit agent wallet on withdrawal
  if (performer.role === "agent") {
    const newAgentBalance = parseFloat(performer.balance || "0") + withdrawAmount;
    await db.update(usersTable).set({ balance: newAgentBalance.toString() }).where(eq(usersTable.id, req.userId!));
  }

  await logEvent({
    action: "WITHDRAW",
    performedBy: req.userId,
    performedByName: performer?.fullName,
    target: `student:${studentId}`,
    details: { amount: withdrawAmount, studentName: student.fullName, balanceAfter },
    ipAddress: req.ip,
  });

  syncTransaction(tx);
  syncStudent({ ...student, balance: balanceAfter.toString() });
  if (performer.role === "agent") {
    syncUser({ ...performer, balance: (parseFloat(performer.balance || "0") + withdrawAmount).toString() });
  }

  broadcast({ type: "TRANSACTION", studentId });
  res.status(201).json({
    transaction: formatTx(tx, student.fullName, student.studentId, performer?.fullName || ""),
    newBalance: balanceAfter,
    message: `Withdrawal of UGX ${withdrawAmount.toLocaleString()} successful`,
  });
});

router.post("/payment", requireAuth(["admin", "seller"]), async (req: AuthRequest, res) => {
  const { studentId, amount, note } = req.body;
  if (!studentId || !amount || amount <= 0) {
    res.status(400).json({ error: "Bad Request", message: "Invalid payment data" });
    return;
  }
  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }
  if (student.status === "blocked") {
    res.status(403).json({ error: "Forbidden", message: "This card is blocked and cannot accept transactions" });
    return;
  }
  if (student.status === "suspended") {
    res.status(400).json({ error: "Bad Request", message: "Student account is suspended" });
    return;
  }
  const today = getDailyResetKey();
  let dailySpent = parseFloat(student.dailySpent || "0");
  if (student.dailySpentDate !== today) {
    dailySpent = 0;
  }
  const dailyLimit = parseFloat(student.dailyLimit || "50000");
  const payAmount = parseFloat(amount.toString());
  if (dailySpent + payAmount > dailyLimit) {
    res.status(400).json({ error: "Bad Request", message: `Daily spending limit of UGX ${dailyLimit.toLocaleString()} would be exceeded` });
    return;
  }
  const balanceBefore = parseFloat(student.balance);
  if (balanceBefore < payAmount) {
    res.status(400).json({ error: "Bad Request", message: "Insufficient funds" });
    return;
  }
  const balanceAfter = balanceBefore - payAmount;

  const [tx] = await db.insert(transactionsTable).values({
    studentId,
    type: "payment",
    amount: payAmount.toString(),
    balanceBefore: balanceBefore.toString(),
    balanceAfter: balanceAfter.toString(),
    performedBy: req.userId!,
    note: note || null,
  }).returning();

  await db.update(studentsTable).set({
    balance: balanceAfter.toString(),
    dailySpent: (dailySpent + payAmount).toString(),
    dailySpentDate: today,
  }).where(eq(studentsTable.id, studentId));

  // Credit the seller's wallet
  const [seller] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (seller && seller.role === "seller") {
    const newSellerBalance = parseFloat(seller.balance || "0") + payAmount;
    await db.update(usersTable).set({ balance: newSellerBalance.toString() }).where(eq(usersTable.id, req.userId!));
  }

  await logEvent({
    action: "PAYMENT",
    performedBy: req.userId,
    performedByName: seller?.fullName,
    target: `student:${studentId}`,
    details: { amount: payAmount, studentName: student.fullName, balanceAfter },
    ipAddress: req.ip,
  });

  syncTransaction(tx);
  syncStudent({ ...student, balance: balanceAfter.toString(), dailySpent: (dailySpent + payAmount).toString() });
  if (seller && seller.role === "seller") {
    syncUser({ ...seller, balance: (parseFloat(seller.balance || "0") + payAmount).toString() });
  }

  broadcast({ type: "TRANSACTION", studentId });
  res.status(201).json({
    transaction: formatTx(tx, student.fullName, student.studentId, seller?.fullName || ""),
    newBalance: balanceAfter,
    message: `Payment of UGX ${payAmount.toLocaleString()} successful`,
  });
});

// Seller withdrawal by agent - deducts from seller wallet, credits agent wallet
router.post("/withdraw-seller", requireAuth(["admin", "agent"]), async (req: AuthRequest, res) => {
  const { sellerId, amount, pin, note } = req.body;
  if (!sellerId || !amount || amount <= 0 || !pin) {
    res.status(400).json({ error: "Bad Request", message: "Invalid withdrawal data" });
    return;
  }
  const [performer] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  const { valid: pinValid, legacy: pinLegacy } = performer?.pin
    ? await verifyPinWithLegacyFallback(String(pin), performer.pin)
    : { valid: false, legacy: false };
  if (!performer || !pinValid) {
    res.status(403).json({ error: "Forbidden", message: "Invalid PIN" });
    return;
  }
  if (pinLegacy) {
    await db.update(usersTable).set({ pin: await hashPassword(String(pin)) }).where(eq(usersTable.id, performer.id));
  }
  const [seller] = await db.select().from(usersTable).where(eq(usersTable.id, parseInt(sellerId)));
  if (!seller || seller.role !== "seller") {
    res.status(404).json({ error: "Not Found", message: "Seller not found" });
    return;
  }
  if (seller.status === "suspended") {
    res.status(400).json({ error: "Bad Request", message: "Seller account is suspended" });
    return;
  }
  const sellerBalance = parseFloat(seller.balance || "0");
  const withdrawAmount = parseFloat(amount.toString());
  if (sellerBalance < withdrawAmount) {
    res.status(400).json({ error: "Bad Request", message: "Insufficient seller balance" });
    return;
  }

  const newSellerBalance = sellerBalance - withdrawAmount;
  await db.update(usersTable).set({ balance: newSellerBalance.toString() }).where(eq(usersTable.id, seller.id));

  // Credit agent wallet
  if (performer.role === "agent") {
    const newAgentBalance = parseFloat(performer.balance || "0") + withdrawAmount;
    await db.update(usersTable).set({ balance: newAgentBalance.toString() }).where(eq(usersTable.id, req.userId!));
  }

  await logEvent({
    action: "WITHDRAW",
    performedBy: req.userId,
    performedByName: performer.fullName,
    target: `seller:${sellerId}`,
    details: { amount: withdrawAmount, sellerName: seller.fullName, sellerNewBalance: newSellerBalance },
    ipAddress: req.ip,
  });

  syncUser({ ...seller, balance: newSellerBalance.toString() });
  if (performer.role === "agent") {
    syncUser({ ...performer, balance: (parseFloat(performer.balance || "0") + withdrawAmount).toString() });
  }

  broadcast({ type: "USER" });
  res.status(201).json({
    message: `Seller withdrawal of UGX ${withdrawAmount.toLocaleString()} successful`,
    agentId: req.userId,
    newBalance: newSellerBalance,
  });
});

export default router;
