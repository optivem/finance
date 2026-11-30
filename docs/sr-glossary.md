# Serbian glossary (EN term to SR term)

One Serbian term per concept, taken from Serbian accounting practice (knjigovodstvene agencije, Zakon o računovodstvu, Zakon o PDV-u, kontni okvir). Every `sr.json` and the Serbian strings in `src/` use these terms. The Serbian source is Latin; `src/i18n/cyrillic.ts` shows it in Cyrillic. Only foreign acronyms and product names stay Latin (the `KEEP` set). `scripts/check-i18n.mjs` fails on an SR value equal to its EN value or containing an English word from its denylist.

| English | Serbian | Note |
| --- | --- | --- |
| posting, booking | knjiženje | verb: proknjižiti |
| journal entry (posting document) | nalog za knjiženje | short form "knjiženje" in tables |
| journal | dnevnik | |
| general ledger | glavna knjiga | |
| chart of accounts | kontni plan | the legal frame is kontni okvir |
| account | konto | plural konta |
| debit / credit | duguje / potražuje | |
| bank statement | izvod | "izvod banke" |
| reconciliation | usaglašavanje | "usaglašavanje izvoda"; match = upariti, matching = uparivanje |
| supplier invoice (AP) | ulazna faktura | |
| sales invoice (AR) | izlazna faktura | |
| supplier / customer | dobavljač / kupac | business partner in general: komitent |
| client (of the firm) | klijent | |
| VAT | PDV | Cyrillic ПДВ |
| VAT return | PDV prijava | PPPDV form; detail form POPDV |
| input VAT | prethodni PDV | the law says "prethodni porez" |
| output VAT | obračunati PDV | |
| reverse charge | interni obračun PDV-a | |
| month-end close | zaključak meseca | verb: zaključiti mesec |
| accruals | razgraničenja | |
| fixed assets | osnovna sredstva | |
| depreciation | amortizacija | |
| intercompany / related parties | povezana lica | |
| payment limit | limit po plaćanju | |
| approver | odobravalac | |
| controller | kontroler | |
| CFO | finansijski direktor | never "CFO" |
| dashboard | kontrolna tabla | never "dashboard" |
| review | pregled | |
| decision log | dnevnik odluka | one name for the audit trail in all modules |
| blocker | prepreka | |
| confidence | pouzdanost | |
| draft | nacrt | |
| open items | otvorene stavke | |
| tax authority | Poreska uprava | |
| e-invoice system | SEF | Sistem e-faktura |
| firm (accounting) | agencija | never "kancelarija" |
| senior accountant | samostalni računovođa | not "stariji" |
| client lead | računovođa zadužen za klijenta | |
| assigned to / owner | zaduženo lice | |
| trial balance | bruto bilans | |
| sign off | odobriti | |
| flag / raise a flag | oznaka / postaviti oznaku | not "podići" |
| chase (the client) | podsetiti klijenta | |
| supplier statement | izvod otvorenih stavki | |
| bad debt | sumnjiva potraživanja | |
| release (an accrual) | ukinuti razgraničenje | |
| cost centre | troškovno mesto | not "mesto troška" |
| advance invoice | avansni račun | |
| credit note | knjižno odobrenje | |
| purchase order / goods receipt | narudžbenica / prijemnica | |
| due date | rok plaćanja | "valuta" only for currency |
| standard / reduced VAT rate | opšta / posebna stopa | Zakon o PDV-u; not "osnovna" |
| tax period | poreski period | not "PDV period" |
| amended return | izmenjena prijava | |
| FX revaluation | preračun deviznih stavki | |
| daily allowance | dnevnica | tax-free part: neoporezivi iznos dnevnice |
| mileage allowance | naknada po kilometru | not "cena kilometra" |
| variance, vs budget | odstupanje, u odnosu na budžet | not "prema budžetu" |
| budget vs actual | budžet i ostvarenje | |
| cost of goods sold | nabavna vrednost prodate robe | |
| monthly pack | mesečni izveštaj | not "paket" |
| cash & bank | gotovina i banka | |
| difference type | vrsta razlike | not "tip" |
| quick wins / fill-ins | brzi rezultati / usputni poslovi | |
| a person decides | čovek odlučuje | "čovek", not "osoba", for the human in the loop |
| planned hours (per client) | planirani sati | not "budžet": budžet is money |
| monthly fee (fixed) | mesečna naknada (paušal) | |
| capacity | kapacitet | |
| sectors | ugostiteljstvo, građevinarstvo | not "turizam", "građevina" |

The ⓘ panel's **Glossary** (`glossary` in `src/locales/topics`) shows the key terms of this list to viewers with a short definition; keep both in step.
