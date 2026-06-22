import type {
  Agent,
  AppLog,
  Artifact,
  Task,
  TaskDependency,
  TaskEvent,
  TaskStatus,
  LogLevel
} from "../../domain/types.js";
import { parseJson } from "../../utils/json.js";
import type { AgentRow, AppLogRow, ArtifactRow, TaskDependencyRow, TaskEventRow, TaskRow } from "../schema.js";

export function mapTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status as TaskStatus,
    priority: row.priority,
    type: row.type,
    owner: row.owner,
    lockedBy: row.lockedBy,
    lockedUntil: row.lockedUntil,
    acceptanceCriteria: row.acceptanceCriteria,
    docPaths: parseJson<string[]>(row.docPaths, []),
    relatedFiles: parseJson<string[]>(row.relatedFiles, []),
    testCases: parseJson<string[]>(row.testCases, []),
    testCommands: parseJson<string[]>(row.testCommands, []),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export function mapDependency(row: TaskDependencyRow): TaskDependency {
  return {
    taskId: row.taskId,
    dependsOnTaskId: row.dependsOnTaskId
  };
}

export function mapAgent(row: AgentRow): Agent {
  return {
    id: row.id,
    name: row.name,
    capabilities: parseJson<string[]>(row.capabilities, []),
    lastSeenAt: row.lastSeenAt
  };
}

export function mapEvent(row: TaskEventRow): TaskEvent {
  return {
    id: row.id,
    taskId: row.taskId,
    agentId: row.agentId,
    eventType: row.eventType,
    message: row.message,
    metadata: parseJson(row.metadata, null),
    createdAt: row.createdAt
  };
}

export function mapArtifact(row: ArtifactRow): Artifact {
  return {
    id: row.id,
    taskId: row.taskId,
    agentId: row.agentId,
    kind: row.kind,
    value: row.value,
    createdAt: row.createdAt
  };
}

export function mapLog(row: AppLogRow): AppLog {
  return {
    id: row.id,
    level: row.level as LogLevel,
    source: row.source,
    taskId: row.taskId,
    agentId: row.agentId,
    requestId: row.requestId,
    message: row.message,
    metadata: parseJson(row.metadata, null),
    createdAt: row.createdAt
  };
}
