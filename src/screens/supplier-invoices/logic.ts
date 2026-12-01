import type { Checked } from "./data";

/** Serbian tax ID (PIB): 9 digits, ISO 7064 MOD 11,10 check digit. */
export function pibValid(pib: string): boolean {
  return /^\d{9}$/.test(pib) && pibCheckDigit(pib) === +pib[8];
}
/** The check digit the first eight digits of a PIB call for (ISO 7064 MOD 11,10). */
export function pibCheckDigit(pib: string): number {
  let p = 10;
  for (let i = 0; i < 8; i++) { let s = (p + +pib[i]) % 10; if (s === 0) s = 10; p = (2 * s) % 11; }
  return (11 - p) % 10;
}

const vatOk = (r: Checked) => [0.2, 0.1].some((rate) => Math.abs(r.net * rate - r.vat) < 0.5);

export type Mark = "ok" | "fail" | "warn" | "na";

/** The five rule checks of one invoice. */
export function checks(r: Checked): Record<"pib" | "vat" | "dup" | "sef" | "po", Mark> {
  return {
    pib: r.pib === null ? "na" : pibValid(r.pib) ? "ok" : "fail",
    vat: r.cur ? "warn" : vatOk(r) ? "ok" : "fail",
    dup: r.dup ? "fail" : "ok",
    sef: r.sef === null ? "na" : r.sef ? "ok" : "fail",
    po: r.po,
  };
}

/** EUR items are compared with the approval limit in RSD. */
export const EUR_RSD = 117.2;
