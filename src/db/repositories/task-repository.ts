import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { AppDatabase } from "../connection.js";
import { agents, artifacts, taskDependencies, taskEvents, tasks } from "../schema.js";
import { stringifyJson } from "../../utils/json.js";
import type { ArtifactKind, TaskStatus } from "../../domain/types.js";
import { mapAgent, mapArtifact, mapDependency, mapEvent, mapTask } from "./mappers.js";

export class TaskRepository {
  constructor(private readonly db: AppDatabase) {}

  async createTask(input: {
    id: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: number;
    type: string;
    acceptanceCriteria?: string | null;
    docPaths?: string[];
    relatedFiles?: string[];
    testCases?: string[];
    testCommands?: string[];
    now: string;
  }) {
    const [row] = await this.db
      .insert(tasks)
      .values({
        id: input.id,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        type: input.type,
        acceptanceCriteria: input.acceptanceCriteria ?? null,
        docPaths: stringifyJson(input.docPaths ?? []),
        relatedFiles: stringifyJson(input.relatedFiles ?? []),
        testCases: stringifyJson(input.testCases ?? []),
        testCommands: stringifyJson(input.testCommands ?? []),
        createdAt: input.now,
        updatedAt: input.now
      })
      .returning();

    return mapTask(row);
  }

  async updateTask(
    taskId: string,
    patch: Partial<{
      title: string;
      description: string;
      status: TaskStatus;
      priority: number;
      type: string;
      owner: string | null;
      lockedBy: string | null;
      lockedUntil: string | null;
      acceptanceCriteria: string | null;
      docPaths: string;
      relatedFiles: string;
      testCases: string;
      testCommands: string;
      updatedAt: string;
    }>
  ) {
    const [row] = await this.db.update(tasks).set(patch).where(eq(tasks.id, taskId)).returning();
    return row ? mapTask(row) : null;
  }

  async getTask(taskId: string) {
    const row = await this.db.query.tasks.findFirst({ where: eq(tasks.id, taskId) });
    return row ? mapTask(row) : null;
  }

  async listTasks(filters: { status?: TaskStatus; limit?: number; offset?: number } = {}) {
    const query = this.db
      .select()
      .from(tasks)
      .where(filters.status ? eq(tasks.status, filters.status) : undefined)
      .orderBy(desc(tasks.priority), asc(tasks.createdAt))
      .limit(filters.limit ?? 100)
      .offset(filters.offset ?? 0);

    return (await query).map(mapTask);
  }

  async listAllTasks() {
    return (await this.db.select().from(tasks).orderBy(desc(tasks.priority), asc(tasks.createdAt))).map(mapTask);
  }

  async addDependency(taskId: string, dependsOnTaskId: string) {
    await this.db
      .insert(taskDependencies)
      .values({ taskId, dependsOnTaskId })
      .onConflictDoNothing();

    return { taskId, dependsOnTaskId };
  }

  async listDependencies(taskId?: string) {
    const rows = await this.db
      .select()
      .from(taskDependencies)
      .where(taskId ? eq(taskDependencies.taskId, taskId) : undefined);
    return rows.map(mapDependency);
  }

  async listDependents(dependsOnTaskId: string) {
    const rows = await this.db
      .select()
      .from(taskDependencies)
      .where(eq(taskDependencies.dependsOnTaskId, dependsOnTaskId));
    return rows.map(mapDependency);
  }

  async insertEvent(input: {
    taskId: string;
    agentId?: string | null;
    eventType: string;
    message?: string | null;
    metadata?: unknown;
    now: string;
  }) {
    const [row] = await this.db
      .insert(taskEvents)
      .values({
        taskId: input.taskId,
        agentId: input.agentId ?? null,
        eventType: input.eventType,
        message: input.message ?? null,
        metadata: stringifyJson(input.metadata ?? null),
        createdAt: input.now
      })
      .returning();

    return mapEvent(row);
  }

  async listEvents(taskId: string, limit = 100) {
    return (
      await this.db
        .select()
        .from(taskEvents)
        .where(eq(taskEvents.taskId, taskId))
        .orderBy(desc(taskEvents.createdAt))
        .limit(limit)
    ).map(mapEvent);
  }

  async insertArtifacts(
    values: Array<{
      taskId: string;
      agentId?: string | null;
      kind: ArtifactKind | string;
      value: string;
      now: string;
    }>
  ) {
    if (values.length === 0) {
      return [];
    }

    const rows = await this.db
      .insert(artifacts)
      .values(
        values.map((value) => ({
          taskId: value.taskId,
          agentId: value.agentId ?? null,
          kind: value.kind,
          value: value.value,
          createdAt: value.now
        }))
      )
      .returning();

    return rows.map(mapArtifact);
  }

  async listArtifacts(taskId: string) {
    return (
      await this.db
        .select()
        .from(artifacts)
        .where(eq(artifacts.taskId, taskId))
        .orderBy(desc(artifacts.createdAt))
    ).map(mapArtifact);
  }

  async upsertAgent(input: { id: string; name?: string | null; capabilities?: string[]; now: string }) {
    const capabilities = stringifyJson(input.capabilities ?? []);
    const [row] = await this.db
      .insert(agents)
      .values({
        id: input.id,
        name: input.name ?? null,
        capabilities,
        lastSeenAt: input.now
      })
      .onConflictDoUpdate({
        target: agents.id,
        set: {
          name: input.name ?? undefined,
          capabilities,
          lastSeenAt: input.now
        }
      })
      .returning();

    return mapAgent(row);
  }

  async listAgents() {
    return (await this.db.select().from(agents).orderBy(asc(agents.id))).map(mapAgent);
  }

  async listTasksByIds(ids: string[]) {
    if (ids.length === 0) {
      return [];
    }

    return (await this.db.select().from(tasks).where(inArray(tasks.id, ids))).map(mapTask);
  }

  async getTasksWithStatuses(ids: string[], statuses: TaskStatus[]) {
    if (ids.length === 0) {
      return [];
    }

    return (
      await this.db
        .select()
        .from(tasks)
        .where(and(inArray(tasks.id, ids), inArray(tasks.status, statuses)))
    ).map(mapTask);
  }
}
