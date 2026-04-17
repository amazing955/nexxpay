import { pgTable, serial, text, timestamp, numeric, integer, pgEnum, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const studentStatusEnum = pgEnum("student_status", ["active", "blocked"]);

export const studentsTable = pgTable("students", {
  id: serial("id").primaryKey(),
  studentId: text("student_id").notNull().unique(),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  schoolName: text("school_name").notNull(),
  qrCode: text("qr_code").notNull().unique(),
  balance: numeric("balance", { precision: 12, scale: 2 }).notNull().default("0"),
  dailyLimit: numeric("daily_limit", { precision: 12, scale: 2 }).notNull().default("500"),
  dailySpent: numeric("daily_spent", { precision: 12, scale: 2 }).notNull().default("0"),
  dailySpentDate: text("daily_spent_date"),
  status: studentStatusEnum("status").notNull().default("active"),
  pin: text("pin"),
  registeredBy: integer("registered_by").references(() => usersTable.id),
  cardPrinted: boolean("card_printed").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertStudentSchema = createInsertSchema(studentsTable).omit({ id: true, createdAt: true });
export type InsertStudent = z.infer<typeof insertStudentSchema>;
export type Student = typeof studentsTable.$inferSelect;
