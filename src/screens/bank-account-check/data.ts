// Supplier bank-account check (#98): typed data. All companies, accounts, numbers and people are invented; the register lookup is scripted.
// Text lives in i18n/{en,de,fr,sr}.json. The changes below are what the last import of each client's ERP found in the supplier master data.
import type { ClientId } from "@/lib/clients";

/** The demo day and the last ERP import: changes made since then are the ones shown. */
export const TODAY = "2026-11-30";
export const LAST_IMPORT = "2026-11-29";
/** The person who acts on the screen, and the colleagues who can make the call. */
export const USER = "Ana Petrović";
export const CALLERS = ["Ana Petrović", "Marko Ilić", "Jelena Savić", "Nikola Jovanović"];
/** EUR to RSD for the totals (a fixed demo rate). */
export const EUR_RSD = 117.2;
/** A mismatch with this much on hold is high risk whatever the channel (RSD). */
export const HIGH_AMOUNT = 1_000_000;

/** A company in the (scripted) business register: APR for Serbia, the commercial register elsewhere, with its registered bank accounts (IBAN) and switchboard number. */
export interface Company { id: string; name: string; country: "RS" | "DE" | "AT"; city: string; phone: string; accounts: string[] }
export const REGISTER: Company[] = [
  { id: "101234567", name: "Agrohem Trade d.o.o.", country: "RS", city: "Novi Sad", phone: "+381 21 555 0121", accounts: ["RS35160000041239876578", "RS35265104031000012377"] },
  { id: "102345678", name: "Dunav Transport d.o.o.", country: "RS", city: "Pančevo", phone: "+381 13 555 0132", accounts: ["RS35105000002134567867"] },
  { id: "103456789", name: "Hotelska Oprema Plus d.o.o.", country: "RS", city: "Beograd", phone: "+381 11 555 0143", accounts: ["RS35840000000077123470"] },
  { id: "104567890", name: "Brzi Kurir Beograd d.o.o.", country: "RS", city: "Beograd", phone: "+381 11 555 0154", accounts: ["RS35170003000445566745"] },
  { id: "105678901", name: "Cement Morava a.d.", country: "RS", city: "Paraćin", phone: "+381 35 555 0165", accounts: ["RS35205901123456789040"] },
  { id: "106789012", name: "Panonija Pack d.o.o.", country: "RS", city: "Subotica", phone: "+381 24 555 0176", accounts: ["RS35325950070012345676", "RS35115000000765432108"] },
  { id: "DE811234567", name: "MedSupply GmbH", country: "DE", city: "Nürnberg", phone: "+49 911 555 0187", accounts: ["DE89370400440532013000", "DE44500105175407324931"] },
  { id: "ATU12345678", name: "Fresh Pack Austria GmbH", country: "AT", city: "Graz", phone: "+43 316 555 0198", accounts: ["AT332011182737654234"] },
];

export interface Payment { invoice: string; amount: number; currency: "RSD" | "EUR"; due: string }
export type Channel = "email" | "phone" | "portal";
/** One change of a supplier's bank account found in a client's ERP: the account before and after, as the ERP shows it. */
export interface Change {
  id: string; client: ClientId; supplier: string; regId: string; old: string; neu: string;
  changedOn: string; changedBy: string; channel: Channel;
  /** The phone number given in the email or letter that asked for the change: never to be used for the call-back. */
  letterPhone: string;
  payments: Payment[];
}
export const CHANGES: Change[] = [
  { id: "b01", client: "c1", supplier: "Agrohem Trade d.o.o.", regId: "101234567", old: "160-0000412398765-78", neu: "265-1040310000123-77", changedOn: "2026-11-27", changedBy: "M. Stojanović", channel: "portal", letterPhone: "+381 21 555 0121",
    payments: [{ invoice: "UF-2026-1184", amount: 842_400, currency: "RSD", due: "2026-12-04" }, { invoice: "UF-2026-1201", amount: 215_000, currency: "RSD", due: "2026-12-11" }] },
  { id: "b02", client: "c1", supplier: "Dunav Transport d.o.o.", regId: "102345678", old: "105-0000021345678-67", neu: "355-0000100234567-16", changedOn: "2026-11-28", changedBy: "D. Pavlović", channel: "email", letterPhone: "+381 64 555 0911",
    payments: [{ invoice: "UF-2026-1190", amount: 318_600, currency: "RSD", due: "2026-12-02" }] },
  { id: "b03", client: "c3", supplier: "Hotelska Oprema Plus d.o.o.", regId: "103456789", old: "840-0000000771234-70", neu: "170-0030004455667-45", changedOn: "2026-11-28", changedBy: "S. Ilić", channel: "email", letterPhone: "+381 63 555 0377",
    payments: [{ invoice: "PINV-004417", amount: 1_284_000, currency: "RSD", due: "2026-12-01" }, { invoice: "PINV-004431", amount: 462_500, currency: "RSD", due: "2026-12-08" }] },
  { id: "b04", client: "c5", supplier: "Cement Morava a.d.", regId: "105678901", old: "205-9011234567890-40", neu: "205-9011234567890-41", changedOn: "2026-11-26", changedBy: "J. Marković", channel: "portal", letterPhone: "+381 35 555 0165",
    payments: [{ invoice: "UF-2026-0977", amount: 2_150_000, currency: "RSD", due: "2026-12-03" }] },
  { id: "b05", client: "c2", supplier: "MedSupply GmbH", regId: "DE811234567", old: "DE89 3704 0044 0532 0130 00", neu: "DE44 5001 0517 5407 3249 31", changedOn: "2026-11-27", changedBy: "T. Radić", channel: "portal", letterPhone: "+49 911 555 0187",
    payments: [{ invoice: "INV/2026/00412", amount: 18_450, currency: "EUR", due: "2026-12-05" }] },
  { id: "b06", client: "c4", supplier: "Panonija Pack d.o.o.", regId: "106789012", old: "RS35325950070012345676", neu: "RS35115000000765432108", changedOn: "2026-11-29", changedBy: "L. Đorđević", channel: "email", letterPhone: "+381 24 555 0176",
    payments: [{ invoice: "26-300-000318", amount: 96_800, currency: "RSD", due: "2026-12-07" }] },
  { id: "b07", client: "c6", supplier: "Fresh Pack Austria GmbH", regId: "ATU12345678", old: "AT33 2011 1827 3765 4234", neu: "AT48 3200 0000 1234 5864", changedOn: "2026-11-29", changedBy: "row 14 of suppliers.xlsx", channel: "phone", letterPhone: "+43 664 555 0420",
    payments: [{ invoice: "FP-88213", amount: 7_900, currency: "EUR", due: "2026-12-02" }, { invoice: "FP-88290", amount: 4_300, currency: "EUR", due: "2026-12-09" }] },
];

export type BlockReason = "denied" | "noAnswer" | "readBack" | "other";
export const BLOCK_REASONS: BlockReason[] = ["denied", "noAnswer", "readBack", "other"];
