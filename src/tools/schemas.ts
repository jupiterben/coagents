import { z } from "zod";

export const taskStatusSchema = z.enum([
  "pending",
  "ready",
  "in_progress",
  "blocked",
  "review",
  "done",
  "failed",
  "cancelled"
]);

export const createTaskSchema = {
  title: z.string().min(1),
  description: z.string().min(1),
  priority: z.number().int().optional(),
  type: z.string().optional(),
  acceptanceCriteria: z.string().nullable().optional(),
  docPaths: z.array(z.string().min(1)).optional(),
  relatedFiles: z.array(z.string().min(1)).optional(),
  testCases: z.array(z.string().min(1)).optional(),
  testCommands: z.array(z.string().min(1)).optional()
};

export const listTasksSchema = {
  status: taskStatusSchema.optional(),
  limit: z.number().int().positive().max(500).optional(),
  offset: z.number().int().nonnegative().optional()
};

export const taskIdSchema = {
  taskId: z.string().min(1)
};

export const dependencySchema = {
  taskId: z.string().min(1),
  dependsOnTaskId: z.string().min(1)
};

export const claimTaskSchema = {
  agentId: z.string().min(1),
  capabilities: z.array(z.string()).optional(),
  lockMinutes: z.number().int().positive().optional()
};

export const heartbeatSchema = {
  taskId: z.string().min(1),
  agentId: z.string().min(1),
  lockMinutes: z.number().int().positive().optional(),
  message: z.string().optional()
};

export const releaseSchema = {
  taskId: z.string().min(1),
  agentId: z.string().min(1),
  reason: z.string().optional()
};

export const blockSchema = {
  taskId: z.string().min(1),
  agentId: z.string().min(1),
  reason: z.string().min(1),
  requiredInput: z.string().optional()
};

export const completeSchema = {
  taskId: z.string().min(1),
  agentId: z.string().min(1),
  summary: z.string().min(1),
  artifacts: z.array(z.object({ kind: z.string(), value: z.string() })).optional(),
  testResults: z.unknown().optional()
};

export const failSchema = {
  taskId: z.string().min(1),
  agentId: z.string().min(1),
  reason: z.string().min(1),
  retryable: z.boolean().optional()
};
