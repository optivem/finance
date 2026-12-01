// NAV Online Számla (Hungary, real-time invoice reporting): the tax number and which documents are reported. Made-up values.
// #103: one connector per national e-invoicing system; the country's facts are in src/lib/country-rules/ (eInvoicing).
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "hu-online-szamla", name: "NAV Online Számla", system: "NAV Online Számla", group: "einv", how: ["api"], where: "HU",
  fields: [
    { id: "taxId", kind: "text", default: "10000000-2-42", pattern: "^[0-9]{8}-[0-9]-[0-9]{2}$", example: "12345678-2-41" },
    { id: "docs", kind: "multi", tr: true, options: ["outgoing"], default: ["outgoing"] },
  ],
  mapping: [
    { theirs: "invoiceNumber", ours: "docNo", sample: "SZ-2026-00731" },
    { theirs: "invoiceIssueDate", ours: "docDate", sample: "2026-11-26" },
    { theirs: "customerVatData/customerTaxNumber", ours: "vatId", sample: "87654321-2-13" },
    { theirs: "invoiceGrossAmount", ours: "amount", sample: "127000.00" },
    { theirs: "vatRateVatContent", ours: "vatCode", sample: "0.27" },
    { theirs: "invoiceStatus", ours: "status", sample: "DONE" },
  ],
  auth: [{ method: "apiKey", names: ["NAV Online Számla"], values: [["user", "tech.finance.demo"]], steps: 2, token: true }],
};
export default schema;
