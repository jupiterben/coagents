import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerTools } from "./tools/register.js";
import type { TaskService } from "./services/task-service.js";

export function createMcpServer(taskService: TaskService): McpServer {
  const server = new McpServer({
    name: "dev-manager",
    version: "0.1.0"
  });

  registerTools(server, taskService);
  return server;
}
