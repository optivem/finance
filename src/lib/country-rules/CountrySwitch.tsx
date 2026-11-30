// The country switch the screens share: one grouped select (Western Europe / Central & Eastern Europe), names from Intl in the display language.
import { COUNTRIES, type CountryCode, type CountryRules } from "./index";
import "./country-switch.css";

const GROUPS: { region: "west" | "cee"; label: Record<string, string> }[] = [
  { region: "west", label: { en: "Western Europe", de: "Westeuropa", sr: "Zapadna Evropa", fr: "Europe occidentale" } },
  { region: "cee", label: { en: "Central & Eastern Europe", de: "Mittel- und Osteuropa", sr: "Centralna i istočna Evropa", fr: "Europe centrale et orientale" } },
];

export function CountrySwitch({ value, onChange, label, locale }: { value: CountryCode; onChange: (c: CountryCode) => void; label: string; locale: string }) {
  let names: Intl.DisplayNames | null = null;
  try { names = new Intl.DisplayNames([locale], { type: "region" }); } catch { /* old browser: show codes */ }
  const lang = locale.slice(0, 2).toLowerCase();
  const text = (c: CountryRules) => `${c.code} · ${names?.of(c.code) ?? c.code} (${c.currency})`;
  return (
    <div className="country-switch">
      <label className="country-switch-l" htmlFor="country-switch-s">{label}</label>
      <select id="country-switch-s" className="country-switch-s" value={value} data-country-select
        onChange={(e) => { if (e.target.value !== value) onChange(e.target.value); }}>
        {GROUPS.map((g) => (
          <optgroup key={g.region} label={g.label[lang] ?? g.label.en}>
            {COUNTRIES.filter((c) => (c.region ?? "west") === g.region).map((c) => <option key={c.code} value={c.code} data-country={c.code}>{text(c)}</option>)}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
