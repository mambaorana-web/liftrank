/**
 * Elo aus Perzentil (siehe CLAUDE.md 5.1):
 *   p = 1 / (1 + 10^((1000 − R) / 400))   ⇔   R = 1000 + 400 · log10(p / (1 − p))
 * R bedeutet: Gegen einen zufälligen Lifter der Vergleichsgruppe (Median = 1000) „gewinnt“ man mit Wahrscheinlichkeit p.
 */
export const ELO_MIN = 0;
export const ELO_MAX = 2000;
const P_MIN = 0.001;
const P_MAX = 0.9999;

export function percentileToEloRaw(p: number): number {
  const pc = Math.min(Math.max(p, P_MIN), P_MAX);
  return 1000 + 400 * Math.log10(pc / (1 - pc));
}

export function percentileToElo(p: number): number {
  return Math.round(Math.min(Math.max(percentileToEloRaw(p), ELO_MIN), ELO_MAX));
}

export function eloToPercentile(r: number): number {
  return 1 / (1 + Math.pow(10, (1000 - r) / 400));
}
