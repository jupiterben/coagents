import { afterEach, describe, expect, it } from "vitest";
import type { DatabaseHandle } from "../src/db/connection.js";
import { createTestService } from "./helpers.js";

let handle: DatabaseHandle | undefined;

afterEach(() => {
  handle?.close();
  handle = undefined;
});

describe("dependencies", () => {
  it("rejects dependency cycles", async () => {
    const test = createTestService();
    handle = test.handle;

    const a = await test.service.createTask({ title: "A", description: "A" });
    const b = await test.service.createTask({ title: "B", description: "B" });
    const c = await test.service.createTask({ title: "C", description: "C" });

    await test.service.addDependency(b.id, a.id);
    await test.service.addDependency(c.id, b.id);

    await expect(test.service.addDependency(a.id, c.id)).rejects.toMatchObject({
      code: "DEPENDENCY_CYCLE"
    });
  });
});
