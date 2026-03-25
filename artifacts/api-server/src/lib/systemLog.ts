import { db, systemLogsTable } from "@workspace/db";

export async function logEvent(params: {
  action: string;
  performedBy?: number;
  performedByName?: string;
  target?: string;
  details?: Record<string, any>;
  ipAddress?: string;
}) {
  try {
    await db.insert(systemLogsTable).values({
      action: params.action,
      performedBy: params.performedBy,
      performedByName: params.performedByName,
      target: params.target,
      details: params.details ? JSON.stringify(params.details) : undefined,
      ipAddress: params.ipAddress,
    });
  } catch (_e) {
    // never block the main request on log failure
  }
}
