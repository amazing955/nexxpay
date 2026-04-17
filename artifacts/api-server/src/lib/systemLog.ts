import { db, systemLogsTable } from "@workspace/db";
import { logToMySQL } from "./mysqlLog.js";

export async function logEvent(params: {
  action: string;
  performedBy?: number;
  performedByName?: string;
  target?: string;
  details?: Record<string, any>;
  ipAddress?: string;
}) {
  const detailsStr = params.details ? JSON.stringify(params.details) : undefined;

  // Primary: write to local PostgreSQL (never block on failure)
  try {
    await db.insert(systemLogsTable).values({
      action: params.action,
      performedBy: params.performedBy,
      performedByName: params.performedByName,
      target: params.target,
      details: detailsStr,
      ipAddress: params.ipAddress,
    });
  } catch (_e) {
    // never block the main request on log failure
  }

  // Secondary: mirror to external MySQL (fire-and-forget)
  logToMySQL({
    action: params.action,
    performedBy: params.performedBy,
    performedByName: params.performedByName,
    target: params.target,
    details: detailsStr,
    ipAddress: params.ipAddress,
  }).catch(() => {});
}
