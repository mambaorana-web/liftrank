/**
 * Monatsrückblick – reine Rechenlogik (keine DOM-/Store-Abhängigkeit, voll getestet in tests/recap.test.ts).
 *
 * Grundsätze:
 *  - Nur Leistung und Dranbleiben zählen. Körper und Aussehen werden nie bewertet (Fotos werden nur gezeigt).
 *  - Aufwärmsätze zählen nie (weder Volumen noch Sätze).
 *  - Leere Monate (kein Training, kein Foto) ergeben `null` – dann gibt es keinen Rückblick.
 */
import type { BodyweightEntry, ComparisonMode, Equipment, Exercise, Profile, Workout } from '../data/types';
import { computeOverview, type RankContext } from '../ranking/engine';
import { sessionsFor, weekStreak } from '../ranking/progress';
import type { TierInfo } from '../ranking/tiers';
import type { ProgressPhoto } from '../photos/types';

const DAY = 86_400_000;
/** Vergessene Trainings (App offen gelassen) sollen die Gesamtzeit nicht aufblähen */
const MAX_WORKOUT_MS = 4 * 3600_000;

export const MONTH_NAMES = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export interface RecapInput {
  workouts: Workout[];
  exercises: Exercise[];
  equipment: Record<string, Equipment>;
  bodyweights: BodyweightEntry[];
  profile: Pick<Profile, 'bodyweightKg' | 'birthDate' | 'comparisonMode' | 'streakTarget'>;
  wallet: { history: { at: number; amount: number; reason: string }[] };
  photos?: ProgressPhoto[];
  steps?: { goal: number; days: Record<string, { steps: number }> };
  /** 'JJJJ-MM' */
  month: string;
  now: number;
  mode?: ComparisonMode;
}

export interface RankUp {
  exerciseId: string;
  name: string;
  from: TierInfo | null;
  to: TierInfo;
  /** Anzahl Unterstufen nach oben (neu gerankt = Unterstufen ab Eisen I + 1) */
  steps: number;
}

export interface MonthRecap {
  month: string;
  /** „November“ */
  monthName: string;
  year: number;
  /** laufender Monat („bisher“) */
  partial: boolean;
  /** stabiler Startwert für die Musik (jeder Monat klingt etwas anders) */
  seed: number;
  workouts: number;
  trainingDays: number;
  totalMinutes: number;
  /** bewegte Kilo: Σ Gewicht × Wdh. aller abgehakten Arbeitssätze */
  volumeKg: number;
  sets: number;
  reps: number;
  favorite: { exerciseId: string; name: string; sets: number } | null;
  improvement: { exerciseId: string; name: string; fromKg: number; toKg: number; gainKg: number; gainPct: number; firstTime: boolean } | null;
  rankUps: RankUp[];
  /** Summe aller Unterstufen-Aufstiege */
  rankUpSteps: number;
  top: { exerciseId: string; name: string; elo: number; tier: TierInfo } | null;
  overall: { from: number | null; to: number | null };
  bestWeek: { start: string; workouts: number } | null;
  /** Wochen-Serie am Monatsende */
  weekStreak: number;
  coins: number;
  photoDays: number;
  /** erstes und letztes Foto des Monats derselben Pose (die Pose mit den meisten Fotos) */
  photoCompare: { pose: string; firstId: string; lastId: string | null } | null;
  steps: { total: number; goalDays: number } | null;
}

export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function localDay(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function monthOf(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/** [Beginn, Ende) des Monats in lokaler Zeit */
export function monthRange(month: string): { start: number; end: number } {
  const [y, m] = month.split('-').map(Number);
  return { start: new Date(y, m - 1, 1).getTime(), end: new Date(y, m, 1).getTime() };
}

export function monthName(month: string): string {
  return MONTH_NAMES[Number(month.split('-')[1]) - 1];
}

/** Montag der Woche als lokales Datum */
function weekStart(t: number): string {
  const d = new Date(t);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return localDay(d.getTime());
}

/** einfacher, stabiler Hash (FNV-1a) */
export function seedFor(month: string): number {
  let h = 0x811c9dc5;
  for (const ch of 'liftrank:' + month) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function tierScore(t: TierInfo): number {
  return t.index * 3 + t.division;
}

export function buildMonthRecap(input: RecapInput): MonthRecap | null {
  const { month, now } = input;
  const { start, end } = monthRange(month);
  if (start > now) return null;
  const until = Math.min(end, now + 1);
  const partial = now < end;
  const exById = new Map(input.exercises.map((e) => [e.id, e]));
  const done = input.workouts.filter((w) => !w.deletedAt && w.endedAt);
  const inMonth = done.filter((w) => w.startedAt >= start && w.startedAt < until);
  const photos = (input.photos ?? []).filter((p) => !p.deletedAt);
  const monthPhotos = photos.filter((p) => p.date.startsWith(month + '-')).sort((a, b) => a.date.localeCompare(b.date) || a.takenAt - b.takenAt);
  if (!inMonth.length && !monthPhotos.length) return null;

  // Grundzahlen
  const days = new Set<string>();
  let minutes = 0;
  let volume = 0;
  let sets = 0;
  let reps = 0;
  const setsByEx = new Map<string, number>();
  const weekCount = new Map<string, number>();
  for (const w of inMonth) {
    days.add(localDay(w.startedAt));
    minutes += Math.min(MAX_WORKOUT_MS, Math.max(0, (w.endedAt ?? w.startedAt) - w.startedAt)) / 60_000;
    const wk = weekStart(w.startedAt);
    weekCount.set(wk, (weekCount.get(wk) ?? 0) + 1);
    for (const we of w.exercises) {
      for (const s of we.sets) {
        if (!s.done || s.type === 'warmup') continue;
        sets++;
        setsByEx.set(we.exerciseId, (setsByEx.get(we.exerciseId) ?? 0) + 1);
        if (s.reps != null) reps += s.reps;
        if (s.weight != null && s.reps != null) volume += s.weight * s.reps;
      }
    }
  }

  let favorite: MonthRecap['favorite'] = null;
  for (const [id, n] of setsByEx) {
    const ex = exById.get(id);
    if (!ex) continue;
    if (!favorite || n > favorite.sets || (n === favorite.sets && ex.name < favorite.name)) favorite = { exerciseId: id, name: ex.name, sets: n };
  }

  // Stärkste Verbesserung: bestes e1RM im Monat gegenüber dem besten davor (relativ)
  let improvement: MonthRecap['improvement'] = null;
  for (const id of setsByEx.keys()) {
    const ex = exById.get(id);
    if (!ex) continue;
    const eq = ex.equipmentId ? input.equipment[ex.equipmentId] : undefined;
    const ss = sessionsFor(ex, eq, done, input.bodyweights, input.profile.bodyweightKg).filter((x) => x.bestE1rm != null && x.date < until);
    const before = ss.filter((x) => x.date < start);
    const during = ss.filter((x) => x.date >= start);
    if (!during.length) continue;
    const bestDuring = Math.max(...during.map((x) => x.bestE1rm!));
    let from: number;
    let firstTime = false;
    if (before.length) from = Math.max(...before.map((x) => x.bestE1rm!));
    else {
      if (during.length < 2) continue;
      from = during[0].bestE1rm!;
      firstTime = true;
    }
    const gain = bestDuring - from;
    if (gain <= 0.05 || from <= 0) continue;
    const pct = gain / from;
    if (!improvement || pct > improvement.gainPct) improvement = { exerciseId: id, name: ex.name, fromKg: from, toKg: bestDuring, gainKg: gain, gainPct: pct, firstTime };
  }

  // Ränge: Stand vor dem Monat gegen Stand am Ende
  const ctx = (asOf: number): RankContext => ({
    exercises: input.exercises,
    equipment: input.equipment,
    workouts: input.workouts,
    bodyweights: input.bodyweights,
    profile: input.profile,
    mode: input.mode ?? input.profile.comparisonMode,
    asOf,
  });
  const before = computeOverview(ctx(start - 1));
  const after = computeOverview(ctx(until - 1));
  const rankUps: RankUp[] = [];
  let top: MonthRecap['top'] = null;
  for (const [id, r] of Object.entries(after.exercises)) {
    const ex = exById.get(id);
    if (!ex || !setsByEx.has(id)) continue;
    if (!top || r.elo > top.elo) top = { exerciseId: id, name: ex.name, elo: r.elo, tier: r.tier };
    const prev = before.exercises[id];
    const fromScore = prev ? tierScore(prev.tier) : -1;
    const steps = tierScore(r.tier) - fromScore;
    if (steps > 0) rankUps.push({ exerciseId: id, name: ex.name, from: prev ? prev.tier : null, to: r.tier, steps });
  }
  rankUps.sort((a, b) => b.steps - a.steps || tierScore(b.to) - tierScore(a.to) || a.name.localeCompare(b.name));
  // Neu gerankte Übungen zählen als ein Aufstieg (sonst würde „Eisen III auf Anhieb“ wie 3 Aufstiege wirken)
  const rankUpSteps = rankUps.reduce((a, r) => a + (r.from ? r.steps : 1), 0);

  let bestWeek: MonthRecap['bestWeek'] = null;
  for (const [wk, n] of weekCount) if (!bestWeek || n > bestWeek.workouts || (n === bestWeek.workouts && wk < bestWeek.start)) bestWeek = { start: wk, workouts: n };

  const coins = input.wallet.history.filter((h) => h.amount > 0 && h.at >= start && h.at < until).reduce((a, h) => a + h.amount, 0);

  // Fotos: Pose mit den meisten Bildern, erstes und letztes
  const photoDayCount = new Set(monthPhotos.map((p) => p.date)).size;
  let photoCompare: MonthRecap['photoCompare'] = null;
  if (monthPhotos.length) {
    const byPose = new Map<string, ProgressPhoto[]>();
    for (const p of monthPhotos) byPose.set(p.pose, [...(byPose.get(p.pose) ?? []), p]);
    const [pose, list] = [...byPose.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))[0];
    const first = list[0];
    const last = list[list.length - 1];
    photoCompare = { pose, firstId: first.id, lastId: last.id !== first.id && last.date !== first.date ? last.id : null };
  }

  let steps: MonthRecap['steps'] = null;
  if (input.steps) {
    let total = 0;
    let goalDays = 0;
    for (const [d, v] of Object.entries(input.steps.days)) {
      if (!d.startsWith(month + '-') || !v?.steps) continue;
      total += v.steps;
      if (v.steps >= input.steps.goal) goalDays++;
    }
    if (total > 0) steps = { total, goalDays };
  }

  return {
    month,
    monthName: monthName(month),
    year: Number(month.slice(0, 4)),
    partial,
    seed: seedFor(month),
    workouts: inMonth.length,
    trainingDays: days.size,
    totalMinutes: Math.round(minutes),
    volumeKg: Math.round(volume),
    sets,
    reps,
    favorite,
    improvement,
    rankUps,
    rankUpSteps,
    top,
    overall: { from: before.overall?.elo ?? null, to: after.overall?.elo ?? null },
    bestWeek,
    weekStreak: weekStreak(input.workouts, input.profile.streakTarget || 2, until - 1),
    coins,
    photoDays: photoDayCount,
    photoCompare,
    steps,
  };
}

/**
 * Welcher Rückblick wird auf der Startseite angeboten?
 * Vom 1. bis 14. eines Monats der abgeschlossene Vormonat (wenn er Daten hat), sonst keiner.
 * Den laufenden Monat („bisher“) kann man jederzeit über `openRecap(currentMonth)` ansehen.
 */
export function recapAvailable(input: Omit<RecapInput, 'month'>): { month: string; partial: false } | null {
  const d = new Date(input.now);
  if (d.getDate() > 14) return null;
  const prev = shiftMonth(monthOf(input.now), -1);
  return hasRecapData(input, prev) ? { month: prev, partial: false } : null;
}

/** Schnelle Prüfung ohne die teure Rang-Berechnung */
export function hasRecapData(input: Omit<RecapInput, 'month'>, month: string): boolean {
  const { start, end } = monthRange(month);
  if (input.workouts.some((w) => !w.deletedAt && w.endedAt && w.startedAt >= start && w.startedAt < end)) return true;
  return (input.photos ?? []).some((p) => !p.deletedAt && p.date.startsWith(month + '-'));
}

/** Anschauliche Vergleiche für bewegte Kilo – neutral und spielerisch */
export function volumeComparison(kg: number): string | null {
  const items: [number, string, string][] = [
    [150_000, 'Blauwal', 'Blauwale'],
    [5_000, 'Elefant', 'Elefanten'],
    [1_400, 'Kleinwagen', 'Kleinwagen'],
    [250, 'Konzertflügel', 'Konzertflügel'],
  ];
  for (const [w, one, many] of items) {
    const n = kg / w;
    if (n >= 1) {
      const r = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
      const s = r.toLocaleString('de-DE', { maximumFractionDigits: 1 });
      return `so viel wie ${s} ${r === 1 ? one : many}`;
    }
  }
  return null;
}

export function fmtMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export { DAY };
