import pino from "pino";
import type { LogLevel } from "../domain/types.js";
import type { LogRepository } from "../db/repositories/log-repository.js";
import { nowIso } from "../utils/time.js";
import { eventBus, type EventBus } from "../realtime/event-bus.js";

const redactedKeys = new Set([
  "token",
  "api_key",
  "authorization",
  "cookie",
  "password",
  "secret",
  "private_key"
]);

export function sanitizeMetadata(value: unknown): unknown {
  if (typeof value === "string") {
    return value.length > 32_000 ? `${value.slice(0, 32_000)}...[truncated]` : value;
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeMetadata);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        redactedKeys.has(key.toLowerCase()) ? "[redacted]" : sanitizeMetadata(entry)
      ])
    );
  }

  return value;
}

export class LogService {
  private readonly logger: pino.Logger;

  constructor(
    private readonly logs: LogRepository,
    private readonly bus: EventBus = eventBus,
    level = process.env.DEV_MANAGER_LOG_LEVEL ?? "info"
  ) {
    this.logger = pino({ level });
  }

  async write(input: {
    level: LogLevel;
    source: string;
    message: string;
    taskId?: string | null;
    agentId?: string | null;
    requestId?: string | null;
    metadata?: unknown;
  }) {
    const metadata = sanitizeMetadata(input.metadata ?? null);
    this.logger[input.level](
      {
        source: input.source,
        task_id: input.taskId,
        agent_id: input.agentId,
        request_id: input.requestId,
        metadata
      },
      input.message
    );

    const log = await this.logs.insert({
      level: input.level,
      source: input.source,
      taskId: input.taskId,
      agentId: input.agentId,
      requestId: input.requestId,
      message: input.message,
      metadata,
      now: nowIso()
    });

    this.bus.publish("log.created", log);
    return log;
  }

  list(filters: Parameters<LogRepository["list"]>[0]) {
    return this.logs.list(filters);
  }
}
