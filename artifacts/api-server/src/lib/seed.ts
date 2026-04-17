import { db, usersTable, studentsTable, transactionsTable } from "@workspace/db";
import bcrypt from "bcryptjs";
import { logger } from "./logger.js";

async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function seedIfEmpty() {
  const existing = await db.select().from(usersTable);
  if (existing.length > 0) return;

  logger.info("Empty database detected — seeding initial data...");

  const [admin] = await db.insert(usersTable).values({
    username: "admin",
    passwordHash: await hashPassword("admin123"),
    fullName: "System Administrator",
    role: "admin",
    status: "active",
    pin: await hashPassword("1234"),
  }).returning();

  const [agent1] = await db.insert(usersTable).values({
    username: "agent1",
    passwordHash: await hashPassword("agent123"),
    fullName: "Maria Santos",
    role: "agent",
    status: "active",
    pin: await hashPassword("5678"),
  }).returning();

  const [agent2] = await db.insert(usersTable).values({
    username: "agent2",
    passwordHash: await hashPassword("agent123"),
    fullName: "Juan Dela Cruz",
    role: "agent",
    status: "active",
    pin: await hashPassword("9012"),
  }).returning();

  await db.insert(usersTable).values({
    username: "seller1",
    passwordHash: await hashPassword("seller123"),
    fullName: "Canteen A",
    role: "seller",
    status: "active",
    pin: null,
  });

  await db.insert(usersTable).values({
    username: "seller2",
    passwordHash: await hashPassword("seller123"),
    fullName: "School Store",
    role: "seller",
    status: "active",
    pin: null,
  });

  await db.insert(usersTable).values({
    username: "printer1",
    passwordHash: await hashPassword("printer123"),
    fullName: "Card Printer",
    role: "printer",
    status: "active",
    pin: null,
  });

  const today = new Date().toISOString().split("T")[0];

  const students = [
    { studentId: "STU-2024-001", fullName: "Ana Nakato", schoolName: "Kampala Primary School", phone: "0717123456", qrCode: "QR-ABCD1234EF", balance: "85000", dailyLimit: "50000", dailySpent: "12000" },
    { studentId: "STU-2024-002", fullName: "Brian Ssebunya", schoolName: "Kampala Primary School", phone: "0781234567", qrCode: "QR-BCDE2345FG", balance: "120000", dailyLimit: "50000", dailySpent: "0" },
    { studentId: "STU-2024-003", fullName: "Cynthia Nalubega", schoolName: "Entebbe Junior School", phone: "0751234567", qrCode: "QR-CDEF3456GH", balance: "45000", dailyLimit: "30000", dailySpent: "7500" },
    { studentId: "STU-2024-004", fullName: "David Mugisha", schoolName: "Entebbe Junior School", phone: "0701234567", qrCode: "QR-DEFG4567HI", balance: "200000", dailyLimit: "100000", dailySpent: "0" },
    { studentId: "STU-2024-005", fullName: "Esther Namutebi", schoolName: "Kampala Primary School", phone: "0761234567", qrCode: "QR-EFGH5678IJ", balance: "32000", dailyLimit: "50000", dailySpent: "20000" },
    { studentId: "STU-2024-006", fullName: "Felix Tumwine", schoolName: "Gulu Academy", phone: "0791234567", qrCode: "QR-FGHI6789JK", balance: "75000", dailyLimit: "50000", dailySpent: "0" },
    { studentId: "STU-2024-007", fullName: "Grace Achieng", schoolName: "Gulu Academy", phone: "0711234567", qrCode: "QR-GHIJ7890KL", balance: "10000", dailyLimit: "50000", dailySpent: "0" },
    { studentId: "STU-2024-008", fullName: "Henry Oryem", schoolName: "Entebbe Junior School", phone: "0721234567", qrCode: "QR-HIJK8901LM", balance: "0", dailyLimit: "50000", dailySpent: "0", status: "blocked" as const },
  ];

  const defaultStudentPin = await hashPassword("1111");
  const insertedStudents = [];
  for (const s of students) {
    const [student] = await db.insert(studentsTable).values({
      ...s,
      dailySpentDate: today,
      status: (s as any).status || "active",
      pin: defaultStudentPin,
      registeredBy: agent1.id,
    }).returning();
    insertedStudents.push(student);
  }

  const txData = [
    { studentIndex: 0, type: "deposit" as const, amount: "50000", by: agent1.id, note: "Initial deposit", daysAgo: 5 },
    { studentIndex: 0, type: "payment" as const, amount: "4500", by: agent1.id, note: "Lunch", daysAgo: 5 },
    { studentIndex: 1, type: "deposit" as const, amount: "100000", by: agent1.id, note: "Weekly allowance", daysAgo: 4 },
    { studentIndex: 2, type: "deposit" as const, amount: "50000", by: agent2.id, note: "Top up", daysAgo: 3 },
    { studentIndex: 3, type: "deposit" as const, amount: "200000", by: agent2.id, note: "Monthly load", daysAgo: 2 },
    { studentIndex: 4, type: "deposit" as const, amount: "50000", by: agent1.id, note: "Top up", daysAgo: 2 },
    { studentIndex: 5, type: "deposit" as const, amount: "75000", by: agent1.id, note: "Allowance", daysAgo: 1 },
    { studentIndex: 6, type: "deposit" as const, amount: "10000", by: agent2.id, note: "Small top up", daysAgo: 0 },
  ];

  for (const tx of txData) {
    const student = insertedStudents[tx.studentIndex];
    const createdAt = new Date();
    createdAt.setDate(createdAt.getDate() - tx.daysAgo);
    createdAt.setHours(Math.floor(Math.random() * 8) + 7, Math.floor(Math.random() * 60));
    await db.insert(transactionsTable).values({
      studentId: student.id,
      type: tx.type,
      amount: tx.amount,
      balanceBefore: "0",
      balanceAfter: "0",
      performedBy: tx.by,
      note: tx.note,
      createdAt,
    });
  }

  logger.info("Seed complete. Users: admin/admin123, agent1/agent123, seller1/seller123");
}
