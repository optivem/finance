// Screens that are not ported to React yet. One line per screen: the folder name under app/.
// The build copies each of these folders, plus app/shared, into dist/ unchanged, and the
// React home and sidebar link to them with a plain <a href>. Porting a screen = delete its line here
// and add src/screens/<screen>/ (it is then discovered automatically).
export const LEGACY_SCREENS: string[] = [
  "supplier-invoices",
  "bank-reconciliation",
  "vat-readiness",
  "journal-entry-testing",
  "expense-checks",
  "cfo-dashboard",
  "roles",
  "automation-map",
];
