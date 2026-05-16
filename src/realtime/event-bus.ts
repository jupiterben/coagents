import { EventEmitter } from "node:events";
import { createId } from "../utils/id.js";
import { nowIso } from "../utils/time.js";

export type RealtimeEvent = {
  eventId: string;
  eventType: string;
  createdAt: string;
  payload: unknown;
};

export class EventBus {
  private readonly emitter = new EventEmitter();

  publish(eventType: string, payload: unknown): RealtimeEvent {
    const event = {
      eventId: createId("evt"),
      eventType,
      createdAt: nowIso(),
      payload
    };

    this.emitter.emit("event", event);
    return event;
  }

  subscribe(listener: (event: RealtimeEvent) => void): () => void {
    this.emitter.on("event", listener);
    return () => this.emitter.off("event", listener);
  }
}

export const eventBus = new EventBus();
