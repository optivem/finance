import type { ReactNode } from "react";

export interface Kpi { label: string; value: ReactNode; tone?: "good" | "warn" | "ai" }

/** KPI tiles: a big number with a label. */
export function KpiTiles({ items }: { items: Kpi[] }) {
  return (
    <div className="kpis">
      {items.map((k) => (
        <div key={k.label} className={`kpi ${k.tone ?? ""}`}><span>{k.value}</span><small>{k.label}</small></div>
      ))}
    </div>
  );
}
