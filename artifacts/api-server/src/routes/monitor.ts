import { Router } from "express";
import os from "os";
import cluster from "cluster";
import { requireAuth, type AuthRequest } from "../middlewares/requireAuth.js";
import { getRequestMetrics } from "../lib/metrics.js";
import { runDataRetention } from "../lib/dataRetention.js";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

const router = Router();

async function sampleCpuPercent(): Promise<number> {
  return new Promise((resolve) => {
    const startUsage = process.cpuUsage();
    const startTime = process.hrtime.bigint();
    setTimeout(() => {
      const diff = process.cpuUsage(startUsage);
      const elapsedNs = Number(process.hrtime.bigint() - startTime);
      const elapsedUs = elapsedNs / 1000;
      const cpuUs = diff.user + diff.system;
      const cores = os.cpus().length;
      const percent = Math.min(100, Math.round((cpuUs / (elapsedUs * cores)) * 100 * 10) / 10);
      resolve(percent);
    }, 250);
  });
}

// GET /api/admin/monitor — Full system metrics snapshot
router.get("/monitor", requireAuth(["admin"]), async (req: AuthRequest, res) => {
  try {
    const [cpuPercent, dbResult] = await Promise.all([
      sampleCpuPercent(),
      // DB ping + active connections + table sizes + row counts
      db.execute(sql`
        SELECT
          (SELECT count(*)::int FROM pg_stat_activity WHERE datname = current_database() AND state IS NOT NULL) AS active_connections,
          (SELECT round(avg(extract(epoch from (now() - query_start)) * 1000))::int FROM pg_stat_activity WHERE state = 'active' AND datname = current_database() AND query NOT ILIKE '%pg_stat_activity%') AS avg_query_ms,
          (SELECT count(*)::bigint FROM transactions) AS total_transactions,
          (SELECT count(*)::bigint FROM transactions WHERE created_at >= CURRENT_DATE) AS today_transactions,
          (SELECT coalesce(sum(balance), 0)::bigint FROM students) AS total_student_balance,
          (SELECT pg_size_pretty(pg_database_size(current_database()))) AS db_size,
          (SELECT pg_database_size(current_database())::bigint) AS db_size_bytes,
          (SELECT count(*)::bigint FROM system_logs) AS system_log_count,
          (SELECT count(*)::bigint FROM system_logs WHERE created_at < now() - interval '90 days') AS system_logs_purgeable,
          (SELECT count(*)::bigint FROM parent_topups WHERE status != 'pending') AS topups_purgeable,
          (SELECT count(*)::bigint FROM withdrawal_requests WHERE status != 'pending') AS withdrawals_purgeable
      `),
    ]);

    const dbRow = (dbResult as any).rows?.[0] ?? {};

    const memUsage = process.memoryUsage();
    const sysTotalMem = os.totalmem();
    const sysFreeMem = os.freemem();
    const sysUsedMem = sysTotalMem - sysFreeMem;
    const memPercent = Math.round((sysUsedMem / sysTotalMem) * 100 * 10) / 10;

    const loadAvg = os.loadavg();
    const cores = os.cpus().length;

    const reqMetrics = getRequestMetrics();

    // Threshold-based warnings
    const warnings: { level: "warning" | "critical"; metric: string; message: string }[] = [];

    if (cpuPercent >= 90) {
      warnings.push({ level: "critical", metric: "CPU", message: `CPU usage critical at ${cpuPercent}%` });
    } else if (cpuPercent >= 70) {
      warnings.push({ level: "warning", metric: "CPU", message: `CPU usage elevated at ${cpuPercent}%` });
    }

    if (memPercent >= 90) {
      warnings.push({ level: "critical", metric: "Memory", message: `System memory critical at ${memPercent}%` });
    } else if (memPercent >= 80) {
      warnings.push({ level: "warning", metric: "Memory", message: `System memory elevated at ${memPercent}%` });
    }

    const load1 = loadAvg[0];
    if (load1 > cores * 2) {
      warnings.push({ level: "critical", metric: "Load", message: `System load critical: ${load1.toFixed(2)} (${cores} cores)` });
    } else if (load1 > cores) {
      warnings.push({ level: "warning", metric: "Load", message: `System load elevated: ${load1.toFixed(2)} (${cores} cores)` });
    }

    if (reqMetrics.errorRate >= 10) {
      warnings.push({ level: "critical", metric: "Errors", message: `Error rate critical: ${reqMetrics.errorRate}% of requests failing` });
    } else if (reqMetrics.errorRate >= 5) {
      warnings.push({ level: "warning", metric: "Errors", message: `Error rate elevated: ${reqMetrics.errorRate}% of requests failing` });
    }

    const avgQueryMs = parseInt(dbRow.avg_query_ms ?? "0") || 0;
    if (avgQueryMs > 5000) {
      warnings.push({ level: "critical", metric: "Database", message: `Slow DB queries detected: avg ${avgQueryMs}ms` });
    } else if (avgQueryMs > 1000) {
      warnings.push({ level: "warning", metric: "Database", message: `DB queries slower than normal: avg ${avgQueryMs}ms` });
    }

    res.json({
      timestamp: new Date().toISOString(),
      status: warnings.some((w) => w.level === "critical") ? "critical" : warnings.length > 0 ? "warning" : "healthy",
      warnings,
      cpu: {
        percent: cpuPercent,
        cores,
        model: os.cpus()[0]?.model ?? "Unknown",
      },
      memory: {
        process: {
          heapUsed: memUsage.heapUsed,
          heapTotal: memUsage.heapTotal,
          rss: memUsage.rss,
          external: memUsage.external,
        },
        system: {
          total: sysTotalMem,
          free: sysFreeMem,
          used: sysUsedMem,
          percent: memPercent,
        },
      },
      load: {
        avg1m: Math.round(loadAvg[0] * 100) / 100,
        avg5m: Math.round(loadAvg[1] * 100) / 100,
        avg15m: Math.round(loadAvg[2] * 100) / 100,
        cores,
      },
      uptime: {
        server: Math.round(process.uptime()),
        system: Math.round(os.uptime()),
        node: process.version,
        pid: process.pid,
        platform: `${os.platform()} ${os.arch()}`,
        workerId: cluster.isWorker ? cluster.worker?.id ?? null : null,
        clusterMode: process.env["NODE_ENV"] === "production",
        totalWorkers: process.env["NODE_ENV"] === "production" ? os.cpus().length : 1,
      },
      requests: reqMetrics,
      database: {
        activeConnections: parseInt(dbRow.active_connections ?? "0"),
        avgQueryMs,
        dbSize: dbRow.db_size ?? "N/A",
        dbSizeBytes: parseInt(dbRow.db_size_bytes ?? "0"),
        totalTransactions: parseInt(dbRow.total_transactions ?? "0"),
        todayTransactions: parseInt(dbRow.today_transactions ?? "0"),
        totalStudentBalance: parseInt(dbRow.total_student_balance ?? "0"),
        retention: {
          systemLogCount: parseInt(dbRow.system_log_count ?? "0"),
          systemLogsPurgeable: parseInt(dbRow.system_logs_purgeable ?? "0"),
          topupsPurgeable: parseInt(dbRow.topups_purgeable ?? "0"),
          withdrawalsPurgeable: parseInt(dbRow.withdrawals_purgeable ?? "0"),
        },
      },
    });
  } catch (err) {
    res.status(500).json({ error: "Internal Server Error", message: "Failed to collect metrics" });
  }
});

// POST /api/admin/cleanup — Manually trigger data retention now (admin only)
router.post("/cleanup", requireAuth(["admin"]), async (_req: AuthRequest, res) => {
  try {
    await runDataRetention();
    res.json({ success: true, message: "Data retention cleanup completed successfully." });
  } catch (err: any) {
    res.status(500).json({ error: "Internal Server Error", message: err?.message ?? "Cleanup failed" });
  }
});

export default router;
