// Bank statements: statement format and the import channel (a bank consent for the API, or a file). Made-up values.
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "bank", name: null, system: "bank", group: "bank", how: ["api", "file", "schedule"],
  fields: [
    { id: "format", kind: "select", options: ["MT940", "camt.053", "CSV"], default: "camt.053" },
    { id: "channel", kind: "select", tr: true, options: ["bankApi", "sftp", "emailIn", "upload"], default: "sftp" },
    { id: "account", kind: "text", default: "1234", pattern: "^[0-9]{4}$", example: "0173" },
  ],
  mapping: [
    { theirs: "Ntry/BookgDt", ours: "bookingDate", sample: "2026-11-27" },
    { theirs: "Ntry/Amt", ours: "amount", sample: "212400.00" },
    { theirs: "Ntry/Amt@Ccy", ours: "currency", sample: "RSD" },
    { theirs: "RltdPties/Dbtr/Nm", ours: "partner", sample: "Apoteka Centar d.o.o." },
    { theirs: "RltdPties/DbtrAcct/IBAN", ours: "iban", sample: "RS35 0000 0000 0000 0000 00" },
    { theirs: "RmtInf/Strd/CdtrRefInf/Ref", ours: "docNo", sample: "97 MN-26-1187" },
  ],
  auth: [
    { method: "bankConsent", when: { field: "channel", values: ["bankApi"] }, names: ["PSD2"], values: [["consentId", "CONSENT-DEMO-0042"]], steps: 2, token: true },
    { method: "file", names: ["SFTP"], values: [["folder", "/sftp/in/bank"]], steps: 2, token: false },
  ],
};
export default schema;
