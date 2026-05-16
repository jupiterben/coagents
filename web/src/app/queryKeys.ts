export const queryKeys = {
  status: ["status"] as const,
  graph: ["graph"] as const,
  tasks: ["tasks"] as const,
  agents: ["agents"] as const,
  logs: ["logs"] as const,
  task: (taskId: string | null) => ["task", taskId] as const
};
