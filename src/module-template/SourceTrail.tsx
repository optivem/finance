import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { clientById, type ClientId } from "@/lib/clients";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { hasTrail, trailOf } from "@/mocks/lineage";
import "./source-trail.css";

/**
 * "Where does this number come from" (#96): an (i) button next to an amount that opens the source trail, read-only:
 * our ledger line -> the ERP document (the client's own system) -> the SEF e-invoice or the bank statement line. Each hop shows
 * system, document number, date, amount and who changed it. The trail comes from `src/mocks/lineage.ts` by `figure` id;
 * a figure without lineage renders nothing. `amount` is the figure as shown, in `currency`.
 */
export function SourceTrail({ figure, amount, label, client = "c1", currency = "RSD" }: { figure: string; amount: number; label: string; client?: ClientId; currency?: string }) {
  const { t } = useTranslation();
  const { tx, locale } = useTx();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  if (!hasTrail(figure) || !amount) return null;
  const tr = trailOf(figure, amount, client);
  const money = (n: number) => `${new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} ${currency}`;
  const day = (iso: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
  const pct = (n: number) => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(n);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button ref={btn} type="button" className="st-info" data-trail={figure} aria-label={t("trail.open", { label })} title={t("trail.open", { label })} onClick={() => setOpen(true)}>
        <span aria-hidden="true">i</span>
      </button>
      {tr && (
        <DialogContent className="st-dialog" data-trail-dialog={figure} onCloseAutoFocus={(e) => { e.preventDefault(); btn.current?.focus(); }}>
          <div className="st-head">
            <DialogTitle className="st-title">{t("trail.title")}</DialogTitle>
            <DialogClose className="tp-close" aria-label={t("shell.close")}>✕</DialogClose>
          </div>
          <div className="st-body">
            <DialogDescription className="st-lead">
              <strong>{label}</strong> · {tx(clientById(client).name)}: <span className="st-num">{money(amount)}</span>
            </DialogDescription>
            <p className="st-sum">{t("trail.summary", { n: tr.postings, acc: tr.account, part: money(tr.traced), pct: pct(tr.share) })}</p>
            <ol className="st-hops">
              {tr.hops.map((h, i) => (
                <li key={h.system} className={`st-hop st-${h.system}`} data-hop={h.system}>
                  <div className="st-sys"><span className="st-step" aria-hidden="true">{i + 1}</span><b>{h.name ?? t(`trail.sys.${h.system}`)}</b><small>{t(`trail.what.${h.system === "erp" ? tr.kind : h.system}`)}</small></div>
                  <dl>
                    <dt>{t("trail.number")}</dt><dd className="mono">{h.system === "ledger" ? `${h.doc} · ${tr.account}` : h.row ? t("trail.row", { n: h.row, file: h.doc }) : h.doc}</dd>
                    <dt>{t("trail.date")}</dt><dd>{day(h.date)}</dd>
                    <dt>{t("trail.amount")}</dt><dd className="st-num">{money(h.amount)}</dd>
                    <dt>{t("trail.by")}</dt><dd>{t(`trail.byKey.${h.by.key}`, { who: h.by.who ? tx(h.by.who) : "" })}</dd>
                  </dl>
                </li>
              ))}
            </ol>
            {tr.hops.length < 3 && <p className="st-note">{t("trail.internal")}</p>}
            <p className="st-note">{t("trail.note")}</p>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
