// The integrations diagram (#81): what a client already runs, how it connects, and the one shared data layer.
// Labels live in i18n/<lang>.json; product names are plain text here and never translated or transliterated.
import type { ClientId } from "@/lib/clients";

/** One box in a client-system group: a translated label (`key` under systems.*) and/or product names shown as-is. */
export interface SystemBox { key?: string; names?: string; own?: boolean }
export interface SystemGroup { id: string; items: SystemBox[] }

export const GROUPS: readonly SystemGroup[] = [
  { id: "erp", items: [
    { names: "SAP S/4HANA" }, { names: "SAP Business One" }, { names: "Microsoft Dynamics NAV / Business Central" },
    { names: "Odoo" }, { names: "Pantheon" }, { key: "sheets", names: "Excel / CSV" },
  ] },
  { id: "bank", items: [{ key: "statements" }, { key: "cards" }] },
  // #103: the other countries' e-invoicing systems as plain text (product names as-is); each has a connector schema.
  { id: "tax", items: [{ key: "sef", own: true }, { key: "einv", names: "KSeF (PL) · RO e-Factura (RO) · NAV Online Számla (HU) · Fina e-Račun (HR) · e-Rechnung.gv.at (AT) · XRechnung / ZUGFeRD (DE)" },
    { key: "portal", names: "ePorezi · ELSTER · impots.gouv" }, { key: "fiscal" }] },
  { id: "reg", items: [{ key: "register" }, { key: "rates" }] },
  { id: "people", items: [{ key: "payroll" }, { key: "social" }] },
  { id: "sales", items: [{ key: "shop" }, { key: "crm" }] },
  { id: "docs", items: [{ key: "inbox" }, { key: "scans" }, { key: "storage" }] },
];

/** How a connector reaches a system. */
export const CONNECTORS = ["api", "file", "schedule"] as const;

/** The shared data model every screen reads. */
export const ENTITIES = ["customers", "suppliers", "invoices", "bank", "ledger", "vat"] as const;

/** Extension points on the standard layer; country rules are #82. */
export const EXTENSIONS = ["fields", "mapping", "country"] as const;

/** Two invented clients of the firm: same screens, different connectors. */
export const EXAMPLES: readonly { client: ClientId; runs: string; connectors: (typeof CONNECTORS)[number][]; /** Its ERP's connector configuration (#93). */ config: string }[] = [
  { client: "c1", runs: "SAP S/4HANA", connectors: ["api", "schedule"], config: "sap-s4" },
  { client: "c3", runs: "Business Central + Excel", connectors: ["api", "file"], config: "dynamics" },
];
