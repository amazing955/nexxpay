import { Router } from "express";
import { db, studentsTable, usersTable } from "@workspace/db";
import { eq, and, SQL } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";
import { randomBytes } from "crypto";
import { broadcast } from "../lib/eventBus.js";
import { hashPassword } from "../lib/auth.js";
import { syncStudent } from "../lib/mysqlLog.js";

const router = Router();

function generateQrCode(): string {
  return "QR-" + randomBytes(8).toString("hex").toUpperCase();
}

function formatStudent(student: any) {
  return {
    id: student.id,
    studentId: student.studentId,
    fullName: student.fullName,
    phone: student.phone,
    schoolName: student.schoolName,
    qrCode: student.qrCode,
    balance: parseFloat(student.balance || "0"),
    dailyLimit: parseFloat(student.dailyLimit || "500"),
    dailySpent: parseFloat(student.dailySpent || "0"),
    status: student.status,
    createdAt: student.createdAt instanceof Date ? student.createdAt.toISOString() : student.createdAt,
    registeredBy: student.registeredBy,
  };
}

router.get("/", requireAuth(["admin", "agent", "school"]), async (req: AuthRequest, res) => {
  const { search, status, schoolName } = req.query as Record<string, string>;
  const conditions: SQL[] = [];
  if (status) conditions.push(eq(studentsTable.status, status as any));
  if (req.userRole === "school") {
    const [schoolUser] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
    if (!schoolUser?.fullName) {
      res.json([]);
      return;
    }
    conditions.push(eq(studentsTable.schoolName, schoolUser.fullName));
  } else if (schoolName) {
    conditions.push(eq(studentsTable.schoolName, schoolName));
  }
  let students = await db.select().from(studentsTable).where(conditions.length ? and(...conditions) : undefined);
  if (search) {
    students = students.filter(s =>
      s.fullName.toLowerCase().includes(search.toLowerCase()) ||
      s.studentId.toLowerCase().includes(search.toLowerCase()) ||
      s.phone.includes(search) ||
      s.schoolName.toLowerCase().includes(search.toLowerCase())
    );
  }
  res.json(students.map(formatStudent));
});

router.post("/", requireAuth(["admin", "agent"]), async (req: AuthRequest, res) => {
  const { fullName, studentId, phone, schoolName, dailyLimit, pin } = req.body;
  if (!fullName || !studentId || !phone || !schoolName) {
    res.status(400).json({ error: "Bad Request", message: "Missing required fields" });
    return;
  }
  if (!pin || String(pin).length < 4) {
    res.status(400).json({ error: "Bad Request", message: "A 4-digit PIN is required for the student" });
    return;
  }
  const existing = await db.select().from(studentsTable).where(eq(studentsTable.studentId, studentId));
  if (existing.length > 0) {
    res.status(400).json({ error: "Bad Request", message: "Student ID already exists" });
    return;
  }
  const qrCode = generateQrCode();
  const today = new Date().toISOString().split("T")[0];
  const hashedPin = await hashPassword(String(pin));
  const [student] = await db.insert(studentsTable).values({
    fullName,
    studentId,
    phone,
    schoolName,
    qrCode,
    balance: "0",
    dailyLimit: dailyLimit?.toString() || "50000",
    dailySpent: "0",
    dailySpentDate: today,
    status: "active",
    pin: hashedPin,
    registeredBy: req.userId!,
  }).returning();
  syncStudent(student);
  broadcast({ type: "STUDENT" });
  res.status(201).json(formatStudent(student));
});

router.get("/qr/:qrCode", requireAuth(["admin", "agent", "seller", "school"]), async (req: AuthRequest, res) => {
  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.qrCode, req.params.qrCode));
  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }
  if (req.userRole === "school") {
    const [schoolUser] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
    if (schoolUser?.fullName && student.schoolName !== schoolUser.fullName) {
      res.status(403).json({ error: "Forbidden", message: "You can only view your own school students" });
      return;
    }
  }
  res.json(formatStudent(student));
});

router.get("/:id", requireAuth(["admin", "agent", "school"]), async (req: AuthRequest, res) => {
  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, parseInt(req.params.id)));
  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }
  if (req.userRole === "school") {
    const [schoolUser] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
    if (schoolUser?.fullName && student.schoolName !== schoolUser.fullName) {
      res.status(403).json({ error: "Forbidden", message: "You can only view your own school students" });
      return;
    }
  }
  res.json(formatStudent(student));
});

router.put("/:id", requireAuth(["admin", "agent"]), async (req: AuthRequest, res) => {
  const { fullName, phone, schoolName, dailyLimit, pin } = req.body;
  const updates: any = {};
  if (fullName) updates.fullName = fullName;
  if (phone) updates.phone = phone;
  if (schoolName) updates.schoolName = schoolName;
  if (dailyLimit !== undefined) updates.dailyLimit = dailyLimit.toString();
  if (pin) updates.pin = await hashPassword(String(pin));
  const [student] = await db.update(studentsTable).set(updates).where(eq(studentsTable.id, parseInt(req.params.id))).returning();
  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }
  syncStudent(student);
  broadcast({ type: "STUDENT" });
  res.json(formatStudent(student));
});

router.patch("/:id/status", requireAuth(["admin", "agent", "school"]), async (req: AuthRequest, res) => {
  const { status } = req.body;
  if (!status || !["active", "blocked"].includes(status)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid status" });
    return;
  }
  const studentId = parseInt(req.params.id);
  if (req.userRole === "school") {
    const [schoolUser] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
    const [existing] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!existing) {
      res.status(404).json({ error: "Not Found", message: "Student not found" });
      return;
    }
    if (!schoolUser?.fullName || existing.schoolName !== schoolUser.fullName) {
      res.status(403).json({ error: "Forbidden", message: "You can only manage students at your school" });
      return;
    }
  }
  const [student] = await db.update(studentsTable).set({ status }).where(eq(studentsTable.id, studentId)).returning();
  if (!student) {
    res.status(404).json({ error: "Not Found", message: "Student not found" });
    return;
  }
  syncStudent(student);
  broadcast({ type: "STUDENT" });
  res.json(formatStudent(student));
});

export default router;
