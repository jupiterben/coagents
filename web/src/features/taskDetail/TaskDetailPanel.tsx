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

          <TaskMetadata task={detail.task} />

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

function TaskMetadata({ task }: { task: TaskDetail["task"] }) {
  return (
    <div className="metadata-groups">
      <MetadataList title="Docs" items={task.docPaths} empty="No docs linked." />
      <MetadataList title="Files" items={task.relatedFiles} empty="No related files." />
      <MetadataList title="Test Cases" items={task.testCases} empty="No test cases defined." />
      <MetadataList title="Test Commands" items={task.testCommands} empty="No test commands." code />
    </div>
  );
}

function MetadataList({ title, items, empty, code = false }: { title: string; items: string[]; empty: string; code?: boolean }) {
  return (
    <section className="metadata-group">
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item}>{code ? <code>{item}</code> : item}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
