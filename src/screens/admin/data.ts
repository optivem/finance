// Super administrator (#89): typed data. All clients are invented (src/lib/clients.ts); users and connectors are shared
// lists in src/lib/users.ts and src/lib/connectors.ts. Text lives in i18n/{en,de,fr,sr}.json.
import type { AnyClientId } from "@/lib/clients";

export type ClientStatus = "onboarding" | "active" | "paused";
/** Each client's status with the firm: the new clients are being taken on (#86); one engagement is paused (made up). */
export const CLIENT_STATUS: Record<AnyClientId, ClientStatus> = {
  c1: "active", c2: "active", c3: "active", c4: "paused", c5: "active", c6: "active",
  n1: "onboarding", n2: "onboarding", n3: "onboarding",
};
