// The guided tour (#105): one story, a day at the accounting firm, told across the screens. Change the story here only:
// each stop names the screen (path, with #step-N for a later step), who is signed in for it (null = keep whoever is),
// and the `data-tour` attribute on that screen to highlight. The words are under `tour.stops.<id>` in the common locale.
// A stop whose screen does not exist (yet) is skipped.
import { ADMIN_PERSON, CLIENT_PEOPLE, FIRM_PEOPLE, type Who } from "@/lib/session";

export interface TourStop { id: string; path: string; who: Who | null; target: string }

const accountant: Who = { side: "firm", role: "accountant", name: FIRM_PEOPLE.accountant };
const reviewer: Who = { side: "firm", role: "reviewer", name: FIRM_PEOPLE.reviewer };
const partner: Who = { side: "firm", role: "partner", name: FIRM_PEOPLE.partner };
const clientCfo: Who = { side: "client", role: "cfo", company: "c1", name: CLIENT_PEOPLE.c1.cfo };
const admin: Who = { side: "admin", name: ADMIN_PERSON };

export const TOUR_STOPS: TourStop[] = [
  { id: "start", path: "/start/", who: null, target: "demo-notice" },
  { id: "calendar", path: "/compliance-calendar/", who: accountant, target: "calendar-risk" },
  { id: "intake", path: "/document-intake/", who: accountant, target: "intake-mails" },
  { id: "sef", path: "/sef/#step-3", who: accountant, target: "sef-inbox" },
  { id: "bank", path: "/bank-reconciliation/#step-4", who: accountant, target: "bank-match" },
  { id: "supplier", path: "/supplier-invoices/#step-3", who: accountant, target: "supplier-validation" },
  { id: "reminders", path: "/payment-reminders/", who: accountant, target: "reminders-ageing" },
  { id: "close", path: "/month-end-close/", who: reviewer, target: "close-overview" },
  { id: "statements", path: "/financial-statements/", who: partner, target: "fs-statement" },
  { id: "client", path: "/client-view/", who: clientCfo, target: "client-todo" },
  { id: "admin", path: "/admin/#step-3", who: admin, target: "sef-outage" },
  { id: "timeSaved", path: "/time-saved/", who: partner, target: "time-kpis" },
];

/** The screen folder of a stop's path ("" for home). */
export const slugOf = (path: string) => path.split("#")[0].split("/").filter(Boolean)[0] ?? "";
