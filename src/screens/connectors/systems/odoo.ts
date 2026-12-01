// Odoo: company and database, read through its API or a CSV export. Made-up values.
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "odoo", name: "Odoo", system: "Odoo", group: "erp", how: ["api", "file"], where: "RS · DE · FR",
  fields: [
    { id: "company", kind: "text", default: "@client", pattern: "^.{2,60}$", example: "Medika Nova d.o.o." },
    { id: "database", kind: "text", default: "odoo_prod", pattern: "^[a-z0-9_]{3,30}$", example: "medika_prod" },
    { id: "channel", kind: "select", options: ["JSON-RPC API", "CSV export"], default: "JSON-RPC API" },
  ],
  mapping: [
    { theirs: "account_id", ours: "account", sample: "4350" },
    { theirs: "partner_id", ours: "partnerId", sample: "res.partner,412" },
    { theirs: "partner_id.vat", ours: "vatId", sample: "RS104445556" },
    { theirs: "move_name", ours: "docNo", sample: "BILL/2026/11/0087" },
    { theirs: "date", ours: "docDate", sample: "2026-11-21" },
    { theirs: "amount_total", ours: "amount", sample: "96000.00" },
    { theirs: "tax_ids", ours: "vatCode", sample: "20% G" },
  ],
  auth: [
    { method: "file", when: { field: "channel", values: ["CSV export"] }, names: ["SFTP"], values: [["folder", "/sftp/in/odoo"]], steps: 2, token: false },
    { method: "apiKey", names: ["Odoo"], values: [["user", "api.finance@medika.example"], ["host", "odoo.medika.example"]], steps: 2, token: true },
  ],
};
export default schema;
