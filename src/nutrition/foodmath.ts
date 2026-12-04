import type { Food, LogEntry } from './types';

export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
}

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 };

export function nutrientsFor(f: Food, g: number): Nutrients {
  const k = g / 100;
  return { kcal: f.kcal * k, protein: f.protein * k, carbs: f.carbs * k, fat: f.fat * k, fiber: f.fiber * k, sugar: (f.sugar ?? 0) * k };
}

export function add(a: Nutrients, b: Nutrients): Nutrients {
  return { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat, fiber: a.fiber + b.fiber, sugar: a.sugar + b.sugar };
}

export function entryNutrients(e: LogEntry, foods: Map<string, Food>): Nutrients {
  if (e.quick) return { kcal: e.quick.kcal, protein: e.quick.protein, carbs: e.quick.carbs, fat: e.quick.fat, fiber: 0, sugar: 0 };
  const f = e.food ?? foods.get(e.foodId);
  return f ? nutrientsFor(f, e.g) : ZERO;
}

export function sumEntries(entries: LogEntry[], foods: Map<string, Food>): Nutrients {
  return entries.reduce((acc, e) => add(acc, entryNutrients(e, foods)), ZERO);
}

/** g Protein pro 100 kcal – hilfreich für die Auswahl beim Abnehmen. */
export function proteinDensity(f: Food): number {
  return f.kcal > 0 ? (f.protein / f.kcal) * 100 : 0;
}
