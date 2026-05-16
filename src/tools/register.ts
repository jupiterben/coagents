import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { TaskService } from "../services/task-service.js";
import {
  blockSchema,
  claimTaskSchema,
  completeSchema,
  createTaskSchema,
  dependencySchema,
  failSchema,
  heartbeatSchema,
  listTasksSchema,
  releaseSchema,
  taskIdSchema
} from "./schemas.js";

function jsonContent(value: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(value, null, 2)
      }
    ]
  };
}

export function registerTools(server: McpServer, service: TaskService): void {
  server.registerTool(
    "create_task",
    { description: "Create a development task.", inputSchema: createTaskSchema },
    async (input) => jsonContent(await service.createTask(input))
  );

  server.registerTool(
    "list_tasks",
    { description: "List tasks by status.", inputSchema: listTasksSchema },
    async (input) => jsonContent(await service.listTasks(input))
  );

  server.registerTool(
    "get_task",
    { description: "Get a task with dependencies, events, artifacts, and logs.", inputSchema: taskIdSchema },
    async (input) => jsonContent(await service.getTask(input.taskId))
  );

  server.registerTool(
    "add_dependency",
    { description: "Add a dependency edge between tasks.", inputSchema: dependencySchema },
    async (input) => jsonContent(await service.addDependency(input.taskId, input.dependsOnTaskId))
  );

  server.registerTool(
    "list_ready_tasks",
    { description: "List tasks whose dependencies are done.", inputSchema: { limit: listTasksSchema.limit } },
    async (input) => jsonContent(await service.listReadyTasks(input.limit))
  );

  server.registerTool(
    "claim_next_task",
    { description: "Atomically claim the next ready task.", inputSchema: claimTaskSchema },
    async (input) => jsonContent(await service.claimNextTask(input))
  );

  server.registerTool(
    "heartbeat_task",
    { description: "Refresh a task lock for an agent.", inputSchema: heartbeatSchema },
    async (input) => jsonContent(await service.heartbeatTask(input))
  );

  server.registerTool(
    "release_task",
    { description: "Release a claimed task back to pending.", inputSchema: releaseSchema },
    async (input) => jsonContent(await service.releaseTask(input))
  );

  server.registerTool(
    "block_task",
    { description: "Mark a task as blocked.", inputSchema: blockSchema },
    async (input) => jsonContent(await service.blockTask(input))
  );

  server.registerTool(
    "complete_task",
    { description: "Complete a task and write artifacts.", inputSchema: completeSchema },
    async (input) => jsonContent(await service.completeTask(input))
  );

  server.registerTool(
    "fail_task",
    { description: "Mark a task as failed.", inputSchema: failSchema },
    async (input) => jsonContent(await service.failTask(input))
  );

  server.registerTool("project_status", { description: "Get project status." }, async () =>
    jsonContent(await service.projectStatus())
  );
}
