import { db, studentsTable } from "@workspace/db";
import { ne, isNull, or } from "drizzle-orm";
import { logger } from "./logger.js";
import { logEvent } from "./systemLog.js";
import { runDataRetention } from "./dataRetention.js";

/**
 * Returns the current "reset day" key as a YYYY-MM-DD string.
 *
 * Uganda uses East Africa Time (EAT = UTC+3).
 * The daily limit resets at 06:00 EAT = 03:00 UTC.
 *
 * We get the right key by subtracting 3 hours from UTC:
 *   - Before 03:00 UTC (= before 06:00 EAT) → key is yesterday's UTC date
 *   - After  03:00 UTC (= after  06:00 EAT) → key is today's UTC date
 */
export function getDailyResetKey(): string {
  const now = new Date();
  const anchor = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  return anchor.toISOString().split("T")[0];
}

/** Milliseconds until the next 03:00 UTC (= 06:00 EAT). */
function msUntilNextReset(): number {
  const now = new Date();
  const next = new Date(now);
  next.setUTCHours(3, 0, 0, 0);
  if (next.getTime() <= now.getTime()) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.getTime() - now.getTime();
}

async function runDailyReset(reason: "scheduled" | "catchup" = "scheduled") {
  const key = getDailyResetKey();
  logger.info({ resetKey: key, reason }, "Running daily student spending-limit reset (06:00 EAT)");

  await db
    .update(studentsTable)
    .set({ dailySpent: "0", dailySpentDate: key });

  logger.info({ reason }, "Daily spending-limit reset complete — all students reset to 0");

  await logEvent({
    action: "DAILY_LIMIT_RESET",
    performedBy: null,
    performedByName: "System Scheduler",
    target: "all_students",
    details: { resetKey: key, reason },
    ipAddress: "system",
  });

  if (reason === "scheduled") {
    try {
      await runDataRetention();
    } catch (err) {
      logger.error({ err }, "Data retention cleanup failed");
    }
  }
}

/**
 * Checks on startup whether any students have a stale dailySpentDate
 * (i.e. the server was down when the scheduled 06:00 EAT reset should have fired)
 * and immediately resets them if needed.
 */
async function catchUpIfNeeded(): Promise<void> {
  const key = getDailyResetKey();

  const stale = await db
    .select({ id: studentsTable.id })
    .from(studentsTable)
    .where(
      or(
        isNull(studentsTable.dailySpentDate),
        ne(studentsTable.dailySpentDate, key)
      )
    )
    .limit(1);

  if (stale.length > 0) {
    logger.warn(
      { currentKey: key },
      "Stale dailySpentDate detected on startup — running catch-up reset now"
    );
    await runDailyReset("catchup");
  } else {
    logger.info({ currentKey: key }, "Daily spending-limit already current — no catch-up needed");
  }
}

/**
 * Schedules the next daily reset at 06:00 EAT (03:00 UTC) and re-schedules
 * itself recursively so it runs every day without drift.
 *
 * Also runs a catch-up reset on startup if a previous reset was missed
 * (e.g. the server was restarted after 06:00 EAT without having been running at reset time).
 */
export async function scheduleDailyReset() {
  // ── Catch-up: fix any missed resets before scheduling the next one ──────────
  try {
    await catchUpIfNeeded();
  } catch (err) {
    logger.error({ err }, "Catch-up reset check failed");
  }

  // ── Schedule the next nightly reset ─────────────────────────────────────────
  const delay = msUntilNextReset();
  const minutesUntil = Math.round(delay / 1000 / 60);
  const hoursUntil = (minutesUntil / 60).toFixed(1);

  logger.info(
    { nextResetIn: `${hoursUntil}h (${minutesUntil} min)` },
    "Daily spending-limit reset scheduled for 06:00 EAT"
  );

  setTimeout(async () => {
    try {
      await runDailyReset("scheduled");
    } catch (err) {
      logger.error({ err }, "Daily reset failed");
    }
    scheduleDailyReset();
  }, delay);
}
