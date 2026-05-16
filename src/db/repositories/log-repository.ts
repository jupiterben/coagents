import { and, desc, eq } from "drizzle-orm";
import type { AppDatabase } from "../connection.js";
import { appLogs } from "../schema.js";
import type { LogLevel } from "../../domain/types.js";
import { stringifyJson } from "../../utils/json.js";
import { mapLog } from "./mappers.js";

export class LogRepository {
  constructor(private readonly db: AppDatabase) {}

  async insert(input: {
    level: LogLevel;
    source: string;
    taskId?: string | null;
    agentId?: string | null;
    requestId?: string | null;
    message: string;
    metadata?: unknown;
    now: string;
  }) {
    const [row] = await this.db
      .insert(appLogs)
      .values({
        level: input.level,
        source: input.source,
        taskId: input.taskId ?? null,
        agentId: input.agentId ?? null,
        requestId: input.requestId ?? null,
        message: input.message,
        metadata: stringifyJson(input.metadata ?? null),
        createdAt: input.now
      })
      .returning();

    return mapLog(row);
  }

  async list(filters: {
    level?: LogLevel;
    taskId?: string;
    agentId?: string;
    source?: string;
    limit?: number;
    offset?: number;
  }) {
    const conditions = [
      filters.level ? eq(appLogs.level, filters.level) : undefined,
      filters.taskId ? eq(appLogs.taskId, filters.taskId) : undefined,
      filters.agentId ? eq(appLogs.agentId, filters.agentId) : undefined,
      filters.source ? eq(appLogs.source, filters.source) : undefined
    ].filter(Boolean);

    return (
      await this.db
        .select()
        .from(appLogs)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(appLogs.createdAt))
        .limit(filters.limit ?? 100)
        .offset(filters.offset ?? 0)
    ).map(mapLog);
  }
}
