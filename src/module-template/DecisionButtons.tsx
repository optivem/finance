import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export interface DecisionLabels { accept: string; reject: string; undo: string; accepted: string; rejected: string }

/** Which action the AI suggests for a row. "none" = no suggestion: every button outlined, none louder than the other. */
export type Suggested = "accept" | "reject" | "other" | "none";

/**
 * One filled action per row (#135): the suggested action is filled, the others outlined. Class names keep `ok` / `no` / `alt`
 * (what the action is) and add `fill` / `out` (how loud it is). Use it for a row button that is not rendered by `DecisionButtons`.
 */
export const actionClass = (kind: "accept" | "reject" | "other", suggested: Suggested = "accept"): string =>
  `${kind === "accept" ? "ok" : kind === "reject" ? "no" : "alt"} ${emphasis(kind, suggested)}`;

/** Only the loudness part of `actionClass`, for a `Button` that already has its variant: "fill" or "out". */
export const emphasis = (kind: "accept" | "reject" | "other", suggested: Suggested = "accept"): "fill" | "out" => (kind === suggested ? "fill" : "out");

/**
 * One filled button per page (#135): the bulk "Confirm N selected", or Next when there is no bulk action, is `pageAction(true)`;
 * every other page-level button ("Open", "Open module", "Export") is `pageAction(false)` (outlined) or a link.
 */
export const pageAction = (filled: boolean): string => (filled ? "btn-fill" : "btn-out");

interface Props {
  /** null / undefined = still open. */
  decision?: "accepted" | "rejected" | null;
  labels: DecisionLabels;
  onAccept: () => void;
  onReject: () => void;
  onUndo: () => void;
  /** The AI's suggestion: only that button is filled. Default "accept" (as before #135); "none" = all outlined.
   *  The `other` node is the screen's own button: give it `actionClass("other", suggested)`. */
  suggested?: Suggested;
  /** Keep the buttons on one row at every width (e.g. CFO variance comments: Accept · Edit · Reject, Edit may be a text link). */
  oneRow?: boolean;
  /** A button the role may not press: greyed out (aria-disabled) but still clickable, so the refusal can be logged. */
  blocked?: { accept?: boolean; reject?: boolean; undo?: boolean };
  /** "Decide differently": extra button between accept and reject, and next to undo once decided. */
  other?: ReactNode;
  /** Shown under the open buttons (e.g. why a button is blocked). */
  note?: ReactNode;
  /** data-attributes for focus handling after a decision. */
  acceptAttrs?: Record<string, string>;
  undoAttrs?: Record<string, string>;
}

/** Accept / reject / decide differently / undo. Buttons are 40px or taller (see .ai-btns in template.css and the shell). */
export function DecisionButtons({ decision, labels, onAccept, onReject, onUndo, suggested = "accept", oneRow, blocked = {}, other, note, acceptAttrs, undoAttrs }: Props) {
  const b = (k: "accept" | "reject" | "undo") => (blocked[k] ? { "aria-disabled": true as const } : {});
  const cls = (k: "accept" | "reject") => `${emphasis(k, suggested)}${blocked[k] ? " blocked" : ""}`;
  return (
    <div className={`ai-btns${oneRow ? " one-row" : ""}`}>
      {decision ? (
        <>
          <span className={`tag ${decision === "accepted" ? "approved" : "rejected"}`}>{decision === "accepted" ? labels.accepted : labels.rejected}</span>
          {other}
          <Button variant="link" {...b("undo")} className={blocked.undo ? "blocked" : undefined} {...undoAttrs} onClick={onUndo}>{labels.undo}</Button>
        </>
      ) : (
        <>
          <Button variant="ok" {...b("accept")} className={cls("accept")} {...acceptAttrs} onClick={onAccept}>{labels.accept}</Button>
          {other}
          <Button variant="no" {...b("reject")} className={cls("reject")} onClick={onReject}>{labels.reject}</Button>
          {note}
        </>
      )}
    </div>
  );
}
