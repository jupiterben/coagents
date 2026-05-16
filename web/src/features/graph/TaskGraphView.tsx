import { Background, Controls, MiniMap, ReactFlow } from "@xyflow/react";
import { useMemo } from "react";
import { minimapColor } from "../../domain/taskStatus.js";
import type { TaskGraph } from "../../types.js";
import { layoutGraph, type FlowNodeData } from "./graphLayout.js";
import { TaskNode } from "./TaskNode.js";

const nodeTypes = { task: TaskNode };

export function TaskGraphView({
  graph,
  onSelectTask
}: {
  graph: TaskGraph;
  selectedTaskId: string | null;
  onSelectTask: (taskId: string) => void;
}) {
  const { nodes, edges } = useMemo(() => layoutGraph(graph), [graph]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      fitView
      minZoom={0.35}
      maxZoom={1.5}
      onNodeClick={(_, node) => onSelectTask(node.id)}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable
    >
      <Background />
      <Controls />
      <MiniMap nodeColor={(node) => minimapColor((node.data as FlowNodeData).status)} pannable zoomable />
    </ReactFlow>
  );
}
