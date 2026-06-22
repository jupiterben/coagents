import { loadConfig } from "../config.js";
import { createDatabase } from "./connection.js";

export function applyMigrations(sqlite: { exec: (sql: string) => unknown }): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL,
      priority INTEGER NOT NULL DEFAULT 0,
      type TEXT NOT NULL DEFAULT 'implementation',
      owner TEXT,
      locked_by TEXT,
      locked_until TEXT,
      acceptance_criteria TEXT,
      doc_paths TEXT NOT NULL DEFAULT '[]',
      related_files TEXT NOT NULL DEFAULT '[]',
      test_cases TEXT NOT NULL DEFAULT '[]',
      test_commands TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS task_dependencies (
      task_id TEXT NOT NULL,
      depends_on_task_id TEXT NOT NULL,
      PRIMARY KEY (task_id, depends_on_task_id)
    );

    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      name TEXT,
      capabilities TEXT NOT NULL DEFAULT '[]',
      last_seen_at TEXT
    );

    CREATE TABLE IF NOT EXISTS task_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id TEXT NOT NULL,
      agent_id TEXT,
      event_type TEXT NOT NULL,
      message TEXT,
      metadata TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS artifacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id TEXT NOT NULL,
      agent_id TEXT,
      kind TEXT NOT NULL,
      value TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level TEXT NOT NULL,
      source TEXT NOT NULL,
      task_id TEXT,
      agent_id TEXT,
      request_id TEXT,
      message TEXT NOT NULL,
      metadata TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_status_priority ON tasks(status, priority, created_at);
    CREATE INDEX IF NOT EXISTS idx_tasks_locked_until ON tasks(locked_until);
    CREATE INDEX IF NOT EXISTS idx_task_dependencies_depends_on ON task_dependencies(depends_on_task_id);
    CREATE INDEX IF NOT EXISTS idx_task_events_task_created ON task_events(task_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_artifacts_task_created ON artifacts(task_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_app_logs_level_created ON app_logs(level, created_at);
    CREATE INDEX IF NOT EXISTS idx_app_logs_task_created ON app_logs(task_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_app_logs_agent_created ON app_logs(agent_id, created_at);
  `);

  for (const statement of [
    "ALTER TABLE tasks ADD COLUMN doc_paths TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE tasks ADD COLUMN related_files TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE tasks ADD COLUMN test_cases TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE tasks ADD COLUMN test_commands TEXT NOT NULL DEFAULT '[]'"
  ]) {
    try {
      sqlite.exec(statement);
    } catch (error) {
      if (!(error instanceof Error) || !error.message.includes("duplicate column name")) {
        throw error;
      }
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const handle = createDatabase(loadConfig().dbPath);
  applyMigrations(handle.sqlite);
  handle.close();
}
