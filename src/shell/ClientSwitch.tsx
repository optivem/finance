import { useId } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { CLIENTS } from "@/lib/clients";
import { isClientId, setClient, useClientChoice } from "@/lib/clientChoice";
import { usePeriodSignOff } from "@/lib/period";

/** Shell bar (#128): the client the firm works on, "All clients" or one client; the same choice on every screen. */
export function ClientSwitch() {
  const { t } = useTranslation();
  const { tx } = useTx();
  const id = useId();
  const choice = useClientChoice();
  return (
    <div className="shell-client">
      <label className="sr-only" htmlFor={id}>{t("clientSwitch.label")}</label>
      <select id={id} value={choice} data-client-switch onChange={(e) => setClient(isClientId(e.target.value) ? e.target.value : "all")}>
        <option value="all">{t("clientSwitch.all")}</option>
        {CLIENTS.map((c) => <option key={c.id} value={c.id}>{tx(c.name)}</option>)}
      </select>
    </div>
  );
}

/** Shell bar (#128): the period, read-only. "Nov 2026 · open" until month-end close is signed off, then "locked". */
export function PeriodChip() {
  const { t } = useTranslation();
  const locked = !!usePeriodSignOff();
  const label = t("clientSwitch.period"), state = t(locked ? "clientSwitch.locked" : "clientSwitch.open");
  return (
    <Link className={`shell-period${locked ? " locked" : ""}`} to="/month-end-close/#step-4" data-period={locked ? "locked" : "open"}
      aria-label={t("clientSwitch.periodTitle", { label, state })} title={t("clientSwitch.periodTitle", { label, state })}>
      <span>{label} · {state}</span>
    </Link>
  );
}
