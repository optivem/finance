// e-Rechnung.gv.at (Austria, e-invoices to federal public bodies through the USP): the VAT ID (UID) and which documents are sent. Made-up values.
// #103: one connector per national e-invoicing system; the country's facts are in src/lib/country-rules/ (eInvoicing).
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "at-erechnung", name: "e-Rechnung.gv.at", system: "e-Rechnung.gv.at", group: "einv", how: ["api", "file"], where: "AT",
  fields: [
    { id: "taxId", kind: "text", default: "ATU10000000", pattern: "^ATU[0-9]{8}$", example: "ATU12345678" },
    { id: "docs", kind: "multi", tr: true, options: ["outgoing"], default: ["outgoing"] },
  ],
  mapping: [
    { theirs: "InvoiceNumber", ours: "docNo", sample: "AR-2026-0217" },
    { theirs: "InvoiceDate", ours: "docDate", sample: "2026-11-20" },
    { theirs: "InvoiceRecipient/VATIdentificationNumber", ours: "vatId", sample: "ATU12345678" },
    { theirs: "PayableAmount", ours: "amount", sample: "4800.00" },
    { theirs: "TaxCategoryCode", ours: "vatCode", sample: "S 20" },
    { theirs: "Status", ours: "status", sample: "Angenommen" },
  ],
  auth: [{ method: "sefKey", names: ["USP"], values: [["keyName", "USP-WEBSERVICE-FIN"]], steps: 2, token: true }],
};
export default schema;
