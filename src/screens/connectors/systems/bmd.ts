// BMD (Austria): client number and a scheduled file export. Made-up values.
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "bmd", name: "BMD", system: "BMD", group: "erp", how: ["file", "schedule"], where: "AT",
  fields: [
    { id: "clientNo", kind: "text", default: "1001", pattern: "^[0-9]{3,6}$", example: "1001" },
    { id: "format", kind: "select", options: ["CSV", "XML"], default: "CSV" },
    { id: "objects", kind: "multi", tr: true, options: ["gl", "vendors", "customers", "openItems"], default: ["gl", "vendors", "customers"] },
  ],
  mapping: [
    { theirs: "konto", ours: "account", sample: "3300" },
    { theirs: "gkonto", ours: "partnerId", sample: "330112" },
    { theirs: "belegnr", ours: "docNo", sample: "ER-2026-118" },
    { theirs: "belegdat", ours: "docDate", sample: "2026-11-09" },
    { theirs: "betrag", ours: "amount", sample: "4920.00" },
    { theirs: "steuercode", ours: "vatCode", sample: "V20" },
  ],
  auth: [{ method: "file", names: ["SFTP"], values: [["folder", "/sftp/in/bmd"]], steps: 2, token: false }],
};
export default schema;
