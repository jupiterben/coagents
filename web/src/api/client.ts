import type { Agent, AppLog, ProjectStatus, Task, TaskDetail, TaskGraph } from "../types.js";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {})
    },
    ...init
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message ?? `Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export const api = {
  status: () => request<ProjectStatus>("/api/status"),
  tasks: () => request<Task[]>("/api/tasks?limit=500"),
  task: (taskId: string) => request<TaskDetail>(`/api/tasks/${taskId}`),
  graph: () => request<TaskGraph>("/api/task-graph"),
  agents: () => request<Agent[]>("/api/agents"),
  logs: () => request<AppLog[]>("/api/logs?limit=100"),
  createTask: (input: {
    title: string;
    description: string;
    priority: number;
    docPaths?: string[];
    relatedFiles?: string[];
    testCases?: string[];
    testCommands?: string[];
  }) =>
    request<Task>("/api/tasks", {
      method: "POST",
      body: JSON.stringify(input)
    })
};
