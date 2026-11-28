import type { ClientId } from "@/lib/clients";
import type { Decisions } from "@/module-template/useDecisions";
import { BASE_DAY, BLK_TPL, BLOCKERS, LINKED, TASKS, type Blocker, type Task, type TaskStatus } from "./data";

export const blockersOf = (client: ClientId) => BLOCKERS.filter((b) => b.client === client);
export const isOpen = (b: Blocker, dec: Decisions) => dec[b.id]?.action !== "confirmed";
export const openCount = (client: ClientId, dec: Decisions) => blockersOf(client).filter((b) => isOpen(b, dec)).length;
export const pendingCount = (dec: Decisions) => BLOCKERS.filter((b) => !dec[b.id]).length;

/** Forecast close day: the base days plus the slip of every blocker that is still open. */
export const forecast = (client: ClientId, dec: Decisions) =>
  BASE_DAY + blockersOf(client).filter((b) => isOpen(b, dec)).reduce((s, b) => s + BLK_TPL[b.tpl].slip, 0);

const STATIC: Record<string, TaskStatus> = { d: "done", p: "progress", t: "todo" };

export function taskStatus(task: Task, client: ClientId, index: number, dec: Decisions): TaskStatus {
  const mine = blockersOf(client).filter((b) => BLK_TPL[b.tpl].task === task.id);
  const base: TaskStatus = task.link ? LINKED[client][task.link === "br" ? "b1" : task.link === "si" ? "s1" : "v1"] : STATIC[task.st![index]];
  if (mine.some((b) => isOpen(b, dec))) return "blocked";
  if (mine.length && base === "todo") return "progress"; // an unblocked task starts
  return base;
}

export const tasksDone = (client: ClientId, index: number, dec: Decisions) => TASKS.filter((x) => taskStatus(x, client, index, dec) === "done").length;
