import { Router, type Request, type Response } from "express";
import { validateSession } from "../lib/auth.js";
import eventBus, { type NexPayEvent } from "../lib/eventBus.js";
import { incSSEConnections, decSSEConnections } from "../lib/metrics.js";

const router = Router();

/**
 * GET /api/events?token=<jwt>
 *
 * Server-Sent Events stream. EventSource cannot send custom headers so the
 * auth token is accepted as a query parameter instead.
 */
router.get("/", (req: Request, res: Response) => {
  const token = (req.query["token"] as string | undefined)?.trim();

  if (!token) {
    res.status(401).json({ error: "Unauthorized", message: "No token provided" });
    return;
  }

  const session = validateSession(token);
  if (!session) {
    res.status(401).json({ error: "Unauthorized", message: "Invalid or expired token" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  // Send an initial heartbeat so the client knows the stream is live.
  res.write(": connected\n\n");

  incSSEConnections();

  // Keep-alive ping every 25 seconds to prevent proxy timeouts.
  const ping = setInterval(() => {
    res.write(": ping\n\n");
  }, 25_000);

  const listener = (event: NexPayEvent) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  eventBus.on("nexpay", listener);

  req.on("close", () => {
    clearInterval(ping);
    eventBus.off("nexpay", listener);
    decSSEConnections();
  });
});

export default router;
