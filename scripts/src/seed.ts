import { db, usersTable, studentsTable, transactionsTable } from "@workspace/db";
import { createHash } from "crypto";

function hashPassword(password: string): string {
  const salt = "nexpay_salt_v1";
  return createHash("sha256").update(password + salt).digest("hex");
}

async function seed() {
  console.log("Seeding NexPay database...");

  await db.delete(transactionsTable);
  await db.delete(studentsTable);
  await db.delete(usersTable);

  const [admin] = await db.insert(usersTable).values({
    username: "admin",
    passwordHash: hashPassword("admin123"),
    fullName: "System Administrator",
    role: "admin",
    status: "active",
    pin: "1234",
  }).returning();

  const [agent1] = await db.insert(usersTable).values({
    username: "agent1",
    passwordHash: hashPassword("agent123"),
    fullName: "Maria Santos",
    role: "agent",
    status: "active",
    pin: "5678",
  }).returning();

  const [agent2] = await db.insert(usersTable).values({
    username: "agent2",
    passwordHash: hashPassword("agent123"),
    fullName: "Juan Dela Cruz",
    role: "agent",
    status: "active",
    pin: "9012",
  }).returning();

  const [seller1] = await db.insert(usersTable).values({
    username: "seller1",
    passwordHash: hashPassword("seller123"),
    fullName: "Canteen A",
    role: "seller",
    status: "active",
    pin: null,
  }).returning();

  const [seller2] = await db.insert(usersTable).values({
    username: "seller2",
    passwordHash: hashPassword("seller123"),
    fullName: "School Store",
    role: "seller",
    status: "active",
    pin: null,
  }).returning();

  console.log("Users seeded.");

  const today = new Date().toISOString().split("T")[0];
  const students = [
    { studentId: "STU-2024-001", fullName: "Ana Garcia", phone: "09171234567", qrCode: "QR-ABCD1234EF", balance: "850.00", dailyLimit: "500.00", dailySpent: "120.00" },
    { studentId: "STU-2024-002", fullName: "Marco Reyes", phone: "09281234567", qrCode: "QR-BCDE2345FG", balance: "1200.00", dailyLimit: "500.00", dailySpent: "0.00" },
    { studentId: "STU-2024-003", fullName: "Sofia Lim", phone: "09391234567", qrCode: "QR-CDEF3456GH", balance: "450.00", dailyLimit: "300.00", dailySpent: "75.50" },
    { studentId: "STU-2024-004", fullName: "Carlos Mendoza", phone: "09451234567", qrCode: "QR-DEFG4567HI", balance: "2000.00", dailyLimit: "1000.00", dailySpent: "0.00" },
    { studentId: "STU-2024-005", fullName: "Isabella Cruz", phone: "09561234567", qrCode: "QR-EFGH5678IJ", balance: "320.50", dailyLimit: "500.00", dailySpent: "200.00" },
    { studentId: "STU-2024-006", fullName: "Miguel Torres", phone: "09671234567", qrCode: "QR-FGHI6789JK", balance: "750.00", dailyLimit: "500.00", dailySpent: "0.00" },
    { studentId: "STU-2024-007", fullName: "Camille Aquino", phone: "09781234567", qrCode: "QR-GHIJ7890KL", balance: "100.00", dailyLimit: "500.00", dailySpent: "0.00" },
    { studentId: "STU-2024-008", fullName: "Diego Santos", phone: "09891234567", qrCode: "QR-HIJK8901LM", balance: "0.00", dailyLimit: "500.00", dailySpent: "0.00", status: "suspended" },
  ];

  const insertedStudents = [];
  for (const s of students) {
    const [student] = await db.insert(studentsTable).values({
      ...s,
      dailySpentDate: today,
      status: (s as any).status || "active",
      registeredBy: agent1.id,
    }).returning();
    insertedStudents.push(student);
  }
  console.log("Students seeded.");

  const txData = [
    { studentIndex: 0, type: "deposit" as const, amount: "500.00", by: agent1.id, note: "Initial deposit", daysAgo: 5 },
    { studentIndex: 0, type: "payment" as const, amount: "45.00", by: seller1.id, note: "Lunch", daysAgo: 5 },
    { studentIndex: 1, type: "deposit" as const, amount: "1000.00", by: agent1.id, note: "Weekly allowance", daysAgo: 4 },
    { studentIndex: 1, type: "payment" as const, amount: "30.00", by: seller2.id, note: "Snack", daysAgo: 4 },
    { studentIndex: 2, type: "deposit" as const, amount: "500.00", by: agent2.id, note: "Top up", daysAgo: 3 },
    { studentIndex: 2, type: "payment" as const, amount: "75.50", by: seller1.id, note: "Lunch + juice", daysAgo: 3 },
    { studentIndex: 3, type: "deposit" as const, amount: "2000.00", by: agent2.id, note: "Monthly load", daysAgo: 2 },
    { studentIndex: 4, type: "deposit" as const, amount: "500.00", by: agent1.id, note: "Top up", daysAgo: 2 },
    { studentIndex: 4, type: "payment" as const, amount: "200.00", by: seller2.id, note: "Books purchase", daysAgo: 2 },
    { studentIndex: 5, type: "deposit" as const, amount: "750.00", by: agent1.id, note: "Allowance", daysAgo: 1 },
    { studentIndex: 0, type: "payment" as const, amount: "120.00", by: seller1.id, note: "Lunch today", daysAgo: 0 },
    { studentIndex: 1, type: "deposit" as const, amount: "200.00", by: agent2.id, note: "Extra deposit", daysAgo: 0 },
    { studentIndex: 6, type: "deposit" as const, amount: "100.00", by: agent2.id, note: "Small top up", daysAgo: 0 },
    { studentIndex: 4, type: "withdraw" as const, amount: "50.00", by: agent1.id, note: "Cash withdrawal", daysAgo: 1 },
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

  console.log("Transactions seeded.");
  console.log("\n✅ NexPay seed complete!");
  console.log("\n📋 Login Credentials:");
  console.log("  Admin:  admin / admin123");
  console.log("  Agent:  agent1 / agent123  (PIN: 5678)");
  console.log("  Agent:  agent2 / agent123  (PIN: 9012)");
  console.log("  Seller: seller1 / seller123");
  console.log("  Seller: seller2 / seller123");
}

seed().catch(console.error).finally(() => process.exit(0));
