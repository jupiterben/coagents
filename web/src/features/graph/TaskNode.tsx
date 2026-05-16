import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { statusClass, statusLabels } from "../../domain/taskStatus.js";
import type { FlowNodeData } from "./graphLayout.js";

export function TaskNode({ data, selected }: NodeProps<Node<FlowNodeData>>) {
  return (
    <div className={`task-node ${statusClass[data.status]} ${selected ? "selected" : ""}`}>
      <Handle type="target" position={Position.Left} />
      <div className="node-title">{data.label}</div>
      <div className="node-meta">
        <span>{statusLabels[data.status]}</span>
        <span>P{data.priority}</span>
      </div>
      {data.agentId ? <div className="node-agent">{data.agentId}</div> : null}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
