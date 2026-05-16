import type { TaskStatus } from "../types.js";

export const statusLabels: Record<TaskStatus, string> = {
  pending: "Pending",
  ready: "Ready",
  in_progress: "Running",
  blocked: "Blocked",
  review: "Review",
  done: "Done",
  failed: "Failed",
  cancelled: "Cancelled"
};

export const statusClass: Record<TaskStatus, string> = {
  pending: "status-pending",
  ready: "status-ready",
  in_progress: "status-running",
  blocked: "status-blocked",
  review: "status-review",
  done: "status-done",
  failed: "status-failed",
  cancelled: "status-cancelled"
};

export const statusOptions = Object.entries(statusLabels) as Array<[TaskStatus, string]>;

export function minimapColor(status: TaskStatus) {
  return {
    pending: "#8b95a5",
    ready: "#2474d9",
    in_progress: "#c98a08",
    blocked: "#d14343",
    review: "#805ad5",
    done: "#2f855a",
    failed: "#9b2c2c",
    cancelled: "#64748b"
  }[status];
}
