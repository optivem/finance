// Fina e-Račun (Croatia, e-invoicing and fiscalisation): the personal identification number (OIB) and which documents are read. Made-up values.
// #103: one connector per national e-invoicing system; the country's facts are in src/lib/country-rules/ (eInvoicing).
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "hr-eracun", name: "Fina e-Račun", system: "Fina e-Račun", group: "einv", how: ["api"], where: "HR",
  fields: [
    { id: "taxId", kind: "text", default: "10000000000", pattern: "^[0-9]{11}$", example: "12345678901" },
    { id: "docs", kind: "multi", tr: true, options: ["incoming", "outgoing"], default: ["incoming", "outgoing"] },
  ],
  mapping: [
    { theirs: "cbc:ID", ours: "docNo", sample: "R-2026-0448" },
    { theirs: "cbc:IssueDate", ours: "docDate", sample: "2026-11-24" },
    { theirs: "cac:PartyTaxScheme/cbc:CompanyID", ours: "vatId", sample: "HR12345678901" },
    { theirs: "cbc:PayableAmount", ours: "amount", sample: "1875.00" },
    { theirs: "cac:TaxCategory/cbc:ID", ours: "vatCode", sample: "S 25" },
    { theirs: "Status", ours: "status", sample: "Accepted" },
  ],
  auth: [{ method: "sefKey", names: ["Fina e-Račun"], values: [["keyName", "FINA-CERT-FIN"]], steps: 2, token: true }],
};
export default schema;
