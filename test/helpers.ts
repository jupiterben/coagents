import { createDatabase, type DatabaseHandle } from "../src/db/connection.js";
import { applyMigrations } from "../src/db/migrations.js";
import { TaskService } from "../src/services/task-service.js";

export function createTestService(): { handle: DatabaseHandle; service: TaskService } {
  process.env.DEV_MANAGER_LOG_LEVEL = "silent";
  const handle = createDatabase(":memory:");
  applyMigrations(handle.sqlite);
  return {
    handle,
    service: new TaskService(handle.db)
  };
}
