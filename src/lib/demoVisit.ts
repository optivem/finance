// First visit or a return (#138): one shared localStorage flag. During the first visit the demo explainers (how to use the
// demo, from need to requirement, the AI note, how the AI is set up, the demo notice) start open; from the next visit on
// they start as one line and open on click.
export const VISITED_KEY = "demo-visited";

const visited = (() => { try { return localStorage.getItem(VISITED_KEY) === "1"; } catch { return false; } })();
try { localStorage.setItem(VISITED_KEY, "1"); } catch { /* storage blocked: every visit is a first visit */ }

/** True during the first visit of this browser. */
export const FIRST_VISIT = !visited;
