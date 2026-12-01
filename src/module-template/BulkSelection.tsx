import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

// Bulk selection of a review queue (#129): a checkbox per open row, "Select all open", and a bar with "Confirm N selected"
// that first shows a summary of what is about to happen. `SuggestionQueue` is built from these; any other queue reuses them.
// The bar only hands the ids to the screen: the screen decides each id through its decision hook (`decideMany` in
// useDecisions.ts), so every row gets its own audit entry and its own Undo.

export interface BulkSelection {
  /** Ids that may be picked now (open rows that are not flagged / low confidence). */
  pickable: string[];
  /** Picked ids that are still pickable (a row decided one by one drops out by itself). */
  selected: string[];
  count: number;
  isPicked: (id: string) => boolean;
  toggle: (id: string) => void;
  /** Pick all pickable rows (true) or none (false). */
  setAll: (on: boolean) => void;
  allPicked: boolean;
  clear: () => void;
}

/** Selection state of one queue. Pass the ids that may be picked now; the hook keeps only those. */
export function useBulkSelection(pickable: string[]): BulkSelection {
  const [picked, setPicked] = useState<string[]>([]);
  const key = pickable.join("\u0000");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const selected = useMemo(() => picked.filter((id) => pickable.includes(id)), [picked, key]);
  const toggle = useCallback((id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const setAll = useCallback((on: boolean) => setPicked(on ? pickable : []), [key]);
  const clear = useCallback(() => setPicked([]), []);
  return {
    pickable, selected, count: selected.length, toggle, setAll, clear,
    isPicked: (id) => selected.includes(id),
    allPicked: pickable.length > 0 && selected.length === pickable.length,
  };
}

/** The row checkbox (44px tap target). Renders nothing for a row that may not be picked. `label` names the row for screen readers. */
export function RowPick({ sel, id, label }: { sel: BulkSelection; id: string; label: string }) {
  const { t } = useTranslation();
  if (!sel.pickable.includes(id)) return null;
  return (
    <label className="ai-pick"><input type="checkbox" checked={sel.isPicked(id)} onChange={() => sel.toggle(id)} aria-label={`${t("template.pick")}: ${label}`} /></label>
  );
}

/** "Select all open": shown only when two or more rows may be picked. */
export function SelectAll({ sel, label }: { sel: BulkSelection; label?: string }) {
  const { t } = useTranslation();
  if (sel.pickable.length < 2) return null;
  return (
    <div className="q-bulk">
      <label><input type="checkbox" checked={sel.allPicked} onChange={(e) => sel.setAll(e.target.checked)} />{label ?? t("template.selectAll")}</label>
    </div>
  );
}

/** One line of the summary: what the row is and, optionally, a figure or detail on the right. */
export interface BulkItem { id: string; label: ReactNode; detail?: ReactNode }

interface BarProps {
  sel: BulkSelection;
  /** Summary lines for the picked ids (lines for other ids are ignored, so the screen may pass every row). */
  items: BulkItem[];
  /** The action for N rows: "Confirm 3 selected", "Mark 3 explained", "Send 3 selected", "Mark 3 filed". Default: Confirm N selected. */
  action?: (n: number) => string;
  /** Shown in the summary under the list, e.g. the first email for "Send N selected". */
  preview?: ReactNode;
  /** Shown in the summary above the buttons; default: every row gets its own audit entry and can be undone. */
  note?: ReactNode;
  /** false = no summary step: the bar's button acts at once. Default true. */
  summary?: boolean;
  /** Receives the picked ids; decide each of them (one audit entry per row). The selection is cleared afterwards. */
  onConfirm: (ids: string[]) => void;
}

/**
 * The bar under a queue with picked rows: "Clear selection" and the page's one filled button, `action(N)`. Pressing it
 * opens the summary (the rows, an optional preview), and only the summary's button acts. Sticky at the bottom on phones.
 */
export function BulkConfirmBar({ sel, items, action, preview, note, summary = true, onConfirm }: BarProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const n = sel.count;
  const label = action ? action(n) : t("template.confirmSelected", { count: n });
  const isOpen = open && n > 0;
  useEffect(() => { if (isOpen) head.current?.focus(); }, [isOpen]);

  const go = () => { const ids = sel.selected; setOpen(false); sel.clear(); onConfirm(ids); };
  const close = () => { setOpen(false); requestAnimationFrame(() => btn.current?.focus()); };
  const lines = items.filter((x) => sel.selected.includes(x.id));

  return (
    <div className="q-bulk-bar" hidden={n === 0} onKeyDown={(e) => { if (e.key === "Escape" && isOpen) close(); }}>
      {isOpen ? (
        <div className="q-bulk-sum" role="group" aria-live="polite">
          <h4 tabIndex={-1} ref={head}>{t("bulk.summary", { count: n })}</h4>
          {lines.length > 0 && <ul>{lines.map((x) => <li key={x.id}><span>{x.label}</span>{x.detail !== undefined && <b>{x.detail}</b>}</li>)}</ul>}
          {preview && <div className="q-bulk-preview"><p className="small muted">{t("bulk.preview")}</p>{preview}</div>}
          <p className="small muted">{note ?? t("bulk.entryEach")}</p>
          <div className="q-bulk-btns">
            <Button variant="ghost" onClick={close}>{t("template.cancel")}</Button>
            <Button variant="ok" className="fill" onClick={go}>{label}</Button>
          </div>
        </div>
      ) : (
        <>
          <Button variant="ghost" onClick={sel.clear}>{t("template.clearSelection")}</Button>
          <Button variant="ok" className="fill" ref={btn} onClick={() => (summary ? setOpen(true) : go())}>{label}</Button>
        </>
      )}
    </div>
  );
}
