import data from '../data/standards.generated.json';
import type { ComparisonMode } from '../data/types';

export interface LnRow {
  bw: number;
  ln: number[];
}

interface StandardEntry {
  name: string;
  url: string;
  sample: string;
  derived: boolean;
  groups: { men_all: LnRow[]; men_age17: LnRow[] };
  rows: number[][];
}

const STANDARDS = (data as unknown as { standards: Record<string, StandardEntry> }).standards;
export const STANDARDS_VERSION: string = (data as { version: string }).version;
export const AGE_FACTOR: number = (data as { ageFactors: { upperBody: number } }).ageFactors.upperBody;
export const AGE_FACTOR_LOWER: number = (data as { ageFactors: { lowerBody: number } }).ageFactors.lowerBody;

export function hasStandard(key: string | undefined): key is string {
  return !!key && key in STANDARDS;
}

export function standardInfo(key: string): StandardEntry | undefined {
  return STANDARDS[key];
}

export function groupKey(mode: ComparisonMode, age: number | null): 'men_all' | 'men_age17' {
  // Altersfaktor nur für Jugendliche (< 20). Erwachsene vergleichen sich in beiden Modi mit „Alle Männer“.
  if (mode === 'age' && (age == null || age < 20)) return 'men_age17';
  return 'men_all';
}

/** Anker (ln kg) für Übung, Gruppe und Körpergewicht – lineare Interpolation zwischen den Körpergewichts-Zeilen. */
export function anchorsFor(key: string, group: 'men_all' | 'men_age17', bw: number): { ln: number[]; outOfRange: boolean } | null {
  const entry = STANDARDS[key];
  if (!entry) return null;
  const rows = entry.groups[group];
  const first = rows[0];
  const last = rows[rows.length - 1];
  if (bw <= first.bw) return { ln: first.ln.slice(), outOfRange: bw < first.bw };
  if (bw >= last.bw) return { ln: last.ln.slice(), outOfRange: bw > last.bw };
  let i = 0;
  while (rows[i + 1].bw < bw) i++;
  const a = rows[i];
  const b = rows[i + 1];
  const t = (bw - a.bw) / (b.bw - a.bw);
  return { ln: a.ln.map((v, k) => v + t * (b.ln[k] - v)), outOfRange: false };
}
