/**
 * Energiebedarf und Tagesziele (siehe docs/prompts/2026-12-03-liftrank-2.0.md §1 und §2.1).
 *  - Unter 19 Jahren: IOM/DRI-Formel für Jungen 9–18 (Estimated Energy Requirement, inkl. 25 kcal Wachstum)
 *  - Ab 19: Mifflin-St Jeor × PAL
 *  - Training wird separat addiert (PAL/PA beschreibt den Alltag ohne Training)
 */
import type { Goal, NutritionProfile } from './types';

export interface ActivityLevel {
  id: number;
  label: string;
  example: string;
  pal: number; // Erwachsene
  pa: number; // IOM-Koeffizient Jungen
}

export const ACTIVITY_LEVELS: ActivityLevel[] = [
  { id: 0, label: 'Sehr wenig', example: 'Schule/Büro, fast nur sitzen, kaum Wege zu Fuß', pal: 1.3, pa: 1.0 },
  { id: 1, label: 'Wenig', example: 'Sitzend, aber täglich 20–30 min zu Fuß oder Rad', pal: 1.45, pa: 1.06 },
  { id: 2, label: 'Mittel', example: 'Viel auf den Beinen, Nebenjob, Rad zur Schule', pal: 1.6, pa: 1.13 },
  { id: 3, label: 'Viel', example: 'Körperlich aktiver Job oder täglich lange zu Fuß', pal: 1.75, pa: 1.26 },
  { id: 4, label: 'Sehr viel', example: 'Schwere körperliche Arbeit oder zusätzlicher Leistungssport', pal: 1.9, pa: 1.42 },
];

export function levelForPal(pal: number): ActivityLevel {
  return ACTIVITY_LEVELS.reduce((best, l) => (Math.abs(l.pal - pal) < Math.abs(best.pal - pal) ? l : best), ACTIVITY_LEVELS[2]);
}

export interface Body {
  age: number;
  heightCm: number;
  weightKg: number;
  /** Körperfettanteil in % (optional, z. B. Waage oder Caliper) */
  bodyFatPct?: number | null;
}

/** Plausibler KFA-Wert oder null. */
export function validBodyFat(b: Body): number | null {
  const v = b.bodyFatPct;
  return v != null && Number.isFinite(v) && v >= 4 && v <= 50 ? v : null;
}

/** Fettfreie Masse (kg), wenn der KFA bekannt ist. */
export function leanMass(b: Body): number | null {
  const bf = validBodyFat(b);
  return bf == null ? null : b.weightKg * (1 - bf / 100);
}

/** Katch-McArdle-Grundumsatz aus der fettfreien Masse. */
export function bmrKatch(lbm: number): number {
  return 370 + 21.6 * lbm;
}

export function bmrMifflinMale(b: Body): number {
  return 10 * b.weightKg + 6.25 * b.heightCm - 5 * b.age + 5;
}

/** IOM EER für Jungen 9–18 Jahre. */
export function eerBoys(b: Body, pa: number): number {
  return 88.5 - 61.9 * b.age + pa * (26.7 * b.weightKg + 903 * (b.heightCm / 100)) + 25;
}

export const TRAINING_KCAL_PER_KG = 3.5; // netto pro Krafttraining (~60–75 min)
export const KCAL_PER_KG_BODY = 7700;

export function isMinor(age: number): boolean {
  return age < 18;
}

/** Durchschnittlicher Tagesbedarf inkl. Training (Formel). */
export type TdeeMethod = 'iom-teen' | 'mifflin' | 'katch';

/**
 * Durchschnittlicher Tagesbedarf inkl. Training (Formel).
 * Ab 19 mit bekanntem KFA: Mittel aus Mifflin und Katch-McArdle (robuster bei sehr muskulösen oder sehr fetten Körpern).
 * Unter 19 bleibt die IOM-Formel maßgeblich (sie enthält den Wachstumsbedarf); der KFA wirkt dort nur aufs Proteinziel.
 */
export function formulaTdee(b: Body, pal: number, trainingDays: number): { base: number; training: number; tdee: number; method: TdeeMethod } {
  const lvl = levelForPal(pal);
  const teen = b.age < 19;
  const lbm = leanMass(b);
  let base: number;
  let method: TdeeMethod;
  if (teen) {
    base = eerBoys(b, lvl.pa);
    method = 'iom-teen';
  } else if (lbm != null) {
    base = ((bmrMifflinMale(b) + bmrKatch(lbm)) / 2) * pal;
    method = 'katch';
  } else {
    base = bmrMifflinMale(b) * pal;
    method = 'mifflin';
  }
  const training = (TRAINING_KCAL_PER_KG * b.weightKg * Math.min(7, Math.max(0, trainingDays))) / 7;
  return { base, training, tdee: base + training, method };
}

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

export function minHealthyWeight(heightCm: number): number {
  const m = heightCm / 100;
  return Math.ceil(18.5 * m * m * 10) / 10;
}

export interface Targets {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  waterMl: number;
  tdee: number;
  /** tatsächlich verwendetes Tempo (kg/Woche) nach Schutzgrenzen */
  rateKgPerWeek: number;
  /** Erklärungen und Hinweise für die UI */
  notes: string[];
  limited: boolean;
  trainingDayKcal: number;
  restDayKcal: number;
}

export const DEFAULT_PROTEIN_PER_KG: Record<Goal, number> = { abnehmen: 2.2, halten: 1.8, aufbauen: 2.0 };

/** Erlaubtes Tempo nach Schutzgrenzen. */
export function clampRate(goal: Goal, rate: number, b: Body, tdee: number): { rate: number; limited: boolean; note?: string } {
  if (goal === 'halten') return { rate: 0, limited: false };
  if (goal === 'aufbauen') {
    const r = Math.min(Math.max(rate, 0.1), 0.5);
    return { rate: r, limited: r !== rate, note: r !== rate ? 'Aufbau ist auf höchstens 0,5 kg pro Woche begrenzt – mehr wird vor allem Fett.' : undefined };
  }
  // abnehmen
  const want = Math.min(Math.abs(rate), 2);
  const minor = isMinor(b.age);
  const maxByRule = minor ? 0.5 : b.weightKg * 0.01;
  const maxDeficit = minor ? tdee * 0.15 : tdee * 0.25;
  const maxByDeficit = (maxDeficit * 7) / KCAL_PER_KG_BODY;
  const r = Math.max(0.1, Math.min(want, maxByRule, maxByDeficit));
  const limited = r < want - 1e-9;
  return {
    rate: -r,
    limited,
    note: limited
      ? minor
        ? `Für Jugendliche ist das Abnehm-Tempo auf ${r.toFixed(2).replace('.', ',')} kg pro Woche begrenzt, damit Wachstum und Training nicht leiden.`
        : `Tempo auf ${r.toFixed(2).replace('.', ',')} kg pro Woche begrenzt (höchstens 1 % Körpergewicht bzw. 25 % Defizit).`
      : undefined,
  };
}

export function computeTargets(b: Body, p: NutritionProfile, tdeeOverride?: number): Targets {
  const f = formulaTdee(b, p.pal, p.trainingDaysPerWeek);
  const tdee = tdeeOverride ?? f.tdee;
  const notes: string[] = [];
  const minor = isMinor(b.age);
  // Schutz: bei Untergewicht oder erreichtem Zielgewicht wird aus „Abnehmen“ automatisch „Halten“
  let goal = p.goal;
  if (goal === 'abnehmen') {
    const minW = minHealthyWeight(b.heightCm);
    if (b.weightKg <= minW + 0.05) {
      goal = 'halten';
      notes.push('Dein BMI liegt bei 18,5 oder darunter – LiftRank plant deshalb kein Defizit, sondern dein Gewicht zu halten. Sprich mit deiner Ärztin oder deinem Arzt, wenn du dir Sorgen machst.');
    } else if (p.targetWeightKg != null && b.weightKg <= Math.max(p.targetWeightKg, minW) + 0.05) {
      goal = 'halten';
      notes.push('Zielgewicht erreicht – LiftRank hält jetzt dein Gewicht. Glückwunsch!');
    }
  }
  const c = clampRate(goal, p.rateKgPerWeek, b, tdee);
  if (c.note) notes.push(c.note);
  let kcal = tdee + (c.rate * KCAL_PER_KG_BODY) / 7;
  // Untergrenzen: Jugendliche nie unter 85 % des Bedarfs – gemessen am höheren Wert aus Formel und gemessenem Verbrauch;
  // absolut nie unter 1.500 kcal (Harvard-Minimum für Männer)
  const floorBase = minor ? Math.max(tdee, f.tdee) : tdee;
  const floor = Math.max(minor ? floorBase * 0.85 : floorBase * 0.75, 1500);
  if (kcal < floor) {
    kcal = floor;
    notes.push('Kalorienziel auf die sichere Untergrenze angehoben.');
  }
  if (minor && goal === 'abnehmen') notes.push('Sprich dein Abnehm-Ziel am besten mit deinen Eltern oder deiner Ärztin bzw. deinem Arzt ab.');
  kcal = Math.round(kcal / 10) * 10;

  // Jugendliche: höchstens 2,0 g/kg – mehr bringt nachweislich nichts zusätzlich
  const proteinPerKg = Math.min(minor ? 2.0 : 2.4, Math.max(1.4, p.proteinPerKg || DEFAULT_PROTEIN_PER_KG[goal]));
  // Bezugsgewicht: bei bekanntem KFA über 20 % das Gewicht bei 15 % KFA, sonst bei Diät das Zielgewicht
  const lbm = leanMass(b);
  let refKg = b.weightKg;
  if (lbm != null && validBodyFat(b)! > 20) refKg = lbm / 0.85;
  else if (goal === 'abnehmen' && p.targetWeightKg) refKg = Math.max(p.targetWeightKg, b.weightKg * 0.85);
  const protein = Math.round(proteinPerKg * refKg);
  const fat = Math.round(Math.max(0.8 * b.weightKg, (kcal * 0.28) / 9));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const fiber = Math.round((kcal / 1000) * 14);
  const waterMl = Math.round((35 * b.weightKg + (500 * p.trainingDaysPerWeek) / 7) / 50) * 50;

  // Trainings-/Ruhetage: gleicher Wochendurchschnitt, an Trainingstagen mehr (Kohlenhydrate)
  const td = Math.min(7, Math.max(0, p.trainingDaysPerWeek));
  const extra = TRAINING_KCAL_PER_KG * b.weightKg;
  let trainingDayKcal = kcal;
  let restDayKcal = kcal;
  if (td > 0 && td < 7) {
    // Ruhetag nie unter die Untergrenze; Trainingstag so ausgleichen, dass der Wochenschnitt gleich bleibt
    restDayKcal = Math.max(floor, kcal - (extra * td) / 7);
    trainingDayKcal = (kcal * 7 - restDayKcal * (7 - td)) / td;
    restDayKcal = Math.round(restDayKcal / 10) * 10;
    trainingDayKcal = Math.round(trainingDayKcal / 10) * 10;
  }

  return { kcal, protein, fat, carbs, fiber, waterMl, tdee: Math.round(tdee), rateKgPerWeek: c.rate, notes, limited: c.limited, trainingDayKcal, restDayKcal };
}

/** Voraussichtliches Datum, an dem das Zielgewicht erreicht ist. */
export function etaWeeks(currentKg: number, targetKg: number | null | undefined, rateKgPerWeek: number): number | null {
  if (!targetKg || rateKgPerWeek === 0) return null;
  const diff = targetKg - currentKg;
  if (Math.sign(diff) !== Math.sign(rateKgPerWeek) || Math.abs(diff) < 0.1) return null;
  return Math.ceil(Math.abs(diff / rateKgPerWeek));
}

export function defaultNutritionProfile(): NutritionProfile {
  return {
    goal: 'aufbauen',
    targetWeightKg: null,
    rateKgPerWeek: 0.25,
    pal: 1.45,
    trainingDaysPerWeek: 3,
    diet: 'alles',
    exclude: [],
    lactoseFree: false,
    glutenFree: false,
    mealsPerDay: 4,
    waterGoalMl: 2500,
    proteinPerKg: DEFAULT_PROTEIN_PER_KG.aufbauen,
  };
}
