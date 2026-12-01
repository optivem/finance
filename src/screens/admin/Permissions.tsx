import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { Button } from "@/components/ui/button";
import { clientName } from "@/lib/clients";
import {
  LEVELS, LIMIT_MODULES, MODULES, PERM_ROLES, ROLE_SIDE, allows, conflictsOf, effectsOf, limitOf, permKey,
  type Cell, type Level, type Matrix, type ModuleId, type PermRole, type SodConflict,
} from "@/lib/permissions";
import type { AdminLogRow } from "@/lib/contracts";
import { StepActions, StepHeading } from "@/module-template/ModulePage";
import { personConflicts, type Person } from "./org";
import { GLYPH, cellText, effectText, roleText, type Words } from "./words";

type Put = (key: string | null, value: unknown, entry: Omit<AdminLogRow, "at" | "by">) => void;

/** Reads a limit typed by the admin: empty = no limit; otherwise a whole amount in RSD. */
export function parseLimit(raw: string): { ok: true; value: number | null } | { ok: false; got: string } {
  const v = raw.replace(/[\s.,']/g, "");
  if (!v) return { ok: true, value: null };
  if (!/^\d{1,12}$/.test(v) || +v < 1) return { ok: false, got: raw };
  return { ok: true, value: +v };
}

/**
 * Permissions tab (#115): the roles by modules matrix with approval limits, a change of one cell with its effect on the
 * people who hold the role (simulated, logged), separation-of-duties conflicts in seen / expected words (#108), and
 * "What can this person do?" with View as (#89). Phone: one card per role; from 768 px a table that scrolls in its card.
 */
export function PermissionsTab({ matrix, people, put, onViewAs, words }: {
  matrix: Matrix; people: Person[]; put: Put; onViewAs: (p: Person) => void; words: Words;
}) {
  const { t } = useTranslation("admin");
  const { tx } = useTx();
  const fid = useId();
  const [sel, setSel] = useState<{ role: PermRole; mod: ModuleId } | null>(null);
  const [level, setLevel] = useState<Level>("none");
  const [limitRaw, setLimitRaw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [who, setWho] = useState<string>(people.find((p) => p.name === "Marko Ilić")?.id ?? people[0]?.id ?? "");

  const open = (role: PermRole, mod: ModuleId) => {
    const c = matrix[role][mod];
    setSel({ role, mod }); setLevel(c.level);
    const lim = limitOf(c);
    setLimitRaw(typeof lim === "number" ? String(lim) : "");
    setErr(null); setSaid("");
    requestAnimationFrame(() => document.getElementById(`${fid}-ed`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };

  const sodText = (c: SodConflict) => t("perm.sod.text", { role: roleText(t, c.role), module: t(`perm.mod.${c.module}`), duty: t(`perm.sod.duty.${c.duty}`), level: t(`perm.level.${c.level}`) });
  const existing = conflictsOf(matrix);

  // ---- The cell editor ----
  const editor = () => {
    if (!sel) return null;
    const before = matrix[sel.role][sel.mod];
    const hasLimit = LIMIT_MODULES.includes(sel.mod) && allows(level, "approve");
    const lim = hasLimit ? parseLimit(limitRaw) : ({ ok: true, value: null } as const);
    const next: Cell = { level, ...(LIMIT_MODULES.includes(sel.mod) && allows(level, "approve") && lim.ok ? { limit: lim.value } : {}) };
    const fx = lim.ok ? effectsOf(before, next) : [];
    const holders = people.filter((p) => p.role === sel.role && p.active);
    const after = { ...matrix, [sel.role]: { ...matrix[sel.role], [sel.mod]: next } } as Matrix;
    const conflict = conflictsOf(after, [sel.role]).find((c) => c.module === sel.mod);
    const unchanged = lim.ok && fx.length === 0 && before.level === next.level;
    const apply = () => {
      if (!lim.ok) { setErr(t("perm.errLimit", { got: lim.got })); return; }
      const detail = `${before.level}${limitOf(before) != null ? `@${limitOf(before)}` : ""}>${next.level}${limitOf(next) != null ? `@${limitOf(next)}` : ""}`;
      if (conflict) {
        // Refused: the attempt is logged, the matrix stays as it was.
        put(null, null, { id: permKey(sel.role, sel.mod), action: "permRefused", subject: `${sel.role}|${sel.mod}`, detail });
        setErr(sodText(conflict)); return;
      }
      put(permKey(sel.role, sel.mod), next, { id: permKey(sel.role, sel.mod), action: "permChanged", subject: `${sel.role}|${sel.mod}`, detail });
      setSaid(t("perm.saved", { role: roleText(t, sel.role), module: t(`perm.mod.${sel.mod}`) }));
      setSel(null);
    };
    return (
      <div className="card ad-ed" id={`${fid}-ed`} data-perm-editor={`${sel.role}:${sel.mod}`}>
        <h3 className="ad-ed-h">{roleText(t, sel.role)} · {t(`perm.mod.${sel.mod}`)}</h3>
        <p className="small muted">{t("perm.now", { level: cellText(words, before).level })}{cellText(words, before).limit ? ` · ${cellText(words, before).limit}` : ""}</p>
        <div className="ad-fields">
          <div className="ad-field">
            <label htmlFor={`${fid}-lv`}>{t("perm.levelLbl")}</label>
            <select id={`${fid}-lv`} value={level} onChange={(e) => { setLevel(e.target.value as Level); setErr(null); }} data-perm-level>
              {LEVELS.map((l) => <option key={l} value={l}>{t(`perm.level.${l}`)}</option>)}
            </select>
          </div>
          {hasLimit && (
            <div className="ad-field">
              <label htmlFor={`${fid}-lim`}>{t("perm.limitLbl")}</label>
              <input id={`${fid}-lim`} inputMode="numeric" value={limitRaw} placeholder={t("perm.noLimit")} aria-invalid={!lim.ok}
                onChange={(e) => { setLimitRaw(e.target.value); setErr(null); }} data-perm-limit />
            </div>
          )}
        </div>
        <p className="small muted">{t(`perm.levelHelp.${level}`)}</p>
        {!lim.ok && <p className="ad-err" role="alert" data-perm-error>{t("perm.errLimit", { got: lim.got })}</p>}
        {conflict && <p className="ad-err" role="alert" data-sod>{sodText(conflict)}</p>}
        {err && lim.ok && !conflict && <p className="ad-err" role="alert">{err}</p>}
        <h4 className="ad-h4">{t("perm.preview")}</h4>
        <ul className="ad-fx" data-preview>
          {unchanged && <li className="muted">{t("perm.noChange")}</li>}
          {!unchanged && holders.length === 0 && <li className="muted">{t("perm.nobody", { role: roleText(t, sel.role) })}</li>}
          {!unchanged && holders.flatMap((p) => fx.map((e, i) => <li key={`${p.id}-${i}`}>{effectText(words, tx(p.name), sel.mod, e)}{p.company && <small className="muted"> · {tx(clientName(p.company))}</small>}</li>))}
        </ul>
        <div className="ad-ctl">
          <Button variant="primary" className="ad-mini" disabled={unchanged || !lim.ok} onClick={apply} data-perm-apply>{t("perm.apply")}</Button>
          <Button className="ad-mini" onClick={() => setSel(null)}>{t("perm.cancel")}</Button>
        </div>
        <p className="muted small">{t("perm.simulated")}</p>
      </div>
    );
  };

  const cellBtn = (r: PermRole, m: ModuleId, attr: Record<string, string>) => {
    const c = matrix[r][m];
    const w = cellText(words, c);
    const on = sel?.role === r && sel.mod === m;
    return (
      <button type="button" className={`ad-cell lv-${c.level}${on ? " on" : ""}`} aria-pressed={on} onClick={() => open(r, m)} {...attr}
        aria-label={`${roleText(t, r)}, ${t(`perm.mod.${m}`)}: ${w.level}${w.limit ? `, ${w.limit}` : ""}`}>
        <span aria-hidden="true" className="ad-glyph">{GLYPH[c.level]}</span> {w.level}
        {w.limit && <small>{w.limit}</small>}
      </button>
    );
  };

  // ---- What can this person do? ----
  const person = people.find((p) => p.id === who);
  const personBox = () => {
    if (!person) return null;
    const conf = personConflicts(matrix, person.role);
    const viewable = person.user && person.active;
    return (
      <div className="card" data-person-rights={person.id}>
        <p><strong>{tx(person.name)}</strong> · {roleText(t, person.role)}{person.company ? ` · ${tx(clientName(person.company))}` : ""}{!person.active && <> · <span className="tag rejected">{t("users.disabled")}</span></>}</p>
        <ul className="ad-rights">
          {MODULES.map((m) => {
            const c = matrix[person.role][m];
            const w = cellText(words, c);
            return (
              <li key={m} className={`lv-${c.level}`} data-right={m} data-level={c.level}>
                <span>{t(`perm.mod.${m}`)}</span>
                <span className="ad-right-v"><span aria-hidden="true">{GLYPH[c.level]}</span> {w.level}{w.limit && <small> · {w.limit}</small>}</span>
              </li>
            );
          })}
        </ul>
        {conf.length > 0 && conf.map((c) => <p key={c.module} className="ad-err" data-person-sod>{sodText(c)}</p>)}
        <div className="ad-ctl">
          {viewable
            ? <Button className="ad-mini" onClick={() => onViewAs(person)} data-viewas-person={person.id}>{t("perm.viewAs", { name: tx(person.name) })}</Button>
            : <p className="small muted">{person.user ? t("users.noViewAs") : t("perm.noSignIn")}</p>}
        </div>
      </div>
    );
  };

  const sides: ("firm" | "client")[] = ["firm", "client"];
  return (
    <>
      <StepHeading title={t("perm.title")} lead={t("perm.lead")} />
      <p className="ad-flash" role="status" aria-live="polite">{said}</p>
      <div className={`ad-note${existing.length ? " bad" : ""}`} data-sod-summary={existing.length}>
        {existing.length === 0 ? t("perm.sodNone") : existing.map((c) => <p key={`${c.role}-${c.module}`}>{sodText(c)}</p>)}
      </div>
      <p className="small muted">{t("perm.howTo")}</p>
      <div className="card ad-matrix">
        <div className="table-scroll ad-mx-wide" data-scroll>
          <table className="ad-mx">
            <thead>
              <tr><th scope="col">{t("perm.roleCol")}</th>{MODULES.map((m) => <th key={m} scope="col">{t(`perm.mod.${m}`)}</th>)}</tr>
            </thead>
            <tbody>
              {sides.map((s) => [
                <tr key={`h-${s}`} className="ad-mx-side"><th colSpan={MODULES.length + 1} scope="colgroup">{t(`perm.side.${s}`)}</th></tr>,
                ...PERM_ROLES.filter((r) => (s === "firm" ? ROLE_SIDE[r] !== "client" : ROLE_SIDE[r] === "client")).map((r) => (
                  <tr key={r} data-mx-role={r}>
                    <th scope="row">{roleText(t, r)}</th>
                    {MODULES.map((m) => <td key={m}>{cellBtn(r, m, { "data-cell": `${r}:${m}` })}</td>)}
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
        <div className="ad-mx-cards">
          {PERM_ROLES.map((r) => (
            <details key={r} className="ad-mx-card" data-mx-card={r}>
              <summary><strong>{roleText(t, r)}</strong> <small className="muted">{t(`perm.side.${ROLE_SIDE[r] === "client" ? "client" : "firm"}`)}</small></summary>
              <ul>
                {MODULES.map((m) => <li key={m}><span>{t(`perm.mod.${m}`)}</span>{cellBtn(r, m, { "data-card-cell": `${r}:${m}` })}</li>)}
              </ul>
            </details>
          ))}
        </div>
      </div>
      {editor()}
      <p className="small muted">{t("perm.legend")}</p>

      <h3 className="ad-h3">{t("perm.whoTitle")}</h3>
      <p className="muted small">{t("perm.whoLead")}</p>
      <div className="ad-fields">
        <div className="ad-field">
          <label htmlFor={`${fid}-who`}>{t("perm.whoLbl")}</label>
          <select id={`${fid}-who`} value={who} onChange={(e) => setWho(e.target.value)} data-who-pick>
            {sides.map((s) => (
              <optgroup key={s} label={t(`perm.side.${s}`)}>
                {people.filter((p) => (s === "firm" ? p.side !== "client" : p.side === "client")).map((p) => (
                  <option key={p.id} value={p.id}>{tx(p.name)} · {roleText(t, p.role)}{p.company ? ` · ${tx(clientName(p.company))}` : ""}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>
      {personBox()}
      <StepActions />
    </>
  );
}
