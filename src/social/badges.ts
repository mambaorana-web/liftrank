/**
 * Abzeichen der Profilkarte – werden aus den Daten berechnet, nicht gekauft (Auftrag §2.1 Nr. 5).
 * Datum = Zeitpunkt des ersten Erreichens, soweit aus den Daten ableitbar; sonst `now`
 * (der Store hält das erste Datum in profile.social.badgeDates fest).
 */
import type { Workout } from '../data/types';
import { estimate1RM } from '../ranking/e1rm';
import { TIERS } from '../ranking/tiers';
import type { BadgeDef } from './types';

export const BADGES: BadgeDef[] = [
  ...TIERS.map((t) => ({ id: `tier:${t.id}`, name: `Gesamtrang ${t.name}`, desc: `Gesamtrang ${t.name} erreicht.`, icon: `tier:${t.id}` })),
  { id: 'serie7', name: 'Eine Woche dabei', desc: 'Serie von 7 Tagen in Folge.', icon: '🔥' },
  { id: 'serie30', name: 'Ein Monat dabei', desc: 'Serie von 30 Tagen in Folge.', icon: '🔥' },
  { id: 'serie100', name: 'Hundert Tage', desc: 'Serie von 100 Tagen in Folge.', icon: '🔥' },
  { id: 'training10', name: '10 Trainings', desc: '10 Trainings abgeschlossen.', icon: '🏋️' },
  { id: 'training50', name: '50 Trainings', desc: '50 Trainings abgeschlossen.', icon: '🏋️' },
  { id: 'training100', name: '100 Trainings', desc: '100 Trainings abgeschlossen.', icon: '🏆' },
  { id: 'erster-pr', name: 'Erster Rekord', desc: 'Zum ersten Mal einen eigenen Bestwert übertroffen.', icon: '⭐' },
  { id: 'tonnen1', name: 'Erste Tonne', desc: '1 Tonne in Arbeitssätzen bewegt.', icon: '⚙️' },
  { id: 'tonnen10', name: '10 Tonnen', desc: '10 Tonnen in Arbeitssätzen bewegt.', icon: '⚙️' },
  { id: 'tonnen100', name: '100 Tonnen', desc: '100 Tonnen in Arbeitssätzen bewegt.', icon: '🦾' },
  { id: 'fruehaufsteher', name: 'Frühaufsteher', desc: 'Ein Training vor 7 Uhr begonnen.', icon: '🌅' },
  { id: 'nachteule', name: 'Nachteule', desc: 'Ein Training nach 22 Uhr begonnen.', icon: '🌙' },
];

export function badge(id: string): BadgeDef | undefined {
  return BADGES.find((b) => b.id === id);
}

export interface BadgeInput {
  workouts: Workout[];
  /** beste Login-Serie (wallet.bestStreak) */
  bestStreak: number;
  /** höchster erreichter Gesamtrang mit Datum (null = keiner) */
  bestOverall: { tierIndex: number; date: number } | null;
  /** schon festgehaltene Erst-Daten (profile.social.badgeDates) */
  knownDates?: Record<string, number>;
  now?: number;
}

/** Volumen eines Satzes in kg (nur Arbeits-, Drop- und Versagenssätze, abgehakt) */
function setVolume(s: Workout['exercises'][number]['sets'][number]): number {
  if (s.type === 'warmup' || !s.done || s.singleArm) return 0;
  return s.weight != null && s.reps != null && s.weight > 0 && s.reps > 0 ? s.weight * s.reps : 0;
}

/** Alle verdienten Abzeichen, sortiert nach Datum (neueste zuerst). Beim Gesamtrang nur der höchste. */
export function computeBadges(input: BadgeInput): { id: string; date: number }[] {
  const now = input.now ?? Date.now();
  const known = input.knownDates ?? {};
  const out: { id: string; date: number }[] = [];
  const add = (id: string, date: number) => out.push({ id, date: known[id] ?? date });

  if (input.bestOverall && input.bestOverall.tierIndex >= 0) {
    const t = TIERS[Math.min(input.bestOverall.tierIndex, TIERS.length - 1)];
    add(`tier:${t.id}`, input.bestOverall.date);
  }
  for (const [days, id] of [[7, 'serie7'], [30, 'serie30'], [100, 'serie100']] as const) if (input.bestStreak >= days) add(id, now);

  const done = input.workouts.filter((w) => !w.deletedAt && w.endedAt).sort((a, b) => a.startedAt - b.startedAt);
  for (const [n, id] of [[10, 'training10'], [50, 'training50'], [100, 'training100']] as const) if (done.length >= n) add(id, done[n - 1].endedAt ?? done[n - 1].startedAt);

  let tonnes = 0;
  const tonneMarks: [number, string][] = [[1, 'tonnen1'], [10, 'tonnen10'], [100, 'tonnen100']];
  let early: number | null = null;
  let late: number | null = null;
  let firstPr: number | null = null;
  const best = new Map<string, number>();
  for (const w of done) {
    const at = w.endedAt ?? w.startedAt;
    const h = new Date(w.startedAt).getHours();
    if (early == null && h < 7) early = at;
    if (late == null && h >= 22) late = at;
    for (const we of w.exercises) {
      let sessionBest = 0;
      for (const s of we.sets) {
        const v = setVolume(s);
        if (!v) continue;
        const before = tonnes;
        tonnes += v / 1000;
        for (const [t, id] of tonneMarks) if (before < t && tonnes >= t) add(id, at);
        const e = estimate1RM(s.weight as number, s.reps as number);
        if (e) sessionBest = Math.max(sessionBest, e.e1rm);
      }
      if (!sessionBest) continue;
      const prev = best.get(we.exerciseId);
      if (prev != null && sessionBest > prev + 1e-9 && firstPr == null) firstPr = at;
      if (prev == null || sessionBest > prev) best.set(we.exerciseId, sessionBest);
    }
  }
  if (firstPr != null) add('erster-pr', firstPr);
  if (early != null) add('fruehaufsteher', early);
  if (late != null) add('nachteule', late);
  return out.sort((a, b) => b.date - a.date);
}

/** Bewegte Tonnen (Arbeitssätze) – auch für die Kennzahlen der Karte */
export function totalTonnes(workouts: Workout[]): number {
  let kg = 0;
  for (const w of workouts) if (!w.deletedAt && w.endedAt) for (const we of w.exercises) for (const s of we.sets) kg += setVolume(s);
  return Math.round(kg / 100) / 10;
}
