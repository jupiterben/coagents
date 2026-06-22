export type AppConfig = {
  dbPath: string;
  logDir: string;
  httpHost: string;
  httpPort: number;
  startHttp: boolean;
  webDir: string;
  logLevel: string;
  defaultLockMinutes: number;
};

const defaultWebDir = new URL("../dist-web", import.meta.url).pathname;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    dbPath: env.DEV_MANAGER_DB ?? "./data/dev-manager.sqlite",
    logDir: env.DEV_MANAGER_LOG_DIR ?? "./logs",
    httpHost: env.DEV_MANAGER_HTTP_HOST ?? "127.0.0.1",
    httpPort: Number(env.DEV_MANAGER_HTTP_PORT ?? 3899),
    startHttp: env.DEV_MANAGER_START_HTTP === "true",
    webDir: env.DEV_MANAGER_WEB_DIR ?? defaultWebDir,
    logLevel: env.DEV_MANAGER_LOG_LEVEL ?? "info",
    defaultLockMinutes: Number(env.DEV_MANAGER_LOCK_MINUTES ?? 30)
  };
}
