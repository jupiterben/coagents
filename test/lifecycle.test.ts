import { afterEach, describe, expect, it } from "vitest";
import type { DatabaseHandle } from "../src/db/connection.js";
import { createTestService } from "./helpers.js";

let handle: DatabaseHandle | undefined;

afterEach(() => {
  handle?.close();
  handle = undefined;
});

describe("task lifecycle", () => {
  it("creates and claims a ready task", async () => {
    const test = createTestService();
    handle = test.handle;

    const task = await test.service.createTask({
      title: "Implement database schema",
      description: "Create Drizzle schema and migrations",
      priority: 10
    });

    const ready = await test.service.listReadyTasks();
    expect(ready).toHaveLength(1);
    expect(ready[0]?.id).toBe(task.id);

    const claimed = await test.service.claimNextTask({ agentId: "agent-1", lockMinutes: 15 });
    expect(claimed?.id).toBe(task.id);
    expect(claimed?.status).toBe("in_progress");

    const status = await test.service.projectStatus();
    expect(status.inProgressCount).toBe(1);
  });

  it("stores task docs, related files, and test guidance", async () => {
    const test = createTestService();
    handle = test.handle;

    const task = await test.service.createTask({
      title: "Implement importer",
      description: "Add local file import",
      docPaths: ["docs/02-spec-prd/importer.md"],
      relatedFiles: ["src/main/importer.ts"],
      testCases: ["Import an EPUB file and verify it appears in the library."],
      testCommands: ["npm run lint", "npm run build"]
    });

    expect(task.docPaths).toEqual(["docs/02-spec-prd/importer.md"]);
    expect(task.relatedFiles).toEqual(["src/main/importer.ts"]);
    expect(task.testCases).toEqual(["Import an EPUB file and verify it appears in the library."]);
    expect(task.testCommands).toEqual(["npm run lint", "npm run build"]);
  });

  it("unlocks dependent tasks only after dependencies are done", async () => {
    const test = createTestService();
    handle = test.handle;

    const first = await test.service.createTask({ title: "A", description: "A" });
    const second = await test.service.createTask({ title: "B", description: "B" });
    await test.service.addDependency(second.id, first.id);

    expect((await test.service.listReadyTasks()).map((task) => task.id)).toEqual([first.id]);

    await test.service.claimNextTask({ agentId: "agent-1" });
    await test.service.completeTask({ taskId: first.id, agentId: "agent-1", summary: "done" });

    expect((await test.service.listReadyTasks()).map((task) => task.id)).toEqual([second.id]);
  });

  it("writes events and artifacts when completing a task", async () => {
    const test = createTestService();
    handle = test.handle;

    const task = await test.service.createTask({ title: "Task", description: "Task" });
    await test.service.claimNextTask({ agentId: "agent-1" });
    await test.service.completeTask({
      taskId: task.id,
      agentId: "agent-1",
      summary: "implemented",
      artifacts: [{ kind: "changed_files", value: "src/index.ts" }]
    });

    const detail = await test.service.getTask(task.id);
    expect(detail.task.status).toBe("done");
    expect(detail.events.map((event) => event.eventType)).toContain("task.completed");
    expect(detail.artifacts.map((artifact) => artifact.kind)).toContain("summary");
    expect(detail.artifacts.map((artifact) => artifact.kind)).toContain("changed_files");
  });
});
