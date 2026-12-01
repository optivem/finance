import type { ReactNode } from "react";

/** One empty / all-clear state (#79 item 10): one sentence, the totals that were decided, the next action. Styles: .done-card in template.css. */
export function EmptyState({ title, text, totals, action }: { title: string; text?: ReactNode; totals?: { label: string; value: ReactNode }[]; action?: ReactNode }) {
  return (
    <div className="done-card" role="status">
      <h3><span aria-hidden="true">✓</span> {title}</h3>
      {text && <p>{text}</p>}
      {totals && totals.length > 0 && <ul className="done-totals">{totals.map((x) => <li key={x.label}>{x.label}: <b>{x.value}</b></li>)}</ul>}
      {action && <div className="done-next">{action}</div>}
    </div>
  );
}
