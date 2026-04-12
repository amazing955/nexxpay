import { Router } from "express";
import { db, systemLogsTable, usersTable } from "@workspace/db";
import { eq, desc, and, SQL } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/requireAuth.js";
import { logEvent } from "../lib/systemLog.js";
import { broadcast } from "../lib/eventBus.js";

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

router.post("/fund-agent", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  const { agentId, amount, note } = req.body;
  if (!agentId || !amount || amount <= 0) {
    res.status(400).json({ error: "Bad Request", message: "Invalid funding data" });
    return;
  }

  const [agent] = await db.select().from(usersTable).where(eq(usersTable.id, parseInt(agentId)));
  if (!agent || agent.role !== "agent") {
    res.status(404).json({ error: "Not Found", message: "Agent not found" });
    return;
  }

  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (!admin) {
    res.status(404).json({ error: "Not Found", message: "Admin not found" });
    return;
  }

  const fundAmount = parseFloat(amount.toString());
  const adminBalance = parseFloat(admin.balance || "0");
  const agentBalance = parseFloat(agent.balance || "0");

  if (fundAmount > adminBalance) {
    res.status(400).json({ error: "Bad Request", message: "Insufficient admin balance to fund agent" });
    return;
  }

  const newAgentBalance = agentBalance + fundAmount;
  const newAdminBalance = adminBalance - fundAmount;

  await db.update(usersTable).set({ balance: newAgentBalance.toFixed(2) }).where(eq(usersTable.id, agent.id));
  await db.update(usersTable).set({ balance: newAdminBalance.toFixed(2) }).where(eq(usersTable.id, admin.id));

  await logEvent({
    action: "DEPOSIT",
    performedBy: req.userId,
    performedByName: admin?.fullName,
    target: `agent:${agentId}`,
    details: { amount: fundAmount, agentName: agent.fullName, newAgentBalance, newAdminBalance, note: note || "" },
    ipAddress: req.ip,
  });

  broadcast({ type: "USER" });
  res.json({
    message: `Agent wallet funded with UGX ${fundAmount.toLocaleString()}`,
    agentId: agent.id,
    newBalance: newAgentBalance,
  });
});

export default router;
