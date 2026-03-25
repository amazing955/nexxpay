import { Router } from "express";
import { db, studentsTable, transactionsTable, usersTable, systemLogsTable } from "@workspace/db";
import { eq, desc, and, SQL } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";

const router = Router();

router.get("/stats", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const allUsers = await db.select().from(usersTable);
  const allStudents = await db.select().from(studentsTable);
  const allTx = await db.select().from(transactionsTable).orderBy(desc(transactionsTable.createdAt)).limit(10);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayTx = allTx.filter(t => new Date(t.createdAt) >= today);

  const totalBalance = allStudents.reduce((sum, s) => sum + parseFloat(s.balance || "0"), 0);
  const todayVolume = todayTx.reduce((sum, t) => sum + parseFloat(t.amount), 0);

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

  const allTxForCount = await db.select().from(transactionsTable);

  res.json({
    totalUsers: allUsers.length,
    totalStudents: allStudents.length,
    totalTransactions: allTxForCount.length,
    totalBalance,
    todayTransactions: todayTx.length,
    todayVolume,
    activeStudents: allStudents.filter(s => s.status === "active").length,
    suspendedStudents: allStudents.filter(s => s.status === "suspended").length,
    recentTransactions: allTx.map(tx => ({
      id: tx.id,
      studentId: tx.studentId,
      studentName: studentsMap[tx.studentId]?.fullName || "Unknown",
      studentCode: studentsMap[tx.studentId]?.studentId || "",
      type: tx.type,
      amount: parseFloat(tx.amount),
      balanceBefore: parseFloat(tx.balanceBefore),
      balanceAfter: parseFloat(tx.balanceAfter),
      performedBy: tx.performedBy,
      performedByName: usersMap[tx.performedBy]?.fullName || "Unknown",
      note: tx.note || "",
      createdAt: tx.createdAt instanceof Date ? tx.createdAt.toISOString() : tx.createdAt,
    })),
  });
});

router.get("/report", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const { period } = req.query as { period: string };
  const allTx = await db.select().from(transactionsTable).orderBy(desc(transactionsTable.createdAt));

  const now = new Date();
  let data: any[] = [];
  let totalDeposits = 0, totalWithdrawals = 0, totalPayments = 0;

  if (period === "daily") {
    for (let i = 6; i >= 0; i--) {
      const day = new Date(now);
      day.setDate(day.getDate() - i);
      day.setHours(0, 0, 0, 0);
      const nextDay = new Date(day);
      nextDay.setDate(nextDay.getDate() + 1);
      const dayTx = allTx.filter(t => new Date(t.createdAt) >= day && new Date(t.createdAt) < nextDay);
      const deposits = dayTx.filter(t => t.type === "deposit").reduce((s, t) => s + parseFloat(t.amount), 0);
      const withdrawals = dayTx.filter(t => t.type === "withdraw").reduce((s, t) => s + parseFloat(t.amount), 0);
      const payments = dayTx.filter(t => t.type === "payment").reduce((s, t) => s + parseFloat(t.amount), 0);
      data.push({ label: day.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" }), deposits, withdrawals, payments, total: deposits + withdrawals + payments });
      totalDeposits += deposits; totalWithdrawals += withdrawals; totalPayments += payments;
    }
  } else if (period === "weekly") {
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(now);
      weekStart.setDate(weekStart.getDate() - (i * 7) - weekStart.getDay());
      weekStart.setHours(0, 0, 0, 0);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 7);
      const weekTx = allTx.filter(t => new Date(t.createdAt) >= weekStart && new Date(t.createdAt) < weekEnd);
      const deposits = weekTx.filter(t => t.type === "deposit").reduce((s, t) => s + parseFloat(t.amount), 0);
      const withdrawals = weekTx.filter(t => t.type === "withdraw").reduce((s, t) => s + parseFloat(t.amount), 0);
      const payments = weekTx.filter(t => t.type === "payment").reduce((s, t) => s + parseFloat(t.amount), 0);
      data.push({ label: `Week of ${weekStart.toLocaleDateString("en", { month: "short", day: "numeric" })}`, deposits, withdrawals, payments, total: deposits + withdrawals + payments });
      totalDeposits += deposits; totalWithdrawals += withdrawals; totalPayments += payments;
    }
  } else if (period === "monthly") {
    for (let i = 5; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const monthTx = allTx.filter(t => new Date(t.createdAt) >= month && new Date(t.createdAt) < nextMonth);
      const deposits = monthTx.filter(t => t.type === "deposit").reduce((s, t) => s + parseFloat(t.amount), 0);
      const withdrawals = monthTx.filter(t => t.type === "withdraw").reduce((s, t) => s + parseFloat(t.amount), 0);
      const payments = monthTx.filter(t => t.type === "payment").reduce((s, t) => s + parseFloat(t.amount), 0);
      data.push({ label: month.toLocaleDateString("en", { month: "long", year: "numeric" }), deposits, withdrawals, payments, total: deposits + withdrawals + payments });
      totalDeposits += deposits; totalWithdrawals += withdrawals; totalPayments += payments;
    }
  }

  res.json({ period, data, totalDeposits, totalWithdrawals, totalPayments });
});

router.get("/logs", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const { limit, action } = req.query as Record<string, string>;
  const conditions: SQL[] = [];
  if (action) conditions.push(eq(systemLogsTable.action, action));

  const logs = await db.select().from(systemLogsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(systemLogsTable.createdAt))
    .limit(parseInt(limit || "200"));

  res.json(logs.map(l => ({
    id: l.id,
    action: l.action,
    performedBy: l.performedBy,
    performedByName: l.performedByName,
    target: l.target,
    details: l.details,
    ipAddress: l.ipAddress,
    createdAt: l.createdAt instanceof Date ? l.createdAt.toISOString() : l.createdAt,
  })));
});

export default router;
