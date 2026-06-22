# MCP 开发任务管理服务实现文档

## Summary

设计一个通用的 `dev-manager` MCP Server，用于管理软件开发任务、任务依赖、进度、锁定、执行记录和产物。服务本身不直接启动 subagent，而是向主 agent 暴露稳定工具接口；主 agent 通过 MCP 查询可执行任务、领取任务、分配给 subagent，并把执行结果写回 MCP。

默认技术栈：TypeScript + MCP TypeScript SDK + Drizzle ORM + SQLite + React Web UI。  
默认协作模式：主 Agent 编排，MCP Server 只负责确定性状态管理。

目标交付物：

- 一个可被 MCP client 启动的 `dev-manager` MCP Server。
- 一个本地 Web Dashboard，用流程图/脑图实时展示任务进度。
- 一个 SQLite 数据库，所有访问通过 Drizzle ORM 管理。
- 一个结构化日志系统，能同时支持排查、审计和前端查询。
- 一套可回归的单元测试和集成测试，覆盖任务领取、依赖、日志和实时事件。

## Architecture

```text
Main Agent / IDE / Codex / Claude
        |
        | MCP tools/resources/prompts
        v
dev-manager MCP Server
        |
        | Drizzle ORM
        v
SQLite: tasks / dependencies / agents / events / artifacts / logs

Web Browser
        |
        | HTTP API + SSE/WebSocket
        v
dev-manager Web Dashboard
```

核心职责：

- 维护任务生命周期：`pending -> ready -> in_progress -> review -> done/failed/blocked`
- 维护任务依赖图，自动判断哪些任务可执行。
- 提供原子领取任务接口，避免多个 agent 抢同一个任务。
- 记录 agent 心跳、执行日志、失败原因、测试结果、patch/commit 等产物。
- 输出项目总览、阻塞项、剩余任务数、可并行任务数。
- 提供 Web 前端实时展示任务进度、依赖关系、执行日志和阻塞状态。
- 提供结构化日志系统，支持按任务、agent、级别、时间范围查询。

不放进 MCP 的职责：

- 不直接创建 subagent。
- 不直接修改代码仓库。
- 不自动决定复杂架构方案。
- 不做无限递归任务拆解。

模块边界：

- `tools/` 只负责 MCP tool 输入输出适配和 schema 校验。
- `http/` 只负责 Web API 路由、请求校验和响应格式。
- `services/` 承载业务规则，是 MCP tools 和 HTTP API 的唯一共享业务入口。
- `db/repositories/` 封装 Drizzle 查询，不包含跨表业务决策。
- `realtime/` 只负责事件发布和订阅，不直接修改数据库。
- `web/` 只通过 HTTP API 和 SSE 访问服务，不直接读取 SQLite。

## Data Model

使用 SQLite + Drizzle ORM。数据库访问必须统一走 ORM schema、migration 和 repository/service 层，不在业务代码中直接拼 SQL。所有状态变更必须写入 `task_events`，所有系统运行日志必须写入 `app_logs` 或标准日志输出。

ORM 约束：

- 默认使用 `drizzle-orm` + `drizzle-kit` 管理 schema 和 migration。
- SQLite driver 可使用 `better-sqlite3`，但只作为 Drizzle 的底层驱动。
- 表结构以 `src/db/schema.ts` 为准，SQL DDL 只作为实现参考。
- 复杂 JSON 字段通过 Drizzle 自定义类型或序列化 helper 统一处理。
- 所有写操作放在 service 层事务中完成，尤其是领取任务、完成任务、失败重试和依赖变更。

```sql
CREATE TABLE tasks (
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

CREATE TABLE task_dependencies (
  task_id TEXT NOT NULL,
  depends_on_task_id TEXT NOT NULL,
  PRIMARY KEY (task_id, depends_on_task_id)
);

CREATE TABLE agents (
  id TEXT PRIMARY KEY,
  name TEXT,
  capabilities TEXT NOT NULL DEFAULT '[]',
  last_seen_at TEXT
);

CREATE TABLE task_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL,
  agent_id TEXT,
  event_type TEXT NOT NULL,
  message TEXT,
  metadata TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE artifacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL,
  agent_id TEXT,
  kind TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE app_logs (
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
```

建议索引：

```sql
CREATE INDEX idx_tasks_status_priority ON tasks(status, priority, created_at);
CREATE INDEX idx_tasks_locked_until ON tasks(locked_until);
CREATE INDEX idx_task_dependencies_depends_on ON task_dependencies(depends_on_task_id);
CREATE INDEX idx_task_events_task_created ON task_events(task_id, created_at);
CREATE INDEX idx_artifacts_task_created ON artifacts(task_id, created_at);
CREATE INDEX idx_app_logs_level_created ON app_logs(level, created_at);
CREATE INDEX idx_app_logs_task_created ON app_logs(task_id, created_at);
CREATE INDEX idx_app_logs_agent_created ON app_logs(agent_id, created_at);
```

Drizzle schema 要求：

- `status`、`level`、`artifact.kind` 等枚举值要在 TypeScript 层定义 union type。
- `metadata`、`capabilities`、`artifacts` 等 JSON 字段必须通过 helper 做 `parse/stringify`，避免调用方重复处理字符串。
- 时间统一保存 ISO 8601 字符串，service 层负责生成时间。
- repository 返回领域对象，不向上暴露 Drizzle 原始 row 结构。
- migration 文件必须纳入版本控制，禁止运行时隐式修改表结构。

状态定义：

- `pending`：已创建，但依赖可能未满足。
- `ready`：依赖已满足，可被领取。
- `in_progress`：已被 agent 领取并锁定。
- `blocked`：执行被外部问题阻塞。
- `review`：实现完成，等待人工或主 agent 审查。
- `done`：任务完成。
- `failed`：任务失败，可重试或人工处理。
- `cancelled`：任务被取消。

日志级别定义：

- `debug`：开发期调试信息，默认不在生产文件中长期保留。
- `info`：任务领取、心跳、完成、Web 订阅连接等正常业务事件。
- `warn`：锁过期、重试、慢查询、前端订阅断开等可恢复异常。
- `error`：tool 调用失败、事务回滚、任务执行失败、Web API 失败。
- `fatal`：服务无法启动、数据库迁移失败、不可恢复的配置错误。

## MCP Tools

实现以下 MCP tools，输入输出均使用 JSON schema 校验。

```text
create_task
  input: title, description, priority?, type?, acceptance_criteria?,
         doc_paths?, related_files?, test_cases?, test_commands?
  output: task

update_task
  input: task_id, patch
  output: task

add_dependency
  input: task_id, depends_on_task_id
  output: dependency

list_tasks
  input: status?, limit?, offset?
  output: tasks[]

get_task
  input: task_id
  output: task + dependencies + events + artifacts

list_ready_tasks
  input: limit?
  output: tasks[]

claim_next_task
  input: agent_id, capabilities?, lock_minutes?
  output: claimed task or null

heartbeat_task
  input: task_id, agent_id, lock_minutes?, message?
  output: updated lock

release_task
  input: task_id, agent_id, reason?
  output: task

block_task
  input: task_id, agent_id, reason, required_input?
  output: task

complete_task
  input: task_id, agent_id, summary, artifacts?, test_results?
  output: task

fail_task
  input: task_id, agent_id, reason, retryable?
  output: task

add_task_event
  input: task_id, agent_id?, event_type, message?, metadata?
  output: event

project_status
  input: none
  output: totals, blocked_tasks, ready_count, in_progress_count, dependency_summary

list_logs
  input: level?, task_id?, agent_id?, source?, limit?, offset?
  output: logs[]
```

`claim_next_task` 必须在事务中完成：

1. 查询 `pending/ready` 且所有依赖均为 `done` 的任务。
2. 排除未过期锁定任务。
3. 按 `priority DESC, created_at ASC` 排序。
4. 更新为 `in_progress`，写入 `locked_by` 和 `locked_until`。
5. 插入 `task_events.assigned`。
6. 返回任务执行上下文。

## Web Dashboard

需要提供一个 Web 前端，用于实时展示任务进度。Web UI 不替代 MCP tools，而是面向人类观察、排查和轻量管理。

推荐技术栈：

- React + TypeScript + Vite。
- TanStack Query 管理 API 数据缓存。
- React Flow 或 Mermaid 渲染任务依赖图/流程图；优先 React Flow，因为需要实时状态、节点点击和布局交互。
- SSE 作为默认实时通道；如果后续需要双向控制，再升级为 WebSocket。

核心页面：

- `Overview`：项目总进度、ready/in_progress/blocked/done 数量、最近事件、最近错误日志。
- `Task Graph`：以流程图或脑图形式展示任务依赖，节点颜色代表状态，边代表依赖关系。
- `Task Detail`：展示任务描述、验收标准、依赖、事件时间线、artifacts、相关日志。
- `Agents`：展示 agent 在线状态、当前任务、心跳时间、能力标签。
- `Logs`：按级别、任务、agent、时间过滤日志，支持展开 metadata。

任务图展示规则：

- `pending`：灰色节点。
- `ready`：蓝色节点。
- `in_progress`：黄色或高亮节点，并显示 owner/agent。
- `blocked`：红色节点，并显示阻塞原因。
- `review`：紫色节点。
- `done`：绿色节点。
- `failed`：深红色节点。
- 节点点击后打开任务详情侧栏。
- 图上方提供状态过滤、agent 过滤和自动布局按钮。
- 大型项目需要支持折叠已完成子图，避免图形过载。

实时更新：

```text
GET /api/events
  使用 SSE 推送 task.created、task.updated、task.claimed、task.completed、
  task.failed、task.blocked、agent.heartbeat、log.created 等事件。
```

SSE 事件格式：

```json
{
  "event_id": "evt_01h...",
  "event_type": "task.updated",
  "created_at": "2026-05-16T10:00:00.000Z",
  "payload": {
    "task_id": "task_123",
    "status": "in_progress",
    "agent_id": "agent-1"
  }
}
```

前端收到事件后：

1. 更新任务列表缓存。
2. 更新图节点和边。
3. 刷新当前任务详情。
4. 对 `warn/error/fatal` 日志在页面上显示非阻塞提示。

前端交互要求：

- 默认打开 `Task Graph`，因为它是最核心的实时进度视图。
- 顶部保留全局状态条：总任务数、完成率、运行中、阻塞、失败。
- 图节点必须支持搜索定位，按任务标题或 id 过滤。
- 任务详情侧栏必须展示最近 20 条事件和最近 20 条相关日志。
- `Logs` 页面必须支持暂停实时刷新，避免排查问题时列表跳动。
- `Overview` 页面要展示最近失败任务和当前阻塞任务，方便人工介入。
- 所有页面都要处理空状态、加载状态、错误状态和 SSE 断线状态。

图布局策略：

- MVP 使用 dagre 或 elkjs 自动布局依赖 DAG。
- 横向布局表示从依赖到结果的执行方向。
- 对没有依赖的任务放在第一层。
- 对阻塞链路进行高亮，便于快速定位阻塞源头。
- 如果发现循环依赖，后端应拒绝写入；前端仍要能显示已有异常数据并标记错误。

## HTTP API

Web Dashboard 通过 HTTP API 读取数据，API 与 MCP tools 共享 service 层，避免两套业务逻辑。

```text
GET /api/status
  output: project_status

GET /api/tasks
  query: status?, owner?, limit?, offset?
  output: tasks[]

GET /api/tasks/:task_id
  output: task + dependencies + events + artifacts + logs

GET /api/task-graph
  output: nodes[], edges[]

GET /api/agents
  output: agents[]

GET /api/logs
  query: level?, task_id?, agent_id?, source?, limit?, offset?
  output: logs[]

GET /api/events
  output: text/event-stream
```

HTTP API 要求：

- 所有输出使用 JSON schema 或 Zod 校验。
- API 只调用 service 层，不直接访问数据库。
- SSE 事件必须包含 `event_id`、`event_type`、`created_at` 和 payload。
- 需要提供健康检查：`GET /healthz`。
- 默认只监听 `127.0.0.1`，避免本地任务数据意外暴露到局域网。

错误响应格式：

```json
{
  "error": {
    "code": "TASK_NOT_FOUND",
    "message": "Task not found",
    "request_id": "req_01h..."
  }
}
```

API 错误码：

- `VALIDATION_ERROR`：请求参数不符合 schema。
- `TASK_NOT_FOUND`：任务不存在。
- `AGENT_NOT_FOUND`：agent 不存在。
- `DEPENDENCY_CYCLE`：依赖会形成环。
- `TASK_LOCKED`：任务锁未过期，当前 agent 不能修改。
- `INVALID_STATE_TRANSITION`：任务状态转换不合法。
- `INTERNAL_ERROR`：未预期服务端错误。

## Logging System

需要完善的日志系统，覆盖 MCP tool、HTTP API、数据库事务、任务状态变更、agent 心跳和前端实时订阅。

推荐实现：

- 使用 `pino` 作为结构化 logger。
- 控制台输出开发可读格式，文件输出 JSON Lines。
- 关键业务日志同时写入 `app_logs` 表，便于 Web UI 查询。
- 每次 MCP tool 调用和 HTTP 请求都生成 `request_id`。
- service 层日志必须携带 `task_id`、`agent_id`、`event_type` 等上下文。

日志输出目标：

```text
stdout
  开发和 MCP client 运行时可见。

logs/dev-manager.log
  JSON Lines，记录 info 及以上日志。

logs/dev-manager-error.log
  JSON Lines，只记录 warn/error/fatal。

app_logs table
  保存关键业务日志和可查询错误。
```

日志保留策略：

- 本地默认保留最近 14 天或 100MB。
- `debug` 日志默认不写入数据库。
- `metadata` 不允许写入完整 patch、大文件内容、密钥、token 或用户隐私数据。
- 任务完成时将关键执行摘要写入 `task_events` 和 artifact，详细运行日志写入 `app_logs`。

必须记录的日志事件：

- MCP server 启动、关闭、配置加载和数据库迁移。
- 每次 tool 调用开始、成功、失败、耗时。
- `claim_next_task` 的候选数量、最终领取结果和锁过期处理。
- 任务状态变更前后的状态。
- agent 心跳超时和锁释放。
- HTTP API 请求错误、SSE 连接打开/关闭。
- 数据库事务回滚和慢查询。

日志字段规范：

```json
{
  "time": "2026-05-16T10:00:00.000Z",
  "level": "info",
  "source": "mcp.tool.claim_next_task",
  "request_id": "req_01h...",
  "task_id": "task_123",
  "agent_id": "agent-1",
  "message": "task claimed",
  "metadata": {
    "lock_minutes": 30,
    "candidate_count": 4
  }
}
```

敏感字段过滤清单：

- `token`
- `api_key`
- `authorization`
- `cookie`
- `password`
- `secret`
- `private_key`
- `.env` 文件内容
- 大于 32KB 的 patch、stdout、stderr 或 artifact value

## MCP Resources And Prompts

Resources：

```text
dev-manager://status
  返回项目整体状态。

dev-manager://tasks/ready
  返回当前可执行任务列表。

dev-manager://tasks/{task_id}
  返回单个任务完整上下文。

dev-manager://agents/{agent_id}/work
  返回指定 agent 当前任务和历史记录。
```

Prompts：

```text
execute_task_prompt(task_id)
  生成 subagent 执行某个任务的提示词。

review_task_prompt(task_id)
  生成审查任务实现结果的提示词。

split_task_prompt(task_id)
  辅助主 agent 将大任务拆成子任务，但最终仍由 create_task 写入数据库。
```

执行任务 prompt 应包含：

- 任务标题和描述。
- 验收标准。
- 文档路径、相关文件路径。
- 测试用例和建议测试命令。
- 依赖任务摘要。
- 明确要求 subagent 不修改无关文件。
- 明确要求返回 summary、changed files、tests、risks。

## Main Agent Flow

```text
1. main agent 调用 project_status。
2. 如果 ready_count > 0，循环调用 claim_next_task。
3. 每个 claimed task 分配给一个 subagent。
4. subagent 工作期间，main agent 定期调用 heartbeat_task。
5. subagent 返回结果后：
   - 成功：调用 complete_task，写入 artifacts 和测试结果。
   - 失败：调用 fail_task。
   - 阻塞：调用 block_task。
6. main agent 再次调用 project_status，继续领取后续任务。
```

推荐 artifact 类型：

```text
summary
patch
commit
changed_files
test_result
review_note
blocking_issue
```

## Implementation Layout

建议独立仓库或子目录：

```text
dev-manager-mcp/
  src/
    index.ts
    server.ts
    http.ts
    db/
      connection.ts
      schema.ts
      migrations.ts
      repositories/
        task-repository.ts
        log-repository.ts
    tools/
      tasks.ts
      dependencies.ts
      agents.ts
      status.ts
      logs.ts
    resources/
      status.ts
      tasks.ts
    prompts/
      execute-task.ts
      review-task.ts
    services/
      task-service.ts
      dependency-service.ts
      lock-service.ts
      graph-service.ts
      log-service.ts
    http/
      routes/
        status.ts
        tasks.ts
        graph.ts
        agents.ts
        logs.ts
        events.ts
      middleware/
        request-id.ts
        error-handler.ts
    realtime/
      event-bus.ts
      sse.ts
    logging/
      logger.ts
      serializers.ts
  web/
    index.html
    src/
      main.tsx
      api/
        client.ts
        events.ts
      pages/
        Overview.tsx
        TaskGraph.tsx
        TaskDetail.tsx
        Agents.tsx
        Logs.tsx
      components/
        TaskGraphView.tsx
        TaskTimeline.tsx
        LogTable.tsx
  test/
    claim-next-task.test.ts
    dependencies.test.ts
    lifecycle.test.ts
    graph.test.ts
    logs.test.ts
  package.json
  tsconfig.json
  drizzle.config.ts
  README.md
```

## Dependencies

后端依赖：

```text
@modelcontextprotocol/sdk
drizzle-orm
drizzle-kit
better-sqlite3
zod
pino
pino-pretty
nanoid
fastify
@fastify/cors
```

前端依赖：

```text
@vitejs/plugin-react
vite
react
react-dom
@tanstack/react-query
@xyflow/react
dagre 或 elkjs
lucide-react
```

测试和质量工具：

```text
vitest
tsx
typescript
eslint
prettier
concurrently
```

依赖选择原则：

- 后端 HTTP server 优先使用 Fastify，原因是 schema、生命周期 hook 和日志集成成熟。
- Web 图形库优先使用 `@xyflow/react`，原因是节点交互、实时更新和侧栏联动更自然。
- 自动布局先用 dagre，若复杂 DAG 布局效果不足，再切换 elkjs。
- 不引入大型状态管理库，前端服务端状态交给 TanStack Query，本地 UI 状态用 React state。

## Implementation Phases

Phase 1：数据库和核心任务服务

- 初始化 TypeScript 项目、Drizzle schema、migration 和 SQLite 连接。
- 实现 task、dependency、agent、event、artifact、log repository。
- 实现 `create_task`、`add_dependency`、`list_tasks`、`get_task`。
- 实现依赖环检测和基础状态转换校验。
- 写单元测试覆盖任务创建、依赖、循环依赖和 schema helper。

Phase 2：原子领取和生命周期

- 实现 `list_ready_tasks`、`claim_next_task`、`heartbeat_task`、`release_task`。
- 实现 `complete_task`、`fail_task`、`block_task`。
- 所有状态变更写入 `task_events`，并发布实时事件。
- 写并发领取、锁过期、幂等完成、失败重试相关测试。

Phase 3：MCP 集成

- 接入 MCP TypeScript SDK。
- 为所有 tools 增加 Zod/JSON schema 校验。
- 实现 resources 和 prompts。
- 加入 tool 调用日志、request_id 和错误包装。
- 用 MCP client 配置验证 server 可启动和 tool 可调用。

Phase 4：HTTP API 和实时通道

- 实现 Fastify HTTP server、`/healthz`、`/api/status`、`/api/tasks`、`/api/task-graph`。
- 实现 SSE event bus 和断线重连支持。
- HTTP API 和 MCP tools 共享 service 层。
- 写 API 集成测试和 SSE 事件测试。

Phase 5：Web Dashboard

- 初始化 Vite React 应用。
- 实现 Overview、Task Graph、Task Detail、Agents、Logs。
- 接入 TanStack Query 和 SSE。
- 实现 React Flow 节点状态、自动布局、过滤、搜索和详情侧栏。
- 验证空状态、加载状态、错误状态和断线状态。

Phase 6：日志和运维完善

- 接入 pino、多目标输出、日志文件轮转和敏感字段过滤。
- 将关键业务日志写入 `app_logs`。
- 实现日志清理任务。
- 完善 README、环境变量说明和本地启动脚本。
- 跑完整测试并做一次端到端手工验收。

MVP 优先级：

1. Drizzle schema + migration。
2. 核心任务生命周期 service。
3. 原子领取和依赖判断。
4. MCP tools。
5. HTTP status/task graph API。
6. Web Task Graph 实时展示。
7. 日志查询和日志页面。

暂缓项：

- 多用户登录和权限控制。
- 远程部署和 HTTPS。
- Web 端直接编辑复杂任务依赖。
- Postgres 适配。
- 历史指标报表和长期趋势分析。

启动方式：

```bash
npm install
npm run db:generate
npm run db:migrate
npm run dev
npm run dev:web
npm run dev:all
npm run build
node dist/index.js
```

建议 npm scripts：

```json
{
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "dev:web": "vite --host 127.0.0.1",
    "dev:all": "concurrently \"npm run dev\" \"npm run dev:web\"",
    "build": "tsc -p tsconfig.json && vite build",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "tsx src/db/migrations.ts",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint ."
  }
}
```

环境变量：

```text
DEV_MANAGER_DB
  SQLite 数据库路径，默认 ./data/dev-manager.sqlite。

DEV_MANAGER_LOG_DIR
  日志目录，默认 ./logs。

DEV_MANAGER_HTTP_HOST
  HTTP 监听地址，默认 127.0.0.1。

DEV_MANAGER_HTTP_PORT
  HTTP 端口，默认 3899。

DEV_MANAGER_LOG_LEVEL
  日志级别，默认 info。

DEV_MANAGER_LOCK_MINUTES
  默认任务锁时间，默认 30。
```

MCP client 配置示例：

```json
{
  "mcpServers": {
    "dev-manager": {
      "command": "node",
      "args": ["/absolute/path/dev-manager-mcp/dist/index.js"],
      "env": {
        "DEV_MANAGER_DB": "/absolute/path/dev-manager.sqlite",
        "DEV_MANAGER_LOG_DIR": "/absolute/path/logs",
        "DEV_MANAGER_HTTP_HOST": "127.0.0.1",
        "DEV_MANAGER_HTTP_PORT": "3899"
      }
    }
  }
}
```

Web 访问地址：

```text
http://127.0.0.1:3899
```

## Edge Cases

必须处理：

- 锁超时：`locked_until < now` 的任务可被重新领取。
- 重复完成：`done` 任务再次 complete 应返回幂等结果，不重复写 artifact。
- 循环依赖：`add_dependency` 必须拒绝形成环的依赖。
- agent 崩溃：锁过期后任务回到可领取状态。
- 任务阻塞：`blocked` 任务不会被 `claim_next_task` 返回。
- 任务失败：`retryable=true` 可由人工或主 agent 重置为 `pending`。
- 并发领取：同一事务内完成 select + update，避免重复分配。
- SSE 断线：前端自动重连，并用 `/api/status` 和 `/api/task-graph` 做一次全量同步。
- 图形过大：超过阈值时默认折叠 `done` 节点，避免浏览器卡顿。
- 日志爆量：文件日志按大小轮转，数据库日志按保留策略清理。
- 敏感信息：日志 serializer 必须过滤 token、密钥、环境变量和大段 patch。

## Test Plan

单元测试：

- `create_task` 创建默认 `pending` 任务。
- `add_dependency` 正确写入依赖，并拒绝循环依赖。
- `list_ready_tasks` 只返回依赖全部完成的任务。
- `claim_next_task` 会原子锁定任务。
- 锁未过期时其他 agent 不能领取同一任务。
- 锁过期后其他 agent 可以重新领取。
- `complete_task` 写入 `done`、event 和 artifacts。
- `block_task` 后任务不再出现在 ready 列表。
- `project_status` 统计 pending、ready、in_progress、blocked、done 数量。
- `graph-service` 能输出正确的 nodes 和 edges。
- `log-service` 能按 level、task_id、agent_id 查询日志。
- 关键 task event 会同步发布实时事件。

集成测试：

- 创建 A、B、C，其中 C 依赖 A 和 B。
- agent-1 领取 A，agent-2 领取 B。
- A、B 完成后，C 才变为 ready。
- C 完成后项目状态显示全部 done。
- Web API `/api/task-graph` 返回完整依赖图。
- SSE 客户端能收到任务状态变更和 log.created 事件。
- MCP tool 和 HTTP API 调用同一 service 后得到一致状态。

验收标准：

- MCP server 可被 MCP client 启动。
- 数据库 schema、migration 和查询统一由 Drizzle ORM 管理。
- 主 agent 可通过 `claim_next_task` 获取剩余任务。
- 多 agent 并发调用不会重复领取任务。
- 所有任务状态变更都有事件记录。
- 可以从 `project_status` 看出剩余任务、阻塞任务和进行中任务。
- Web 前端可以实时展示总进度、任务图、任务详情、agent 状态和日志。
- 任务图能以流程图/脑图形式展示依赖和状态变化。
- 日志系统支持结构化输出、文件留存、数据库查询和敏感字段过滤。

## Assumptions

- 默认实现为通用 MCP 服务，不绑定具体业务仓库。
- 默认数据库为 SQLite，适合本地单机 agent 编排；通过 Drizzle ORM 保留未来迁移到 Postgres 的空间。
- 默认由主 agent 负责任务拆分和 subagent 创建，MCP Server 不直接调度模型或执行代码。
- 默认所有 tool 输入输出为 JSON，复杂字段如 capabilities、metadata、artifacts 使用 JSON 字符串或 ORM JSON 类型封装。
- 默认 Web Dashboard 面向本机使用，不做复杂多用户权限系统；如果需要远程访问，再增加认证和访问控制。
- 默认先实现最小可用版本：任务、依赖、领取、心跳、完成、失败、状态总览、实时任务图和基础日志查询。
