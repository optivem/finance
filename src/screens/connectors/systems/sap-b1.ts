// SAP Business One: the company database and the Service Layer API. Made-up values.
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "sap-b1", name: "SAP Business One", system: "SAP Business One", group: "erp", how: ["api"], where: "RS · DE · AT",
  fields: [
    { id: "companyDb", kind: "text", default: "SBO_COMPANY", pattern: "^[A-Z0-9_]{3,30}$", example: "SBO_GRADNJA" },
    { id: "serviceLayer", kind: "select", options: ["Service Layer API (REST)", "Service Layer API (OData v4)"], default: "Service Layer API (REST)" },
    { id: "objects", kind: "multi", tr: true, options: ["gl", "vendors", "customers", "openItems", "vatCodes"], default: ["gl", "vendors", "customers", "openItems"] },
  ],
  presets: { "SAP Business One": { companyDb: "SBO_GRADNJA" } },
  mapping: [
    { theirs: "JournalEntries.Memo", ours: "text", sample: "Beton C25/30" },
    { theirs: "AccountCode", ours: "account", sample: "4350" },
    { theirs: "CardCode", ours: "partnerId", sample: "D00412" },
    { theirs: "FederalTaxID", ours: "vatId", sample: "108765432" },
    { theirs: "DocNum", ours: "docNo", sample: "21044" },
    { theirs: "DocDate", ours: "docDate", sample: "2026-11-18" },
    { theirs: "DocTotal", ours: "amount", sample: "2400000.00" },
  ],
  auth: [{ method: "sapB1", names: ["Service Layer", "HTTPS"], values: [["user", "B1_FIN_READ"], ["host", "b1.gradnja.example:50000"]], steps: 3, token: true }],
};
export default schema;
