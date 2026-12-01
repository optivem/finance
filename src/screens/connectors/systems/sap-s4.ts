// SAP S/4HANA or ECC: system ID, client number, company codes, how it is reached and which objects are read. Made-up values.
import type { SystemSchema } from "../types";

const schema: SystemSchema = {
  id: "sap-s4", name: "SAP S/4HANA / ECC", system: "SAP S/4HANA", group: "erp", how: ["api", "file"], where: "RS · DE · AT · FR",
  fields: [
    { id: "sid", kind: "text", default: "PRD", pattern: "^[A-Z][A-Z0-9]{2}$", example: "PRD" },
    { id: "clientNo", kind: "text", default: "100", pattern: "^[0-9]{3}$", example: "100" },
    { id: "companyCodes", kind: "text", default: "1000", pattern: "^[A-Z0-9]{4}(, ?[A-Z0-9]{4})*$", example: "1000, 2000" },
    { id: "connType", kind: "select", options: ["OData API", "RFC", "IDoc / file"], default: "OData API" },
    { id: "objects", kind: "multi", tr: true, options: ["gl", "vendors", "customers", "openItems", "vatCodes", "bankStatements"], default: ["gl", "vendors", "customers", "openItems", "vatCodes"] },
  ],
  mapping: [
    { theirs: "BUKRS", ours: "company", sample: "1000" },
    { theirs: "HKONT", ours: "account", sample: "435000" },
    { theirs: "LIFNR", ours: "partnerId", sample: "0000100234" },
    { theirs: "STCD1", ours: "vatId", sample: "101234567" },
    { theirs: "BELNR", ours: "docNo", sample: "5100004711" },
    { theirs: "BLDAT", ours: "docDate", sample: "2026-11-12" },
    { theirs: "WRBTR", ours: "amount", sample: "120000.00" },
    { theirs: "MWSKZ", ours: "vatCode", sample: "V2" },
  ],
  auth: [
    { method: "sapRfc", when: { field: "connType", values: ["RFC"] }, names: ["RFC", "SAP Cloud Connector"], values: [["user", "RFC_FIN_READ"], ["location", "CC-AGRO-01"]], steps: 4, token: true },
    { method: "file", when: { field: "connType", values: ["IDoc / file"] }, names: ["SFTP"], values: [["folder", "/sftp/in/sap"]], steps: 2, token: false },
    { method: "sapOauth", names: ["OAuth 2.0", "SAP Cloud Connector"], values: [["arrangement", "ZCA_FIN_READ"], ["commUser", "CU_FIN_READ"], ["location", "CC-AGRO-01"]], steps: 4, token: true },
  ],
};
export default schema;
