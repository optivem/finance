// Text of the shared queue parts (bulk bar, all-clear card, role bar, refusals, data protection panel).
// Port of app/shared/queue.js, roles.js and privacy.js. Serbian is written in Latin and shown in Cyrillic.
// Bank reconciliation imports these parts from here too (the template has no equivalent yet).
import { toCyrillic } from "@/i18n/cyrillic";

export type Lang = "en" | "sr";

const S = {
  en: {
    high: "High", med: "Medium", low: "Low", pending: "Pending", approved: "Approved", rejected: "Rejected",
    bulk: "Bulk", review: (n: number) => `Review and confirm ${n}`, confirm: (n: number) => `Confirm: approve ${n}`, cancel: "Cancel",
    title: (n: number, noun: string[], total: string) => `${n} high-confidence ${n === 1 ? noun[0] : noun[1]}, total ${total}`,
    sumTitle: (n: number, total: string) => `You are about to approve ${n} ${n === 1 ? "item" : "items"}, total ${total}.`,
    sumNote: "Only high-confidence items are included. Medium and low items stay for one-by-one review. Each item is logged separately and can be undone.",
    bar: "Bulk approve high-confidence items",
    held: (n: number) => `${n} high-confidence ${n === 1 ? "item" : "items"} held back: flagged, review one by one.`,
    clearTitle: "All clear",
    clearChecked: (n: number, a: number, r: number) => `Checked: ${n} AI ${n === 1 ? "suggestion" : "suggestions"}, ${a} approved and ${r} rejected by a person. Nothing was posted without one.`,
    clearWhen: (t: string) => `Cleared at ${t}.`, clearNext: "Next", sample: "Load a sample item", sampleNote: "Adds one invented suggestion so you can try the queue again.",
    clearLog: (n: number, a: number, r: number) => `Queue cleared: all ${n} suggestions decided (${a} approved, ${r} rejected).`, cleared: "All clear",
    names: { owner: "Owner", accountant: "Accountant", approver: "Approver", advisor: "Read-only advisor" },
    tryAs: "Try it as", workingAs: "Working as", link: "Roles and approval limits",
    noApprove: (r: string) => `${r} cannot approve payments. Switch role to try.`,
    noDecide: (r: string) => `${r} can only look: no decisions on suggestions.`,
    limitText: (l: string) => `Needs a second approver: over the ${l} RSD limit per payment.`,
    verbs: { approve: "approve", reject: "reject", undo: "undo a decision on", bulk: "bulk approve" },
    refused: "Refused", refusedLine: (r: string, v: string, what: string, why: string) => `${r} tried to ${v}${what ? " " + what : ""}. ${why}`,
  },
  sr: {
    high: "Visoka", med: "Srednja", low: "Niska", pending: "Na čekanju", approved: "Odobreno", rejected: "Odbijeno",
    bulk: "Grupno", review: (n: number) => `Pregledaj i potvrdi ${n}`, confirm: (n: number) => `Potvrdi: odobri ${n}`, cancel: "Odustani",
    title: (n: number, noun: string[], total: string) => `${n} ${noun[2]} visoke pouzdanosti, ukupno ${total}`,
    sumTitle: (n: number, total: string) => `Odobravate stavki: ${n}, ukupno ${total}.`,
    sumNote: "Uključene su samo stavke visoke pouzdanosti. Srednje i niske ostaju za pojedinačnu proveru. Svaka stavka se posebno beleži i može se poništiti.",
    bar: "Grupno odobravanje stavki visoke pouzdanosti",
    held: (n: number) => `Zadržano stavki visoke pouzdanosti: ${n}. Označene su, pregledajte ih pojedinačno.`,
    clearTitle: "Sve je rešeno",
    clearChecked: (n: number, a: number, r: number) => `Provereno: AI predloga ${n}, od toga ${a} odobreno i ${r} odbijeno od strane čoveka. Ništa nije knjiženo bez čoveka.`,
    clearWhen: (t: string) => `Rešeno u ${t}.`, clearNext: "Sledeće", sample: "Učitaj primer stavke", sampleNote: "Dodaje jedan izmišljen predlog da red možete ponovo da probate.",
    clearLog: (n: number, a: number, r: number) => `Red je rešen: svih ${n} predloga ima odluku (${a} odobreno, ${r} odbijeno).`, cleared: "Sve je rešeno",
    names: { owner: "Vlasnik", accountant: "Računovođa", approver: "Odobravalac", advisor: "Savetnik (samo pregled)" },
    tryAs: "Probajte kao", workingAs: "Radite kao", link: "Uloge i limiti odobravanja",
    noApprove: (r: string) => `${r} ne sme da odobrava plaćanja. Promenite ulogu da probate.`,
    noDecide: (r: string) => `${r} može samo da gleda: bez odluka o predlozima.`,
    limitText: (l: string) => `Potreban drugi odobravalac: iznad limita od ${l} RSD po plaćanju.`,
    verbs: { approve: "odobri", reject: "odbije", undo: "poništi odluku za", bulk: "grupno odobri" },
    refused: "Odbijeno", refusedLine: (r: string, v: string, what: string, why: string) => `${r} je pokušao da ${v}${what ? " " + what : ""}. ${why}`,
  },
};

export const show = (lang: Lang, s: string) => (lang === "sr" ? toCyrillic(s) : s);

type Strings = typeof S.en;
type Args<K extends keyof Strings> = Strings[K] extends (...a: infer A) => string ? A : [];
/** Queue / roles text in the given language (Cyrillic in Serbian). */
export function q<K extends Exclude<keyof Strings, "names" | "verbs">>(lang: Lang, k: K, ...a: Args<K>): string {
  const v = S[lang][k] as unknown;
  const r = typeof v === "function" ? (v as (...x: unknown[]) => string)(...a) : (v as string);
  return show(lang, r);
}
export const verbOf = (lang: Lang, v: keyof Strings["verbs"]) => S[lang].verbs[v];
export const roleName = (lang: Lang, r: keyof Strings["names"]) => show(lang, S[lang].names[r]);

export const clock = (d: Date, lang: Lang) => d.toLocaleTimeString(lang === "sr" ? "sr-Cyrl-RS" : "en-GB", { hour12: false });

export const PRIVACY = {
  en: {
    title: "Data protection: what the AI sees",
    leaves: "What leaves the firm", leavesText: "Only pseudonymised fields go to the AI step. Source documents, bank files and ledgers stay in the firm's systems.",
    masked: "Masked before the AI step",
    where: "Where it runs", whereText: "In the firm's own cloud tenant in the EU. AI inputs are not kept and are not used for training.",
    retention: "Retention", retentionText: "The decision log is kept for the statutory retention period, then deleted.",
    access: "Who can see the decision log", accessText: "The client lead and the reviewer. The client gets an export on request.",
    rule: "The AI never posts. Every posting is approved by a person and logged.",
    f: { name: "Names of people and companies → a code", iban: "Account numbers (IBAN) → last 4 digits only", pib: "Tax IDs (PIB, JMBG) → a code", email: "Email addresses → removed" },
  },
  sr: {
    title: "Zaštita podataka: šta AI vidi",
    leaves: "Šta napušta kancelariju", leavesText: "AI koraku idu samo pseudonimizovana polja. Izvorni dokumenti, izvodi i knjige ostaju u sistemima kancelarije.",
    masked: "Maskirano pre AI koraka",
    where: "Gde se obrađuje", whereText: "U sopstvenom cloud okruženju kancelarije u EU. AI ulazi se ne čuvaju i ne koriste za obuku.",
    retention: "Čuvanje", retentionText: "Dnevnik odluka se čuva u zakonskom roku, zatim se briše.",
    access: "Ko vidi dnevnik odluka", accessText: "Odgovorni za klijenta i kontrolor. Klijent dobija izvoz na zahtev.",
    rule: "AI nikad ne knjiži. Svako knjiženje odobrava čovek i ono se beleži.",
    f: { name: "Imena osoba i firmi → šifra", iban: "Brojevi računa (IBAN) → samo poslednje 4 cifre", pib: "Poreski identifikatori (PIB, JMBG) → šifra", email: "Email adrese → uklonjene" },
  },
};
