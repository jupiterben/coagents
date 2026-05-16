import { Radio } from "lucide-react";

export function Topbar({ eventsConnected }: { eventsConnected: boolean }) {
  return (
    <header className="topbar">
      <div>
        <h1>Task Graph</h1>
        <p>Live task dependencies, execution state, agents, and logs.</p>
      </div>
      <div className={`connection ${eventsConnected ? "online" : "offline"}`}>
        <Radio size={16} />
        {eventsConnected ? "Live" : "Reconnecting"}
      </div>
    </header>
  );
}
