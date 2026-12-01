# French glossary (EN term to FR term)

One French term per concept, taken from French accounting practice (cabinets d'expertise comptable, Plan comptable général, Code général des impôts, URSSAF). Every `fr.json` and the French strings in `src/` use these terms. The firms and clients in the demo are Serbian, so Serbian forms and systems (PPPDV, POPDV, SEF, PIB, Poreska uprava) keep their names, explained in French. Address the reader with formal **vous** everywhere, AI prompt texts included. Quoted bank or source strings stay as they arrive (raw source data).

**Typography.** Non-breaking space (U+00A0) before `:` `;` `?` `!`, inside guillemets (`« texte »`), before `%` and a currency (`3 %`, `1 000 000 RSD`) and between digit groups (`500 000`). Apostrophe `’`, never `'`. Quotes are guillemets, never `"…"`. Plural agreement in strings built from code: French singular is 0 and 1 (`n < 2`), not `n === 1`.

| English | French | Note |
| --- | --- | --- |
| posting, booking | comptabilisation | verb: comptabiliser; "passer une écriture" for a manual entry |
| journal entry | écriture comptable | short form "écriture" in tables |
| journal | journal | |
| general ledger | grand livre | |
| chart of accounts | plan comptable | |
| account | compte | |
| debit / credit | débit / crédit | |
| trial balance | balance générale | short form "balance" |
| bank statement | relevé bancaire | |
| reconciliation | rapprochement | "rapprochement bancaire"; match = rapprocher; never "réconciliation" |
| open items | postes ouverts | not "éléments ouverts" |
| supplier invoice (AP) | facture fournisseur | plural "factures fournisseurs" |
| sales invoice (AR) | facture client | "facture de vente" in a sentence is fine |
| supplier / customer | fournisseur / client | debtor in dunning: débiteur |
| client (of the firm) | client | |
| credit note | avoir | |
| purchase order / goods receipt | bon de commande / bon de réception | |
| due date | échéance | "date d'échéance" in a column |
| VAT | TVA | |
| VAT return | déclaration de TVA | French form CA3; Serbian form PPPDV with detail POPDV |
| input VAT | TVA déductible | |
| output VAT | TVA collectée | |
| reverse charge | autoliquidation | adjective: autoliquidée |
| tax authority | administration fiscale | Serbian: Poreska uprava |
| e-invoicing / e-invoice | facturation électronique / facture électronique | "e-facture" only in short labels; Serbian system SEF |
| month-end close | clôture mensuelle | not "clôture de fin de mois" |
| accruals, adjusting entries | régularisations, écritures de régularisation | not "ajustements" |
| prepaid expenses / accrued income | charges constatées d'avance / produits à recevoir | accrued expenses: charges à payer |
| fixed assets | immobilisations | |
| depreciation | amortissement | expense line: dotations aux amortissements |
| FX revaluation | réévaluation des postes en devises | |
| cost of goods sold | coût d'achat des marchandises vendues | |
| services costs / rent | services extérieurs / loyers | PCG class 6 wording |
| intercompany | intragroupe | related parties: parties liées |
| cost centre | centre de coûts | |
| expense report | note de frais | |
| daily allowance | indemnité de déplacement | not "indemnité journalière" (in France that is the sick-pay benefit) |
| mileage allowance | indemnité kilométrique, barème kilométrique | |
| payroll | paie | |
| payslip | bulletin de paie | not "fiche de paie" |
| payment reminder | relance | levels: relance amiable, première relance, dernière relance; never "rappel" |
| default interest | intérêts de retard | |
| supplier callback (bank detail change) | contre-appel | verb: rappeler le fournisseur |
| approve (invoice, payment, suggestion) | approuver | approval limit: plafond d'approbation; approver: approbateur |
| sign off (statements, balance) | valider | "Valider les états" |
| review | revue / vérifier | screen step "Revue"; verb "vérifier" or "examiner" |
| decision log | journal des décisions | one name in all modules |
| blocker | blocage | |
| confidence | niveau de confiance | |
| draft | brouillon | a draft return: projet de déclaration |
| a person decides | une personne décide | |
| firm (accounting) | cabinet | never "agence" or "bureau" for the firm |
| partner / managing partner | associé / associé gérant | |
| CFO | DAF | never "CFO" |
| controller | contrôleur de gestion | short form "contrôleur" |
| reviewer | réviseur | |
| dashboard | tableau de bord | |
| monthly pack | reporting mensuel | not "pack" |
| variance, vs budget | écart, vs budget | variance commentary: analyse des écarts |
| budget vs actual | budget et réalisé | |
| mapping (code mapping) | correspondance des codes | the shared store: table des correspondances; never "mapping", "hub" |
| connector / connection | connecteur / connexion | |
| onboarding (client) | intégration du client | |
| setup (client) | paramétrage | |
| upload | téléverser | |
| country pack | pack pays | product name for the country rules |
| planned hours | heures prévues | |
| monthly fee (fixed) | forfait mensuel | fees in general: honoraires |

The ⓘ panel's **Glossary** (`glossary` in `src/locales/topics`) shows the key terms of this list to viewers with a short definition; keep both in step.
