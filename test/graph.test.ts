import { afterEach, describe, expect, it } from "vitest";
import type { DatabaseHandle } from "../src/db/connection.js";
import { createTestService } from "./helpers.js";

let handle: DatabaseHandle | undefined;

afterEach(() => {
  handle?.close();
  handle = undefined;
});

describe("task graph", () => {
  it("returns graph nodes and dependency edges", async () => {
    const test = createTestService();
    handle = test.handle;

    const a = await test.service.createTask({ title: "A", description: "A" });
    const b = await test.service.createTask({ title: "B", description: "B" });
    await test.service.addDependency(b.id, a.id);

    const graph = await test.service.taskGraph();
    expect(graph.nodes).toHaveLength(2);
    expect(graph.edges).toEqual([{ id: `${a.id}->${b.id}`, source: a.id, target: b.id }]);
  });
});
