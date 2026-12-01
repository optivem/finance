// The reminder email for one invoice, in the customer's language (whatever language the screen is in).
// Shared with the client view (#83), which shows the same draft before it goes out in the client's name.
import i18n, { localeOf } from "@/i18n";
import { clientById } from "@/lib/clients";
import { DEFAULT_BRAND, senderAddress, type Brand } from "@/lib/brand";
import { RUN_DATE } from "./data";
import type { Row } from "./logic";

const NS = "payment-reminders";
const DEADLINE_DAYS = 8;
const addDays = (iso: string, n: number) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n)).toISOString().slice(0, 10);
const dateIn = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
const moneyIn = (n: number, cur: string, locale: string) =>
  new Intl.NumberFormat(locale, { style: "currency", currency: cur, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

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
    total: m(r.inv.amount + r.interest + r.fee), rate: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(r.rule.ratePct),
    feeLine: r.fee ? " " + T("mail.fee", { fee: m(r.fee) }) : "",
    deadline: dateIn(addDays(RUN_DATE, DEADLINE_DAYS), locale), client: clientById(r.inv.client).name,
  };
  return {
    to: r.customer.email, subject: T(`mail.${stage}.subject`, v), body: T(`mail.${stage}.body`, v), lang,
    fromName: brand.sender, fromAddress: senderAddress(brand), signature: brand.signature, monogram: brand.monogram,
  };
}
