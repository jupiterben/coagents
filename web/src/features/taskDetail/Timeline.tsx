import { formatTime } from "../../utils/date.js";
import type { TaskDetail } from "../../types.js";

export function Timeline({ events }: { events: TaskDetail["events"] }) {
  if (events.length === 0) {
    return <p className="muted">No events yet.</p>;
  }

  return (
    <div className="timeline">
      {events.map((event) => (
        <div className="timeline-item" key={event.id}>
          <strong>{event.eventType}</strong>
          <span>{formatTime(event.createdAt)}</span>
          {event.message ? <p>{event.message}</p> : null}
        </div>
      ))}
    </div>
  );
}
