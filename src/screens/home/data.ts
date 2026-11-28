// Home: the workspace date and the VAT deadline (invented story, same as the vanilla home).
export const TODAY = new Date(2026, 10, 28);
export const DEADLINE = new Date(2026, 11, 15);
export const DAYS_LEFT = Math.round((DEADLINE.getTime() - TODAY.getTime()) / 86400000);
