// All data is invented for demonstration purposes.
// Scores are 1-5: hours (time spent per month), errors (error rate), clarity (how clear the rules are), data (how available the data is).
// impact = hours + errors; effort = 12 - clarity - data; priority = impact - effort.
// status: "built" links to the live module; "planned" links to its GitHub issue; "idea" has no module yet.

export type ProcessStatus = "built" | "planned" | "idea";

export interface Process {
  id: string;
  hrs: number; hours: number; errors: number; clarity: number; data: number;
  status: ProcessStatus;
  /** Built: the slug of the module screen. */
  slug?: string;
  /** Planned: the GitHub issue URL. */
  issue?: string;
  en: string;
  de: string;
  fr: string;
  /** Serbian is stored in Latin and shown in Cyrillic. */
  sr: string;
}

export const PROCESSES: Process[] = [
  { id: "ap", hrs: 120, hours: 5, errors: 4, clarity: 4, data: 5, status: "built", slug: "supplier-invoices",
    en: "AP intake (supplier invoices)", de: "Eingangsrechnungen erfassen", fr: "Saisie des factures fournisseurs", sr: "Prijem ulaznih faktura" },
  { id: "bank", hrs: 80, hours: 4, errors: 4, clarity: 5, data: 5, status: "built", slug: "bank-reconciliation",
    en: "Bank reconciliation", de: "Bankabgleich", fr: "Rapprochement bancaire", sr: "Usaglašavanje bankovnih izvoda" },
  { id: "vat", hrs: 50, hours: 3, errors: 5, clarity: 4, data: 4, status: "built", slug: "vat-readiness",
    en: "VAT readiness", de: "USt-Voranmeldung", fr: "Préparation de la TVA", sr: "Spremnost PDV prijave" },
  { id: "payroll", hrs: 40, hours: 3, errors: 4, clarity: 5, data: 3, status: "idea",
    en: "Payroll checks", de: "Lohnabrechnungsprüfung", fr: "Contrôle de la paie", sr: "Kontrola obračuna zarada" },
  { id: "expense", hrs: 60, hours: 3, errors: 3, clarity: 3, data: 4, status: "built", slug: "expense-checks",
    en: "Expense reports", de: "Reisekostenabrechnungen", fr: "Notes de frais", sr: "Izveštaji o troškovima" },
  { id: "je", hrs: 25, hours: 2, errors: 4, clarity: 4, data: 4, status: "built", slug: "journal-entry-testing",
    en: "Journal entry testing (pre-audit)", de: "Prüfung von Buchungssätzen (Vorprüfung)", fr: "Contrôle des écritures comptables (pré-audit)", sr: "Testiranje knjiženja (pre revizije)" },
  { id: "ic", hrs: 35, hours: 2, errors: 4, clarity: 2, data: 3, status: "idea",
    en: "Intercompany", de: "Verbundene Unternehmen", fr: "Opérations intragroupe", sr: "Knjiženja sa povezanim licima" },
  { id: "accr", hrs: 30, hours: 2, errors: 3, clarity: 3, data: 2, status: "built", slug: "month-end-close",
    en: "Month-end close and accruals", de: "Monatsabschluss und Abgrenzungen", fr: "Clôture mensuelle et régularisations", sr: "Zaključak meseca i razgraničenja" },
  { id: "fa", hrs: 20, hours: 1, errors: 2, clarity: 4, data: 4, status: "idea",
    en: "Fixed assets", de: "Anlagevermögen", fr: "Immobilisations", sr: "Osnovna sredstva" },
  { id: "pack", hrs: 45, hours: 4, errors: 3, clarity: 2, data: 2, status: "idea",
    en: "Reporting pack", de: "Managementbericht", fr: "Reporting mensuel", sr: "Izveštaj za upravu" },
  { id: "fx", hrs: 15, hours: 1, errors: 3, clarity: 2, data: 3, status: "idea",
    en: "FX revaluation", de: "Fremdwährungsbewertung", fr: "Réévaluation des postes en devises", sr: "Preračun deviznih stavki" },
];
