import { MUSCLE_GROUPS, type BodyweightEntry, type ComparisonMode, type Confidence, type Equipment, type Exercise, type MuscleGroup, type Profile, type Workout } from '../data/types';
import { estimate1RM, MAX_RANKED_REPS } from './e1rm';
import { eloToPercentile, percentileToElo } from './elo';
import { effectiveLoad, enteredWeightFor } from './load';
import { anchorsFor, groupKey, hasStandard } from './standards';
import { percentileFromLnAnchors, weightFromLnAnchors } from './stats';
import { tierFor, type TierInfo } from './tiers';

export const WINDOW_DAYS = 90;
const DAY = 86_400_000;
export const DEFAULT_BODYWEIGHT = 75;

export interface RankContext {
  exercises: Exercise[];
  equipment: Record<string, Equipment>;
  workouts: Workout[];
  bodyweights: BodyweightEntry[];
  profile: Pick<Profile, 'bodyweightKg' | 'birthDate'>;
  mode: ComparisonMode;
  asOf?: number;
}

export interface BestSet {
  workoutId: string;
  date: number;
  weight: number;
  reps: number;
  e1rm: number;
  load: number;
  bodyweight: number;
}

export interface ExerciseRank {
  exerciseId: string;
  elo: number;
  percentile: number;
  tier: TierInfo;
  confidence: Confidence;
  reasons: string[];
  best: BestSet;
  allTimeElo: number;
  /** Ziel-1RM (in Eingabe-Einheiten) für die nächste Unterstufe und die Differenz zum aktuellen e1RM */
  next: { label: string; target1RM: number; delta: number } | null;
  maxedOut: boolean;
}

export interface GroupRank {
  group: MuscleGroup;
  elo: number;
  tier: TierInfo;
  contributors: string[];
}

export interface Overview {
  mode: ComparisonMode;
  group: 'men_all' | 'men_age17';
  exercises: Record<string, ExerciseRank>;
  groups: Partial<Record<MuscleGroup, GroupRank>>;
  overall: { elo: number; tier: TierInfo; covered: number; total: number; missing: MuscleGroup[] } | null;
}

const CONF_ORDER: Confidence[] = ['niedrig', 'mittel', 'hoch'];
export function minConfidence(a: Confidence, b: Confidence): Confidence {
  return CONF_ORDER[Math.min(CONF_ORDER.indexOf(a), CONF_ORDER.indexOf(b))];
}

export function ageAt(birthDate: string | undefined, at: number): number | null {
  if (!birthDate) return null;
  const b = new Date(birthDate + 'T00:00:00');
  const d = new Date(at);
  let age = d.getFullYear() - b.getFullYear();
  const m = d.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && d.getDate() < b.getDate())) age--;
  return age;
}

export function bodyweightAt(entries: BodyweightEntry[], fallback: number | undefined, at: number): { kg: number; known: boolean } {
  const day = new Date(at).toISOString().slice(0, 10);
  let best: BodyweightEntry | undefined;
  for (const e of entries) {
    if (e.deletedAt) continue;
    if (e.date <= day && (!best || e.date > best.date)) best = e;
  }
  if (best) return { kg: best.kg, known: true };
  if (!best && entries.length) {
    // Kein Eintrag vor dem Datum → frühester Eintrag ist die beste Schätzung
    const earliest = entries.filter((e) => !e.deletedAt).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (earliest) return { kg: earliest.kg, known: true };
  }
  if (fallback && fallback > 0) return { kg: fallback, known: true };
  return { kg: DEFAULT_BODYWEIGHT, known: false };
}

function setDate(w: Workout, doneAt?: number): number {
  return doneAt ?? w.endedAt ?? w.startedAt;
}

interface Candidate extends BestSet {
  elo: number;
  percentile: number;
  setConfidence: Confidence;
  bwOut: boolean;
  bwKnown: boolean;
}

function evaluateExercise(ex: Exercise, ctx: RankContext, group: 'men_all' | 'men_age17', asOf: number) {
  if (!hasStandard(ex.standardsKey)) return null;
  const eq = ex.equipmentId ? ctx.equipment[ex.equipmentId] : undefined;
  let bestWindow: Candidate | null = null;
  let bestAll: Candidate | null = null;
  let maxedOut = false;
  for (const w of ctx.workouts) {
    if (w.deletedAt || !w.endedAt) continue;
    for (const we of w.exercises) {
      if (we.exerciseId !== ex.id) continue;
      for (const s of we.sets) {
        if (!s.done || s.type === 'warmup' || s.singleArm) continue;
        if (s.weight == null || s.reps == null) continue;
        const date = setDate(w, s.doneAt);
        if (date > asOf) continue;
        if (eq?.maxStackKg && s.weight >= eq.maxStackKg && s.reps > MAX_RANKED_REPS) maxedOut = true;
        const bw = bodyweightAt(ctx.bodyweights, ctx.profile.bodyweightKg, date);
        const load = effectiveLoad(ex, eq, s.weight, bw.kg);
        if (load == null) continue;
        const est = estimate1RM(load, s.reps);
        if (!est) continue;
        const anchors = anchorsFor(ex.standardsKey, group, bw.kg);
        if (!anchors) continue;
        const percentile = percentileFromLnAnchors(anchors.ln, est.e1rm);
        const elo = percentileToElo(percentile);
        const enteredE1rm = enteredWeightFor(ex, eq, est.e1rm, bw.kg);
        const cand: Candidate = {
          workoutId: w.id,
          date,
          weight: s.weight,
          reps: s.reps,
          e1rm: enteredE1rm,
          load: est.e1rm,
          bodyweight: bw.kg,
          elo,
          percentile,
          setConfidence: est.confidence,
          bwOut: anchors.outOfRange,
          bwKnown: bw.known,
        };
        if (!bestAll || cand.percentile > bestAll.percentile) bestAll = cand;
        if (date >= asOf - WINDOW_DAYS * DAY && (!bestWindow || cand.percentile > bestWindow.percentile)) bestWindow = cand;
      }
    }
  }
  return { bestWindow, bestAll, maxedOut, eq };
}

export function computeOverview(ctx: RankContext): Overview {
  const asOf = ctx.asOf ?? Date.now();
  const age = ageAt(ctx.profile.birthDate, asOf);
  const group = groupKey(ctx.mode, age);
  const exercises: Record<string, ExerciseRank> = {};

  for (const ex of ctx.exercises) {
    if (ex.deletedAt) continue;
    const r = evaluateExercise(ex, ctx, group, asOf);
    if (!r || !r.bestWindow || !r.bestAll) continue;
    const b = r.bestWindow;
    const reasons: string[] = [];
    let conf: Confidence = ex.baseConfidence;
    if (ex.baseConfidence !== 'hoch') reasons.push(ex.loadType === 'platesTotal' ? 'Plate-loaded-Maschine: Hebel und Grundgewicht unbekannt' : 'Maschinengewichte sind zwischen Herstellern nur bedingt vergleichbar');
    if (b.setConfidence === 'niedrig') {
      conf = 'niedrig';
      reasons.push(`Bester Satz hat ${b.reps} Wdh. – 1RM-Schätzung ab 11 Wdh. ungenauer`);
    }
    if (b.bwOut) {
      conf = 'niedrig';
      reasons.push('Körpergewicht liegt außerhalb der Referenztabelle (50–140 kg)');
    }
    if (!b.bwKnown) {
      conf = minConfidence(conf, 'mittel');
      reasons.push(`Kein Körpergewicht eingetragen – es werden ${DEFAULT_BODYWEIGHT} kg angenommen`);
    }
    if (r.eq && r.eq.cableRatio != null && r.eq.cableRatio >= 2) {
      conf = 'niedrig';
      reasons.push(`Kabelzug-Übersetzung ${r.eq.cableRatio}:1 – Blockzahlen sind schwer vergleichbar`);
    }
    if (group === 'men_age17') {
      conf = minConfidence(conf, 'mittel');
      reasons.push('Altersvergleich nutzt einen geschätzten Altersfaktor (siehe Datenquellen)');
    }
    if (ex.calibrationFactor !== 1) reasons.push(`Kalibrierungsfaktor ${ex.calibrationFactor.toLocaleString('de-DE')} aktiv`);

    const tier = tierFor(b.elo);
    let next: ExerciseRank['next'] = null;
    if (tier.nextAt != null && tier.nextLabel) {
      const anchors = anchorsFor(ex.standardsKey!, group, b.bodyweight);
      if (anchors) {
        const targetLoad = weightFromLnAnchors(anchors.ln, eloToPercentile(tier.nextAt + 0.25));
        const target1RM = enteredWeightFor(ex, r.eq, targetLoad, b.bodyweight);
        next = { label: tier.nextLabel, target1RM, delta: Math.max(0, target1RM - b.e1rm) };
      }
    }
    exercises[ex.id] = {
      exerciseId: ex.id,
      elo: b.elo,
      percentile: b.percentile,
      tier,
      confidence: conf,
      reasons,
      best: b,
      allTimeElo: r.bestAll.elo,
      next,
      maxedOut: r.maxedOut,
    };
  }

  // Muskelgruppen
  const groups: Partial<Record<MuscleGroup, GroupRank>> = {};
  for (const g of MUSCLE_GROUPS) {
    let sum = 0;
    let wsum = 0;
    const contributors: string[] = [];
    for (const ex of ctx.exercises) {
      const w = ex.muscles[g.id];
      const er = exercises[ex.id];
      if (!w || !er) continue;
      sum += er.elo * w;
      wsum += w;
      contributors.push(ex.id);
    }
    if (wsum > 0) {
      const elo = Math.round(sum / wsum);
      groups[g.id] = { group: g.id, elo, tier: tierFor(elo), contributors };
    }
  }

  // Gesamt
  let sum = 0;
  let wsum = 0;
  const missing: MuscleGroup[] = [];
  for (const g of MUSCLE_GROUPS) {
    const gr = groups[g.id];
    if (!gr) {
      missing.push(g.id);
      continue;
    }
    sum += gr.elo * g.overallWeight;
    wsum += g.overallWeight;
  }
  const overall =
    wsum > 0
      ? { elo: Math.round(sum / wsum), tier: tierFor(Math.round(sum / wsum)), covered: MUSCLE_GROUPS.length - missing.length, total: MUSCLE_GROUPS.length, missing }
      : null;

  return { mode: ctx.mode, group, exercises, groups, overall };
}

export type HistoryScope = { kind: 'exercise'; id: string } | { kind: 'group'; id: MuscleGroup } | { kind: 'overall' };

/** Elo-Verlauf: Ranking zu jedem Trainingstag neu berechnet (90-Tage-Fenster). */
export function eloHistory(ctx: RankContext, scope: HistoryScope): { date: number; elo: number }[] {
  const days = new Map<string, number>();
  for (const w of ctx.workouts) {
    if (w.deletedAt || !w.endedAt) continue;
    const key = new Date(w.endedAt).toISOString().slice(0, 10);
    days.set(key, Math.max(days.get(key) ?? 0, w.endedAt));
  }
  const out: { date: number; elo: number }[] = [];
  for (const at of [...days.values()].sort((a, b) => a - b)) {
    const ov = computeOverview({ ...ctx, asOf: at });
    let elo: number | undefined;
    if (scope.kind === 'exercise') elo = ov.exercises[scope.id]?.elo;
    else if (scope.kind === 'group') elo = ov.groups[scope.id]?.elo;
    else elo = ov.overall?.elo;
    if (elo != null) out.push({ date: at, elo });
  }
  return out;
}
