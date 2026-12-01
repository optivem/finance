// DATEV (Germany): consultant and client number, export in the DATEV format. Made-up values.
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "datev", name: "DATEV", system: "DATEV", group: "erp", how: ["file", "schedule"], where: "DE",
  fields: [
    { id: "consultantNo", kind: "text", default: "1234567", pattern: "^[0-9]{4,7}$", example: "1234567" },
    { id: "clientNo", kind: "text", default: "10001", pattern: "^[0-9]{1,5}$", example: "10001" },
    { id: "format", kind: "select", options: ["DATEV format (EXTF CSV)"], default: "DATEV format (EXTF CSV)" },
  ],
  mapping: [
    { theirs: "Konto", ours: "account", sample: "1600" },
    { theirs: "Gegenkonto", ours: "partnerId", sample: "70012" },
    { theirs: "Belegfeld 1", ours: "docNo", sample: "RE-2026-0533" },
    { theirs: "Belegdatum", ours: "docDate", sample: "0311" },
    { theirs: "Umsatz", ours: "amount", sample: "4920,00" },
    { theirs: "BU-Schlüssel", ours: "vatCode", sample: "9" },
  ],
  auth: [{ method: "file", names: ["SFTP"], values: [["folder", "/sftp/in/datev"]], steps: 2, token: false }],
};
export default schema;
