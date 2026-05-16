import type { Task, TaskGraph, TaskStatus } from "../../types.js";

export type StatusFilter = TaskStatus | "all";

export function filterGraph(graph: TaskGraph | undefined, tasks: Task[], query: string, status: StatusFilter): TaskGraph {
  if (!graph) {
    return { nodes: [], edges: [] };
  }

  const lowered = query.trim().toLowerCase();
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const nodes = graph.nodes.filter((node) => {
    const task = taskById.get(node.id);
    const matchesQuery = !lowered || node.label.toLowerCase().includes(lowered) || node.id.toLowerCase().includes(lowered);
    const matchesStatus = status === "all" || node.status === status || task?.status === status;
    return matchesQuery && matchesStatus;
  });
  const nodeIds = new Set(nodes.map((node) => node.id));

  return {
    nodes,
    edges: graph.edges.filter((edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target))
  };
}
