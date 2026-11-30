// The six invented clients of the accounting firm, defined once. Screens refer to a client by id.
// Sector labels live in src/locales/common/{en,de,fr,sr}.json under clients.<id>.sector.
export const CLIENT_IDS = ["c1", "c2", "c3", "c4", "c5", "c6"] as const;
export type ClientId = (typeof CLIENT_IDS)[number];
export type WorkStatus = "prog" | "review" | "wait" | "done";

export interface Client {
  id: ClientId;
  name: string;
  /** Hours and status shown in the client strip this month. */
  work: { status: WorkStatus; budget: number; actual: number; who: string };
}

export const CLIENTS: readonly Client[] = [
  { id: "c1", name: "Agro Ravnica d.o.o.", work: { status: "prog", budget: 40, actual: 32, who: "Ana Petrović" } },
  { id: "c2", name: "Medika Nova d.o.o.", work: { status: "review", budget: 36, actual: 34, who: "Marko Ilić" } },
  { id: "c3", name: "Hotel Obala d.o.o.", work: { status: "wait", budget: 24, actual: 27, who: "Jelena Savić" } },
  { id: "c4", name: "Solar Istok d.o.o.", work: { status: "done", budget: 30, actual: 22, who: "Ana Petrović" } },
  { id: "c5", name: "Gradnja Plus d.o.o.", work: { status: "prog", budget: 48, actual: 31, who: "Marko Ilić" } },
  { id: "c6", name: "Farma Lab d.o.o.", work: { status: "review", budget: 20, actual: 20, who: "Jelena Savić" } },
];

export const clientById = (id: ClientId): Client => CLIENTS.find((c) => c.id === id)!;

// ---- New clients being taken on (#84 client setup, #86 client onboarding) ----
// Kept apart from CLIENTS on purpose: they are not yet in the monthly work, so the other screens do not list them.
export const NEW_CLIENT_IDS = ["n1", "n2", "n3"] as const;
export type NewClientId = (typeof NEW_CLIENT_IDS)[number];
/** Any client the firm has or is taking on. */
export type AnyClientId = ClientId | NewClientId;

export interface NewClient { id: NewClientId; name: string; /** Invented owner or manager the firm deals with. */ contact: string }
export const NEW_CLIENTS: readonly NewClient[] = [
  { id: "n1", name: "Vinarija Brdo d.o.o.", contact: "Nikola Radić" },
  { id: "n2", name: "Pekara Klas d.o.o.", contact: "Dragana Lukić" },
  { id: "n3", name: "Digital Most d.o.o.", contact: "Stefan Marić" },
];

export const isNewClient = (id: string): id is NewClientId => (NEW_CLIENT_IDS as readonly string[]).includes(id);
export const isAnyClient = (id: unknown): id is AnyClientId => typeof id === "string" && ((CLIENT_IDS as readonly string[]).includes(id) || isNewClient(id));
/** Name of any client, existing or new. */
export const clientName = (id: AnyClientId): string => (isNewClient(id) ? NEW_CLIENTS.find((c) => c.id === id)!.name : clientById(id).name);
