// Animated intro on the start screen (#140): an accountant's month-end in five scenes. Every figure is a made-up demo figure.
import { INPUTS, type InputId } from "@/screens/time-saved/data";
import { lines, totals, valuesOf, type Dec } from "@/screens/time-saved/logic";
import { FIRM_PEOPLE } from "@/lib/session";

/** localStorage flag: the intro plays by itself only on the first visit. */
export const INTRO_KEY = "demo-intro-seen";
export const introSeen = (): boolean => { try { return localStorage.getItem(INTRO_KEY) === "1"; } catch { return true; } };
export const markIntroSeen = () => { try { localStorage.setItem(INTRO_KEY, "1"); } catch { /* storage blocked: it plays again next visit */ } };

export const SCENES = ["s1", "s2", "s3", "s4", "s5"] as const;
export type Scene = (typeof SCENES)[number];
export const SCENE_MS = 8000;

/** The firm in the story: 12 clients, so the Time saved calculator's default firm (6 clients) with every volume scaled to 12. */
export const FIRM_CLIENTS = 12;
const scale = FIRM_CLIENTS / INPUTS.clients.def;
const scaled: Record<string, Dec> = Object.fromEntries(
  (["clients", "staff", "invoices", "lines", "employees"] as InputId[]).map((i) => [`in.${i}`, { v: Math.round(INPUTS[i].def * scale) }]),
);
const values = valuesOf(scaled);
const sums = totals(lines(values));
export const VOLUME = { invoices: values.inputs.invoices, lines: values.inputs.lines };
export const HOURS = { today: Math.round(sums.hoursToday), with: Math.round(sums.hoursWith), saved: Math.round(sums.hoursSaved) };

/** Scene 2: what ran overnight, one line per client, with the confidence of each result (the last one becomes an exception). */
export const OVERNIGHT: { client: string; what: "sorted" | "invoice" | "bank" | "vat"; conf: number }[] = [
  { client: "Agro Ravnica d.o.o.", what: "invoice", conf: 98 },
  { client: "Medika Nova d.o.o.", what: "bank", conf: 96 },
  { client: "Solar Istok d.o.o.", what: "sorted", conf: 99 },
  { client: "Hotel Obala d.o.o.", what: "vat", conf: 62 },
];
export const EXCEPTION_CLIENT = "Hotel Obala d.o.o.";
export const ACCOUNTANT = FIRM_PEOPLE.accountant;
export const REVIEWER = FIRM_PEOPLE.reviewer;
export const LOG_TIME = "09:14";
