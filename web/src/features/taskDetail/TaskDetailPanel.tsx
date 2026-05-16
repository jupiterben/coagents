import { GitBranch, Loader2 } from "lucide-react";
import { EmptyState } from "../../components/common/EmptyState.js";
import { statusClass, statusLabels } from "../../domain/taskStatus.js";
import type { TaskDetail } from "../../types.js";
import { Timeline } from "./Timeline.js";

export function TaskDetailPanel({
  open,
  detail,
  loading,
  onClose
}: {
  open: boolean;
  detail?: TaskDetail;
  loading: boolean;
  onClose: () => void;
}) {
  return (
    <aside className={`detail-panel ${open ? "open" : ""}`}>
      <button className="close-button" type="button" onClick={onClose}>
        Close
      </button>
      {loading ? (
        <EmptyState icon={<Loader2 className="spin" />} title="Loading task" />
      ) : detail ? (
        <>
          <span className={`status-pill ${statusClass[detail.task.status]}`}>{statusLabels[detail.task.status]}</span>
          <h2>{detail.task.title}</h2>
          <p>{detail.task.description}</p>
          {detail.task.acceptanceCriteria ? <p className="criteria">{detail.task.acceptanceCriteria}</p> : null}

          <h3>Events</h3>
          <Timeline events={detail.events.slice(0, 20)} />

          <h3>Artifacts</h3>
          <div className="artifact-list">
            {detail.artifacts.length === 0 ? (
              <p className="muted">No artifacts yet.</p>
            ) : (
              detail.artifacts.map((artifact) => (
                <div className="artifact" key={artifact.id}>
                  <strong>{artifact.kind}</strong>
                  <code>{artifact.value}</code>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <EmptyState icon={<GitBranch />} title="Select a task" />
      )}
    </aside>
  );
}
