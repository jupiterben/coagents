import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { AppDatabase } from "../db/connection.js";
import { artifacts, taskDependencies, taskEvents, tasks } from "../db/schema.js";
import { TaskRepository } from "../db/repositories/task-repository.js";
import { LogRepository } from "../db/repositories/log-repository.js";
import { mapArtifact, mapDependency, mapEvent, mapTask } from "../db/repositories/mappers.js";
import type { ArtifactKind, ProjectStatus, Task, TaskGraph, TaskStatus } from "../domain/types.js";
import { createId } from "../utils/id.js";
import { stringifyJson } from "../utils/json.js";
import { addMinutesIso, isExpired, nowIso } from "../utils/time.js";
import { eventBus, type EventBus } from "../realtime/event-bus.js";
import { LogService } from "./log-service.js";
import { NotFoundError, ServiceError } from "./errors.js";

type CreateTaskInput = {
  title: string;
  description: string;
  priority?: number;
  type?: string;
  acceptanceCriteria?: string | null;
  docPaths?: string[];
  relatedFiles?: string[];
  testCases?: string[];
  testCommands?: string[];
};

type ArtifactInput = {
  kind: ArtifactKind | string;
  value: string;
};

export class TaskService {
  private readonly tasks: TaskRepository;
  private readonly logs: LogService;

  constructor(
    private readonly db: AppDatabase,
    private readonly bus: EventBus = eventBus
  ) {
    this.tasks = new TaskRepository(db);
    this.logs = new LogService(new LogRepository(db), bus);
  }

  async createTask(input: CreateTaskInput) {
    const now = nowIso();
    const task = await this.tasks.createTask({
      id: createId("task"),
      title: input.title,
      description: input.description,
      status: "pending",
      priority: input.priority ?? 0,
      type: input.type ?? "implementation",
      acceptanceCriteria: input.acceptanceCriteria ?? null,
      docPaths: input.docPaths ?? [],
      relatedFiles: input.relatedFiles ?? [],
      testCases: input.testCases ?? [],
      testCommands: input.testCommands ?? [],
      now
    });

    const event = await this.tasks.insertEvent({
      taskId: task.id,
      eventType: "task.created",
      message: "task created",
      metadata: {
        title: task.title,
        docPaths: task.docPaths,
        relatedFiles: task.relatedFiles,
        testCases: task.testCases,
        testCommands: task.testCommands
      },
      now
    });

    this.bus.publish("task.created", { task, event });
    return task;
  }

  async listTasks(filters: { status?: TaskStatus; limit?: number; offset?: number } = {}) {
    return this.tasks.listTasks(filters);
  }

  async listAgents() {
    return this.tasks.listAgents();
  }

  async listLogs(filters: Parameters<LogService["list"]>[0]) {
    return this.logs.list(filters);
  }

  async getTask(taskId: string) {
    const task = await this.tasks.getTask(taskId);
    if (!task) {
      throw new NotFoundError("task");
    }

    const [dependencies, events, taskArtifacts, logs] = await Promise.all([
      this.tasks.listDependencies(taskId),
      this.tasks.listEvents(taskId),
      this.tasks.listArtifacts(taskId),
      this.logs.list({ taskId, limit: 100 })
    ]);

    return { task, dependencies, events, artifacts: taskArtifacts, logs };
  }

  async addDependency(taskId: string, dependsOnTaskId: string) {
    if (taskId === dependsOnTaskId) {
      throw new ServiceError("DEPENDENCY_CYCLE", "task cannot depend on itself");
    }

    const existingTasks = await this.tasks.listTasksByIds([taskId, dependsOnTaskId]);
    if (existingTasks.length !== 2) {
      throw new NotFoundError("task");
    }

    const dependencies = await this.tasks.listDependencies();
    if (this.wouldCreateCycle(taskId, dependsOnTaskId, dependencies)) {
      throw new ServiceError("DEPENDENCY_CYCLE", "dependency would create a cycle");
    }

    const dependency = await this.tasks.addDependency(taskId, dependsOnTaskId);
    const now = nowIso();
    const event = await this.tasks.insertEvent({
      taskId,
      eventType: "dependency.added",
      message: "dependency added",
      metadata: { dependsOnTaskId },
      now
    });

    this.bus.publish("task.updated", { taskId, dependency, event });
    return dependency;
  }

  async listReadyTasks(limit = 20) {
    const [tasks, dependencies] = await Promise.all([this.tasks.listAllTasks(), this.tasks.listDependencies()]);
    return this.computeReadyTasks(tasks, dependencies).slice(0, limit);
  }

  async claimNextTask(input: { agentId: string; capabilities?: string[]; lockMinutes?: number }) {
    const now = nowIso();
    const lockUntil = addMinutesIso(input.lockMinutes ?? 30);

    const claimed = this.db.transaction((tx) => {
      const allTasks = tx.select().from(tasks).orderBy(desc(tasks.priority), asc(tasks.createdAt)).all().map(mapTask);
      const allDeps = tx.select().from(taskDependencies).all().map(mapDependency);
      const candidate = this.computeReadyTasks(allTasks, allDeps).find(
        (task) => task.status !== "blocked" && isExpired(task.lockedUntil)
      );

      if (!candidate) {
        return null;
      }

      tx.insert(taskEvents)
        .values({
          taskId: candidate.id,
          agentId: input.agentId,
          eventType: "task.claimed",
          message: "task claimed",
          metadata: stringifyJson({ lockUntil }),
          createdAt: now
        })
        .run();

      const [row] = tx
        .update(tasks)
        .set({
          status: "in_progress",
          owner: input.agentId,
          lockedBy: input.agentId,
          lockedUntil: lockUntil,
          updatedAt: now
        })
        .where(
          and(
            eq(tasks.id, candidate.id),
            inArray(tasks.status, ["pending", "ready"]),
            candidate.lockedUntil ? eq(tasks.lockedUntil, candidate.lockedUntil) : undefined
          )
        )
        .returning()
        .all();

      return row ? mapTask(row) : null;
    });

    await this.tasks.upsertAgent({ id: input.agentId, capabilities: input.capabilities ?? [], now });

    if (claimed) {
      await this.logs.write({
        level: "info",
        source: "mcp.tool.claim_next_task",
        message: "task claimed",
        taskId: claimed.id,
        agentId: input.agentId,
        metadata: { lockUntil }
      });
      this.bus.publish("task.claimed", claimed);
    }

    return claimed;
  }

  async heartbeatTask(input: { taskId: string; agentId: string; lockMinutes?: number; message?: string }) {
    const task = await this.requireTask(input.taskId);
    if (task.lockedBy && task.lockedBy !== input.agentId && !isExpired(task.lockedUntil)) {
      throw new ServiceError("TASK_LOCKED", "task is locked by another agent", 409);
    }

    const now = nowIso();
    const lockedUntil = addMinutesIso(input.lockMinutes ?? 30);
    const updated = await this.tasks.updateTask(input.taskId, {
      lockedBy: input.agentId,
      lockedUntil,
      updatedAt: now
    });

    await this.tasks.upsertAgent({ id: input.agentId, now });
    await this.tasks.insertEvent({
      taskId: input.taskId,
      agentId: input.agentId,
      eventType: "agent.heartbeat",
      message: input.message ?? "heartbeat",
      metadata: { lockedUntil },
      now
    });

    this.bus.publish("agent.heartbeat", { task: updated, agentId: input.agentId, lockedUntil });
    return { task: updated, lockedUntil };
  }

  async releaseTask(input: { taskId: string; agentId: string; reason?: string }) {
    await this.ensureAgentCanModify(input.taskId, input.agentId);
    const now = nowIso();
    const task = await this.tasks.updateTask(input.taskId, {
      status: "pending",
      owner: null,
      lockedBy: null,
      lockedUntil: null,
      updatedAt: now
    });

    await this.tasks.insertEvent({
      taskId: input.taskId,
      agentId: input.agentId,
      eventType: "task.released",
      message: input.reason ?? "task released",
      now
    });

    this.bus.publish("task.updated", task);
    return task;
  }

  async blockTask(input: { taskId: string; agentId: string; reason: string; requiredInput?: string }) {
    await this.ensureAgentCanModify(input.taskId, input.agentId);
    const now = nowIso();
    const task = await this.tasks.updateTask(input.taskId, {
      status: "blocked",
      lockedBy: null,
      lockedUntil: null,
      updatedAt: now
    });

    await this.tasks.insertEvent({
      taskId: input.taskId,
      agentId: input.agentId,
      eventType: "task.blocked",
      message: input.reason,
      metadata: { requiredInput: input.requiredInput ?? null },
      now
    });

    await this.logs.write({
      level: "warn",
      source: "task.block",
      message: input.reason,
      taskId: input.taskId,
      agentId: input.agentId,
      metadata: { requiredInput: input.requiredInput ?? null }
    });

    this.bus.publish("task.blocked", task);
    return task;
  }

  async completeTask(input: {
    taskId: string;
    agentId: string;
    summary: string;
    artifacts?: ArtifactInput[];
    testResults?: unknown;
  }) {
    const existing = await this.requireTask(input.taskId);
    if (existing.status === "done") {
      return existing;
    }

    await this.ensureAgentCanModify(input.taskId, input.agentId);
    const now = nowIso();
    const task = await this.tasks.updateTask(input.taskId, {
      status: "done",
      lockedBy: null,
      lockedUntil: null,
      updatedAt: now
    });

    await this.tasks.insertEvent({
      taskId: input.taskId,
      agentId: input.agentId,
      eventType: "task.completed",
      message: input.summary,
      metadata: { testResults: input.testResults ?? null },
      now
    });

    const artifactValues = [
      { kind: "summary", value: input.summary },
      ...(input.artifacts ?? [])
    ].map((artifact) => ({
      taskId: input.taskId,
      agentId: input.agentId,
      kind: artifact.kind,
      value: artifact.value,
      now
    }));
    await this.tasks.insertArtifacts(artifactValues);

    this.bus.publish("task.completed", task);
    return task;
  }

  async failTask(input: { taskId: string; agentId: string; reason: string; retryable?: boolean }) {
    await this.ensureAgentCanModify(input.taskId, input.agentId);
    const now = nowIso();
    const task = await this.tasks.updateTask(input.taskId, {
      status: "failed",
      lockedBy: null,
      lockedUntil: null,
      updatedAt: now
    });

    await this.tasks.insertEvent({
      taskId: input.taskId,
      agentId: input.agentId,
      eventType: "task.failed",
      message: input.reason,
      metadata: { retryable: input.retryable ?? false },
      now
    });

    await this.logs.write({
      level: "error",
      source: "task.fail",
      message: input.reason,
      taskId: input.taskId,
      agentId: input.agentId,
      metadata: { retryable: input.retryable ?? false }
    });

    this.bus.publish("task.failed", task);
    return task;
  }

  async projectStatus(): Promise<ProjectStatus> {
    const [allTasks, dependencies] = await Promise.all([this.tasks.listAllTasks(), this.tasks.listDependencies()]);
    const totals = Object.fromEntries(
      ["pending", "ready", "in_progress", "blocked", "review", "done", "failed", "cancelled"].map((status) => [
        status,
        allTasks.filter((task) => task.status === status).length
      ])
    ) as ProjectStatus["totals"];
    const readyTasks = this.computeReadyTasks(allTasks, dependencies);

    return {
      totals,
      totalTasks: allTasks.length,
      readyCount: readyTasks.length,
      inProgressCount: totals.in_progress,
      blockedTasks: allTasks.filter((task) => task.status === "blocked"),
      dependencySummary: {
        totalDependencies: dependencies.length,
        executableTaskIds: readyTasks.map((task) => task.id)
      }
    };
  }

  async taskGraph(): Promise<TaskGraph> {
    const [allTasks, dependencies] = await Promise.all([this.tasks.listAllTasks(), this.tasks.listDependencies()]);
    return {
      nodes: allTasks.map((task) => ({
        id: task.id,
        label: task.title,
        status: task.status,
        priority: task.priority,
        agentId: task.owner
      })),
      edges: dependencies.map((dependency) => ({
        id: `${dependency.dependsOnTaskId}->${dependency.taskId}`,
        source: dependency.dependsOnTaskId,
        target: dependency.taskId
      }))
    };
  }

  private async requireTask(taskId: string) {
    const task = await this.tasks.getTask(taskId);
    if (!task) {
      throw new NotFoundError("task");
    }
    return task;
  }

  private async ensureAgentCanModify(taskId: string, agentId: string) {
    const task = await this.requireTask(taskId);
    if (task.lockedBy && task.lockedBy !== agentId && !isExpired(task.lockedUntil)) {
      throw new ServiceError("TASK_LOCKED", "task is locked by another agent", 409);
    }
    return task;
  }

  private computeReadyTasks(allTasks: Task[], dependencies: Array<{ taskId: string; dependsOnTaskId: string }>) {
    const doneIds = new Set(allTasks.filter((task) => task.status === "done").map((task) => task.id));
    return allTasks
      .filter((task) => task.status === "pending" || task.status === "ready")
      .filter((task) =>
        dependencies
          .filter((dependency) => dependency.taskId === task.id)
          .every((dependency) => doneIds.has(dependency.dependsOnTaskId))
      )
      .sort((a, b) => b.priority - a.priority || a.createdAt.localeCompare(b.createdAt));
  }

  private wouldCreateCycle(
    taskId: string,
    dependsOnTaskId: string,
    dependencies: Array<{ taskId: string; dependsOnTaskId: string }>
  ) {
    const graph = new Map<string, string[]>();
    for (const dependency of [...dependencies, { taskId, dependsOnTaskId }]) {
      const edges = graph.get(dependency.taskId) ?? [];
      edges.push(dependency.dependsOnTaskId);
      graph.set(dependency.taskId, edges);
    }

    const visit = (nodeId: string, seen = new Set<string>()): boolean => {
      if (seen.has(nodeId)) {
        return true;
      }

      const nextNodes = graph.get(nodeId) ?? [];
      return nextNodes.some((nextNode) => visit(nextNode, new Set([...seen, nodeId])));
    };

    return visit(taskId);
  }
}
