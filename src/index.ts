import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { FastifyInstance } from "fastify";
import { createApp } from "./app.js";
import { createHttpServer, listenHttpServer } from "./http/server.js";
import { createMcpServer } from "./server.js";

const app = createApp();
const server = createMcpServer(app.taskService);
let httpServer: FastifyInstance | undefined;

if (app.config.startHttp) {
  httpServer = await createHttpServer(app);
  await listenHttpServer(httpServer, app);
}

const shutdown = async () => {
  await httpServer?.close();
  app.close();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());

await server.connect(new StdioServerTransport());
