import { EventEmitter } from "events";
import cluster from "cluster";

export type NexPayEvent =
  | { type: "TRANSACTION"; studentId?: number }
  | { type: "WITHDRAWAL_REQUEST" }
  | { type: "TOPUP_REQUEST"; studentName: string; transactionRef: string }
  | { type: "STUDENT" }
  | { type: "USER" }
  | { type: "DASHBOARD" };

class EventBus extends EventEmitter {}

const eventBus = new EventBus();
eventBus.setMaxListeners(500);

/**
 * Broadcast an event to all SSE clients across all cluster workers.
 *
 * In cluster mode (worker process):
 *   - Sends the event to the primary via IPC.
 *   - The primary relays it back to EVERY worker (including the sender).
 *   - Each worker receives it and calls replayFromPrimary() to emit locally.
 *
 * In single-process mode (dev):
 *   - Emits directly on the local eventBus.
 */
export function broadcast(event: NexPayEvent) {
  if (cluster.isWorker) {
    process.send?.({ __nexpay: true, event });
  } else {
    eventBus.emit("nexpay", event);
  }
}

/**
 * Called by each worker when it receives a relayed event from the primary.
 * Emits the event locally so SSE clients on this worker receive it.
 */
export function replayFromPrimary(event: NexPayEvent) {
  eventBus.emit("nexpay", event);
}

export default eventBus;
