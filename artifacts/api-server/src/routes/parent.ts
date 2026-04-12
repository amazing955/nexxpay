import { Router, type Request, type Response } from "express";
import { db, studentsTable, transactionsTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router = Router();

/**
 * Public endpoint — no auth required.
 * GET /api/parent/lookup?phone=07XXXXXXXX
 * Returns every student whose `phone` matches, with their recent transactions.
 */
router.get("/lookup", async (req: Request, res: Response) => {
  const phone = (req.query["phone"] as string | undefined)?.trim();

  if (!phone || phone.length < 7) {
    res.status(400).json({ error: "Bad Request", message: "A valid phone number is required" });
    return;
  }

  const students = await db
    .select()
    .from(studentsTable)
    .where(eq(studentsTable.phone, phone));

  if (students.length === 0) {
    res.status(404).json({ error: "Not Found", message: "No student found for this phone number" });
    return;
  }

  const result = await Promise.all(
    students.map(async (s) => {
      const txRows = await db
        .select({
          id: transactionsTable.id,
          type: transactionsTable.type,
          amount: transactionsTable.amount,
          balanceAfter: transactionsTable.balanceAfter,
          note: transactionsTable.note,
          createdAt: transactionsTable.createdAt,
          performedByName: usersTable.fullName,
        })
        .from(transactionsTable)
        .leftJoin(usersTable, eq(transactionsTable.performedBy, usersTable.id))
        .where(eq(transactionsTable.studentId, s.id))
        .orderBy(desc(transactionsTable.createdAt))
        .limit(15);

      return {
        id: s.id,
        studentId: s.studentId,
        fullName: s.fullName,
        schoolName: s.schoolName,
        balance: s.balance,
        dailySpent: s.dailySpent,
        dailyLimit: s.dailyLimit,
        status: s.status,
        recentTransactions: txRows.map((tx) => ({
          id: tx.id,
          type: tx.type,
          amount: tx.amount,
          balanceAfter: tx.balanceAfter,
          note: tx.note,
          createdAt: tx.createdAt,
          performedByName: tx.performedByName ?? "System",
        })),
      };
    })
  );

  res.json({ students: result });
});

export default router;
