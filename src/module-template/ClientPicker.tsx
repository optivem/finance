import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { CLIENTS, type ClientId } from "@/lib/clients";

/** Label plus select over the six invented clients. */
export function ClientPicker({ value, onChange }: { value: ClientId; onChange: (id: ClientId) => void }) {
  const { t } = useTranslation();
  const { tx } = useTx();
  const id = useId();
  return (
    <div className="picker">
      <label htmlFor={id}>{t("template.clientLabel")}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as ClientId)}>
        {CLIENTS.map((c) => <option key={c.id} value={c.id}>{tx(c.name)}</option>)}
      </select>
    </div>
  );
}
