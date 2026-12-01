// KSeF (Poland, national e-invoicing system): the company tax number (NIP) and which documents are read. Made-up values.
// #103: one connector per national e-invoicing system; the country's facts are in src/lib/country-rules/ (eInvoicing).
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "ksef", name: "KSeF", system: "KSeF", group: "einv", how: ["api"], where: "PL",
  fields: [
    { id: "taxId", kind: "text", default: "1000000000", pattern: "^[0-9]{10}$", example: "5250001234" },
    { id: "docs", kind: "multi", tr: true, options: ["incoming", "outgoing"], default: ["incoming", "outgoing"] },
  ],
  mapping: [
    { theirs: "Fa/P_2", ours: "docNo", sample: "FV/2026/11/0142" },
    { theirs: "Fa/P_1", ours: "docDate", sample: "2026-11-24" },
    { theirs: "Podmiot2/DaneIdentyfikacyjne/NIP", ours: "vatId", sample: "PL5250001234" },
    { theirs: "Fa/P_15", ours: "amount", sample: "12300.00" },
    { theirs: "Fa/FaWiersz/P_12", ours: "vatCode", sample: "23" },
    { theirs: "NumerKSeF", ours: "status", sample: "Accepted" },
  ],
  auth: [{ method: "sefKey", names: ["KSeF"], values: [["keyName", "KSEF-TOKEN-FIN"]], steps: 2, token: true }],
};
export default schema;
