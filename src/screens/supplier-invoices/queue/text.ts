// Text of the shared queue parts (bulk bar, all-clear card, role bar, refusals, data protection panel).
// Port of app/shared/queue.js, roles.js and privacy.js. Serbian is written in Latin and shown in Cyrillic.
// Bank reconciliation imports these parts from here too (the template has no equivalent yet).
import { formatTime } from "@/lib/format";
import { toCyrillic } from "@/i18n/cyrillic";

import { localeOf, type Lang } from "@/i18n";
export type { Lang };

// de/fr verbs hold a "{w}" slot for the object; undo's slot takes a preposition ("zu X" / "sur X") or nothing.
const fill = (v: string, what: string, prep: string) =>
  v.includes("Entscheidung{w}") || v.includes("décision{w}")
    ? v.replace("{w}", what ? prep + what : "")
    : v.replace("{w}", what).replace(/\s{2,}/g, " ").trim();

// de/fr forms of the nouns callers pass as [en singular, en plural, sr genitive].
const NOUNS: Record<string, Record<"de" | "fr", [string, string]>> = {
  suggestion: { de: ["Vorschlag", "Vorschläge"], fr: ["suggestion", "suggestions"] },
  match: { de: ["Zuordnung", "Zuordnungen"], fr: ["rapprochement", "rapprochements"] },
};
const nounOf = (lang: "de" | "fr", noun: string[], n: number) => {
  const f = NOUNS[noun[0]]?.[lang] ?? [noun[0], noun[1]];
  return lang === "fr" ? (n < 2 ? f[0] : f[1]) : (n === 1 ? f[0] : f[1]);
};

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
  de: {
    high: "Hoch", med: "Mittel", low: "Niedrig", pending: "Offen", approved: "Freigegeben", rejected: "Abgelehnt",
    bulk: "Sammel", review: (n: number) => `${n} prüfen und bestätigen`, confirm: (n: number) => `Bestätigen: ${n} freigeben`, cancel: "Abbrechen",
    title: (n: number, noun: string[], total: string) => `${n} ${nounOf("de", noun, n)} mit hoher Konfidenz, gesamt ${total}`,
    sumTitle: (n: number, total: string) => `Sie sind dabei, ${n} ${n === 1 ? "Position" : "Positionen"} freizugeben, gesamt ${total}.`,
    sumNote: "Es sind nur Positionen mit hoher Konfidenz enthalten. Mittlere und niedrige Positionen bleiben zur Einzelprüfung. Jede Position wird einzeln protokolliert und kann rückgängig gemacht werden.",
    bar: "Positionen mit hoher Konfidenz gesammelt freigeben",
    held: (n: number) => `${n} ${n === 1 ? "Position" : "Positionen"} mit hoher Konfidenz zurückgehalten: markiert, bitte einzeln prüfen.`,
    clearTitle: "Alles erledigt",
    clearChecked: (n: number, a: number, r: number) => `Geprüft: ${n} KI-${n === 1 ? "Vorschlag" : "Vorschläge"}, ${a} freigegeben und ${r} abgelehnt durch eine Person. Es wurde nichts ohne Person gebucht.`,
    clearWhen: (t: string) => `Erledigt um ${t}.`, clearNext: "Weiter", sample: "Beispielposition laden", sampleNote: "Fügt einen erfundenen Vorschlag hinzu, damit Sie die Warteschlange erneut ausprobieren können.",
    clearLog: (n: number, a: number, r: number) => `Warteschlange erledigt: alle ${n} Vorschläge entschieden (${a} freigegeben, ${r} abgelehnt).`, cleared: "Alles erledigt",
    names: { owner: "Inhaber", accountant: "Buchhalter", approver: "Freigeber", advisor: "Berater (nur Lesezugriff)" },
    tryAs: "Ausprobieren als", workingAs: "Sie arbeiten als", link: "Rollen und Freigabelimits",
    noApprove: (r: string) => `${r} darf keine Zahlungen freigeben. Wechseln Sie die Rolle zum Ausprobieren.`,
    noDecide: (r: string) => `${r} darf nur ansehen: keine Entscheidungen zu Vorschlägen.`,
    limitText: (l: string) => `Zweite Freigabe erforderlich: über dem Limit von ${l} RSD pro Zahlung.`,
    verbs: { approve: "{w} freizugeben", reject: "{w} abzulehnen", undo: "eine Entscheidung{w} rückgängig zu machen", bulk: "{w} gesammelt freizugeben" },
    refused: "Abgelehnt", refusedLine: (r: string, v: string, what: string, why: string) => `${r} hat versucht, ${fill(v, what, " zu ")}. ${why}`,
  },
  fr: {
    high: "Élevée", med: "Moyenne", low: "Faible", pending: "En attente", approved: "Approuvé", rejected: "Rejeté",
    bulk: "En lot", review: (n: number) => `Vérifier et confirmer ${n}`, confirm: (n: number) => `Confirmer : approuver ${n}`, cancel: "Annuler",
    title: (n: number, noun: string[], total: string) => `${n} ${nounOf("fr", noun, n)} à niveau de confiance élevé, total ${total}`,
    sumTitle: (n: number, total: string) => `Vous êtes sur le point d’approuver ${n} ${n < 2 ? "élément" : "éléments"}, total ${total}.`,
    sumNote: "Seuls les éléments à niveau de confiance élevé sont inclus. Les éléments moyens et faibles restent à examiner un par un. Chaque élément est consigné séparément et peut être annulé.",
    bar: "Approuver en lot les éléments à niveau de confiance élevé",
    held: (n: number) => `${n} ${n < 2 ? "élément" : "éléments"} à niveau de confiance élevé retenu${n < 2 ? "" : "s"} : signalé${n < 2 ? "" : "s"}, à examiner un par un.`,
    clearTitle: "Tout est traité",
    clearChecked: (n: number, a: number, r: number) => `Contrôlé : ${n} ${n < 2 ? "suggestion" : "suggestions"} de l’IA, ${a} approuvée${a < 2 ? "" : "s"} et ${r} rejetée${r < 2 ? "" : "s"} par une personne. Rien n’a été comptabilisé sans elle.`,
    clearWhen: (t: string) => `Traité à ${t}.`, clearNext: "Suivant", sample: "Charger un élément d’exemple", sampleNote: "Ajoute une suggestion fictive pour que vous puissiez réessayer la file.",
    clearLog: (n: number, a: number, r: number) => `File traitée : les ${n} suggestions ont reçu une décision (${a} approuvée${a < 2 ? "" : "s"}, ${r} rejetée${r < 2 ? "" : "s"}).`, cleared: "Tout est traité",
    names: { owner: "Associé gérant", accountant: "Comptable", approver: "Approbateur", advisor: "Conseiller (lecture seule)" },
    tryAs: "Essayer en tant que", workingAs: "Vous travaillez en tant que", link: "Rôles et plafonds d’approbation",
    noApprove: (r: string) => `${r} ne peut pas approuver de paiements. Changez de rôle pour essayer.`,
    noDecide: (r: string) => `${r} peut seulement consulter : aucune décision sur les suggestions.`,
    limitText: (l: string) => `Second approbateur requis : au-delà du plafond de ${l} RSD par paiement.`,
    verbs: { approve: "d’approuver {w}", reject: "de rejeter {w}", undo: "d’annuler une décision{w}", bulk: "d’approuver en lot {w}" },
    refused: "Refusé", refusedLine: (r: string, v: string, what: string, why: string) => `${r} a tenté ${fill(v, what, " sur ")}. ${why}`,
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
    clearChecked: (n: number, a: number, r: number) => `Provereno AI predloga: ${n}; čovek je ${a} odobrio, a ${r} odbio. Ništa nije proknjiženo bez čoveka.`,
    clearWhen: (t: string) => `Rešeno u ${t}.`, clearNext: "Sledeće", sample: "Učitaj primer stavke", sampleNote: "Dodaje jedan izmišljen predlog da red možete ponovo da probate.",
    clearLog: (n: number, a: number, r: number) => `Red je obrađen: odlučeno je o svih ${n} predloga (${a} odobreno, ${r} odbijeno).`, cleared: "Sve je rešeno",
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

export const clock = (d: Date, lang: Lang) => formatTime(d, localeOf(lang), true);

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
  de: {
    title: "Datenschutz: was die KI sieht",
    leaves: "Was die Kanzlei verlässt", leavesText: "Nur pseudonymisierte Felder gehen an den KI-Schritt. Originalbelege, Bankdateien und Bücher bleiben in den Systemen der Kanzlei.",
    masked: "Vor dem KI-Schritt maskiert",
    where: "Wo es läuft", whereText: "Im eigenen Cloud-Tenant der Kanzlei in der EU. KI-Eingaben werden nicht gespeichert und nicht für Trainingszwecke verwendet.",
    retention: "Aufbewahrung", retentionText: "Das Protokoll der Entscheidungen wird für die gesetzliche Aufbewahrungsfrist geführt und danach gelöscht.",
    access: "Wer das Entscheidungsprotokoll sieht", accessText: "Die Mandantenverantwortlichen und der Prüfer. Der Mandant erhält auf Anfrage einen Export.",
    rule: "Die KI bucht nie. Jede Buchung wird von einer Person freigegeben und protokolliert.",
    f: { name: "Namen von Personen und Firmen → ein Code", iban: "Kontonummern (IBAN) → nur die letzten 4 Ziffern", pib: "Steuernummern (PIB, JMBG) → ein Code", email: "E-Mail-Adressen → entfernt" },
  },
  fr: {
    title: "Protection des données : ce que voit l’IA",
    leaves: "Ce qui quitte le cabinet", leavesText: "Seuls des champs pseudonymisés sont transmis à l’étape IA. Les documents sources, fichiers bancaires et registres restent dans les systèmes du cabinet.",
    masked: "Masqué avant l’étape IA",
    where: "Où cela s’exécute", whereText: "Dans le tenant cloud propre au cabinet, dans l’UE. Les données soumises à l’IA ne sont pas conservées ni utilisées pour l’entraînement.",
    retention: "Conservation", retentionText: "Le journal des décisions est conservé pendant la durée légale de conservation, puis supprimé.",
    access: "Qui peut consulter le journal des décisions", accessText: "Le responsable du client et le réviseur. Le client reçoit un export sur demande.",
    rule: "L’IA ne comptabilise jamais. Chaque écriture est approuvée par une personne et consignée.",
    f: { name: "Noms de personnes et de sociétés → un code", iban: "Numéros de compte (IBAN) → 4 derniers chiffres uniquement", pib: "Identifiants fiscaux (PIB, JMBG) → un code", email: "Adresses e-mail → supprimées" },
  },
  sr: {
    title: "Zaštita podataka: šta AI vidi",
    leaves: "Šta izlazi iz agencije", leavesText: "AI koraku idu samo pseudonimizovana polja. Izvorni dokumenti, izvodi i knjige ostaju u sistemima agencije.",
    masked: "Maskirano pre AI koraka",
    where: "Gde se obrađuje", whereText: "U sopstvenom oblaku agencije u EU. AI ulazi se ne čuvaju i ne koriste za obuku.",
    retention: "Čuvanje", retentionText: "Dnevnik odluka se čuva u zakonskom roku, zatim se briše.",
    access: "Ko vidi dnevnik odluka", accessText: "Računovođa zadužen za klijenta i kontroler. Klijent dobija izvoz na zahtev.",
    rule: "AI nikad ne knjiži. Svako knjiženje odobrava čovek i sve se beleži.",
    f: { name: "Imena osoba i firmi → šifra", iban: "Brojevi računa (IBAN) → samo poslednje 4 cifre", pib: "Poreski identifikatori (PIB, JMBG) → šifra", email: "Adrese e-pošte → uklonjene" },
  },
};
