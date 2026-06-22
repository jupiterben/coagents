import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import type { AppContext } from "../app.js";
import { registerHttpRoutes } from "./routes.js";

export async function createHttpServer(appContext: AppContext): Promise<FastifyInstance> {
  const app = Fastify({
    logger: appContext.config.logLevel === "silent" ? false : { level: appContext.config.logLevel }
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

  return app;
}

export async function listenHttpServer(app: FastifyInstance, appContext: AppContext): Promise<void> {
  await app.listen({
    host: appContext.config.httpHost,
    port: appContext.config.httpPort
  });
}
