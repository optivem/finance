// Connector configuration (#93, #110): typed data. The system types are found by themselves in systems/*.ts (one file per
// system, like the country packs), so adding a system is adding one file. Everything is made up; nothing connects anywhere.
// Text lives in i18n/{en,de,fr,sr}.json.
import { GROUPS, type SystemSchema } from "./types";

const files = import.meta.glob<{ default: SystemSchema }>("./systems/*.ts", { eager: true });
/** Catalog order inside a group; a new file not listed here comes last in its group. */
const ORDER = ["sap-s4", "sap-b1", "dynamics", "odoo", "pantheon", "bmd", "rzl", "datev", "bank", "sef", "payroll", "excel"];
const rank = (id: string) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);

export const SYSTEMS: SystemSchema[] = Object.values(files).map((m) => m.default)
  .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));

/** The invented accountant who configures the connections. */
export const USER = "Ana Petrović";
/** First import: the earliest and latest day it may start from (the demo clock is 30 Nov 2026). */
export const FROM_MIN = "2020-01-01";
export const FROM_MAX = "2026-11-30";
export const FROM_DEFAULT = "2026-01-01";
