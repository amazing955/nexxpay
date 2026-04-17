import cluster from "cluster";
import { cpus } from "os";
import { logger } from "./lib/logger.js";
import app from "./app.js";
import { seedIfEmpty } from "./lib/seed.js";
import { scheduleDailyReset } from "./lib/dailyReset.js";
import { replayFromPrimary } from "./lib/eventBus.js";

const PROD = process.env["NODE_ENV"] === "production";

// In production we use one worker per CPU core.
// In development we stay single-process for simpler log output.
const NUM_WORKERS = PROD ? cpus().length : 1;

// ─── PRIMARY PROCESS ─────────────────────────────────────────────────────────
if (cluster.isPrimary && NUM_WORKERS > 1) {
  logger.info(
    { pid: process.pid, workers: NUM_WORKERS },
    `[Primary] Spawning ${NUM_WORKERS} workers across all CPU cores`
  );

  function spawnWorker() {
    const worker = cluster.fork();

    // Relay NexPay broadcast events to every OTHER worker so all SSE clients
    // receive real-time updates regardless of which worker handled the request.
    worker.on("message", (msg: unknown) => {
      if (msg && typeof msg === "object" && (msg as any).__nexpay === true) {
        for (const peer of Object.values(cluster.workers ?? {})) {
          if (peer && peer.id !== worker.id) {
            peer.send(msg);
          }
        }
      }
    });

    return worker;
  }

  for (let i = 0; i < NUM_WORKERS; i++) spawnWorker();

  // Automatically replace crashed workers
  cluster.on("exit", (worker, code, signal) => {
    logger.warn(
      { pid: worker.process.pid, code, signal },
      "[Primary] Worker died — spawning a replacement"
    );
    spawnWorker();
  });

// ─── WORKER PROCESS (or single-process dev) ──────────────────────────────────
} else {
  // Receive events relayed by the primary and emit them on the local event bus
  // so SSE clients connected to this worker receive all broadcasts.
  if (cluster.isWorker) {
    process.on("message", (msg: unknown) => {
      if (msg && typeof msg === "object" && (msg as any).__nexpay === true) {
        replayFromPrimary((msg as any).event);
      }
    });
  }

  const rawPort = process.env["PORT"];
  if (!rawPort) throw new Error("PORT environment variable is required.");

  const port = Number(rawPort);
  if (Number.isNaN(port) || port <= 0) {
    throw new Error(`Invalid PORT value: "${rawPort}"`);
  }

  app.listen(port, async (err?: Error) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }

    const workerId = cluster.isWorker ? cluster.worker!.id : 0;
    logger.info({ port, workerId, pid: process.pid }, "Server listening");

    // Only worker #1 (or the dev process) runs one-time startup tasks —
    // seed and the daily-reset timer — so they don't run on every worker.
    if (!cluster.isWorker || cluster.worker!.id === 1) {
      try {
        await seedIfEmpty();
      } catch (seedErr) {
        logger.error({ err: seedErr }, "Seed failed");
      }
      await scheduleDailyReset();
    }
  });
}
