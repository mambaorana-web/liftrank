export interface Tier {
  id: string;
  name: string;
  min: number;
  max: number;
  color: string;
  glow: string;
}

/** Eigene Stufen (nicht von Liftoff übernommen), siehe CLAUDE.md 5.5 */
export const TIERS: Tier[] = [
  { id: 'eisen', name: 'Eisen', min: 0, max: 399, color: '#7b8494', glow: '#9aa3b2' },
  { id: 'bronze', name: 'Bronze', min: 400, max: 649, color: '#c47a45', glow: '#e09a66' },
  { id: 'silber', name: 'Silber', min: 650, max: 899, color: '#b9c3cf', glow: '#e3e9f0' },
  { id: 'gold', name: 'Gold', min: 900, max: 1149, color: '#f2c14e', glow: '#ffe08a' },
  { id: 'platin', name: 'Platin', min: 1150, max: 1399, color: '#3fd5c8', glow: '#8ff5ea' },
  { id: 'diamant', name: 'Diamant', min: 1400, max: 1649, color: '#4f8dff', glow: '#9cc0ff' },
  { id: 'meister', name: 'Meister', min: 1650, max: 1849, color: '#a46bff', glow: '#cfb0ff' },
  { id: 'legende', name: 'Legende', min: 1850, max: 2000, color: '#ff5fa2', glow: '#ffd36b' },
];

/** Aufsteigend (Wunsch des Nutzers, 2.5.1): I ist die erste Unterstufe, III die letzte vor der nächsten Stufe */
const ROMAN = ['I', 'II', 'III'] as const;

export interface TierInfo {
  tier: Tier;
  index: number;
  /** 0 = I (niedrigste), 2 = III (höchste) */
  division: 0 | 1 | 2;
  label: string;
  /** Fortschritt innerhalb der aktuellen Unterstufe 0–1 */
  progress: number;
  /** Elo-Wert der nächsten Unterstufe (null bei Legende III) */
  nextAt: number | null;
  nextLabel: string | null;
}

function divisionBounds(t: Tier): number[] {
  const span = t.max + 1 - t.min;
  return [t.min, t.min + Math.round(span / 3), t.min + Math.round((2 * span) / 3), t.max + 1];
}

export function tierFor(elo: number): TierInfo {
  const e = Math.min(Math.max(Math.round(elo), 0), 2000);
  const index = TIERS.findIndex((t) => e >= t.min && e <= t.max);
  const tier = TIERS[index];
  const b = divisionBounds(tier);
  const division = (e >= b[2] ? 2 : e >= b[1] ? 1 : 0) as 0 | 1 | 2;
  const lo = b[division];
  const hi = b[division + 1];
  const progress = Math.min(1, (e - lo) / (hi - lo));
  let nextAt: number | null = null;
  let nextLabel: string | null = null;
  if (division < 2) {
    nextAt = b[division + 1];
    nextLabel = `${tier.name} ${ROMAN[division + 1]}`;
  } else if (index < TIERS.length - 1) {
    nextAt = TIERS[index + 1].min;
    nextLabel = `${TIERS[index + 1].name} I`;
  }
  return { tier, index, division, label: `${tier.name} ${ROMAN[division]}`, progress, nextAt, nextLabel };
}
