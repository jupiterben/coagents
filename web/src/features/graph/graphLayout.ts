import { MarkerType, type Edge, type Node } from "@xyflow/react";
import dagre from "dagre";
import type { TaskGraph, TaskStatus } from "../../types.js";

export type FlowNodeData = {
  label: string;
  status: TaskStatus;
  priority: number;
  agentId: string | null;
};

export function layoutGraph(graph: TaskGraph): { nodes: Array<Node<FlowNodeData>>; edges: Edge[] } {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: "LR", nodesep: 64, ranksep: 90 });

  for (const node of graph.nodes) {
    dagreGraph.setNode(node.id, { width: 220, height: 96 });
  }

  for (const edge of graph.edges) {
    dagreGraph.setEdge(edge.source, edge.target);
  }

  dagre.layout(dagreGraph);

  return {
    nodes: graph.nodes.map((node) => {
      const position = dagreGraph.node(node.id) ?? { x: 0, y: 0 };
      return {
        id: node.id,
        type: "task",
        position: { x: position.x - 110, y: position.y - 48 },
        data: {
          label: node.label,
          status: node.status,
          priority: node.priority,
          agentId: node.agentId
        }
      };
    }),
    edges: graph.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      markerEnd: { type: MarkerType.ArrowClosed },
      className: "task-edge"
    }))
  };
}
