// Microsoft Dynamics NAV / Business Central: company, environment (on-premises NAV web services or the Business Central
// cloud API) and the objects to read. The environment also decides how it signs in (#110). Made-up values.
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "dynamics", name: "Dynamics NAV / Business Central", system: "Business Central", group: "erp", how: ["api", "file"], where: "RS · DE · AT",
  fields: [
    { id: "company", kind: "text", default: "@client", pattern: "^.{2,60}$", example: "Hotel Obala d.o.o." },
    { id: "env", kind: "select", tr: true, options: ["bcOnline", "bcOnPrem", "nav", "navFile"], prefix: { bcOnline: "Business Central", bcOnPrem: "Business Central", nav: "NAV 2013–2018", navFile: "NAV" }, default: "bcOnline" },
    { id: "objects", kind: "multi", tr: true, options: ["gl", "vendors", "customers", "openItems", "vatCodes", "bankStatements"], default: ["gl", "vendors", "customers", "openItems", "vatCodes"] },
  ],
  presets: { "Dynamics NAV": { env: "nav" } },
  mapping: [
    { theirs: "G/L Account No.", ours: "account", sample: "4350" },
    { theirs: "Vendor No.", ours: "partnerId", sample: "V-00087" },
    { theirs: "VAT Registration No.", ours: "vatId", sample: "105556667" },
    { theirs: "Document No.", ours: "docNo", sample: "PI-2026-0311" },
    { theirs: "Posting Date", ours: "docDate", sample: "2026-11-20" },
    { theirs: "Due Date", ours: "dueDate", sample: "2026-12-20" },
    { theirs: "Amount (LCY)", ours: "amount", sample: "154800.00" },
    { theirs: "VAT Prod. Posting Group", ours: "vatCode", sample: "VAT20" },
  ],
  auth: [
    { method: "bcOnPrem", when: { field: "env", values: ["bcOnPrem"] }, names: ["Microsoft Entra ID", "OData", "Business Central"], values: [["server", "bc.hotel.example:7048"], ["user", "SVC_FIN_READ"]], steps: 3, token: true },
    { method: "nav", when: { field: "env", values: ["nav"] }, names: ["NAV 2013–2018", "SOAP / OData", "Dynamics NAV", "Windows"], values: [["server", "nav2016.pekara.example:7047"], ["service", "Page 17 G/L Entry (OData)"], ["user", "PEKARA\\svc-fin"]], steps: 3, token: true },
    { method: "file", when: { field: "env", values: ["navFile"] }, names: ["SFTP"], values: [["folder", "/sftp/in/nav"]], steps: 2, token: false },
    { method: "bcOnline", names: ["Microsoft Entra ID", "OAuth 2.0", "Business Central"], values: [["tenant", "7c1e0d2a-0000-4b6f-9a10-00000000c3d0"], ["environment", "Production"], ["appId", "5f0b9e14-0000-4c2a-8d77-0000000b0c11"]], steps: 4, token: true },
  ],
};
export default schema;
