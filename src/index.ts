import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createApp } from "./app.js";
import { createMcpServer } from "./server.js";

const app = createApp();
const server = createMcpServer(app.taskService);

process.on("SIGINT", () => {
  app.close();
  process.exit(0);
});

process.on("SIGTERM", () => {
  app.close();
  process.exit(0);
});

await server.connect(new StdioServerTransport());
