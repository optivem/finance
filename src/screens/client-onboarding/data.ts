// Client onboarding (#86): typed data. All clients, people and companies are invented; no real ID numbers anywhere.
// The six stages and their tasks are the firm's template: change them here, the screen follows. Text lives in i18n/{en,de,fr,sr}.json.
// The new clients come from src/lib/clients.ts (NEW_CLIENTS); stage 5 opens the client setup (#84), stage 4 requests show in the client view (#83).
import type { NewClientId } from "@/lib/clients";

/** The day the demo is shown on; due dates and "days since start" count to it. */
export const TODAY = "2026-11-30";

export type Role = "partner" | "accountant" | "client";
export type StageId = "engage" | "kyc" | "handover" | "docs" | "setup" | "first";
export type TaskStatus = "todo" | "waiting" | "done" | "blocked";
/** link: a screen that does the work of this task. request: a document request the client sees as a to-do. */
export interface Task { id: string; stage: StageId; role: Role; /** Due this many days after the client's start date. */ due: number; link?: "client-setup" | "client-view"; request?: true }

export const STAGES: StageId[] = ["engage", "kyc", "handover", "docs", "setup", "first"];
export const TASKS: Task[] = [
  { id: "e1", stage: "engage", role: "partner", due: 3 },
  { id: "e2", stage: "engage", role: "client", due: 7 },
  { id: "e3", stage: "engage", role: "partner", due: 7 },
  { id: "e4", stage: "engage", role: "partner", due: 7 },
  { id: "k1", stage: "kyc", role: "accountant", due: 10 },
  { id: "k2", stage: "kyc", role: "accountant", due: 10 },
  { id: "k3", stage: "kyc", role: "partner", due: 12 },
  { id: "k4", stage: "kyc", role: "accountant", due: 12 },
  { id: "h1", stage: "handover", role: "accountant", due: 20 },
  { id: "h2", stage: "handover", role: "accountant", due: 20 },
  { id: "h3", stage: "handover", role: "accountant", due: 25 },
  { id: "h4", stage: "handover", role: "accountant", due: 25 },
  { id: "d1", stage: "docs", role: "client", due: 14, request: true, link: "client-view" },
  { id: "d2", stage: "docs", role: "client", due: 14, request: true, link: "client-view" },
  { id: "d3", stage: "docs", role: "client", due: 21, request: true, link: "client-view" },
  { id: "s1", stage: "setup", role: "accountant", due: 28, link: "client-setup" },
  { id: "s2", stage: "setup", role: "accountant", due: 30, link: "client-setup" },
  { id: "s3", stage: "setup", role: "accountant", due: 30, link: "client-setup" },
  { id: "f1", stage: "first", role: "accountant", due: 45 },
  { id: "f2", stage: "first", role: "accountant", due: 40 },
  { id: "f3", stage: "first", role: "partner", due: 50 },
];

/** Invented people of the firm; `client` tasks belong to the client's own contact (src/lib/clients.ts). */
export const PEOPLE: { id: string; name: string; role: Exclude<Role, "client"> }[] = [
  { id: "p1", name: "Ivana Kostić", role: "partner" },
  { id: "a1", name: "Ana Petrović", role: "accountant" },
  { id: "a2", name: "Marko Ilić", role: "accountant" },
  { id: "a3", name: "Jelena Savić", role: "accountant" },
];
/** The person a role's task goes to by default. */
export const DEFAULT_OWNER: Record<Exclude<Role, "client">, string> = { partner: "p1", accountant: "a1" };

export type Service = "bookkeeping" | "vat" | "payroll";
/** AML/KYC: three answers give the risk rating. Simulated, with made-up owners; the sanctions check always returns the same result. */
export interface Kyc { country: "home" | "eu" | "other"; cash: boolean; structure: "simple" | "holding" | "foreign" }
export interface Owner { name: string; share: number }

/** Seeded status of a task (todo when not listed); a blocked task carries a reason (index into blockReasons). */
export interface Seed { status: TaskStatus; reason?: number }
export interface OnbClient {
  id: NewClientId;
  start: string;
  /** Onboarding accountant who leads (person id). */
  lead: string;
  services: Service[];
  /** Monthly fee in RSD, agreed in the engagement letter (invented). */
  fee: number;
  kyc: Kyc;
  owners: Owner[];
  tasks: Record<string, Seed>;
  /** Owners changed from the default, per task. */
  owner?: Record<string, string>;
}
const done = (ids: string): Record<string, Seed> => Object.fromEntries(ids.split(" ").map((id) => [id, { status: "done" as const }]));

/** Three new clients at different stages: one in its first month, one stuck waiting for documents, one just started. */
export const ONB_CLIENTS: OnbClient[] = [
  {
    id: "n1", start: "2026-10-12", lead: "a2", services: ["bookkeeping", "vat", "payroll"], fee: 96000,
    kyc: { country: "home", cash: false, structure: "simple" }, owners: [{ name: "Nikola Radić", share: 70 }, { name: "Mira Radić", share: 30 }],
    tasks: { ...done("e1 e2 e3 e4 k1 k2 k3 k4 h1 h2 h3 h4 d1 d2 d3 s1 s2 s3 f2") },
  },
  {
    id: "n2", start: "2026-11-03", lead: "a1", services: ["bookkeeping", "vat"], fee: 54000,
    kyc: { country: "home", cash: true, structure: "simple" }, owners: [{ name: "Dragana Lukić", share: 100 }],
    tasks: { ...done("e1 e2 e3 e4 k1 k2 k3 k4 h1 h2 d3"), d1: { status: "waiting" }, d2: { status: "waiting" }, h3: { status: "blocked", reason: 1 } },
  },
  {
    id: "n3", start: "2026-11-23", lead: "a3", services: ["bookkeeping", "vat", "payroll"], fee: 120000,
    kyc: { country: "other", cash: false, structure: "foreign" }, owners: [{ name: "Most Holding Ltd (made up)", share: 100 }],
    tasks: { ...done("e1 e2 e3 e4 k1"), k2: { status: "blocked", reason: 2 }, e2: { status: "done" } },
  },
];

/** Days to onboard of clients the firm took on earlier this year (invented), for the average. */
export const PAST_DAYS = [52, 61, 47, 58];
