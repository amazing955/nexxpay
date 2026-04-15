/**
 * Data Retention Policy — NexPay
 *
 * Runs once daily (immediately after the 06:00 EAT spending-limit reset).
 *
 * Policy summary:
 *  ┌──────────────────────────┬───────────┬────────────────────────────────────┐
 *  │ Table                    │ Retention │ Rule                               │
 *  ├──────────────────────────┼───────────┼────────────────────────────────────┤
 *  │ system_logs              │  90 days  │ All rows older than 90 days        │
 *  │ parent_topups            │ 180 days  │ Only resolved (approved/rejected)  │
 *  │ withdrawal_requests      │ 180 days  │ Only resolved (approved/rejected)  │
 *  │ transactions             │ FOREVER   │ Financial records — never deleted  │
 *  │ students / users         │ FOREVER   │ Core identity records              │
 *  └──────────────────────────┴───────────┴────────────────────────────────────┘
 */

import { db, systemLogsTable, parentTopupsTable, withdrawalRequestsTable } from "@workspace/db";
import { lt, and, ne } from "drizzle-orm";
import { logger } from "./logger.js";
import { logEvent } from "./systemLog.js";

const SYSTEM_LOG_RETENTION_DAYS = 90;
const REQUEST_RETENTION_DAYS = 180;

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

export async function runDataRetention(): Promise<void> {
  logger.info("[DataRetention] Starting daily data retention cleanup...");

  const results: Record<string, number> = {};

  // 1. System logs — delete anything older than 90 days
  try {
    const logCutoff = daysAgo(SYSTEM_LOG_RETENTION_DAYS);
    const deleted = await db
      .delete(systemLogsTable)
      .where(lt(systemLogsTable.createdAt, logCutoff))
      .returning({ id: systemLogsTable.id });
    results.systemLogs = deleted.length;
    logger.info(
      { deleted: deleted.length, cutoff: logCutoff.toISOString() },
      "[DataRetention] System logs purged"
    );
  } catch (err) {
    logger.error({ err }, "[DataRetention] Failed to purge system logs");
    results.systemLogs = -1;
  }

  // 2. Parent top-up requests — keep pending forever, purge resolved after 180 days
  try {
    const topupCutoff = daysAgo(REQUEST_RETENTION_DAYS);
    const deleted = await db
      .delete(parentTopupsTable)
      .where(
        and(
          lt(parentTopupsTable.createdAt, topupCutoff),
          ne(parentTopupsTable.status, "pending")
        )
      )
      .returning({ id: parentTopupsTable.id });
    results.parentTopups = deleted.length;
    logger.info(
      { deleted: deleted.length, cutoff: topupCutoff.toISOString() },
      "[DataRetention] Parent top-up requests purged"
    );
  } catch (err) {
    logger.error({ err }, "[DataRetention] Failed to purge parent top-ups");
    results.parentTopups = -1;
  }

  // 3. Withdrawal requests — keep pending forever, purge resolved after 180 days
  try {
    const wrCutoff = daysAgo(REQUEST_RETENTION_DAYS);
    const deleted = await db
      .delete(withdrawalRequestsTable)
      .where(
        and(
          lt(withdrawalRequestsTable.createdAt, wrCutoff),
          ne(withdrawalRequestsTable.status, "pending")
        )
      )
      .returning({ id: withdrawalRequestsTable.id });
    results.withdrawalRequests = deleted.length;
    logger.info(
      { deleted: deleted.length, cutoff: wrCutoff.toISOString() },
      "[DataRetention] Withdrawal requests purged"
    );
  } catch (err) {
    logger.error({ err }, "[DataRetention] Failed to purge withdrawal requests");
    results.withdrawalRequests = -1;
  }

  const totalCleaned = Object.values(results).filter((v) => v > 0).reduce((a, b) => a + b, 0);

  logger.info(
    { results, totalCleaned },
    "[DataRetention] Daily cleanup complete"
  );

  // Log the cleanup as a system event so it's visible in the audit trail
  // (this log entry itself is subject to the 90-day retention on the next run)
  await logEvent({
    action: "DATA_RETENTION_CLEANUP",
    performedBy: null,
    performedByName: "System Scheduler",
    target: "database",
    details: { ...results, totalCleaned },
    ipAddress: "system",
  });
}
