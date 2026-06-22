import type { FastifyInstance, FastifyReply } from "fastify";
import type { TaskService } from "../services/task-service.js";
import { ServiceError } from "../services/errors.js";
import { eventBus } from "../realtime/event-bus.js";

function handleError(error: unknown, reply: FastifyReply) {
  if (error instanceof ServiceError) {
    return reply.status(error.statusCode).send({
      error: {
        code: error.code,
        message: error.message
      }
    });
  }

  return reply.status(500).send({
    error: {
      code: "INTERNAL_ERROR",
      message: error instanceof Error ? error.message : "internal error"
    }
  });
}

export function registerHttpRoutes(app: FastifyInstance, service: TaskService): void {
  app.get("/healthz", async () => ({ ok: true }));

  app.get("/api/status", async (_request, reply) => {
    try {
      return await service.projectStatus();
    } catch (error) {
      return handleError(error, reply);
    }
  });

  app.get<{
    Querystring: { status?: string; limit?: string; offset?: string };
  }>("/api/tasks", async (request, reply) => {
    try {
      return await service.listTasks({
        status: request.query.status as never,
        limit: request.query.limit ? Number(request.query.limit) : undefined,
        offset: request.query.offset ? Number(request.query.offset) : undefined
      });
    } catch (error) {
      return handleError(error, reply);
    }
  });

  app.post<{
    Body: {
      title?: string;
      description?: string;
      priority?: number;
      type?: string;
      acceptanceCriteria?: string | null;
      docPaths?: string[];
      relatedFiles?: string[];
      testCases?: string[];
      testCommands?: string[];
    };
  }>("/api/tasks", async (request, reply) => {
    try {
      if (!request.body.title || !request.body.description) {
        return reply.status(400).send({
          error: {
            code: "VALIDATION_ERROR",
            message: "title and description are required"
          }
        });
      }

      return await service.createTask({
        title: request.body.title,
        description: request.body.description,
        priority: request.body.priority,
        type: request.body.type,
        acceptanceCriteria: request.body.acceptanceCriteria,
        docPaths: request.body.docPaths,
        relatedFiles: request.body.relatedFiles,
        testCases: request.body.testCases,
        testCommands: request.body.testCommands
      });
    } catch (error) {
      return handleError(error, reply);
    }
  });

  app.get<{ Params: { taskId: string } }>("/api/tasks/:taskId", async (request, reply) => {
    try {
      return await service.getTask(request.params.taskId);
    } catch (error) {
      return handleError(error, reply);
    }
  });

  app.get("/api/task-graph", async (_request, reply) => {
    try {
      return await service.taskGraph();
    } catch (error) {
      return handleError(error, reply);
    }
  });

  app.get("/api/agents", async (_request, reply) => {
    try {
      return await service.listAgents();
    } catch (error) {
      return handleError(error, reply);
    }
  });

  app.get<{
    Querystring: { level?: string; taskId?: string; agentId?: string; source?: string; limit?: string; offset?: string };
  }>("/api/logs", async (request, reply) => {
    try {
      return await service.listLogs({
        level: request.query.level as never,
        taskId: request.query.taskId,
        agentId: request.query.agentId,
        source: request.query.source,
        limit: request.query.limit ? Number(request.query.limit) : undefined,
        offset: request.query.offset ? Number(request.query.offset) : undefined
      });
    } catch (error) {
      return handleError(error, reply);
    }
  });

  app.get("/api/events", async (request, reply) => {
    reply.raw.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive"
    });
    reply.raw.write(": connected\n\n");

    const unsubscribe = eventBus.subscribe((event) => {
      reply.raw.write(`id: ${event.eventId}\n`);
      reply.raw.write(`event: ${event.eventType}\n`);
      reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
    });
    const heartbeat = setInterval(() => {
      reply.raw.write(": heartbeat\n\n");
    }, 15000);

    request.raw.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });
}
