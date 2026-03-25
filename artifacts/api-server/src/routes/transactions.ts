import { Router } from "express";
import { db, studentsTable, transactionsTable, usersTable } from "@workspace/db";
import { eq, and, desc, SQL } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";
import { hashPassword } from "../lib/auth.js";
import { logEvent } from "../lib/systemLog.js";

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
  // period-based filtering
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
  const { studentId, amount, note } = req.body;
  if (!studentId || !amount || amount <= 0) {
    res.status(400).json({ error: "Bad Request", message: "Invalid deposit data" });
    return;
  }
  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }
  if (student.status === "suspended") {
    res.status(400).json({ error: "Bad Request", message: "Student account is suspended" });
    return;
  }
  const balanceBefore = parseFloat(student.balance);
  const balanceAfter = balanceBefore + parseFloat(amount.toString());
  const [tx] = await db.insert(transactionsTable).values({
    studentId,
    type: "deposit",
    amount: amount.toString(),
    balanceBefore: balanceBefore.toString(),
    balanceAfter: balanceAfter.toString(),
    performedBy: req.userId!,
    note: note || null,
  }).returning();
  await db.update(studentsTable).set({ balance: balanceAfter.toString() }).where(eq(studentsTable.id, studentId));
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  await logEvent({
    action: "DEPOSIT",
    performedBy: req.userId,
    performedByName: user?.fullName,
    target: `student:${studentId}`,
    details: { amount, studentName: student.fullName, balanceAfter },
    ipAddress: req.ip,
  });
  res.status(201).json({
    transaction: formatTx(tx, student.fullName, student.studentId, user?.fullName || ""),
    newBalance: balanceAfter,
    message: `Deposit of UGX ${amount} successful`,
  });
});

router.post("/withdraw", requireAuth(["admin", "agent"]), async (req: AuthRequest, res) => {
  const { studentId, amount, pin, note } = req.body;
  if (!studentId || !amount || amount <= 0 || !pin) {
    res.status(400).json({ error: "Bad Request", message: "Invalid withdrawal data" });
    return;
  }
  const [performer] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (!performer || performer.pin !== pin) {
    res.status(403).json({ error: "Forbidden", message: "Invalid PIN" });
    return;
  }
  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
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
  await logEvent({
    action: "WITHDRAW",
    performedBy: req.userId,
    performedByName: performer?.fullName,
    target: `student:${studentId}`,
    details: { amount: withdrawAmount, studentName: student.fullName, balanceAfter },
    ipAddress: req.ip,
  });
  res.status(201).json({
    transaction: formatTx(tx, student.fullName, student.studentId, performer?.fullName || ""),
    newBalance: balanceAfter,
    message: `Withdrawal of UGX ${amount} successful`,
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
  if (student.status === "suspended") {
    res.status(400).json({ error: "Bad Request", message: "Student account is suspended" });
    return;
  }
  const today = new Date().toISOString().split("T")[0];
  let dailySpent = parseFloat(student.dailySpent || "0");
  if (student.dailySpentDate !== today) {
    dailySpent = 0;
  }
  const dailyLimit = parseFloat(student.dailyLimit || "500");
  const payAmount = parseFloat(amount.toString());
  if (dailySpent + payAmount > dailyLimit) {
    res.status(400).json({ error: "Bad Request", message: `Daily spending limit of UGX ${dailyLimit} would be exceeded` });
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
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  await logEvent({
    action: "PAYMENT",
    performedBy: req.userId,
    performedByName: user?.fullName,
    target: `student:${studentId}`,
    details: { amount: payAmount, studentName: student.fullName, balanceAfter },
    ipAddress: req.ip,
  });
  res.status(201).json({
    transaction: formatTx(tx, student.fullName, student.studentId, user?.fullName || ""),
    newBalance: balanceAfter,
    message: `Payment of UGX ${amount} successful`,
  });
});

export default router;
