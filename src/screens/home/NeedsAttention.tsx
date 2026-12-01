import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, DEMO_RESET_EVENT } from "@/lib/api";
import { formatInt } from "@/lib/format";
import { useTx } from "@/i18n/useTx";
import { EmptyState } from "@/module-template/EmptyState";

type Queue = { state: { items?: { id: string }[]; decisions?: Record<string, unknown> } | null; data: { AI: { id: string }[] } };
const pending = (q: Queue) => (q.state?.items ?? q.data.AI).filter((a) => !q.state?.decisions?.[a.id]).length;

/** "Needs attention" (#79 item 5): open items per review queue, each linking into its decision step. */
export function NeedsAttention() {
  const { t } = useTranslation("home");
  const { locale } = useTx();
  const [n, setN] = useState<{ bank: number; invoices: number } | null>(null);
  useEffect(() => {
    let on = true;
    const load = () => Promise.all([api.bankReconciliation.get(), api.supplierInvoices.get()])
      .then(([b, s]) => { if (on) setN({ bank: pending(b as unknown as Queue), invoices: pending(s as unknown as Queue) }); })
      .catch(() => { /* the card stays hidden */ });
    void load();
    window.addEventListener(DEMO_RESET_EVENT, load);
    return () => { on = false; window.removeEventListener(DEMO_RESET_EVENT, load); };
  }, []);
  if (!n) return null;
  const rows = [
    { key: "bank", count: n.bank, to: "/bank-reconciliation/#step-4", label: t("attention.bank") },
    { key: "invoices", count: n.invoices, to: "/supplier-invoices/#step-4", label: t("attention.invoices") },
  ].filter((r) => r.count > 0);
  return (
    <div className="card" data-attention>
      <h2 className="as-h3">{t("attention.title")}</h2>
      {rows.length === 0 ? <EmptyState title={t("attention.clear")} /> : (
        <ul className="attn">
          {rows.map((r) => (
            <li key={r.key}><Link to={r.to}><span>{r.label}</span><b className="tag warn">{formatInt(r.count, locale)}</b></Link></li>
          ))}
        </ul>
      )}
    </div>
  );
}
