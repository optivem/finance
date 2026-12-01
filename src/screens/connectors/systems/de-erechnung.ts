// XRechnung / ZUGFeRD (Germany, structured e-invoices received by email or PEPPOL): the VAT ID and which documents are read. Made-up values.
// #103: one connector per national e-invoicing system; the country's facts are in src/lib/country-rules/ (eInvoicing).
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "de-erechnung", name: "XRechnung / ZUGFeRD", system: "XRechnung / ZUGFeRD", group: "einv", how: ["file", "schedule"], where: "DE",
  fields: [
    { id: "taxId", kind: "text", default: "DE100000000", pattern: "^DE[0-9]{9}$", example: "DE123456789" },
    { id: "docs", kind: "multi", tr: true, options: ["incoming", "outgoing"], default: ["incoming", "outgoing"] },
  ],
  mapping: [
    { theirs: "BT-1 Invoice number", ours: "docNo", sample: "RE-2026-1187" },
    { theirs: "BT-2 Invoice issue date", ours: "docDate", sample: "2026-11-27" },
    { theirs: "BT-48 Buyer VAT identifier", ours: "vatId", sample: "DE123456789" },
    { theirs: "BT-112 Invoice total amount with VAT", ours: "amount", sample: "2380.00" },
    { theirs: "BT-118 VAT category code", ours: "vatCode", sample: "S 19" },
    { theirs: "BT-9 Payment due date", ours: "dueDate", sample: "2026-12-27" },
  ],
  auth: [{ method: "file", names: ["SFTP"], values: [["folder", "/sftp/in/erechnung"]], steps: 2, token: false }],
};
export default schema;
