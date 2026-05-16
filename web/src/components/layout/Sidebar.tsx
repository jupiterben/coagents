import { GitBranch, Plus } from "lucide-react";

export function Sidebar({ onCreateTask }: { onCreateTask: () => void }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <GitBranch size={24} />
        <div>
          <strong>dev-manager</strong>
          <span>MCP task flow</span>
        </div>
      </div>
      <nav>
        <a href="#graph">Task Graph</a>
        <a href="#agents">Agents</a>
        <a href="#logs">Logs</a>
      </nav>
      <button className="primary-button" type="button" onClick={onCreateTask}>
        <Plus size={16} />
        New Task
      </button>
    </aside>
  );
}
