import { Server } from "lucide-react";
import { PanelHeader } from "../../components/common/PanelHeader.js";
import type { Agent } from "../../types.js";
import { formatTime } from "../../utils/date.js";

export function AgentsPanel({ agents }: { agents: Agent[] }) {
  return (
    <section className="panel" id="agents">
      <PanelHeader icon={<Server size={18} />} title="Agents" />
      <div className="agent-list">
        {agents.length === 0 ? (
          <p className="muted">No agents have checked in yet.</p>
        ) : (
          agents.map((agent) => (
            <div className="agent-row" key={agent.id}>
              <strong>{agent.name ?? agent.id}</strong>
              <span>{agent.lastSeenAt ? formatTime(agent.lastSeenAt) : "Never seen"}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
