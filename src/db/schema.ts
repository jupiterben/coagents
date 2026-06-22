import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    status: text("status").notNull(),
    priority: integer("priority").notNull().default(0),
    type: text("type").notNull().default("implementation"),
    owner: text("owner"),
    lockedBy: text("locked_by"),
    lockedUntil: text("locked_until"),
    acceptanceCriteria: text("acceptance_criteria"),
    docPaths: text("doc_paths").notNull().default("[]"),
    relatedFiles: text("related_files").notNull().default("[]"),
    testCases: text("test_cases").notNull().default("[]"),
    testCommands: text("test_commands").notNull().default("[]"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull()
  },
  (table) => [
    index("idx_tasks_status_priority").on(table.status, table.priority, table.createdAt),
    index("idx_tasks_locked_until").on(table.lockedUntil)
  ]
);

export const taskDependencies = sqliteTable(
  "task_dependencies",
  {
    taskId: text("task_id").notNull(),
    dependsOnTaskId: text("depends_on_task_id").notNull()
  },
  (table) => [
    primaryKey({ columns: [table.taskId, table.dependsOnTaskId] }),
    index("idx_task_dependencies_depends_on").on(table.dependsOnTaskId)
  ]
);

export const agents = sqliteTable("agents", {
  id: text("id").primaryKey(),
  name: text("name"),
  capabilities: text("capabilities").notNull().default("[]"),
  lastSeenAt: text("last_seen_at")
});

export const taskEvents = sqliteTable(
  "task_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    taskId: text("task_id").notNull(),
    agentId: text("agent_id"),
    eventType: text("event_type").notNull(),
    message: text("message"),
    metadata: text("metadata"),
    createdAt: text("created_at").notNull()
  },
  (table) => [index("idx_task_events_task_created").on(table.taskId, table.createdAt)]
);

export const artifacts = sqliteTable(
  "artifacts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    taskId: text("task_id").notNull(),
    agentId: text("agent_id"),
    kind: text("kind").notNull(),
    value: text("value").notNull(),
    createdAt: text("created_at").notNull()
  },
  (table) => [index("idx_artifacts_task_created").on(table.taskId, table.createdAt)]
);

export const appLogs = sqliteTable(
  "app_logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    level: text("level").notNull(),
    source: text("source").notNull(),
    taskId: text("task_id"),
    agentId: text("agent_id"),
    requestId: text("request_id"),
    message: text("message").notNull(),
    metadata: text("metadata"),
    createdAt: text("created_at").notNull()
  },
  (table) => [
    index("idx_app_logs_level_created").on(table.level, table.createdAt),
    index("idx_app_logs_task_created").on(table.taskId, table.createdAt),
    index("idx_app_logs_agent_created").on(table.agentId, table.createdAt)
  ]
);

export type TaskRow = typeof tasks.$inferSelect;
export type NewTaskRow = typeof tasks.$inferInsert;
export type TaskDependencyRow = typeof taskDependencies.$inferSelect;
export type AgentRow = typeof agents.$inferSelect;
export type TaskEventRow = typeof taskEvents.$inferSelect;
export type ArtifactRow = typeof artifacts.$inferSelect;
export type AppLogRow = typeof appLogs.$inferSelect;
