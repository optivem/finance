# German glossary (EN term to DE term)

One German term per concept, taken from German (DE, not AT/CH) accounting practice: Steuerberatungskanzlei, UStG, HGB, DATEV usage. Every `de.json` and the German strings in `src/` use these terms. The UI addresses the user formally (**Sie**) everywhere, AI prompt texts included. Serbian names of forms and systems (SEF, POPDV, PPPDV, PIB, NBS) stay as they are, with a German explanation where the screen needs one. Quoted raw source data (bank purpose lines such as "payment for inv. 0688") stays as it came from the source.

| English | German | Note |
| --- | --- | --- |
| posting, booking | Buchung | verb: buchen; post to the ERP = ins ERP buchen |
| journal entry | Buchungssatz | in tables short "Buchung" |
| journal | Journal | Buchungsjournal |
| general ledger | Hauptbuch | |
| chart of accounts | Kontenplan | the standard frame is Kontenrahmen (SKR 03/04) |
| account | Konto | plural Konten |
| debit / credit | Soll / Haben | |
| bank statement | Kontoauszug | |
| bank reconciliation | Bankabgleich | match = zuordnen, matching = Zuordnung; "Abstimmung" only for balances (Saldenabstimmung) |
| supplier invoice (AP) | Eingangsrechnung | the area: Kreditorenbuchhaltung |
| sales invoice (AR) | Ausgangsrechnung | the area: Debitorenbuchhaltung |
| supplier / customer | Lieferant / Kunde | as accounts: Kreditor / Debitor |
| client (of the firm) | Mandant | never "Kunde" or "Klient" for the firm's client |
| accounting firm | Kanzlei | Steuerberatungskanzlei; never "Büro" or "Firma" |
| VAT | Umsatzsteuer, USt. | "MwSt." only where it is printed on an invoice line or quoted |
| VAT code | Steuerschlüssel | DATEV term; not "Mehrwertsteuercode" |
| VAT return | USt-Voranmeldung | the Serbian form keeps its name: PPPDV |
| VAT records (SEF) | USt-Aufzeichnungen | Serbian "evidencija PDV"; Einzel- / Sammelaufzeichnung; never "Evidenz" |
| VAT readiness (module) | USt-Voranmeldung | the metric "readiness" = Vorbereitungsstand |
| input VAT | Vorsteuer | |
| output VAT | Umsatzsteuer | "geschuldete Umsatzsteuer" where it must be explicit |
| reverse charge | Reverse-Charge | § 13b UStG: Steuerschuldnerschaft des Leistungsempfängers; short form Reverse-Charge |
| tax period | Voranmeldungszeitraum | short: Zeitraum |
| tax authority | Finanzamt | for Serbia: Steuerverwaltung |
| e-invoice | E-Rechnung | the Serbian system: SEF |
| month-end close | Monatsabschluss | |
| accruals / deferrals | Rechnungsabgrenzung, Abgrenzungen | release = auflösen |
| fixed assets | Anlagevermögen | single item: Anlagegut |
| depreciation | Abschreibung | AfA in tax context |
| trial balance | Summen- und Saldenliste | short: Saldenliste |
| open items | offene Posten (OP) | |
| due date | Fälligkeit | |
| credit note | Gutschrift | |
| advance invoice | Anzahlungsrechnung | |
| purchase order / goods receipt | Bestellung / Wareneingang | |
| cost centre | Kostenstelle | |
| payroll | Lohnabrechnung | not "Gehaltsabrechnung" alone; "Lohn- und Gehaltsabrechnung" as a posting text |
| dunning, payment reminder | Mahnwesen, Mahnung | levels: Zahlungserinnerung, Erste Mahnung, Letzte Mahnung; level = Mahnstufe |
| group consolidation | Konzernabschluss, Konsolidierung | intercompany = konzernintern |
| mapping (codes) | Zuordnung | the hub: Code-Zuordnung; never "Mapping" in UI text |
| connector, connection (page and tab) | Schnittstelle | angebunden / anbinden, not "verbunden"; "Konnektor" only in the integrations diagram and the technical sign-in texts; "Verbindung testen" stays for the connection test |
| approval / approve | Freigabe / freigeben | approver: Freigeber, the persona is a woman: Freigeberin |
| review | Prüfung / prüfen | "zur Prüfung" for a queue |
| reviewed | geprüft | |
| draft | Entwurf | |
| decision log | Entscheidungsprotokoll | one name in all modules |
| blocker | Blocker | short and understood in German finance teams; "offener Punkt" in running text |
| confidence | Konfidenz | of an AI suggestion |
| dashboard | Dashboard | "CFO-Dashboard" is the usual German term |
| CFO | CFO | Finanzleitung in running text where a person is meant |
| controller | Controller | |
| senior accountant | Bilanzbuchhalter/in | |
| accountant | Buchhalter/in | |
| tax adviser | Steuerberater/in | |
| sign off | abzeichnen, freigeben | |
| issue (tracker) | Ticket | |
| onboarding (client) | Mandantenaufnahme, Aufnahme | never "Onboarding" in UI text |
| monthly pack, management pack | Managementbericht | never "Pack" |
| duplicate | Duplikat | not "Dublette" or "Doppel" |
| working day, WD+5 | Arbeitstag, AT+5 | |
| post-back (to the client's ERP) | Übertragung ins ERP | not "Rückbuchung", which means a reversal |
| time saved | eingesparte Zeit | units: Std., Min.; numbers: 2,5 and 15 % |
| payment limit | Zahlungslimit | |
| monthly fee (fixed) | Monatshonorar | the package: Leistungspaket; not "Monatsgebühr" |
| variance vs budget | Abweichung zum Budget | |
| FX revaluation | Fremdwährungsbewertung | |
| daily allowance | Tagegeld | Serbian dnevnica; the DE tax term is Verpflegungspauschale |
| mileage allowance | Kilometerpauschale | |

The ⓘ panel's **Glossar** (`glossary` in `src/locales/topics`) shows the key terms of this list with a short definition; keep both in step.
