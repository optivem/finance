// Client view (#83, #88): typed data. All data is invented: the accounting firm in the header is made up (not ours, not a real company),
// and the client companies are three of the six invented clients (src/lib/clients.ts). Text lives in i18n/{en,de,fr,sr}.json under data.*.
// The overdue customers come from the payment reminders (src/screens/payment-reminders/data.ts), read over /api/payment-reminders.
// Ids of requests, questions and bills are unique across the companies, so one saved state holds every company's actions.
import type { ClientId } from "@/lib/clients";
import { DEFAULT_BRAND } from "@/lib/brand";
import { COMPANIES as SIGN_IN_COMPANIES, CLIENT_PEOPLE, type CompanyId } from "@/lib/session";

/** The default company (a visitor who has not signed in, and the payment reminders' client chip, #87). */
export const CLIENT: ClientId = "c1";
/** The companies that have a client view (the ones a client can sign in for, #88). */
export const COMPANIES: readonly CompanyId[] = SIGN_IN_COMPANIES;
/** The made-up accounting firm the client sees in the header: the default brand; the screen shows the brand in force (#113, src/lib/brand.ts). */
export const FIRM = { name: DEFAULT_BRAND.name, initials: DEFAULT_BRAND.monogram, accent: DEFAULT_BRAND.accent, accentDark: DEFAULT_BRAND.accentDark };
/** Invented owner of the default company (the client admin). */
export const CONTACT = CLIENT_PEOPLE.c1.admin;
/** The day the figures are shown for. */
export const AS_OF = "2026-11-30";
/** The VAT period whose return and payment are due next. */
export const VAT_PERIOD = "2026-11";

/** A document the accountant still needs (text under data.req.<id>). Uploads are counted against `needed`. */
export interface DocRequest { id: string; needed: number }
/** A question from the accountant (text under data.q.<id>); `answered` = the seeded answer under data.a.<id> and its time.
 *  `toUser`: asked of the office assistant (client user), who sees only these threads. */
export interface Question { id: string; at: string; answered?: string; toUser?: true }
/** A supplier bill that waits for the client's OK before the firm schedules the payment. Amounts in RSD. */
export interface Bill { id: string; supplier: string; number: string; amount: number; due: string }
/** One company's view: what the accountant still needs, asks and waits for, and its figures on AS_OF in RSD. */
export interface CompanyView { requests: DocRequest[]; questions: Question[]; bills: Bill[]; numbers: { cash: number; bills: number; vat: number } }

export const VIEWS: Record<CompanyId, CompanyView> = {
  c1: {
    requests: [{ id: "r1", needed: 3 }, { id: "r2", needed: 1 }],
    questions: [
      { id: "q1", at: "2026-11-27T09:12:00Z", toUser: true },
      { id: "q2", at: "2026-11-28T14:40:00Z" },
      { id: "q0", at: "2026-11-20T10:05:00Z", answered: "2026-11-20T16:30:00Z" },
    ],
    bills: [
      { id: "b1", supplier: "Semenarna Polje d.o.o.", number: "SP-26-2231", amount: 642000, due: "2026-12-07" },
      { id: "b2", supplier: "Agro Mehanika Bečej d.o.o.", number: "AMB-1189", amount: 186600, due: "2026-12-04" },
    ],
    numbers: { cash: 3418250, bills: 1284900, vat: 412600 },
  },
  c3: {
    requests: [{ id: "r3", needed: 2 }, { id: "r4", needed: 1 }],
    questions: [
      { id: "q3", at: "2026-11-26T08:30:00Z", toUser: true },
      { id: "q4", at: "2026-11-29T11:15:00Z" },
      { id: "q5", at: "2026-11-18T13:00:00Z", answered: "2026-11-19T09:20:00Z" },
    ],
    bills: [
      { id: "b3", supplier: "Primorska Perionica d.o.o.", number: "PP-1147", amount: 98400, due: "2026-12-03" },
    ],
    numbers: { cash: 1162400, bills: 734800, vat: 186200 },
  },
  c5: {
    requests: [{ id: "r5", needed: 4 }, { id: "r6", needed: 1 }],
    questions: [
      { id: "q6", at: "2026-11-25T15:45:00Z", toUser: true },
      { id: "q7", at: "2026-11-28T10:00:00Z" },
      { id: "q8", at: "2026-11-21T09:00:00Z", answered: "2026-11-21T12:10:00Z" },
    ],
    bills: [
      { id: "b4", supplier: "Betonjerka Sava d.o.o.", number: "BS-26-0918", amount: 1356000, due: "2026-12-05" },
      { id: "b5", supplier: "Skele Most d.o.o.", number: "SM-3320", amount: 244800, due: "2026-12-10" },
      { id: "b6", supplier: "Gvožđara Centar d.o.o.", number: "GC-77812", amount: 61200, due: "2026-12-12" },
    ],
    numbers: { cash: 2096300, bills: 4870500, vat: 958400 },
  },
};

/** "My company" page (client admin): made-up company details; the city and the year founded are invented, no real registry numbers. */
export const DETAILS: Record<CompanyId, { city: string; since: number; staff: number; period: "monthly" | "quarterly" }> = {
  c1: { city: "Zrenjanin", since: 2009, staff: 24, period: "monthly" },
  c3: { city: "Palić", since: 2014, staff: 38, period: "monthly" },
  c5: { city: "Novi Sad", since: 2011, staff: 57, period: "monthly" },
};
