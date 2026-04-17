import { Router, type Request, type Response } from "express";
import { db, studentsTable, parentTopupsTable, usersTable, transactionsTable } from "@workspace/db";
import type { Transaction } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";
import { broadcast } from "../lib/eventBus.js";
import { logEvent } from "../lib/systemLog.js";
import { syncParentTopup, syncStudent, syncTransaction } from "../lib/mysqlLog.js";

const router = Router();

/**
 * POST /api/parent/topup
 * Public — no auth. Parent submits a top-up request.
 * Body: { studentId, transactionRef, parentPhone }
 */
router.post("/topup", async (req: Request, res: Response) => {
  const { studentId, transactionRef, parentPhone } = req.body;

  if (!studentId || !transactionRef?.trim() || !parentPhone?.trim()) {
    res.status(400).json({ error: "Bad Request", message: "studentId, transactionRef and parentPhone are required" });
    return;
  }

  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, Number(studentId)));
  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }

  if (student.phone !== parentPhone.trim()) {
    res.status(403).json({ error: "Forbidden", message: "Phone number does not match this student's record" });
    return;
  }

  const [topup] = await db.insert(parentTopupsTable).values({
    studentId: student.id,
    studentName: student.fullName,
    parentPhone: parentPhone.trim(),
    transactionRef: transactionRef.trim(),
    status: "pending",
  }).returning();

  syncParentTopup(topup);
  broadcast({ type: "TOPUP_REQUEST", studentName: student.fullName, transactionRef: transactionRef.trim() });

  await logEvent({
    action: "TOPUP_REQUEST_SUBMITTED",
    details: { studentName: student.fullName, transactionRef: transactionRef.trim(), parentPhone: parentPhone.trim() },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, id: topup.id, message: "Top-up request submitted. Admin will verify and credit your child's account." });
});

/**
 * GET /api/parent/topup-requests
 * Admin only — list all topup requests.
 */
router.get("/topup-requests", requireAuth(["admin"]), async (_req: AuthRequest, res: Response) => {
  const rows = await db
    .select({
      id: parentTopupsTable.id,
      studentId: parentTopupsTable.studentId,
      studentName: parentTopupsTable.studentName,
      parentPhone: parentTopupsTable.parentPhone,
      transactionRef: parentTopupsTable.transactionRef,
      status: parentTopupsTable.status,
      reviewNote: parentTopupsTable.reviewNote,
      reviewedAt: parentTopupsTable.reviewedAt,
      createdAt: parentTopupsTable.createdAt,
      reviewedByName: usersTable.fullName,
    })
    .from(parentTopupsTable)
    .leftJoin(usersTable, eq(parentTopupsTable.reviewedBy, usersTable.id))
    .orderBy(desc(parentTopupsTable.createdAt));

  res.json({ requests: rows });
});

/**
 * PATCH /api/parent/topup-requests/:id/approve
 * Admin approves: credits the student's balance via a deposit transaction.
 * Body: { amount }
 */
router.patch("/topup-requests/:id/approve", requireAuth(["admin"]), async (req: AuthRequest, res: Response) => {
  const id = Number(req.params["id"]);
  const amount = parseFloat(req.body.amount);

  if (!id || isNaN(amount) || amount <= 0) {
    res.status(400).json({ error: "Bad Request", message: "Valid id and positive amount are required" });
    return;
  }

  const [topup] = await db.select().from(parentTopupsTable).where(eq(parentTopupsTable.id, id));
  if (!topup) {
    res.status(404).json({ error: "Not Found", message: "Top-up request not found" });
    return;
  }
  if (topup.status !== "pending") {
    res.status(409).json({ error: "Conflict", message: "Request already processed" });
    return;
  }

  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, topup.studentId));
  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }

  const balanceBefore = parseFloat(student.balance);
  const newBalance = balanceBefore + amount;

  let newTxRecord: Transaction | null = null;
  await db.transaction(async (dbTx) => {
    await dbTx.update(studentsTable).set({ balance: String(newBalance) }).where(eq(studentsTable.id, student.id));
    [newTxRecord] = await dbTx.insert(transactionsTable).values({
      studentId: student.id,
      type: "deposit",
      amount: String(amount),
      balanceBefore: String(balanceBefore),
      balanceAfter: String(newBalance),
      note: `Parent top-up — Ref: ${topup.transactionRef}`,
      performedBy: req.userId!,
    }).returning();
    await dbTx.update(parentTopupsTable).set({
      status: "approved",
      reviewedBy: req.userId!,
      reviewedAt: new Date(),
    }).where(eq(parentTopupsTable.id, id));
  });

  if (newTxRecord) syncTransaction(newTxRecord);
  syncStudent({ ...student, balance: String(newBalance) });
  syncParentTopup({ ...topup, status: "approved", reviewedBy: req.userId!, reviewedAt: new Date() });

  broadcast({ type: "TRANSACTION", studentId: student.id });

  await logEvent({
    action: "TOPUP_APPROVED",
    performedBy: req.userId!,
    details: { studentName: student.fullName, amount, transactionRef: topup.transactionRef },
    ipAddress: req.ip,
  });

  res.json({ success: true, message: "Top-up approved and balance credited." });
});

/**
 * PATCH /api/parent/topup-requests/:id/reject
 * Admin rejects a top-up request.
 * Body: { note? }
 */
router.patch("/topup-requests/:id/reject", requireAuth(["admin"]), async (req: AuthRequest, res: Response) => {
  const id = Number(req.params["id"]);

  const [topup] = await db.select().from(parentTopupsTable).where(eq(parentTopupsTable.id, id));
  if (!topup) {
    res.status(404).json({ error: "Not Found", message: "Top-up request not found" });
    return;
  }
  if (topup.status !== "pending") {
    res.status(409).json({ error: "Conflict", message: "Request already processed" });
    return;
  }

  await db.update(parentTopupsTable).set({
    status: "rejected",
    reviewedBy: req.userId!,
    reviewNote: req.body.note || null,
    reviewedAt: new Date(),
  }).where(eq(parentTopupsTable.id, id));

  syncParentTopup({ ...topup, status: "rejected", reviewedBy: req.userId!, reviewNote: req.body.note || null, reviewedAt: new Date() });

  await logEvent({
    action: "TOPUP_REJECTED",
    performedBy: req.userId!,
    details: { studentName: topup.studentName, transactionRef: topup.transactionRef },
    ipAddress: req.ip,
  });

  res.json({ success: true, message: "Top-up request rejected." });
});

export default router;
