import type { ReactNode } from "react";
import { stateTone, type Tone, type WorkState } from "./tone";

/** A comparison under the value: "▲ 12% vs plan". `good` says whether the change is good news (colours the arrow and figure). */
export interface KpiDelta { value: ReactNode; vs: string; good?: boolean; dir?: "up" | "down" }

export interface Kpi {
  label: string;
  value: ReactNode;
  /** Unit next to the value (RSD, h, %, days). */
  unit?: string;
  delta?: KpiDelta;
  /** The state behind the tile ("0 / 15 done" = `{ done: 0, total: 15 }`): the edge tone is derived from it with `stateTone` and wins over `tone`. */
  state?: WorkState;
  /** Without a delta the tone shows as a thin top edge; with one it colours the comparison. The big number stays in ink.
   *  Prefer `state`; `tone` is for a tile that is not a piece of work (`ai` = an AI figure). */
  tone?: Tone | "ai";
}

/** Edge tone of a tile: from its state when it has one, else its own tone. */
export const kpiTone = (k: Pick<Kpi, "state" | "tone">): Tone | "ai" | undefined => (k.state ? stateTone(k.state) : k.tone);

/** KPI tiles (#79 item 4): label above, value with its unit, an optional comparison. */
export function KpiTiles({ items }: { items: Kpi[] }) {
  return (
    <div className="kpis">
      {items.map((k) => (
        <div key={k.label} className={`kpi ${kpiTone(k) ?? ""}`}>
          <span>{k.value}{k.unit && <span className="kpi-unit">{k.unit}</span>}</span>
          <small>{k.label}</small>
          {k.delta && (
            <p className="kpi-delta">
              <b className={k.delta.good === undefined ? undefined : k.delta.good ? "good" : "bad"}>
                {k.delta.dir && <span aria-hidden="true">{k.delta.dir === "up" ? "▲ " : "▼ "}</span>}{k.delta.value}
              </b>{" "}{k.delta.vs}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
