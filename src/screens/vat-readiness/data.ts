// VAT readiness: typed data. All data is invented. Clients come from src/lib/clients.ts and are referred to by id.
// Text (suggestions, reasons, labels) lives in i18n/{en,de,fr,sr}.json.
import type { ClientId } from "@/lib/clients";
import type { RulesOverride } from "@/lib/country-rules";

export const USER = "Ana Petrović"; // invented accountant
export const MODULE_SLUG = "vat-readiness";
/** Below this confidence a suggestion is flagged for checking the document. */
export const THRESHOLD = 70;
export const TEST = {"cases":250,"correct":231,"fp":11,"fn":8}; // offline test: correct + fp + fn = cases

export type DiffType = "ml" | "ms" | "dup" | "mm" | "wp" | "rc";
export type Box = "b32" | "b34" | "b3a" | "b8a" | "b8g" | "b8e";
/** [net, vat] */
export type Pair = [number, number];

/** Per client: matched = SEF/ledger pairs that agree; base = ledger figures as booked (RSD). */
export interface VatClient { id: ClientId; matched: number; base: { b32: number; b34: number; b8a: number; b8g: number } }
export const VAT_CLIENTS: VatClient[] = [
  { id: "c1", matched: 46, base: {b32:4820000,b34:1260000,b8a:3150000,b8g:2340000} },
  { id: "c2", matched: 30, base: {b32:2640000,b34:4110000,b8a:1980000,b8g:3360000} },
  { id: "c3", matched: 44, base: {b32:3900000,b34:5240000,b8a:2760000,b8g:1620000} },
  { id: "c4", matched: 19, base: {b32:6350000,b34:0,b8a:9850000,b8g:0} },
  { id: "c5", matched: 38, base: {b32:7280000,b34:0,b8a:5930000,b8g:640000} },
  { id: "c6", matched: 22, base: {b32:3470000,b34:2150000,b8a:2520000,b8g:1380000} },
];
/** The rates the ledger figures and the suggestion deltas below were booked at (Serbia). Another country pack rescales the VAT. */
export const RATE = {"b32":0.2,"b34":0.1,"b8a":0.2,"b8g":0.1} as const;
/** The VAT period of the demo ("2026-11" = November 2026); the filing deadline follows from the country pack. */
export const PERIOD_END = "2026-11";
/**
 * Per-client changes to the country pack. One made-up example: Farma Lab has a (made-up) reduced-rate agreement of 5%.
 * The client setup (#84) will store these per client; the screen passes them to rulesFor(country, override).
 */
export const OVERRIDES: Partial<Record<ClientId, RulesOverride>> = { c6: { rates: { reduced: 5 } } };

/** side: p (purchase) | s (sales). sef / led: [net, vat] or null. delta: box -> [base, vat] added to the draft when approved. */
export interface Diff { id: string; client: ClientId; type: DiffType; side: "p" | "s"; party: string; doc: string; eur?: number; sef: Pair | null; led: Pair | null; conf: number; delta: Partial<Record<Box, Pair>> }
export const DIFFS: Diff[] = [
  { id: "d1", client: "c1", type: "ml", side: "p", party: "Agrotehnika Banat d.o.o.", doc: "AB-2026-1187", sef: [412000,82400], led: null, conf: 94, delta: {b8a: [412000,82400]} },
  { id: "d2", client: "c1", type: "dup", side: "p", party: "Semenarna Vojvodina d.o.o.", doc: "SV-3391", sef: [185000,37000], led: [370000,74000], conf: 64, delta: {b8a: [-185000,-37000]} },
  { id: "d3", client: "c1", type: "wp", side: "p", party: "Mehanizacija Tisa d.o.o.", doc: "MT-554-26", sef: [96000,19200], led: [96000,19200], conf: 62, delta: {b8a: [-96000,-19200]} },
  { id: "d4", client: "c2", type: "mm", side: "p", party: "Medika Veletrgovina d.o.o.", doc: "MV-7720", sef: [1240000,124000], led: [1420000,142000], conf: 91, delta: {b8g: [-180000,-18000]} },
  { id: "d5", client: "c2", type: "ms", side: "p", party: "Servis Opreme Sava d.o.o.", doc: "SOS-118", sef: null, led: [58000,11600], conf: 83, delta: {b8a: [-58000,-11600]} },
  { id: "d6", client: "c3", type: "rc", side: "p", party: "Adria Hosting GmbH", doc: "AH-INV-90412", eur: 1200, sef: null, led: [140640,0], conf: 88, delta: {b3a: [140640,28128],b8e: [140640,28128]} },
  { id: "d7", client: "c3", type: "ml", side: "s", party: "Turistička agencija Lasta d.o.o.", doc: "HO-2026-0731", sef: [380000,38000], led: null, conf: 92, delta: {b34: [380000,38000]} },
  { id: "d8", client: "c3", type: "mm", side: "p", party: "Ketering Dunav d.o.o.", doc: "KD-2206", sef: [210000,42000], led: [210000,21000], conf: 86, delta: {b8a: [0,21000]} },
  { id: "d9", client: "c4", type: "wp", side: "p", party: "Fotonaponski Sistemi d.o.o.", doc: "FS-9004", sef: [1850000,370000], led: [1850000,370000], conf: 66, delta: {b8a: [-1850000,-370000]} },
  { id: "d10", client: "c4", type: "ms", side: "p", party: "Elektromontaža Dunav d.o.o.", doc: "EM-441", sef: null, led: [320000,64000], conf: 79, delta: {b8a: [-320000,-64000]} },
  { id: "d11", client: "c5", type: "dup", side: "p", party: "Betonara Sava d.o.o.", doc: "BS-2026-612", sef: [540000,108000], led: [1080000,216000], conf: 68, delta: {b8a: [-540000,-108000]} },
  { id: "d12", client: "c5", type: "mm", side: "p", party: "Čelik Trgovina d.o.o.", doc: "CT-0877", sef: [730000,146000], led: [730000,73000], conf: 90, delta: {b8a: [0,73000]} },
  { id: "d13", client: "c5", type: "ml", side: "p", party: "Građevinski Materijal Zemun d.o.o.", doc: "GMZ-3310", sef: [265000,53000], led: null, conf: 95, delta: {b8a: [265000,53000]} },
  { id: "d14", client: "c6", type: "rc", side: "p", party: "Weber Labortechnik GmbH", doc: "WL-55871", eur: 3400, sef: null, led: [398480,0], conf: 85, delta: {b3a: [398480,79696],b8e: [398480,79696]} },
  { id: "d15", client: "c6", type: "mm", side: "s", party: "Apoteke Zdravlje d.o.o.", doc: "FL-2026-0841", sef: [1150000,115000], led: [1150000,230000], conf: 93, delta: {b34: [0,-115000]} },
  { id: "d16", client: "c6", type: "wp", side: "s", party: "Laboratorija Sever d.o.o.", doc: "FL-2026-0902", sef: [290000,58000], led: [290000,58000], conf: 61, delta: {b32: [-290000,-58000]} },
];

// Fields of the ERP posting file. Names and examples are shown as-is (never transliterated).
export const FIELDS: [string, string, string][] = [["client_code","text","C3"],["doc_no","text","AH-INV-90412"],["tax_id","text(9)","100200300"],["side","P | S","P"],["popdv_box","text","8e"],["base_rsd","decimal(14,2)","140640.00"],["vat_rsd","decimal(14,2)","28128.00"],["action","text","reverse_charge"],["approved_by","text","A. Petrović"],["approved_at","datetime","2026-12-02 09:14:05"]];

// Impact since go-live (invented). One value per month, Jun to Nov 2026.
export const METRICS: { id: string; unit: "h" | "%"; vals: number[] }[] = [{"id":"hours","unit":"h","vals":[18,22,27,31,34,36]},{"id":"err","unit":"%","vals":[4.8,4.1,3.2,2.6,2.1,1.8]},{"id":"auto","unit":"%","vals":[38,46,55,62,68,72]},{"id":"ovr","unit":"%","vals":[21,18,15,13,11,9]}];
export const REASON_COUNTS = [14,9,6];
