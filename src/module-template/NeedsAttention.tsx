import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, DECISION_SAVED_EVENT, DEMO_RESET_EVENT } from "@/lib/api";
import { formatInt } from "@/lib/format";
import { useTx } from "@/i18n/useTx";
import { EmptyState } from "./EmptyState";
import "./attention.css";

/** The review queues whose open items count as "needs attention", with the step that decides them. */
export const ATTENTION = [
  { key: "bank", slug: "bank-reconciliation", step: 4 },
  { key: "invoices", slug: "supplier-invoices", step: 4 },
  { key: "comments", slug: "cfo-dashboard", step: 3 },
  { key: "journal", slug: "journal-entry-testing", step: 3 },
] as const;
export type AttentionKey = (typeof ATTENTION)[number]["key"];
export type AttentionCounts = Record<AttentionKey, number>;

type Queue = { state: { items?: { id: string }[]; decisions?: Record<string, unknown> } | null; data: { AI: { id: string }[] } };
type Decided = { state: { decisions?: Record<string, unknown> } | null };
const open = (ids: string[], s: Decided["state"]) => ids.filter((id) => !s?.decisions?.[id]).length;
const queueOpen = (q: Queue) => open((q.state?.items ?? q.data.AI).map((a) => a.id), q.state);

async function load(): Promise<AttentionCounts> {
  const [b, s, c, j] = await Promise.all([api.bankReconciliation.get(), api.supplierInvoices.get(), api.cfoDashboard.get(), api.journalEntryTesting.get()]);
  // CFO: a variance gets an AI comment when it is above both thresholds (the same rule as the dashboard's logic.ts).
  const { DATA, THR } = c.data;
  const flagged = DATA.flatMap((cl) => (["rev", "cogs", "staff", "other"] as const)
    .filter((l) => { const d = cl.act[l] - cl.bud[l]; return Math.abs((d / cl.bud[l]) * 100) > THR.pct && Math.abs(d) > THR.rsd; })
    .map((l) => `${cl.id}-${l}`));
  return {
    bank: queueOpen(b as unknown as Queue), invoices: queueOpen(s as unknown as Queue),
    comments: open(flagged, c.state as Decided["state"]), journal: open(j.data.FLAGS.map((f) => f.id), j.state as Decided["state"]),
  };
}

/** Open items per review queue (#117), reloaded after every saved decision, after "Reset demo data" and when `skip` turns off. */
export function useAttention(skip = false): AttentionCounts | null {
  const [n, setN] = useState<AttentionCounts | null>(null);
  useEffect(() => {
    if (skip) return;
    let on = true;
    const reload = () => { load().then((x) => { if (on) setN(x); }).catch(() => { /* counts stay as they were */ }); };
    reload();
    window.addEventListener(DEMO_RESET_EVENT, reload);
    window.addEventListener(DECISION_SAVED_EVENT, reload);
    return () => { on = false; window.removeEventListener(DEMO_RESET_EVENT, reload); window.removeEventListener(DECISION_SAVED_EVENT, reload); };
  }, [skip]);
  return skip ? null : n;
}

/** "Needs attention" (#79 item 5, #117): open items per review queue, each linking into its decision step. Home, CFO dashboard, journal entry testing. */
export function NeedsAttention() {
  const { t } = useTranslation();
  const { locale } = useTx();
  const { pathname } = useLocation();
  const n = useAttention();
  if (!n) return null;
  const here = pathname.split("/").filter(Boolean)[0] ?? "";
  const rows = ATTENTION.filter((q) => n[q.key] > 0);
  return (
    <div className="card" data-attention>
      <h2 className="as-h3">{t("attention.title")}</h2>
      {rows.length === 0 ? <EmptyState title={t("attention.clear")} /> : (
        <ul className="attn">
          {rows.map((q) => (
            <li key={q.key} data-attention-row={q.key}>
              <Link to={`/${q.slug}/#step-${q.step}`} aria-current={q.slug === here ? "page" : undefined}><span>{t(`attention.${q.key}`)}</span><b className="tag warn">{formatInt(n[q.key], locale)}</b></Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
