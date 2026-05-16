import { loadConfig, type AppConfig } from "./config.js";
import { createDatabase, type DatabaseHandle } from "./db/connection.js";
import { applyMigrations } from "./db/migrations.js";
import { TaskService } from "./services/task-service.js";

export type AppContext = {
  config: AppConfig;
  handle: DatabaseHandle;
  taskService: TaskService;
  close: () => void;
};

export function createApp(config: AppConfig = loadConfig()): AppContext {
  const handle = createDatabase(config.dbPath);
  applyMigrations(handle.sqlite);

  return {
    config,
    handle,
    taskService: new TaskService(handle.db),
    close: handle.close
  };
}
