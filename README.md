# coagents dev-manager

Local MCP task manager for coordinating agent work. The current implementation covers the backend MVP:

- SQLite + Drizzle schema and bootstrap migrations.
- Task lifecycle service with dependencies, atomic claim, heartbeat, block, complete, fail, status, and graph output.
- MCP tools for task operations.
- Fastify HTTP API for status, tasks, task detail, task graph, agents, logs, and SSE events.
- React dashboard with a real-time task graph, task details, agents, logs, and task creation.
- Structured logs persisted to `app_logs`.
- Vitest coverage for lifecycle, dependency cycle detection, and graph output.

## Commands

```bash
pnpm install
pnpm db:migrate
pnpm dev
pnpm dev:http
pnpm dev:web
pnpm dev:all
pnpm dev:merged
pnpm start
pnpm typecheck
pnpm test
pnpm build
```

## Environment

```text
DEV_MANAGER_DB=./data/dev-manager.sqlite
DEV_MANAGER_HTTP_HOST=127.0.0.1
DEV_MANAGER_HTTP_PORT=3899
DEV_MANAGER_START_HTTP=false
DEV_MANAGER_WEB_DIR=./dist-web
DEV_MANAGER_LOG_LEVEL=info
DEV_MANAGER_LOCK_MINUTES=30
```

## HTTP API

```text
GET /healthz
GET /api/status
GET /api/tasks
POST /api/tasks
GET /api/tasks/:taskId
GET /api/task-graph
GET /api/agents
GET /api/logs
GET /api/events
```

## Dashboard

```text
http://127.0.0.1:3899
```

Run `pnpm build && pnpm start` to serve the API and dashboard from one process and one port.

For frontend development with Vite HMR, use `pnpm dev:all`; it still proxies `/api/*` to the same backend.

## MCP + Dashboard

The MCP stdio server can also start the HTTP/Web service in the same process:

```json
{
  "mcpServers": {
    "dev-manager": {
      "command": "node",
      "args": ["/absolute/path/coagents/dist/index.js"],
      "env": {
        "DEV_MANAGER_DB": "/absolute/path/project/.dev-manager/dev-manager.sqlite",
        "DEV_MANAGER_START_HTTP": "true",
        "DEV_MANAGER_HTTP_PORT": "3899"
      }
    }
  }
}
```

Agents still call MCP tools over stdio. The browser dashboard uses the HTTP service on the same database.
