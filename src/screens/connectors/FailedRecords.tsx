import { useState } from "react";
import { formatDate } from "@/lib/format";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import type { AdminLogRow } from "@/lib/contracts";
import { clientName, isAnyClient } from "@/lib/clients";
import { failKey, failStates, TRANSLATED_SYSTEMS, type Connection, type FailedRecord, type FailState } from "@/lib/connectors";
import { cellKey, cellOf, entityOf, hubLink, useMappingBook, type Book } from "@/lib/mapping";
import { Button } from "@/components/ui/button";
import { Named } from "@/module-template/MappingUsed";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import { RecordHistory } from "@/module-template/RecordHistory";
import type { AuditRow } from "@/module-template/AuditLog";
import "./failed.css";

// Failed imports (#99): the list of records that did not fit, shared by the admin page's "Failed records" tab and the
// per-connector view. The store (records, counts, states) is in src/lib/connectors.ts; a state is saved in the admin state.

export type PutFail = (key: string, value: FailState, entry: Omit<AdminLogRow, "at" | "by">) => void;

/** Is the code of theirs now covered by a cell of the hub? (the same rule as the hub's open list) */
export function mappedNow(book: Book | null, f: FailedRecord): boolean {
  const m = f.map;
  if (!book || !m) return false;
  const e = entityOf(book, m.entity);
  return !!e?.rows.some((r) => r.type === m.type && cellOf(book, cellKey(m.entity, m.target, m.type, r.code))?.theirs.some((x) => x.code === m.code));
}

interface Props {
  records: FailedRecord[];
  decisions: Record<string, unknown>;
  list: Connection[];
  put: PutFail;
  /** The admin tab names client and system on every card; the per-connector view already is one. */
  showWho?: boolean;
  sysName: (system: string) => string;
  /** The admin log (#143): each card gets a "History (n)" disclosure with that record's fix and replay entries. */
  log?: AdminLogRow[];
}

const FAIL_ACTS = ["fixApplied", "replayed", "replayFailed"];

export function FailedRecords({ records, decisions, list, put, showWho, sysName, log }: Props) {
  const { t } = useTranslation("connectors");
  const { tx, locale } = useTx();
  const book = useMappingBook();
  const states = failStates(decisions);
  const [said, setSaid] = useState<{ id: string; text: string; tone: "ok" | "err" } | null>(null);
  const stamp = (d: string) => formatDate(d, locale, { year: false, time: true });

  const connOf = (f: FailedRecord) => list.find((c) => c.id === f.conn);
  const subjectOf = (f: FailedRecord) => { const c = connOf(f); return `${c?.client ?? ""}|${c?.system ?? ""}`; };
  const fixed = (f: FailedRecord) => (f.map ? mappedNow(book, f) : !!states[f.id]?.fixed);

  const applyFix = (f: FailedRecord) => {
    put(failKey(f.id), { ...states[f.id], fixed: true }, { id: f.id, action: "fixApplied", subject: subjectOf(f), client: connOf(f)?.client, detail: f.kind });
    setSaid({ id: f.id, text: t("fail.fixedFlash"), tone: "ok" });
  };
  const replay = (f: FailedRecord) => {
    const st = states[f.id] ?? {};
    const ok = fixed(f);
    put(failKey(f.id), ok ? { ...st, fixed: true, tries: (st.tries ?? 0) + 1, done: new Date().toISOString() } : { ...st, tries: (st.tries ?? 0) + 1 },
      { id: f.id, action: ok ? "replayed" : "replayFailed", subject: subjectOf(f), client: connOf(f)?.client, detail: String(f.count) });
    setSaid({ id: f.id, text: ok ? t("fail.replayOk", { count: f.count }) : "", tone: ok ? "ok" : "err" });
  };

  const history = (log ?? []).filter((e) => FAIL_ACTS.includes(e.action)).map((e, n): AuditRow => ({
    key: String(n), recordId: e.id, time: formatDate(e.at, locale, { year: false, time: true }), action: e.action, actionLabel: t(`fail.act.${e.action}`),
    tone: e.action === "replayFailed" ? "rejected" : "approved", by: tx(e.by),
  }));

  const seenText = (f: FailedRecord) => (f.seen === "" ? t("fail.empty") : f.seen);
  const names = (f: FailedRecord) => [f.ref, seenText(f), f.expected ?? "", f.map ? f.map.code : ""];
  const reasonKey = (f: FailedRecord) => `fail.reason.${f.kind}${f.seen === "" ? "Empty" : ""}`;
  const still = (f: FailedRecord) => (f.map ? <Named text={t("fail.stillMap")} names={[f.map.code]} /> : t("fail.stillFix"));

  if (records.length === 0) return <p className="muted" data-failed-none>{t("fail.none")}</p>;
  return (
    <ul className="fr-list" data-failed-list>
      {records.map((f) => {
        const st = states[f.id], done = !!st?.done, ok = fixed(f), c = connOf(f);
        const flash = said?.id === f.id ? said : null;
        // The code is theirs and not mapped yet, so the hub lists it under "Unmapped from imports" (step 2).
        const hub = f.map ? `${hubLink(f.map.entity, f.map.target, f.map.type, f.map.code)}#step-2` : null;
        const who = c && showWho ? `${isAnyClient(c.client) ? tx(clientName(c.client)) : c.client} · ${(TRANSLATED_SYSTEMS as readonly string[]).includes(c.system) ? sysName(c.system) : c.system}` : null;
        return (
          <li key={f.id} className={`fr-card ${done ? "done" : ""}`} data-failed={f.id} data-state={done ? "replayed" : "waiting"}>
            <div className="fr-top">
              <strong className="fr-who">{who ?? t(`fail.kind.${f.kind}`)}</strong>
              <span className={`tag ${done ? "approved" : "warn"}`} data-failed-state>{done ? t("fail.stReplayed") : t("fail.stWaiting")}</span>
            </div>
            {who && <p className="small muted">{t(`fail.kind.${f.kind}`)} · {stamp(f.at)}</p>}
            {!who && <p className="small muted">{stamp(f.at)}</p>}
            <ValidationIssue tone={done ? "warn" : "bad"} issue={f.kind} source="import" field={t("fail.what")} seen={f.seen} expected={f.expected ?? t(f.map ? "fail.expected.map" : "fail.expected.supplier")}
              reason={<Named text={t(reasonKey(f))} names={names(f)} />} />
            <p className="small" data-count={f.count}>{t("fail.count", { count: f.count })}</p>
            {!done && (
              <div className="fr-fix">
                <p><b>{t("fail.fix")}:</b> <Named text={t(`fail.fixes.${f.kind}`)} names={names(f)} /></p>
                {hub && (ok
                  ? <p className="small"><span className="tag approved" data-fix-found>{t("fail.mappedTag")}</span> {t("fail.mappedLead")}</p>
                  : <p><Link className="fr-link" to={hub} data-hub={f.id}>{t("fail.openHub")}</Link></p>)}
                {!hub && (ok
                  ? <p className="small"><span className="tag approved" data-fix-found>{t("fail.fixedTag")}</span> {t("fail.fixedLead")}</p>
                  : <div className="fr-row"><Button className="fr-btn" onClick={() => applyFix(f)} data-apply={f.id}>{t(`fail.apply.${f.kind}`)}</Button><small className="muted">{t("fail.applySim")}</small></div>)}
                <div className="fr-row">
                  <Button variant="primary" className="fr-btn" onClick={() => replay(f)} data-replay={f.id}>{t("fail.replay", { count: f.count })}</Button>
                  <small className="muted">{t("fail.replaySim")}</small>
                </div>
                {(st?.tries ?? 0) > 0 && !ok && <p className="fr-err" role="alert" data-replay-failed={f.id}>{t("fail.replayFail", { tries: st!.tries })} <Named text={t(reasonKey(f))} names={names(f)} /> {still(f)}</p>}
              </div>
            )}
            {done && <p className="small" data-replayed={f.id}>{t("fail.replayedAt", { at: stamp(st!.done!), count: f.count })}</p>}
            <RecordHistory rows={history} id={f.id} />
            <p className="fr-flash small" role="status" aria-live="polite">{flash?.tone === "ok" ? flash.text : ""}</p>
          </li>
        );
      })}
    </ul>
  );
}
