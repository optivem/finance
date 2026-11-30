// The country switch the screens share: one button per country pack, names from Intl in the display language.
import { COUNTRIES, type CountryCode } from "./index";
import "./country-switch.css";

export function CountrySwitch({ value, onChange, label, locale }: { value: CountryCode; onChange: (c: CountryCode) => void; label: string; locale: string }) {
  let names: Intl.DisplayNames | null = null;
  try { names = new Intl.DisplayNames([locale], { type: "region" }); } catch { /* old browser: show codes */ }
  return (
    <div className="country-switch">
      <span className="country-switch-l" id="country-switch-l">{label}</span>
      <div className="tabs" role="group" aria-labelledby="country-switch-l">
        {COUNTRIES.map((c) => (
          <button type="button" key={c.code} className={c.code === value ? "on" : ""} aria-pressed={c.code === value} data-country={c.code}
            onClick={() => { if (c.code !== value) onChange(c.code); }}>
            <span className="mono">{c.code}</span> {names?.of(c.code) ?? c.code}
          </button>
        ))}
      </div>
    </div>
  );
}
