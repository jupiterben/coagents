import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import Fastify from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import { createApp } from "./app.js";
import { registerHttpRoutes } from "./http/routes.js";

const appContext = createApp();
const app = Fastify({
  logger: {
    level: appContext.config.logLevel
  }
});

await app.register(cors, { origin: false });
registerHttpRoutes(app, appContext.taskService);

const webDir = resolve(appContext.config.webDir);
if (existsSync(join(webDir, "index.html"))) {
  await app.register(fastifyStatic, {
    root: webDir,
    prefix: "/"
  });

  app.setNotFoundHandler((request, reply) => {
    if (request.method === "GET" && !request.url.startsWith("/api/") && request.url !== "/healthz") {
      return reply.sendFile("index.html");
    }

    return reply.status(404).send({
      error: {
        code: "NOT_FOUND",
        message: "Route not found"
      }
    });
  });
}

await app.listen({
  host: appContext.config.httpHost,
  port: appContext.config.httpPort
});

const shutdown = async () => {
  await app.close();
  appContext.close();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
