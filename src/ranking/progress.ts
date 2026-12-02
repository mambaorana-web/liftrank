import type { BodyweightEntry, Equipment, Exercise, Workout, WorkoutSet } from '../data/types';
import { estimate1RM } from './e1rm';
import { effectiveLoad, enteredWeightFor } from './load';
import { bodyweightAt } from './engine';

export interface Session {
  workoutId: string;
  date: number;
  bestE1rm: number | null;
  bestSet: WorkoutSet | null;
  volume: number;
  workSets: number;
}

export function isRankable(s: WorkoutSet): boolean {
  return s.done && s.type !== 'warmup' && !s.singleArm && s.weight != null && s.reps != null;
}

/** e1RM in Eingabe-Einheiten (für Anzeige), unter Berücksichtigung von Stangengewicht etc. */
export function setE1rm(ex: Exercise, eq: Equipment | undefined, s: WorkoutSet, bodyweight: number): number | null {
  if (s.weight == null || s.reps == null) return null;
  const load = effectiveLoad(ex, eq, s.weight, bodyweight);
  if (load == null) return null;
  const est = estimate1RM(load, s.reps);
  if (!est) return null;
  return enteredWeightFor(ex, eq, est.e1rm, bodyweight);
}

export function sessionsFor(ex: Exercise, eq: Equipment | undefined, workouts: Workout[], bodyweights: BodyweightEntry[], fallbackBw?: number): Session[] {
  const out: Session[] = [];
  for (const w of workouts) {
    if (w.deletedAt || !w.endedAt) continue;
    for (const we of w.exercises) {
      if (we.exerciseId !== ex.id) continue;
      const bw = bodyweightAt(bodyweights, fallbackBw, w.endedAt).kg;
      let bestE1rm: number | null = null;
      let bestSet: WorkoutSet | null = null;
      let volume = 0;
      let workSets = 0;
      for (const s of we.sets) {
        if (!s.done || s.type === 'warmup') continue;
        workSets++;
        if (s.weight != null && s.reps != null) volume += s.weight * s.reps;
        if (!isRankable(s)) continue;
        const e = setE1rm(ex, eq, s, bw);
        if (e != null && (bestE1rm == null || e > bestE1rm)) {
          bestE1rm = e;
          bestSet = s;
        }
      }
      out.push({ workoutId: w.id, date: w.endedAt, bestE1rm, bestSet, volume, workSets });
    }
  }
  return out.sort((a, b) => a.date - b.date);
}

export interface Records {
  bestE1rm: { value: number; set: WorkoutSet; date: number } | null;
  heaviest: { weight: number; reps: number; date: number } | null;
  repMax: Record<1 | 3 | 5 | 10, { weight: number; reps: number; date: number } | null>;
  bestVolume: { value: number; date: number } | null;
}

export function recordsFor(sessions: Session[], workouts: Workout[], exerciseId: string): Records {
  const r: Records = { bestE1rm: null, heaviest: null, repMax: { 1: null, 3: null, 5: null, 10: null }, bestVolume: null };
  for (const s of sessions) {
    if (s.bestE1rm != null && s.bestSet && (!r.bestE1rm || s.bestE1rm > r.bestE1rm.value)) r.bestE1rm = { value: s.bestE1rm, set: s.bestSet, date: s.date };
    if (s.volume > 0 && (!r.bestVolume || s.volume > r.bestVolume.value)) r.bestVolume = { value: s.volume, date: s.date };
  }
  for (const w of workouts) {
    if (w.deletedAt || !w.endedAt) continue;
    for (const we of w.exercises) {
      if (we.exerciseId !== exerciseId) continue;
      for (const s of we.sets) {
        if (!isRankable(s)) continue;
        const weight = s.weight!;
        const reps = s.reps!;
        if (!r.heaviest || weight > r.heaviest.weight || (weight === r.heaviest.weight && reps > r.heaviest.reps)) r.heaviest = { weight, reps, date: w.endedAt };
        for (const n of [1, 3, 5, 10] as const) {
          if (reps >= n && (!r.repMax[n] || weight > r.repMax[n]!.weight)) r.repMax[n] = { weight, reps, date: w.endedAt };
        }
      }
    }
  }
  return r;
}

/** Trainings-Streak in Wochen (Mo–So) mit mindestens `target` Trainings; die laufende Woche zählt, sobald sie das Ziel erreicht. */
export function weekStreak(workouts: Workout[], target: number, now = Date.now()): number {
  const weekKey = (t: number) => {
    const d = new Date(t);
    const day = (d.getDay() + 6) % 7;
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - day);
    return d.getTime();
  };
  const counts = new Map<number, number>();
  for (const w of workouts) if (!w.deletedAt && w.endedAt) counts.set(weekKey(w.startedAt), (counts.get(weekKey(w.startedAt)) ?? 0) + 1);
  let k = weekKey(now);
  let streak = 0;
  if ((counts.get(k) ?? 0) >= target) streak++;
  k -= 7 * 86_400_000;
  // DST-sicher: neu normalisieren
  for (;;) {
    k = weekKey(k + 12 * 3600_000);
    if ((counts.get(k) ?? 0) >= target) {
      streak++;
      k -= 7 * 86_400_000;
    } else break;
  }
  return streak;
}
