// Client onboarding: the rules, kept pure. Also read by the client view (#83) for the stage 4 document requests.
import type { NewClientId } from "@/lib/clients";
import type { OnbData, OnbDto } from "@/lib/contracts";
import type { DecisionsState } from "@/module-template/useDecisions";
import type { Kyc, OnbClient, StageId, Task, TaskStatus } from "./data";

/** The screen's reference data, bound before rendering. */
export let D: OnbData;
export const bindData = (d: OnbData) => { D = d; };

// ---- Saved state: one record per changed task, per changed KYC answer set, and per onboarded client ----
export interface TaskDec { kind: "task"; status: TaskStatus; reason?: number; owner?: string }
export interface KycDec { kind: "kyc"; kyc: Kyc }
export interface DoneDec { kind: "onboarded"; at: Date }
export type Dec = TaskDec | KycDec | DoneDec;
export type Decs = Record<string, Dec>;
export type LogAction = TaskStatus | "reassigned" | "risk" | "onboarded" | "reopened";
/** `from`/`to`: statuses, person ids or risk ratings, worded by the screen. */
export interface LogRow { at: Date; client: NewClientId; task?: string; action: LogAction; from?: string; to?: string; reason?: number }
export type Extra = object;
export type OnbState = DecisionsState<Dec, LogRow, Extra>;

export const taskKey = (c: NewClientId, task: string) => `${c}:${task}`;
export const kycKey = (c: NewClientId) => `${c}:kyc`;
export const doneKey = (c: NewClientId) => `${c}:onboarded`;

export const clientOf = (id: NewClientId, data: OnbData = D) => data.ONB_CLIENTS.find((c) => c.id === id)!;
const dayMs = 86400000;
const day = (iso: string) => Date.parse(iso.slice(0, 10) + "T00:00:00Z");
export const addDays = (iso: string, n: number) => new Date(day(iso) + n * dayMs).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((day(b) - day(a)) / dayMs);

export function taskState(c: OnbClient, t: Task, decs: Decs): TaskDec {
  const d = decs[taskKey(c.id, t.id)];
  const seed = c.tasks[t.id];
  return d?.kind === "task" ? d : { kind: "task", status: seed?.status ?? "todo", reason: seed?.reason };
}
export const statusOf = (c: OnbClient, t: Task, decs: Decs) => taskState(c, t, decs).status;
/** Person id, or "client" for the client's own contact. */
export function ownerOf(c: OnbClient, t: Task, decs: Decs, data: OnbData = D): string {
  const d = decs[taskKey(c.id, t.id)];
  if (d?.kind === "task" && d.owner) return d.owner;
  if (c.owner?.[t.id]) return c.owner[t.id];
  if (t.role === "client") return "client";
  return t.role === "accountant" ? c.lead : data.DEFAULT_OWNER.partner;
}
export const dueOf = (c: OnbClient, t: Task) => addDays(c.start, t.due);
export const isOverdue = (c: OnbClient, t: Task, decs: Decs, data: OnbData = D) => statusOf(c, t, decs) !== "done" && dueOf(c, t) < data.TODAY;

export const tasksOf = (stage: StageId, data: OnbData = D) => data.TASKS.filter((t) => t.stage === stage);
export const doneCount = (c: OnbClient, decs: Decs, tasks: Task[] = D.TASKS) => tasks.filter((t) => statusOf(c, t, decs) === "done").length;
export const allDone = (c: OnbClient, decs: Decs) => doneCount(c, decs) === D.TASKS.length;
/** The first stage with a task still open; null once every task is done. */
export const currentStage = (c: OnbClient, decs: Decs): StageId | null => D.STAGES.find((s) => tasksOf(s).some((t) => statusOf(c, t, decs) !== "done")) ?? null;
export const onboardedAt = (c: OnbClient, decs: Decs): string | null => {
  const d = decs[doneKey(c.id)];
  return d?.kind === "onboarded" && allDone(c, decs) ? new Date(d.at).toISOString().slice(0, 10) : null;
};
export const daysSince = (c: OnbClient, decs: Decs) => daysBetween(c.start, onboardedAt(c, decs) ?? D.TODAY);
const count = (pred: (t: Task) => boolean) => D.TASKS.filter(pred).length;
export const blockedN = (c: OnbClient, decs: Decs) => count((t) => statusOf(c, t, decs) === "blocked");
export const lateN = (c: OnbClient, decs: Decs) => count((t) => isOverdue(c, t, decs));
export const waitingN = (c: OnbClient, decs: Decs) => count((t) => statusOf(c, t, decs) === "waiting");

// ---- AML/KYC risk rating from three answers (simulated) ----
export const kycOf = (c: OnbClient, decs: Decs): Kyc => { const d = decs[kycKey(c.id)]; return d?.kind === "kyc" ? d.kyc : c.kyc; };
export type Risk = "low" | "medium" | "high";
export function riskOf(k: Kyc): Risk {
  const score = { home: 0, eu: 1, other: 2 }[k.country] + (k.cash ? 2 : 0) + { simple: 0, holding: 1, foreign: 2 }[k.structure];
  return score >= 3 ? "high" : score === 2 ? "medium" : "low";
}

// ---- KPIs over all clients ----
export function kpis(decs: Decs) {
  const active = D.ONB_CLIENTS.filter((c) => !onboardedAt(c, decs));
  const finished = D.ONB_CLIENTS.filter((c) => onboardedAt(c, decs)).map((c) => daysSince(c, decs));
  const days = [...D.PAST_DAYS, ...finished];
  return {
    active: active.length,
    avgDays: Math.round(days.reduce((s, d) => s + d, 0) / days.length),
    waiting: active.reduce((s, c) => s + waitingN(c, decs), 0),
    overdue: active.reduce((s, c) => s + lateN(c, decs), 0),
  };
}

// ---- For the client view: the stage 4 document requests of a new client, as the client's to-dos ----
export interface ClientRequest { task: string; status: TaskStatus; due: string; late: boolean }
export function clientRequests(dto: OnbDto, id: NewClientId): ClientRequest[] {
  const data = dto.data;
  const decs = (dto.state?.decisions ?? {}) as unknown as Decs;
  const c = clientOf(id, data);
  return data.TASKS.filter((t) => t.request).map((t) => {
    const status = statusOf(c, t, decs);
    return { task: t.id, status, due: dueOf(c, t), late: status !== "done" && dueOf(c, t) < data.TODAY };
  });
}
/** New clients still being onboarded (the client view lists their requests). */
export const inOnboarding = (dto: OnbDto) => {
  const prev = D; bindData(dto.data);
  const decs = (dto.state?.decisions ?? {}) as unknown as Decs;
  const ids = dto.data.ONB_CLIENTS.filter((c) => !onboardedAt(c, decs)).map((c) => c.id);
  if (prev) bindData(prev);
  return ids;
};
