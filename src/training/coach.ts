/**
 * Trainings-Coach (LiftRank 2.0, Prompt §3):
 *  - Doppelte Progression: erst Wiederholungen bis ans obere Ende des Bereichs, dann Gewicht erhöhen
 *  - Scheibenrechner für Smith/Langhantel/Plate-Loaded
 *  - Wochenvolumen (harte Sätze) pro Muskelgruppe und Erholungsstatus
 */
import type { Exercise, MuscleGroup, Workout, WorkoutSet } from '../data/types';

export interface RepRange {
  lo: number;
  hi: number;
}

/** Mehrgelenkübungen aus dem Seed (gleiche Liste wie bei den Aufwärmsätzen). */
export const COMPOUND_IDS = new Set(['ex-chest-press', 'ex-row', 'ex-lat', 'ex-pullup', 'ex-dips', 'ex-legpress', 'ex-shoulder-press', 'ex-squat', 'ex-deadlift', 'ex-bench', 'ex-incline-bb', 'ex-smith-incline']);
/** Typische Isolationsgruppen: Arme, Seitheben, Waden, Bauch, Beinstrecker/-beuger. */
const ISOLATION_GROUPS = new Set(['bizeps', 'trizeps', 'unterarme', 'core']);

/** Grundübungen 6–10, Isolation 8–12, Körpergewicht 6–12. */
export function repRange(ex: Pick<Exercise, 'category' | 'muscles' | 'loadType'> & { id?: string }): RepRange {
  if (ex.loadType === 'bodyweightPlus' || ex.loadType === 'assisted' || ex.category === 'bodyweight') return { lo: 6, hi: 12 };
  return isCompound(ex) ? { lo: 6, hi: 10 } : { lo: 8, hi: 12 };
}

export function isCompound(ex: Pick<Exercise, 'category' | 'muscles'> & { id?: string }): boolean {
  if (ex.id && COMPOUND_IDS.has(ex.id)) return true;
  if (ex.category === 'barbell' || ex.category === 'smith') return true;
  // Eigene Übungen: Mehrgelenk, wenn mindestens zwei große Gruppen (nicht nur Arme/Bauch) beteiligt sind
  const big = Object.entries(ex.muscles).filter(([g, w]) => (w ?? 0) >= 0.5 && !ISOLATION_GROUPS.has(g)).length;
  const all = Object.values(ex.muscles).filter((w) => (w ?? 0) >= 0.3).length;
  return big >= 1 && all >= 3;
}

export type SuggestionKind = 'mehr-gewicht' | 'mehr-wdh' | 'halten' | 'deload' | 'start';

export interface Suggestion {
  kind: SuggestionKind;
  weight: number;
  reps: number;
  /** kurze Begründung für die Anzeige */
  text: string;
}

const roundStep = (n: number, step: number) => Math.round(n / step) * step;
const workSets = (sets: WorkoutSet[]) => sets.filter((s) => s.done && s.type !== 'warmup' && s.weight != null && s.reps != null && s.reps > 0 && !s.singleArm);

/**
 * Vorschlag für die nächste Einheit aus den Arbeitssätzen der letzten Einheit(en).
 * `history` = Arbeitssätze der letzten Einheiten, neueste zuerst.
 */
export function suggestNext(ex: Pick<Exercise, 'category' | 'muscles' | 'loadType' | 'step'> & { id?: string }, history: WorkoutSet[][], range = repRange(ex)): Suggestion | null {
  const last = workSets(history[0] ?? []);
  if (!last.length) return null;
  const step = ex.step > 0 ? ex.step : 2.5;
  const assisted = ex.loadType === 'assisted';
  // Bei Unterstützung (Assisted) heißt „schwerer“ weniger Gegengewicht
  const top = assisted ? Math.min(...last.map((s) => s.weight!)) : Math.max(...last.map((s) => s.weight!));
  const atTop = last.filter((s) => s.weight === top);
  const minReps = Math.min(...atTop.map((s) => s.reps!));
  const maxReps = Math.max(...atTop.map((s) => s.reps!));

  // Stagnation: dreimal in Folge gleiche oder schlechtere Leistung am selben Gewicht → leichter Deload
  // Vergleich über Wiederholungen pro Satz (Mittel), nicht über die Summe – weniger Sätze sind kein Rückschritt
  const score = (ss: WorkoutSet[]) => {
    const w = workSets(ss);
    if (!w.length) return null;
    const t = assisted ? Math.min(...w.map((s) => s.weight!)) : Math.max(...w.map((s) => s.weight!));
    const at = w.filter((s) => s.weight === t);
    return { t, reps: at.reduce((a, s) => a + s.reps!, 0) / at.length };
  };
  const scores = history.slice(0, 3).map(score);
  const deloadW = Math.max(0, roundStep(assisted ? top * 1.1 : top * 0.9, step));
  const deloadDiffers = assisted ? deloadW > top : deloadW < top;
  if (deloadDiffers && scores.length === 3 && scores.every((x) => x && x.t === top) && scores[0]!.reps <= scores[1]!.reps && scores[1]!.reps <= scores[2]!.reps && minReps < range.hi) {
    const w = deloadW;
    return { kind: 'deload', weight: w, reps: range.hi, text: `Drei Einheiten ohne Fortschritt – heute ~10 % ${assisted ? 'mehr Unterstützung' : 'leichter'} und sauber ${range.hi} Wdh. Danach geht es wieder aufwärts.` };
  }

  if (minReps >= range.hi) {
    const inc = Math.max(step, roundStep(top * 0.025, step));
    const w = assisted ? Math.max(0, top - inc) : top + inc;
    return { kind: 'mehr-gewicht', weight: w, reps: range.lo, text: `Alle Sätze bei ${range.hi}+ Wdh. – Zeit für ${assisted ? 'weniger Unterstützung' : `+${fmt(inc)} kg`}.` };
  }
  if (maxReps < range.lo - 2) {
    return { kind: 'halten', weight: top, reps: range.lo, text: `Unter dem Zielbereich (${range.lo}–${range.hi}). Gewicht halten und ${range.lo} Wdh. anpeilen.` };
  }
  const target = Math.min(range.hi, Math.max(range.lo, minReps + 1));
  return { kind: 'mehr-wdh', weight: top, reps: target, text: `Gleiches Gewicht, eine Wiederholung mehr. Bei ${range.hi} Wdh. in allen Sätzen kommt Gewicht drauf.` };
}

const fmt = (n: number) => (Math.round(n * 100) / 100).toString().replace('.', ',');

// ---------------------------------------------------------------- Scheibenrechner
export const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

export interface PlateResult {
  perSide: number[];
  /** tatsächlich erreichte Last pro Seite */
  sideKg: number;
  /** nicht darstellbarer Rest pro Seite */
  rest: number;
}

/** Greedy-Aufteilung einer Last pro Seite auf verfügbare Scheiben. */
export function platesFor(perSideKg: number, plates: number[] = DEFAULT_PLATES): PlateResult {
  const out: number[] = [];
  let left = Math.max(0, Math.round(perSideKg * 100) / 100);
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (left + 1e-9 >= p) {
      out.push(p);
      left = Math.round((left - p) * 100) / 100;
    }
  }
  const side = out.reduce((a, p) => a + p, 0);
  return { perSide: out, sideKg: side, rest: left };
}

/** Scheibenrechner gilt für Übungen, deren Eingabe Scheiben sind. */
export function usesPlates(ex: Pick<Exercise, 'loadType' | 'category'>): boolean {
  return ex.loadType === 'smithPlates' || ex.loadType === 'platesTotal' || ex.category === 'barbell';
}

/**
 * Last pro Seite für ein eingegebenes Gewicht.
 *  - smithPlates / platesTotal: Eingabe = Summe der Scheiben → halbieren
 *  - Langhantel (total): Eingabe inkl. Stange → (Gewicht − Stange) / 2
 */
export function perSideFor(ex: Pick<Exercise, 'loadType' | 'category'>, entered: number, barKg = 20): number {
  if (ex.loadType === 'smithPlates' || ex.loadType === 'platesTotal') return entered / 2;
  return Math.max(0, (entered - barKg) / 2);
}

// ---------------------------------------------------------------- Volumen & Erholung
/** Empfohlene harte Sätze pro Woche (Schoenfeld et al. 2017; Pelland et al. 2024): ~10–20 für große Gruppen. */
export const VOLUME_TARGET: Record<MuscleGroup, { min: number; max: number }> = {
  brust: { min: 10, max: 20 },
  ruecken: { min: 10, max: 20 },
  schultern: { min: 8, max: 18 },
  bizeps: { min: 6, max: 14 },
  trizeps: { min: 6, max: 14 },
  unterarme: { min: 2, max: 10 },
  beine: { min: 10, max: 20 },
  core: { min: 4, max: 12 },
};

/** Harte Sätze pro Muskelgruppe seit `since`. Primär (≥ 0,5) zählt voll, sekundär halb. */
export function weeklySets(workouts: Workout[], exercises: Map<string, Pick<Exercise, 'muscles'>>, since: number, until = Infinity): Record<MuscleGroup, number> {
  const out = { brust: 0, ruecken: 0, schultern: 0, bizeps: 0, trizeps: 0, unterarme: 0, beine: 0, core: 0 } as Record<MuscleGroup, number>;
  for (const w of workouts) {
    if (w.deletedAt || !w.endedAt || w.startedAt < since || w.startedAt >= until) continue;
    for (const we of w.exercises) {
      const ex = exercises.get(we.exerciseId);
      if (!ex) continue;
      const n = we.sets.filter((s) => s.done && s.type !== 'warmup').length;
      if (!n) continue;
      for (const [g, wt] of Object.entries(ex.muscles) as [MuscleGroup, number][]) {
        if (!wt) continue;
        out[g] += n * (wt >= 0.5 ? 1 : 0.5);
      }
    }
  }
  return out;
}

/** Erholungszeit in Stunden: große Gruppen 72 h, kleine 48 h. */
export const RECOVERY_H: Record<MuscleGroup, number> = { brust: 72, ruecken: 72, beine: 72, schultern: 48, bizeps: 48, trizeps: 48, unterarme: 48, core: 48 };

/** Erholung 0 (gerade trainiert) … 1 (voll erholt) je Muskelgruppe; null = nie trainiert. */
export function recovery(workouts: Workout[], exercises: Map<string, Pick<Exercise, 'muscles'>>, now: number): Record<MuscleGroup, number | null> {
  const last: Partial<Record<MuscleGroup, number>> = {};
  const load: Partial<Record<MuscleGroup, number>> = {};
  for (const w of workouts) {
    if (w.deletedAt || !w.endedAt) continue;
    for (const we of w.exercises) {
      const ex = exercises.get(we.exerciseId);
      if (!ex) continue;
      const n = we.sets.filter((s) => s.done && s.type !== 'warmup').length;
      if (!n) continue;
      for (const [g, wt] of Object.entries(ex.muscles) as [MuscleGroup, number][]) {
        if (!wt || wt < 0.5) continue;
        if ((last[g] ?? 0) < w.endedAt) {
          last[g] = w.endedAt;
          load[g] = 0;
        }
        if (last[g] === w.endedAt) load[g] = (load[g] ?? 0) + n;
      }
    }
  }
  const out = {} as Record<MuscleGroup, number | null>;
  for (const g of Object.keys(RECOVERY_H) as MuscleGroup[]) {
    if (last[g] == null) {
      out[g] = null;
      continue;
    }
    // Mehr Sätze → etwas längere Erholung (bis +33 %)
    const need = RECOVERY_H[g] * (1 + Math.min(1, (load[g] ?? 0) / 12) / 3);
    out[g] = Math.max(0, Math.min(1, (now - last[g]!) / 3_600_000 / need));
  }
  return out;
}
