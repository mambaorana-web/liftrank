import type { Equipment, Exercise } from '../data/types';

/**
 * Effektive Last für das Ranking aus dem eingegebenen Gewicht (siehe CLAUDE.md 5.2 Punkt 3).
 * Gibt null zurück, wenn sich keine sinnvolle Last ergibt.
 */
export function effectiveLoad(ex: Pick<Exercise, 'loadType' | 'calibrationFactor'>, eq: Pick<Equipment, 'barWeightKg'> | undefined, weight: number, bodyweight: number): number | null {
  if (!Number.isFinite(weight)) return null;
  let load: number;
  switch (ex.loadType) {
    case 'smithPlates':
      load = weight + (eq?.barWeightKg ?? 0);
      break;
    case 'bodyweightPlus':
      load = bodyweight + weight;
      break;
    case 'assisted':
      load = bodyweight - weight;
      break;
    default:
      load = weight;
  }
  load *= ex.calibrationFactor || 1;
  return load > 0 ? load : null;
}

/** Umkehrung: Welches einzugebende Gewicht entspricht einer effektiven Last? */
export function enteredWeightFor(ex: Pick<Exercise, 'loadType' | 'calibrationFactor'>, eq: Pick<Equipment, 'barWeightKg'> | undefined, load: number, bodyweight: number): number {
  const l = load / (ex.calibrationFactor || 1);
  switch (ex.loadType) {
    case 'smithPlates':
      return l - (eq?.barWeightKg ?? 0);
    case 'bodyweightPlus':
      return l - bodyweight;
    case 'assisted':
      return bodyweight - l;
    default:
      return l;
  }
}

/** Optional angezeigte „gefühlte“ Last am Kabelturm (Blockzahl ÷ Übersetzung). */
export function cableFeltLoad(weight: number, ratio: number | null | undefined): number | null {
  if (!ratio || ratio <= 1) return null;
  return weight / ratio;
}
