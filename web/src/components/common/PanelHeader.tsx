import type { ReactNode } from "react";

export function PanelHeader({ icon, title, action }: { icon: ReactNode; title: string; action?: ReactNode }) {
  return (
    <div className="panel-header">
      <h2>
        {icon}
        {title}
      </h2>
      {action}
    </div>
  );
}
