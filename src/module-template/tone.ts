// Colour shows state, never decoration (#136): neutral = nothing yet, good = done / OK, warn = needs a look, bad = a problem.
// Screens never pick a tone by hand for a state; they describe the state and these helpers pick the tone.

export type Tone = "neutral" | "good" | "warn" | "bad";

/** The state of a piece of work: how much is done out of how much, and how many items need a look or are a problem. */
export interface WorkState {
  done: number;
  total: number;
  /** Items that need a look (open flags, waiting on someone). */
  attention?: number;
  /** Items that are a problem (failed checks, overdue, rejected). */
  problems?: number;
}

/**
 * Tone of a piece of work. Problems win, then attention; all done = good; anything else (incl. "0 / 15 done",
 * "3 / 15 done" and an empty list) = neutral, because nothing is wrong yet and it is not finished either.
 */
export function stateTone({ done, total, attention = 0, problems = 0 }: WorkState): Tone {
  if (problems > 0) return "bad";
  if (attention > 0) return "warn";
  if (total > 0 && done >= total) return "good";
  return "neutral";
}

/**
 * Tone on a risk scale (higher = riskier): at or above `threshold` (the flag threshold) = bad, at or above `warnFrom` = warn, else neutral.
 * A low risk is neutral, not green: being low risk is not something done.
 */
export function riskTone(value: number, threshold: number, warnFrom?: number): Tone {
  if (value >= threshold) return "bad";
  if (warnFrom !== undefined && value >= warnFrom) return "warn";
  return "neutral";
}

/** Tone of a single check: passed = good (shown muted), failed = bad, not run yet = neutral, needs a person = warn. */
export function checkTone(result: "pass" | "fail" | "review" | "pending"): Tone {
  return result === "pass" ? "good" : result === "fail" ? "bad" : result === "review" ? "warn" : "neutral";
}
