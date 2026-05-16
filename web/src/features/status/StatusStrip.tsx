import { Activity, AlertCircle, CheckCircle2, Clock3 } from "lucide-react";
import type { ReactNode } from "react";
import type { ProjectStatus } from "../../types.js";

export function StatusStrip({ status, loading }: { status?: ProjectStatus; loading: boolean }) {
  const completion = status && status.totalTasks > 0 ? Math.round((status.totals.done / status.totalTasks) * 100) : 0;

  return (
    <section className="status-strip">
      <Metric icon={<CheckCircle2 />} label="Complete" value={loading ? "..." : `${completion}%`} />
      <Metric icon={<Clock3 />} label="Ready" value={status?.readyCount ?? 0} />
      <Metric icon={<Activity />} label="Running" value={status?.inProgressCount ?? 0} />
      <Metric icon={<AlertCircle />} label="Blocked" value={status?.blockedTasks.length ?? 0} />
    </section>
  );
}

function Metric({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className="metric">
      {icon}
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}
