import { EventEmitter } from "events";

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

export function broadcast(event: NexPayEvent) {
  eventBus.emit("nexpay", event);
}

export default eventBus;
