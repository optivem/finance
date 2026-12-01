// The reminder email for one invoice, in the customer's language (whatever language the screen is in).
// Shared with the client view (#83), which shows the same draft before it goes out in the client's name.
import i18n, { localeOf } from "@/i18n";
import { clientById } from "@/lib/clients";
import { DEFAULT_BRAND, senderAddress, type Brand } from "@/lib/brand";
import { formatDate, formatMoney, formatPct } from "@/lib/format";
import { RUN_DATE } from "./data";
import type { Row } from "./logic";

const NS = "payment-reminders";
const DEADLINE_DAYS = 8;
const addDays = (iso: string, n: number) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n)).toISOString().slice(0, 10);
const dateIn = (iso: string, locale: string) => formatDate(iso, locale);
const moneyIn = (n: number, cur: string, locale: string) => formatMoney(n, locale, cur);
/** The rate as given, up to 2 decimals, with the language's percent sign. */
const pctIn = (x: number, locale: string) => formatPct(x, locale, Math.round(x * 100) % 100 === 0 ? 0 : Math.round(x * 100) % 10 === 0 ? 1 : 2);

/**
 * The reminder email for one invoice, in the customer's language (the screen's language does not matter). It goes out
 * under the firm's own brand (#113): sender name and address on the custom domain, and the signature line.
 */
export function reminderMail(r: Row, brand: Brand = DEFAULT_BRAND) {
  const lang = r.customer.lang, locale = localeOf(lang), T = i18n.getFixedT(lang, NS);
  const stage = r.stage ?? "friendly";
  const m = (n: number) => moneyIn(n, r.inv.cur, locale);
  const v = {
    number: r.inv.number, amount: m(r.inv.amount), due: dateIn(r.inv.due, locale), days: r.days, interest: m(r.interest),
    total: m(r.inv.amount + r.interest + r.fee), rate: pctIn(r.rule.ratePct, locale),
    feeLine: r.fee ? " " + T("mail.fee", { fee: m(r.fee) }) : "",
    deadline: dateIn(addDays(RUN_DATE, DEADLINE_DAYS), locale), client: clientById(r.inv.client).name,
  };
  return {
    to: r.customer.email, subject: T(`mail.${stage}.subject`, v), body: T(`mail.${stage}.body`, v), lang,
    fromName: brand.sender, fromAddress: senderAddress(brand), signature: brand.signature, monogram: brand.monogram,
  };
}
