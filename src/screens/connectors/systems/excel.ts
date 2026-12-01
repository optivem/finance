// Excel / CSV: a template, the column mapping and the upload folder. Made-up values.
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "excel", name: "Excel / CSV", system: "Excel / CSV", group: "file", how: ["file"],
  fields: [
    { id: "template", kind: "select", tr: true, options: ["tplStandard", "tplOwn"], default: "tplStandard" },
    { id: "folder", kind: "text", default: "/upload/in", pattern: "^/[A-Za-z0-9_/-]+$", example: "/upload/hotel-obala" },
    { id: "sheet", kind: "text", default: "Ledger", pattern: "^.{1,31}$", example: "Ledger" },
  ],
  mapping: [
    { theirs: "A: Konto", ours: "account", sample: "5130" },
    { theirs: "B: Partner", ours: "partner", sample: "Pekara Zora" },
    { theirs: "C: Broj", ours: "docNo", sample: "HO-2026-311" },
    { theirs: "D: Datum", ours: "docDate", sample: "16.08.2026" },
    { theirs: "E: Iznos", ours: "amount", sample: "154.800,00" },
    { theirs: "F: PDV", ours: "vatCode", sample: "20" },
  ],
  auth: [{ method: "file", names: ["SFTP"], values: [["folder", "/upload/in"]], steps: 2, token: false }],
};
export default schema;
