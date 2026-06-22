export type TaskStatus =
  | "pending"
  | "ready"
  | "in_progress"
  | "blocked"
  | "review"
  | "done"
  | "failed"
  | "cancelled";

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

export type Agent = {
  id: string;
  name: string | null;
  capabilities: string[];
  lastSeenAt: string | null;
};

export type AppLog = {
  id: number;
  level: "debug" | "info" | "warn" | "error" | "fatal";
  source: string;
  taskId: string | null;
  agentId: string | null;
  requestId: string | null;
  message: string;
  metadata: unknown;
  createdAt: string;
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
  kind: string;
  value: string;
  createdAt: string;
};

export type TaskDetail = {
  task: Task;
  dependencies: Array<{ taskId: string; dependsOnTaskId: string }>;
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
