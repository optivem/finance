import { INPUTS, INPUT_IDS, MIN_RANGE, TASKS, UNIT_INPUT, type InputId, type Task } from "./data";

/** A changed assumption, kept as a decision `in.<input>` or `min.<task>.<manual|auto>`; nothing else is saved. */
export type Dec = { v: number };
export type LogRow = { at: Date; id: string; action: "changed"; before: number | null; after: number | null };

export type Field = { key: string; min: number; max: number; int: boolean };
export const inputField = (id: InputId): Field => ({ key: `in.${id}`, ...INPUTS[id] });
export const minField = (task: string, which: "manual" | "auto"): Field => ({ key: `min.${task}.${which}`, ...MIN_RANGE, int: false });

export type Problem =
  | { code: "nan"; value: string; min: number; max: number }
  | { code: "range"; value: string; min: number; max: number }
  | { code: "int"; value: string; min: number; max: number }
  | { code: "order"; value: number; limit: number; which: "manual" | "auto" };

/** Reads what was typed (a comma works as the decimal mark). Returns the number or what was wrong with it. */
export function parseField(f: Field, raw: string): { ok: number } | { problem: Problem } {
  const shown = raw.trim();
  const n = Number(shown.replace(",", "."));
  const base = { value: shown, min: f.min, max: f.max };
  if (shown === "" || !Number.isFinite(n)) return { problem: { code: "nan", ...base } };
  if (n < f.min || n > f.max) return { problem: { code: "range", ...base } };
  if (f.int && !Number.isInteger(n)) return { problem: { code: "int", ...base } };
  return { ok: f.int ? n : Math.round(n * 10) / 10 };
}

export type Values = { inputs: Record<InputId, number>; manual: Record<string, number>; auto: Record<string, number> };

/** The effective assumptions: the saved change where there is one, else the default. */
export function valuesOf(decisions: Record<string, Dec>): Values {
  const pick = (key: string, def: number) => decisions[key]?.v ?? def;
  return {
    inputs: Object.fromEntries(INPUT_IDS.map((i) => [i, pick(`in.${i}`, INPUTS[i].def)])) as Record<InputId, number>,
    manual: Object.fromEntries(TASKS.map((t) => [t.id, pick(`min.${t.id}.manual`, t.manual)])),
    auto: Object.fromEntries(TASKS.map((t) => [t.id, pick(`min.${t.id}.auto`, t.auto)])),
  };
}

export interface Line { task: Task; volume: number; manual: number; auto: number; hoursToday: number; hoursWith: number; hoursSaved: number; value: number }

/** One line per task: hours today, with the system, saved, and what the saved hours are worth at the hourly cost. */
export function lines(v: Values): Line[] {
  return TASKS.map((task) => {
    const volume = v.inputs[UNIT_INPUT[task.unit]];
    const manual = v.manual[task.id], auto = v.auto[task.id];
    const hoursToday = (volume * manual) / 60, hoursWith = (volume * auto) / 60, hoursSaved = hoursToday - hoursWith;
    return { task, volume, manual, auto, hoursToday, hoursWith, hoursSaved, value: hoursSaved * v.inputs.rate };
  });
}

export function totals(ls: Line[]) {
  const sum = (f: (l: Line) => number) => ls.reduce((s, l) => s + f(l), 0);
  const hoursToday = sum((l) => l.hoursToday), hoursSaved = sum((l) => l.hoursSaved), value = sum((l) => l.value);
  return { hoursToday, hoursWith: hoursToday - hoursSaved, hoursSaved, value, valueYear: value * 12, hoursYear: hoursSaved * 12, sharePct: hoursToday > 0 ? Math.round((hoursSaved / hoursToday) * 100) : 0 };
}
