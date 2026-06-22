import { Sidebar } from "../components/layout/Sidebar.js";
import { Topbar } from "../components/layout/Topbar.js";
import { AgentsPanel } from "../features/agents/AgentsPanel.js";
import { TaskGraphSection } from "../features/graph/TaskGraphSection.js";
import { LogsPanel } from "../features/logs/LogsPanel.js";
import { StatusStrip } from "../features/status/StatusStrip.js";
import { TaskDetailPanel } from "../features/taskDetail/TaskDetailPanel.js";
import { useDashboardData } from "../hooks/useDashboardData.js";
import { useRealtimeEvents } from "../hooks/useRealtimeEvents.js";

export function Dashboard() {
  const eventsConnected = useRealtimeEvents();
  const dashboard = useDashboardData();

  return (
    <div className="app-shell">
      <Sidebar
        onCreateTask={() =>
          dashboard.createTask.mutate({
            title: `Manual task ${new Date().toLocaleTimeString()}`,
            description: "Created from the dashboard",
            priority: 0,
            testCases: ["Open the task detail panel and confirm the task is visible."]
          })
        }
      />

      <main className="workspace">
        <Topbar eventsConnected={eventsConnected} />
        <StatusStrip status={dashboard.statusQuery.data} loading={dashboard.statusQuery.isLoading} />

        <TaskGraphSection
          graph={dashboard.filteredGraph}
          loading={dashboard.graphQuery.isLoading}
          selectedTaskId={dashboard.selectedTaskId}
          query={dashboard.query}
          statusFilter={dashboard.statusFilter}
          onQueryChange={dashboard.setQuery}
          onStatusFilterChange={dashboard.setStatusFilter}
          onSelectTask={dashboard.setSelectedTaskId}
        />

        <div className="lower-grid">
          <AgentsPanel agents={dashboard.agentsQuery.data ?? []} />
          <LogsPanel
            logs={dashboard.logsQuery.data ?? []}
            paused={dashboard.logsPaused}
            onTogglePaused={() => dashboard.setLogsPaused((value) => !value)}
          />
        </div>
      </main>

      <TaskDetailPanel
        open={Boolean(dashboard.selectedTaskId)}
        detail={dashboard.detailQuery.data}
        loading={dashboard.detailQuery.isFetching}
        onClose={() => dashboard.setSelectedTaskId(null)}
      />
    </div>
  );
}
