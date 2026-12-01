// Payroll and HR system: a monthly export of the payroll run. Made-up values.
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "payroll", name: null, system: "payroll", group: "payroll", how: ["file", "schedule"],
  fields: [
    { id: "format", kind: "select", options: ["CSV", "XML"], default: "CSV" },
    { id: "channel", kind: "select", tr: true, options: ["sftp", "emailIn", "upload"], default: "sftp" },
  ],
  mapping: [
    { theirs: "emp_id", ours: "employee", sample: "E-014" },
    { theirs: "period", ours: "docDate", sample: "2026-11" },
    { theirs: "gross", ours: "gross", sample: "145000.00" },
    { theirs: "net", ours: "net", sample: "104612.00" },
    { theirs: "cost_center", ours: "costCentre", sample: "KUH-01" },
    { theirs: "account", ours: "account", sample: "5200" },
  ],
  auth: [{ method: "file", names: ["SFTP"], values: [["folder", "/sftp/in/payroll"]], steps: 2, token: false }],
};
export default schema;
