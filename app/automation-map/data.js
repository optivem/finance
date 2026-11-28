// All data is invented for demonstration purposes.
// Scores are 1-5: hours (time spent per month), errors (error rate), clarity (how clear the rules are), data (how available the data is).
// impact = hours + errors; effort = 12 - clarity - data; priority = impact - effort.
// status: "built" links to the live module; "planned" links to its GitHub issue; "idea" has no module yet.

const PROCESSES = [
  { id: "ap", hrs: 120, hours: 5, errors: 4, clarity: 4, data: 5, status: "built", href: "../supplier-invoices/",
    en: "AP intake (supplier invoices)", sr: "Prijem ulaznih faktura" },
  { id: "bank", hrs: 80, hours: 4, errors: 4, clarity: 5, data: 5, status: "built", href: "../bank-reconciliation/",
    en: "Bank reconciliation", sr: "Usklađivanje bankovnih izvoda" },
  { id: "vat", hrs: 50, hours: 3, errors: 5, clarity: 4, data: 4, status: "built", href: "../vat-readiness/",
    en: "VAT readiness", sr: "Spremnost PDV prijave" },
  { id: "payroll", hrs: 40, hours: 3, errors: 4, clarity: 5, data: 3, status: "planned", href: "https://github.com/optivem/finance/issues/6",
    en: "Payroll checks", sr: "Provere zarada" },
  { id: "expense", hrs: 60, hours: 3, errors: 3, clarity: 3, data: 4, status: "planned", href: "https://github.com/optivem/finance/issues/5",
    en: "Expense reports", sr: "Izveštaji o troškovima" },
  { id: "je", hrs: 25, hours: 2, errors: 4, clarity: 4, data: 4, status: "planned", href: "https://github.com/optivem/finance/issues/3",
    en: "Journal entry testing (pre-audit)", sr: "Testiranje knjiženja (pre revizije)" },
  { id: "ic", hrs: 35, hours: 2, errors: 4, clarity: 2, data: 3, status: "idea", href: "",
    en: "Intercompany", sr: "Međukompanijska knjiženja" },
  { id: "accr", hrs: 30, hours: 2, errors: 3, clarity: 3, data: 2, status: "planned", href: "https://github.com/optivem/finance/issues/4",
    en: "Month-end close and accruals", sr: "Zatvaranje meseca i razgraničenja" },
  { id: "fa", hrs: 20, hours: 1, errors: 2, clarity: 4, data: 4, status: "idea", href: "",
    en: "Fixed assets", sr: "Osnovna sredstva" },
  { id: "pack", hrs: 45, hours: 4, errors: 3, clarity: 2, data: 2, status: "idea", href: "",
    en: "Reporting pack", sr: "Izveštajni paket" },
  { id: "fx", hrs: 15, hours: 1, errors: 3, clarity: 2, data: 3, status: "idea", href: "",
    en: "FX revaluation", sr: "Revalorizacija deviznih stavki" },
];

// Quadrant split: impact >= 7 is high, effort <= 5 is low.
const IMPACT_HIGH = 7;
const EFFORT_LOW = 5;

const T = {
  sr: {
    title: "Mapa automatizacije: šta prvo automatizovati",
    lead: "Računovodstvena agencija ima jedanaest finansijskih procesa. Svaki je ocenjen ocenama od 1 do 5 za sate mesečno, stopu grešaka, jasnoću pravila i dostupnost podataka. Mapa pokazuje gde se uloženi trud najbrže vraća.",
    kScored: "Ocenjenih procesa", kBuilt: "Gotovih demo modula", kHours: "Sati mesečno (svi procesi)", kCovered: "Sati mesečno pokriveno gotovim",
    matrixTitle: "Uticaj i trud",
    matrixLead: "Uticaj = sati + greške (2 do 10). Trud = 12 − jasnoća − podaci (2 do 10). Broj na tački odgovara procesu u listi ispod.",
    yAxis: "↑ Uticaj (veći gore)", xAxis: "Trud (veći desno) →",
    q: { win: "Brze pobede", bet: "Veliki projekti", fill: "Popune", not: "Ne sada" },
    rankTitle: "Redosled po prioritetu",
    rankNote: "Prioritet = uticaj − trud. Veći prioritet je na vrhu; kod istog prioriteta ide proces sa više sati.",
    cols: { rank: "#", proc: "Proces", hrs: "Sati mesečno", impact: "Uticaj", effort: "Trud", prio: "Prioritet", quad: "Kvadrant", status: "Status" },
    impactFmt: (v, h, e) => `${v} (${h} + ${e})`,
    effortFmt: (v, c, d) => `${v} (12 − ${c} − ${d})`,
    built: "Gotovo", planned: "Planirano", idea: "Ideja", open: "Otvori", issue: "Tiket",
    export: "Izvezi u Excel (CSV)",
    rai: "Ocene su procena tima, ne merenje. Redosled pomaže da se odluka donese, ali je ne donosi: tim može da ga promeni kada zna nešto što ocene ne pokazuju.",
    footer: "Demo: Valentina Jemuović, Optivem",
  },
  en: {
    title: "Automation map: what to automate first",
    lead: "An accounting firm has eleven finance processes. Each is scored 1 to 5 on hours per month, error rate, rule clarity and data availability. The map shows where the effort pays back fastest.",
    kScored: "Processes scored", kBuilt: "Built demo modules", kHours: "Hours per month (all processes)", kCovered: "Hours per month covered by built",
    matrixTitle: "Impact and effort",
    matrixLead: "Impact = hours + errors (2 to 10). Effort = 12 − clarity − data (2 to 10). The number on a dot matches the process in the list below.",
    yAxis: "↑ Impact (higher is up)", xAxis: "Effort (higher is right) →",
    q: { win: "Quick wins", bet: "Big bets", fill: "Fill-ins", not: "Not now" },
    rankTitle: "Ranking by priority",
    rankNote: "Priority = impact − effort. Highest priority first; ties go to the process with more hours.",
    cols: { rank: "#", proc: "Process", hrs: "Hours/month", impact: "Impact", effort: "Effort", prio: "Priority", quad: "Quadrant", status: "Status" },
    impactFmt: (v, h, e) => `${v} (${h} + ${e})`,
    effortFmt: (v, c, d) => `${v} (12 − ${c} − ${d})`,
    built: "Built", planned: "Planned", idea: "Idea", open: "Open", issue: "Issue",
    export: "Export to Excel (CSV)",
    rai: "The scores are the team's estimates, not measurements. The ranking supports a decision; it does not make it, and the team can overrule it when it knows something the scores do not show.",
    footer: "Demo: Valentina Jemuović, Optivem",
  },
};
const CSV_HEAD = ["rank", "process", "hours_per_month", "hours_score", "error_score", "clarity_score", "data_score", "impact", "effort", "priority", "quadrant", "status", "link"];
