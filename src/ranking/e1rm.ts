import type { Confidence } from '../data/types';

export const MAX_RANKED_REPS = 15;

export function epley(w: number, r: number): number {
  return w * (1 + r / 30);
}

export function brzycki(w: number, r: number): number {
  return (w * 36) / (37 - r);
}

/**
 * Geschätztes 1RM:
 *  1 Wdh. = Gewicht · 2–10 Wdh. = Mittel aus Epley und Brzycki · 11–15 Wdh. = Epley (Konfidenz niedrig) · >15 = nicht gerankt
 */
export function estimate1RM(weight: number, reps: number): { e1rm: number; confidence: Confidence } | null {
  if (!(weight > 0) || !(reps >= 1) || !Number.isFinite(weight)) return null;
  const r = Math.floor(reps);
  if (r === 1) return { e1rm: weight, confidence: 'hoch' };
  if (r <= 10) return { e1rm: (epley(weight, r) + brzycki(weight, r)) / 2, confidence: 'hoch' };
  if (r <= MAX_RANKED_REPS) return { e1rm: epley(weight, r), confidence: 'niedrig' };
  return null;
}

/** Umkehrung (für „so viele Wdh. brauchst du“): Gewicht für ein Ziel-1RM bei r Wiederholungen. */
export function weightFor1RM(target: number, reps: number): number {
  const r = Math.floor(reps);
  if (r <= 1) return target;
  if (r <= 10) return target / ((1 + r / 30 + 36 / (37 - r)) / 2);
  return target / (1 + r / 30);
}
