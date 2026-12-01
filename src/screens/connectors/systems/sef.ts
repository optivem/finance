// SEF (Serbian e-invoicing system): the company registration and which documents are read. Made-up values.
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "sef", name: null, system: "sef", group: "einv", how: ["api"], where: "RS",
  fields: [
    { id: "regNo", kind: "text", default: "20000000", pattern: "^[0-9]{8}$", example: "21234567" },
    { id: "docs", kind: "multi", tr: true, options: ["incoming", "outgoing"], default: ["incoming", "outgoing"] },
  ],
  mapping: [
    { theirs: "SalesInvoiceId / PurchaseInvoiceId", ours: "docNo", sample: "AR-2026-0412" },
    { theirs: "cbc:IssueDate", ours: "docDate", sample: "2026-10-26" },
    { theirs: "cbc:DueDate", ours: "dueDate", sample: "2026-11-25" },
    { theirs: "cac:PartyTaxScheme/cbc:CompanyID", ours: "vatId", sample: "RS100200300" },
    { theirs: "cbc:PayableAmount", ours: "amount", sample: "480000.00" },
    { theirs: "cac:TaxCategory/cbc:ID", ours: "vatCode", sample: "S 20" },
    { theirs: "Status", ours: "status", sample: "Approved" },
  ],
  auth: [{ method: "sefKey", names: ["SEF"], values: [["keyName", "SEF-API-FIN"]], steps: 2, token: true }],
};
export default schema;
