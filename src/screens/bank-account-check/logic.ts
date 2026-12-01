// Supplier bank-account check: the rules, kept pure. Account formats (Serbian domestic 3-13-2 and IBAN, both with the mod-97 check),
// the register comparison, the risk flag and the call-back validation. Messages carry the value seen and what was expected (#108).
import type { BankAccountData } from "@/lib/contracts";
import { CONNECTIONS } from "@/lib/connectors";
import type { ClientId } from "@/lib/clients";
import type { BlockReason, Change, Company, Payment } from "./data";

export let D: BankAccountData;
export const bindData = (d: BankAccountData) => { D = d; };

// ---- Account numbers ----
const mod97 = (digits: string) => { let r = 0; for (const c of digits) r = (r * 10 + +c) % 97; return r; };
const letters = (s: string) => [...s].map((ch) => (/[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch)).join("");
/** IBAN length per country (the countries of our suppliers). */
export const IBAN_LEN: Record<string, number> = { RS: 22, DE: 22, AT: 20, HR: 21, FR: 27, BA: 20, SI: 19 };
const ibanCheck = (cc: string, bban: string) => String(98 - mod97(letters(bban + cc + "00"))).padStart(2, "0");

export type AccountProblem =
  | { code: "empty" }
  | { code: "chars"; bad: string }
  | { code: "length"; n: number; exp: number }
  | { code: "control"; seen: string; exp: string }
  | { code: "country"; cc: string };
export type AccountOk = { ok: true; kind: "domestic" | "iban"; iban: string };
export type AccountResult = AccountOk | ({ ok: false } & AccountProblem);

/** Reads a bank account as typed: Serbian domestic (`265-1040310000123-77`, middle part may be shorter) or IBAN (spaces allowed). */
export function parseAccount(raw: string): AccountResult {
  const v = raw.trim();
  if (!v) return { ok: false, code: "empty" };
  const bad = [...new Set(v.replace(/[A-Za-z0-9 -]/g, ""))].join("");
  if (bad) return { ok: false, code: "chars", bad };
  if (/^[0-9][0-9 -]*$/.test(v)) {
    const parts = v.split("-").map((p) => p.replace(/ /g, ""));
    let bank: string, acc: string, ctl: string;
    if (parts.length === 3) {
      [bank, acc, ctl] = parts;
      const n = bank.length + acc.length + ctl.length;
      if (bank.length !== 3 || acc.length < 1 || acc.length > 13 || ctl.length !== 2) return { ok: false, code: "length", n, exp: 18 };
      acc = acc.padStart(13, "0");
    } else {
      const d = parts.join("");
      if (d.length !== 18) return { ok: false, code: "length", n: d.length, exp: 18 };
      bank = d.slice(0, 3); acc = d.slice(3, 16); ctl = d.slice(16);
    }
    const exp = String(98 - mod97(bank + acc + "00")).padStart(2, "0");
    if (ctl !== exp) return { ok: false, code: "control", seen: ctl, exp };
    return { ok: true, kind: "domestic", iban: `RS${ibanCheck("RS", bank + acc + ctl)}${bank}${acc}${ctl}` };
  }
  const s = v.replace(/[ -]/g, "").toUpperCase();
  const cc = s.slice(0, 2);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(s)) return { ok: false, code: "chars", bad: s.replace(/^[A-Z]{2}\d{2}/, "").replace(/[A-Z0-9]/g, "") || s.slice(0, 4) };
  const len = IBAN_LEN[cc];
  if (!len) return { ok: false, code: "country", cc };
  if (s.length !== len) return { ok: false, code: "length", n: s.length, exp: len };
  if (mod97(letters(s.slice(4) + s.slice(0, 4))) !== 1) return { ok: false, code: "control", seen: s.slice(2, 4), exp: ibanCheck(cc, s.slice(4)) };
  return { ok: true, kind: "iban", iban: s };
}

/** An IBAN the way Serbian accountants write a domestic account (RS IBAN → 265-1040310000123-77), otherwise the IBAN in groups of four. */
export function showAccount(iban: string): string {
  if (iban.startsWith("RS") && iban.length === 22) return `${iban.slice(4, 7)}-${iban.slice(7, 20)}-${iban.slice(20)}`;
  return iban.replace(/(.{4})/g, "$1 ").trim();
}
/** The account of an ERP field for display: as parsed when valid, otherwise as typed. */
export const showRaw = (raw: string) => { const r = parseAccount(raw); return r.ok ? showAccount(r.iban) : raw; };

// ---- The ERP of the client (read from the connectors list) ----
const SOURCE: Record<string, string> = { "SAP S/4HANA": "sap", "SAP Business One": "b1", "Business Central": "nav", "Dynamics NAV": "nav", "Odoo": "odoo", "Pantheon": "pantheon", "Excel / CSV": "file" };
export function erpOf(client: ClientId): { system: string; key: string } {
  const c = CONNECTIONS.find((x) => x.client === client && x.system !== "bank" && x.system !== "sef");
  const system = c?.system ?? "Excel / CSV";
  return { system, key: SOURCE[system] ?? "file" };
}

// ---- Register comparison and risk ----
export type Result = "match" | "mismatch" | "other";
export type Risk = "low" | "medium" | "high";
export interface Check {
  result: Result; format: AccountResult; iban: string | null; reg: Company; owner?: Company;
  risk: Risk; riskWhy: "other" | "format" | "unregistered" | "channel" | "amount" | "emailChange" | "clean";
}
export const toRsd = (p: Payment) => (p.currency === "EUR" ? p.amount * D.EUR_RSD : p.amount);
export const totalRsd = (c: Change) => c.payments.reduce((s, p) => s + toRsd(p), 0);
const regOf = (c: Change) => D.REGISTER.find((r) => r.id === c.regId)!;

export function checkChange(c: Change): Check {
  const reg = regOf(c);
  const format = parseAccount(c.neu);
  const iban = format.ok ? format.iban : null;
  const owner = iban ? D.REGISTER.find((r) => r.id !== reg.id && r.accounts.includes(iban)) : undefined;
  const result: Result = iban && reg.accounts.includes(iban) ? "match" : owner ? "other" : "mismatch";
  let risk: Risk, riskWhy: Check["riskWhy"];
  if (result === "other") { risk = "high"; riskWhy = "other"; }
  else if (result === "mismatch") {
    if (c.channel !== "portal") { risk = "high"; riskWhy = "channel"; }
    else if (totalRsd(c) >= D.HIGH_AMOUNT) { risk = "high"; riskWhy = "amount"; }
    else { risk = "medium"; riskWhy = format.ok ? "unregistered" : "format"; }
  } else if (c.channel === "email") { risk = "medium"; riskWhy = "emailChange"; }
  else { risk = "low"; riskWhy = "clean"; }
  return { result, format, iban, reg, owner, risk, riskWhy };
}

// ---- State: the decision per change, and the log ----
export type Status = "held" | "released" | "blocked";
export interface Dec { status: "released" | "blocked"; by: string; spokenTo?: string; number?: string; readBack?: string; reason?: BlockReason; at: Date }
export interface LogRow { at: Date; id: string; action: "released" | "blocked" | "undone"; by: string; text?: string }
export interface Row { c: Change; check: Check; status: Status; dec?: Dec; total: number; erp: { system: string; key: string } }

export const rows = (decisions: Record<string, Dec>): Row[] =>
  D.CHANGES.map((c) => ({ c, check: checkChange(c), status: decisions[c.id]?.status ?? "held", dec: decisions[c.id], total: totalRsd(c), erp: erpOf(c.client) }));

export function kpis(list: Row[]) {
  const held = list.filter((r) => r.status === "held");
  return {
    detected: list.length, held: held.length, heldPayments: held.reduce((n, r) => n + r.c.payments.length, 0), heldRsd: Math.round(held.reduce((s, r) => s + r.total, 0)),
    high: held.filter((r) => r.check.risk === "high").length, released: list.filter((r) => r.status === "released").length, blocked: list.filter((r) => r.status === "blocked").length,
  };
}

// ---- Call-back checks ----
const NAME_MIN = 3, NAME_MAX = 60;
export const phoneDigits = (raw: string, cc: string) => {
  const v = raw.trim();
  const d = v.replace(/\D/g, "");
  return v.startsWith("+") ? d : v.startsWith("00") ? d.slice(2) : v.startsWith("0") ? cc + d.slice(1) : d;
};
const ccOf = (reg: Company) => phoneDigits(reg.phone, "").slice(0, reg.country === "RS" ? 3 : 2);

export interface Problem { field: "spokenTo" | "number" | "readBack"; code: string; seen: string; exp?: string; n?: number; bad?: string }
export interface Callback { spokenTo: string; number: string; readBack: string }

/** Everything wrong with the call-back entries when someone wants to release the payments. Empty = may release. */
export function callbackProblems(r: Row, f: Callback): Problem[] {
  const out: Problem[] = [];
  const name = f.spokenTo.trim();
  if (!name) out.push({ field: "spokenTo", code: "empty", seen: "" });
  else if (name.length < NAME_MIN) out.push({ field: "spokenTo", code: "short", seen: name, n: name.length, exp: String(NAME_MIN) });
  else if (name.length > NAME_MAX) out.push({ field: "spokenTo", code: "long", seen: name, n: name.length, exp: String(NAME_MAX) });
  else { const bad = [...new Set(name.replace(/[\p{L}\s.'-]/gu, ""))].join(""); if (bad) out.push({ field: "spokenTo", code: "chars", seen: name, bad }); }

  const reg = r.check.reg, cc = ccOf(reg);
  const num = f.number.trim(), nd = phoneDigits(num, cc);
  if (!num) out.push({ field: "number", code: "empty", seen: "", exp: reg.phone });
  else if (nd.length < 8 || nd.length > 15 || /[^\d+\s()/.-]/.test(num)) out.push({ field: "number", code: "format", seen: num, n: nd.length, exp: reg.phone });
  else if (nd === phoneDigits(r.c.letterPhone, cc) && nd !== phoneDigits(reg.phone, cc)) out.push({ field: "number", code: "fromLetter", seen: num, exp: reg.phone });
  else if (nd !== phoneDigits(reg.phone, cc)) out.push({ field: "number", code: "notRegister", seen: num, exp: reg.phone });

  const rb = f.readBack.trim();
  const a = parseAccount(rb);
  if (!a.ok) {
    out.push(a.code === "empty" ? { field: "readBack", code: "empty", seen: "", exp: showRaw(r.c.neu) }
      : { field: "readBack", code: a.code, seen: rb, n: "n" in a ? a.n : undefined, bad: "bad" in a ? a.bad : undefined, exp: a.code === "control" ? a.exp : a.code === "length" ? String(a.exp) : undefined });
  } else if (a.iban !== r.check.iban) out.push({ field: "readBack", code: "differs", seen: showAccount(a.iban), exp: showRaw(r.c.neu) });
  return out;
}

export const fmtAmount = (p: Payment, locale: string) => new Intl.NumberFormat(locale, { style: "currency", currency: p.currency, maximumFractionDigits: p.currency === "RSD" ? 0 : 2 }).format(p.amount);
