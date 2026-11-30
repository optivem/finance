// Document intake by email (#111): typed data. All data is invented; emails and extraction results are scripted (no real
// mail, no real OCR). Text lives in i18n/{en,de,fr,sr}.json. Each client has one made-up intake address; whatever arrives
// there (and the uploads in the client view) is read, classified and routed to a queue. Only unclear items reach a person.
import type { ClientId } from "@/lib/clients";
import { INCOMING } from "@/screens/sef/data";

export const USER = "Ana Petrović"; // invented accountant
/** The demo day (KPI "received today"). */
export const TODAY = "2026-11-30";
/** At or above this confidence a document is routed without a person (the shared scale: 90% and over is high). */
export const AUTO_CONF = 90;
/** Minutes a person spends sorting one document by hand: open the email, save, rename, forward, type the key fields (demo assumption). */
export const MANUAL_MIN = 4;
/** Minutes still saved when a person only checks a document the software has already read (demo assumption). */
export const CHECKED_MIN = 2;
/** Longest message to the client. */
export const ASK_MAX = 500;

/** One made-up address per client; mail to the firm's general address has no client yet. */
export const ADDRESSES: Record<ClientId, string> = {
  c1: "agro-ravnica@intake.example",
  c2: "medika-nova@intake.example",
  c3: "hotel-obala@intake.example",
  c4: "solar-istok@intake.example",
  c5: "gradnja-plus@intake.example",
  c6: "farma-lab@intake.example",
};
export const GENERAL_ADDRESS = "office@intake.example";

export const DOC_TYPES = ["invoice", "receipt", "statement", "payroll", "contract", "unknown"] as const;
export type DocType = (typeof DOC_TYPES)[number];

/** Where a type of document goes; `href` = the demo screen of that queue (none = queue without a screen in this demo). */
export type QueueId = "invoices" | "expenses" | "bank" | "payroll" | "file";
export const QUEUE_OF: Record<Exclude<DocType, "unknown">, QueueId> = {
  invoice: "invoices", receipt: "expenses", statement: "bank", payroll: "payroll", contract: "file",
};
export const QUEUES: { id: QueueId; href: string | null }[] = [
  { id: "invoices", href: "/supplier-invoices/" },
  { id: "expenses", href: "/expense-checks/" },
  { id: "bank", href: "/bank-reconciliation/" },
  { id: "payroll", href: null },
  { id: "file", href: null },
];

/** Key fields read from a document (raw strings as printed; null = not on this document or not readable). */
export interface Fields { supplier: string | null; pib: string | null; number: string | null; date: string | null; net: number | null; vat: number | null; cur: "RSD" | "EUR" }

/** One part of a multi-document PDF, found when a person splits it. */
export interface Part { id: string; pages: string; type: Exclude<DocType, "unknown">; fields: Fields }

export interface Doc {
  id: string;
  mail: string;
  file: string;
  pages: number;
  /** The software's reading: type, client (null = not detected) and how sure it is, in %. */
  type: DocType;
  client: ClientId | null;
  conf: number;
  fields: Fields;
  /** Several documents scanned into one PDF: the parts a split produces. */
  parts?: Part[];
}

export interface Mail {
  id: string;
  /** The intake address it was sent to (a client's, or the general one). */
  to: string;
  from: string;
  subject: string;
  /** Local date-time it arrived. */
  at: string;
}

const F = (supplier: string | null, pib: string | null, number: string | null, date: string | null, net: number | null, vat: number | null, cur: "RSD" | "EUR" = "RSD"): Fields =>
  ({ supplier, pib, number, date, net, vat, cur });

export const MAILS: Mail[] = [
  { id: "m1", to: ADDRESSES.c6, from: "racunovodstvo@farmalab.example", subject: "Račun Kancelarija Plus", at: "2026-11-29T16:42" },
  { id: "m2", to: ADDRESSES.c1, from: "finansije@agroravnica.example", subject: "Izvodi za novembar", at: "2026-11-29T18:05" },
  { id: "m3", to: ADDRESSES.c3, from: "recepcija@hotelobala.example", subject: "U prilogu", at: "2026-11-30T07:48" },
  { id: "m4", to: ADDRESSES.c5, from: "skener@gradnjaplus.example", subject: "Skenirani dokumenti", at: "2026-11-30T08:15" },
  { id: "m5", to: ADDRESSES.c2, from: "kadrovska@medikanova.example", subject: "Podaci za platu, novembar", at: "2026-11-30T08:31" },
  { id: "m6", to: GENERAL_ADDRESS, from: "nabavka.servis@mail.example", subject: "Faktura za servis klima uređaja", at: "2026-11-30T09:02" },
  { id: "m7", to: ADDRESSES.c4, from: "direktor@solaristok.example", subject: "Fw: račun i slika", at: "2026-11-30T09:20" },
  { id: "m8", to: ADDRESSES.c1, from: "finansije@agroravnica.example", subject: "Računi veterinar i transport", at: "2026-11-30T10:11" },
  { id: "m9", to: ADDRESSES.c6, from: "nabavka@farmalab.example", subject: "Invoice Labortechnik Weber", at: "2026-11-30T10:37" },
  { id: "m10", to: ADDRESSES.c5, from: "gradiliste@gradnjaplus.example", subject: "Fiskalni računi gorivo", at: "2026-11-30T11:05" },
];

export const DOCS: Doc[] = [
  // An emailed copy of an invoice that is already in SEF (o3): recognised as a duplicate.
  { id: "d1", mail: "m1", file: "KP-3307.pdf", pages: 1, type: "invoice", client: "c6", conf: 97, fields: F("Kancelarija Plus d.o.o.", "105637181", "KP-3307", "2026-11-20", 28500, 5700) },
  { id: "d2", mail: "m2", file: "izvod_RSD_11-2026.pdf", pages: 4, type: "statement", client: "c1", conf: 98, fields: F("Banka Ravnica a.d.", null, "112/2026", "2026-11-28", null, null) },
  { id: "d3", mail: "m2", file: "izvod_EUR_11-2026.pdf", pages: 2, type: "statement", client: "c1", conf: 97, fields: F("Banka Ravnica a.d.", null, "41/2026", "2026-11-28", null, null, "EUR") },
  // "Please see attached": three different documents in one email.
  { id: "d4", mail: "m3", file: "PZ-1187.pdf", pages: 1, type: "invoice", client: "c3", conf: 95, fields: F("Pekara Zora d.o.o.", "107345128", "PZ-1187", "2026-11-28", 42000, 4200) },
  { id: "d5", mail: "m3", file: "racun_gorivo.jpg", pages: 1, type: "receipt", client: "c3", conf: 93, fields: F("Benzinska pumpa Obala", "100288451", "1187/2026", "2026-11-29", 5400, 1080) },
  { id: "d6", mail: "m3", file: "ugovor_zakup_lokal.pdf", pages: 7, type: "contract", client: "c3", conf: 81, fields: F("Nekretnine Primorje d.o.o.", "106114782", null, "2026-11-25", null, null) },
  // Six scanned pages, three documents in one PDF: a person splits it.
  { id: "d7", mail: "m4", file: "skeniranje_0045.pdf", pages: 6, type: "invoice", client: "c5", conf: 58, fields: F(null, null, null, null, null, null),
    parts: [
      { id: "d7.1", pages: "1-2", type: "invoice", fields: F("Betonjerka Srem d.o.o.", "103995812", "BS-5530", "2026-11-26", 240000, 48000) },
      { id: "d7.2", pages: "3-4", type: "invoice", fields: F("Armatura Kragujevac d.o.o.", "111720469", "AK-791", "2026-11-27", 96000, 19200) },
      { id: "d7.3", pages: "5-6", type: "receipt", fields: F("Gvožđara Srem", "102748390", "3310/2026", "2026-11-27", 8750, 1750) },
    ] },
  { id: "d8", mail: "m5", file: "sati_novembar.xlsx", pages: 1, type: "payroll", client: "c2", conf: 96, fields: F(null, null, null, "2026-11-30", null, null) },
  { id: "d9", mail: "m5", file: "potvrda_bolovanje.pdf", pages: 1, type: "payroll", client: "c2", conf: 74, fields: F(null, null, null, "2026-11-24", null, null) },
  // Sent to the general address, client not recognised, and the PIB was read with a digit missing.
  { id: "d10", mail: "m6", file: "KS-2026-311.pdf", pages: 1, type: "invoice", client: null, conf: 66, fields: F("Klima Servis Vojvodina d.o.o.", "10827356", "KS-2026-311", "2026-11-27", 36000, 7200) },
  // A copy of an invoice already in SEF (o1), and a photo nobody can classify.
  { id: "d11", mail: "m7", file: "ES-2026-1190.pdf", pages: 1, type: "invoice", client: "c4", conf: 99, fields: F("Elektro Servis Niš d.o.o.", "104827356", "ES-2026-1190", "2026-11-18", 45000, 9000) },
  { id: "d12", mail: "m7", file: "IMG_2231.jpg", pages: 1, type: "unknown", client: "c4", conf: 41, fields: F(null, null, null, null, null, null) },
  { id: "d13", mail: "m8", file: "VS-0912.pdf", pages: 1, type: "invoice", client: "c1", conf: 92, fields: F("Veterinarska stanica Bačka d.o.o.", "109554210", "VS-0912", "2026-11-26", 18500, 3700) },
  { id: "d14", mail: "m8", file: "TR-4471.pdf", pages: 1, type: "invoice", client: "c1", conf: 94, fields: F("Transport Dunav d.o.o.", "104019283", "TR-4471", "2026-11-27", 64000, 12800) },
  { id: "d15", mail: "m9", file: "Invoice_2026-4502.pdf", pages: 2, type: "invoice", client: "c6", conf: 94, fields: F("Labortechnik Weber GmbH", null, "2026-4502", "2026-11-25", 1240, 0, "EUR") },
  { id: "d16", mail: "m10", file: "fiskalni_1.jpg", pages: 1, type: "receipt", client: "c5", conf: 95, fields: F("Gorivo Ravan, pumpa Ruma", "104052135", "45120/2026", "2026-11-29", 7900, 1580) },
  { id: "d17", mail: "m10", file: "fiskalni_2.jpg", pages: 1, type: "receipt", client: "c5", conf: 91, fields: F("Gorivo Ravan, pumpa Inđija", "104052135", "18833/2026", "2026-11-30", 6250, 1250) },
];

/** What SEF already holds (read from the SEF screen's data): a document with the same supplier PIB and number is a copy. */
export const SEF_INVOICES = INCOMING.map((i) => ({ id: i.id, client: i.client, pib: i.pib, invoice: i.invoice, received: i.received }));
