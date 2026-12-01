// Pantheon: company, read through its API or a scheduled export. Made-up values.
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "pantheon", name: "Pantheon", system: "Pantheon", group: "erp", how: ["api", "schedule"], where: "RS · SI · HR",
  fields: [
    { id: "company", kind: "text", default: "@client", pattern: "^.{2,60}$", example: "Solar Istok d.o.o." },
    { id: "channel", kind: "select", options: ["API", "XML export"], default: "XML export" },
    { id: "objects", kind: "multi", tr: true, options: ["gl", "vendors", "customers", "openItems"], default: ["gl", "vendors", "customers", "openItems"] },
  ],
  mapping: [
    { theirs: "acAcct", ours: "account", sample: "4350" },
    { theirs: "acSubject", ours: "partnerId", sample: "ELEKTRO-07" },
    { theirs: "acCode", ours: "vatId", sample: "109998887" },
    { theirs: "acKey", ours: "docNo", sample: "26-1300-000077" },
    { theirs: "adDate", ours: "docDate", sample: "2026-11-16" },
    { theirs: "anValue", ours: "amount", sample: "1260000.00" },
  ],
  auth: [
    { method: "apiKey", when: { field: "channel", values: ["API"] }, names: ["Pantheon"], values: [["user", "API_FIN"], ["host", "pantheon.solar.example"]], steps: 2, token: true },
    { method: "file", names: ["SFTP"], values: [["folder", "/sftp/in/pantheon"]], steps: 2, token: false },
  ],
};
export default schema;
