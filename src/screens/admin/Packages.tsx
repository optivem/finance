import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { Button } from "@/components/ui/button";
import { clientName, type AnyClientId } from "@/lib/clients";
import type { AdminLogRow } from "@/lib/contracts";
import {
  ADDONS, BASES, PACKAGES, PACKAGE_CLIENTS, TODAY, changeProblem, changesOf, mayChangePackages, modulesOf, packageFee, packageOf, pkgKey,
  type AddonId, type BaseId, type PackageChange, type Subscription,
} from "@/lib/packages";
import type { Who } from "@/lib/session";
import { KpiTiles } from "@/module-template/KpiTiles";
import { StepActions, StepHeading } from "@/module-template/ModulePage";
import { roleText } from "./words";

type Put = (key: string | null, value: unknown, entry: Omit<AdminLogRow, "at" | "by">) => void;

/** The words of a package: "Plus bookkeeping + Payroll + Client portal". */
export const pkgName = (t: (k: string) => string, s: Subscription) => [t(`pkg.name.${s.base}`), ...s.addons.map((a) => t(`pkg.name.${a}`))].join(" + ");

/**
 * Packages tab (#112): the packages and add-ons with their monthly fees, how many clients use each, and per client the
 * package in force, its start and any change waiting for its date. The super administrator and partners change a
 * package with an effective date (simulated, logged); the client view, the client setup and billing (#92) follow it.
 */
export function PackagesTab({ decisions, put, who, money, day }: {
  decisions: Record<string, unknown>; put: Put; who: Who | null; money: (n: number) => string; day: (iso: string) => string;
}) {
  const { t } = useTranslation("admin");
  const { tx } = useTx();
  const [edit, setEdit] = useState<AnyClientId | null>(null);
  const [base, setBase] = useState<BaseId>("basic");
  const [addons, setAddons] = useState<AddonId[]>([]);
  const [from, setFrom] = useState(TODAY);
  const [err, setErr] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const allowed = mayChangePackages(who);
  const tn = (k: string) => t(k);

  const now = PACKAGE_CLIENTS.map((c) => ({ c, p: packageOf(c, decisions) }));
  // Counts and fees cover the packages in force: a new client whose start is still ahead is not counted yet.
  const users = (id: BaseId | AddonId) => now.filter(({ p }) => p.start <= TODAY).filter(({ p }) => p.base === id || p.addons.includes(id as AddonId)).length;
  const total = now.filter(({ p }) => p.start <= TODAY).reduce((n, { p }) => n + packageFee(p), 0);

  const start = (c: AnyClientId) => { const p = packageOf(c, decisions); setEdit(c); setBase(p.base); setAddons(p.addons); setFrom(TODAY); setErr(null); setSaid(""); };
  const editor = (c: AnyClientId) => {
    const before = packageOf(c, decisions, from);
    const next: PackageChange = { base, addons: ADDONS.filter((a) => addons.includes(a)), from };
    const gained = modulesOf(next).filter((m) => !modulesOf(before).includes(m));
    const lost = modulesOf(before).filter((m) => !modulesOf(next).includes(m));
    const apply = () => {
      const p = changeProblem(c, next, decisions);
      if (p) { setErr(t(`pkg.${p.key}`, { got: p.got, min: p.min ? day(p.min) : "" })); return; }
      const list = changesOf(c, decisions).slice(1);
      put(pkgKey(c), [...list, next], { id: pkgKey(c), action: "packageChanged", subject: c, client: c, detail: `${[before.base, ...before.addons].join("+")}>${[next.base, ...next.addons].join("+")}@${from}` });
      setSaid(t(from > TODAY ? "pkg.savedLater" : "pkg.saved", { client: tx(clientName(c)), date: day(from) }));
      setEdit(null);
    };
    const toggle = (a: AddonId, on: boolean) => { setAddons((x) => (on ? [...x, a] : x.filter((y) => y !== a))); setErr(null); };
    return (
      <div className="ad-ed card" data-pkg-editor={c}>
        <fieldset className="ad-fs">
          <legend>{t("pkg.base")}</legend>
          {BASES.map((b) => (
            <label key={b} className="ad-opt">
              <input type="radio" name={`base-${c}`} value={b} checked={base === b} onChange={() => { setBase(b); setErr(null); }} data-pkg-base={b} />
              <span>{t(`pkg.name.${b}`)} <small className="muted">{t("pkg.perMonth", { fee: money(PACKAGES[b].fee) })}</small></span>
            </label>
          ))}
        </fieldset>
        <fieldset className="ad-fs">
          <legend>{t("pkg.addons")}</legend>
          {ADDONS.map((a) => (
            <label key={a} className="ad-opt">
              <input type="checkbox" checked={addons.includes(a)} onChange={(e) => toggle(a, e.target.checked)} data-pkg-addon={a} />
              <span>{t(`pkg.name.${a}`)} <small className="muted">{t("pkg.perMonth", { fee: money(PACKAGES[a].fee) })}</small></span>
            </label>
          ))}
        </fieldset>
        <div className="ad-fields">
          <div className="ad-field">
            <label htmlFor={`pkg-d-${c}`}>{t("pkg.from")}</label>
            <input id={`pkg-d-${c}`} type="date" value={from} aria-invalid={!!err} onChange={(e) => { setFrom(e.target.value); setErr(null); }} data-pkg-from />
          </div>
        </div>
        <h4 className="ad-h4">{t("perm.preview")}</h4>
        <ul className="ad-fx" data-preview>
          <li>{t("pkg.fxFee", { before: money(packageFee(before)), after: money(packageFee(next)) })}</li>
          {gained.map((m) => <li key={m}>{t("pkg.fxGain", { module: t(`perm.mod.${m}`) })}</li>)}
          {lost.map((m) => <li key={m}>{t("pkg.fxLose", { module: t(`perm.mod.${m}`) })}</li>)}
        </ul>
        {err && <p className="ad-err" role="alert" data-pkg-error>{err}</p>}
        <div className="ad-ctl">
          <Button variant="primary" className="ad-mini" onClick={apply} data-pkg-apply>{t("perm.apply")}</Button>
          <Button className="ad-mini" onClick={() => setEdit(null)}>{t("perm.cancel")}</Button>
        </div>
        <p className="muted small">{t("pkg.simulated")}</p>
      </div>
    );
  };

  return (
    <>
      <StepHeading title={t("pkg.title")} lead={t("pkg.lead")} />
      <p className="ad-flash" role="status" aria-live="polite">{said}</p>
      {!allowed && who && <p className="ad-note" data-pkg-denied>{t("pkg.denied", { role: roleText(t, who.side === "admin" ? "admin" : who.side === "firm" ? who.role : `client-${who.role}`) })}</p>}
      <KpiTiles items={[
        { label: t("pkg.kClients"), value: now.filter(({ p }) => p.start <= TODAY).length },
        { label: t("pkg.kFees"), value: money(total), tone: "good" },
        { label: t("pkg.kWaiting"), value: now.filter(({ p }) => p.next).length, tone: "ai" },
      ]} />
      <ul className="ad-cards" data-pkg-summary>
        {[...BASES, ...ADDONS].map((id) => (
          <li key={id} className="ad-card" data-pkg={id}>
            <div className="ad-card-top"><strong>{t(`pkg.name.${id}`)}</strong><span className="tag">{t(PACKAGES[id].kind === "base" ? "pkg.kindBase" : "pkg.kindAddon")}</span></div>
            <p className="small">{t("pkg.perMonth", { fee: money(PACKAGES[id].fee) })} · <b data-pkg-count={id}>{t("pkg.clients", { count: users(id) })}</b></p>
            <p className="small muted">{PACKAGES[id].modules.map((m) => t(`perm.mod.${m}`)).join(", ")}</p>
          </li>
        ))}
      </ul>
      <p className="muted small">{t("pkg.billing")}</p>
      <h3 className="ad-h3">{t("pkg.perClient")}</h3>
      <ul className="ad-cards" data-pkg-clients>
        {now.map(({ c, p }) => (
          <li key={c} className="ad-card" data-pkg-client={c}>
            <div className="ad-card-top"><strong>{tx(clientName(c))}</strong><span className="tag approved" data-fee>{t("pkg.perMonth", { fee: money(packageFee(p)) })}</span></div>
            <p className="small" data-pkg-now>{pkgName(tn, p)}</p>
            <p className="small muted">{t(p.start > TODAY ? "pkg.starts" : "pkg.since", { start: day(p.start), since: day(p.since) })}</p>
            {p.next && <p className="small" data-pkg-next><span className="tag warn">{t("pkg.next", { date: day(p.next.from) })}</span> {pkgName(tn, p.next)}</p>}
            <div className="ad-ctl">
              <Button className="ad-mini" disabled={!allowed} aria-expanded={edit === c} onClick={() => (edit === c ? setEdit(null) : start(c))} data-pkg-change={c}>{t("pkg.change")}</Button>
            </div>
            {edit === c && editor(c)}
          </li>
        ))}
      </ul>
      <StepActions />
    </>
  );
}
