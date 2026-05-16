import { GitBranch, ListFilter, Loader2, Search } from "lucide-react";
import { statusOptions } from "../../domain/taskStatus.js";
import type { TaskGraph, TaskStatus } from "../../types.js";
import { EmptyState } from "../../components/common/EmptyState.js";
import { TaskGraphView } from "./TaskGraphView.js";
import type { StatusFilter } from "./graphFilters.js";

export function TaskGraphSection({
  graph,
  loading,
  selectedTaskId,
  query,
  statusFilter,
  onQueryChange,
  onStatusFilterChange,
  onSelectTask
}: {
  graph: TaskGraph;
  loading: boolean;
  selectedTaskId: string | null;
  query: string;
  statusFilter: StatusFilter;
  onQueryChange: (query: string) => void;
  onStatusFilterChange: (status: StatusFilter) => void;
  onSelectTask: (taskId: string) => void;
}) {
  return (
    <section id="graph" className="graph-section">
      <div className="toolbar">
        <label className="search-box">
          <Search size={16} />
          <input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Search tasks" />
        </label>
        <label className="select-box">
          <ListFilter size={16} />
          <select value={statusFilter} onChange={(event) => onStatusFilterChange(event.target.value as TaskStatus | "all")}>
            <option value="all">All states</option>
            {statusOptions.map(([status, label]) => (
              <option key={status} value={status}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="graph-frame">
        {loading ? (
          <EmptyState icon={<Loader2 className="spin" />} title="Loading graph" />
        ) : graph.nodes.length === 0 ? (
          <EmptyState icon={<GitBranch />} title="No matching tasks" />
        ) : (
          <TaskGraphView graph={graph} selectedTaskId={selectedTaskId} onSelectTask={onSelectTask} />
        )}
      </div>
    </section>
  );
}
