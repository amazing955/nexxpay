import { Router } from "express";
import { db, studentsTable, usersTable } from "@workspace/db";
import { eq, isNull, or } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";
import { broadcast } from "../lib/eventBus.js";
import { logEvent } from "../lib/systemLog.js";

const router = Router();

function formatStudent(s: any, registeredByName?: string) {
  return {
    id: s.id,
    studentId: s.studentId,
    fullName: s.fullName,
    phone: s.phone,
    schoolName: s.schoolName,
    qrCode: s.qrCode,
    balance: parseFloat(s.balance),
    dailyLimit: parseFloat(s.dailyLimit),
    status: s.status,
    cardPrinted: s.cardPrinted,
    registeredByName: registeredByName || "Unknown",
    createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
  };
}

// GET /api/printer/students - all unprinted students (printer queue)
router.get("/students", requireAuth(["admin", "printer"]), async (_req: AuthRequest, res) => {
  const students = await db
    .select()
    .from(studentsTable)
    .where(eq(studentsTable.cardPrinted, false))
    .orderBy(studentsTable.createdAt);

  const registeredByIds = [...new Set(students.filter(s => s.registeredBy).map(s => s.registeredBy!))];
  const usersMap: Record<number, string> = {};
  for (const uid of registeredByIds) {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, uid));
    if (u) usersMap[uid] = u.fullName;
  }

  res.json(students.map(s => formatStudent(s, s.registeredBy ? usersMap[s.registeredBy] : "Unknown")));
});

// GET /api/printer/students/all - all students including printed (for admin review)
router.get("/students/all", requireAuth(["admin", "printer"]), async (_req: AuthRequest, res) => {
  const students = await db
    .select()
    .from(studentsTable)
    .orderBy(studentsTable.createdAt);

  const registeredByIds = [...new Set(students.filter(s => s.registeredBy).map(s => s.registeredBy!))];
  const usersMap: Record<number, string> = {};
  for (const uid of registeredByIds) {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, uid));
    if (u) usersMap[uid] = u.fullName;
  }

  res.json(students.map(s => formatStudent(s, s.registeredBy ? usersMap[s.registeredBy] : "Unknown")));
});

// PATCH /api/printer/students/:id/mark-printed - mark card as printed
router.patch("/students/:id/mark-printed", requireAuth(["admin", "printer"]), async (req: AuthRequest, res) => {
  const studentId = parseInt(req.params.id);
  const [student] = await db
    .update(studentsTable)
    .set({ cardPrinted: true })
    .where(eq(studentsTable.id, studentId))
    .returning();

  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }

  await logEvent({
    action: "CARD_PRINTED",
    performedBy: req.userId,
    performedByName: undefined,
    target: `student:${studentId}`,
    details: { studentName: student.fullName, studentId: student.studentId },
    ipAddress: req.ip,
  });

  broadcast({ type: "STUDENT", studentId });
  res.json({ success: true, studentId: student.studentId, fullName: student.fullName });
});

// PATCH /api/printer/students/:id/unmark-printed - reset card printed (admin only)
router.patch("/students/:id/unmark-printed", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const studentId = parseInt(req.params.id);
  const [student] = await db
    .update(studentsTable)
    .set({ cardPrinted: false })
    .where(eq(studentsTable.id, studentId))
    .returning();

  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }

  broadcast({ type: "STUDENT", studentId });
  res.json({ success: true });
});

export default router;
