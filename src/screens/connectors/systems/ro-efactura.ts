// RO e-Factura (Romania, national e-invoicing system through the SPV portal): the tax code (CUI) and which documents are read. Made-up values.
// #103: one connector per national e-invoicing system; the country's facts are in src/lib/country-rules/ (eInvoicing).
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "ro-efactura", name: "RO e-Factura", system: "RO e-Factura", group: "einv", how: ["api", "schedule"], where: "RO",
  fields: [
    { id: "taxId", kind: "text", default: "RO10000000", pattern: "^(RO)?[0-9]{2,10}$", example: "RO12345678" },
    { id: "docs", kind: "multi", tr: true, options: ["incoming", "outgoing"], default: ["incoming", "outgoing"] },
  ],
  mapping: [
    { theirs: "cbc:ID", ours: "docNo", sample: "FCT-2026-0918" },
    { theirs: "cbc:IssueDate", ours: "docDate", sample: "2026-11-25" },
    { theirs: "cac:PartyTaxScheme/cbc:CompanyID", ours: "vatId", sample: "RO12345678" },
    { theirs: "cbc:PayableAmount", ours: "amount", sample: "5950.00" },
    { theirs: "cac:TaxCategory/cbc:ID", ours: "vatCode", sample: "S 19" },
    { theirs: "stare", ours: "status", sample: "ok" },
  ],
  auth: [{ method: "sefKey", names: ["SPV"], values: [["keyName", "SPV-OAUTH-FIN"]], steps: 2, token: true }],
};
export default schema;
