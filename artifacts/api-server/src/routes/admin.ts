import { Router } from "express";
import { db, systemLogsTable } from "@workspace/db";
import { eq, desc, and, SQL } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";

const router = Router();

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
