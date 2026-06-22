export const taskStatuses = [
  "pending",
  "ready",
  "in_progress",
  "blocked",
  "review",
  "done",
  "failed",
  "cancelled"
] as const;

export type TaskStatus = (typeof taskStatuses)[number];

export const logLevels = ["debug", "info", "warn", "error", "fatal"] as const;

export type LogLevel = (typeof logLevels)[number];

export type ArtifactKind =
  | "summary"
  | "patch"
  | "commit"
  | "changed_files"
  | "test_result"
  | "review_note"
  | "blocking_issue";

export type Task = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: number;
  type: string;
  owner: string | null;
  lockedBy: string | null;
  lockedUntil: string | null;
  acceptanceCriteria: string | null;
  docPaths: string[];
  relatedFiles: string[];
  testCases: string[];
  testCommands: string[];
  createdAt: string;
  updatedAt: string;
};

export type TaskDependency = {
  taskId: string;
  dependsOnTaskId: string;
};

export type Agent = {
  id: string;
  name: string | null;
  capabilities: string[];
  lastSeenAt: string | null;
};

export type TaskEvent = {
  id: number;
  taskId: string;
  agentId: string | null;
  eventType: string;
  message: string | null;
  metadata: unknown;
  createdAt: string;
};

export type Artifact = {
  id: number;
  taskId: string;
  agentId: string | null;
  kind: ArtifactKind | string;
  value: string;
  createdAt: string;
};

export type AppLog = {
  id: number;
  level: LogLevel;
  source: string;
  taskId: string | null;
  agentId: string | null;
  requestId: string | null;
  message: string;
  metadata: unknown;
  createdAt: string;
};

export type TaskDetail = {
  task: Task;
  dependencies: TaskDependency[];
  events: TaskEvent[];
  artifacts: Artifact[];
  logs: AppLog[];
};

export type ProjectStatus = {
  totals: Record<TaskStatus, number>;
  totalTasks: number;
  readyCount: number;
  inProgressCount: number;
  blockedTasks: Task[];
  dependencySummary: {
    totalDependencies: number;
    executableTaskIds: string[];
  };
};

export type TaskGraph = {
  nodes: Array<{
    id: string;
    label: string;
    status: TaskStatus;
    priority: number;
    agentId: string | null;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
  }>;
};
