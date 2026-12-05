/** Daten für die Home-Bildschirm-Widgets der iOS-App (Rang, Serie, Schritte). */
import { rankCtx } from '../app/hooks';
import type { AppState } from '../app/store';
import { computeOverview } from '../ranking/engine';
import { tierFor } from '../ranking/tiers';
import { dayNumber } from '../rewards/schedule';
import { CATALOG } from '../rewards/catalog';
import type { Overview } from '../ranking/engine';

export interface WidgetSnapshot {
  hasRank: boolean;
  elo: number;
  tier: string;
  progress: number;
  streak: number;
  coins: number;
  steps: number;
  goal: number;
  /** Ablauf der App-Signatur (ms) – das Widget warnt ab 2 Tagen vorher */
  expires: number | null;
  /** im Shop gekaufte Widgets (ringe, ziel, uhr) – nur diese zeigen auf dem Home-Bildschirm ihren Inhalt */
  owned: string[];
  /** Preise der Shop-Widgets für den Hinweis „Im Shop freischalten“ */
  prices: Record<string, number>;
  rings: WeekRing[];
  goals: NextGoalItem[];
  /** Rangfarbe (Hex) für Uhr/Zeiger */
  tierColor: string;
}

export interface WeekRing {
  label: string;
  v: number;
  goal: number;
  color: string;
}

export interface NextGoalItem {
  name: string;
  tier: string;
  next: string;
  delta: number;
  progress: number;
  color: string;
}

export const RING_COLORS = ['#EAD7A8', '#5fd6c9', '#ff7a4d'] as const;

function weekStartMs(now: Date): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

/** Wochenringe: Trainings, Arbeitssätze, Login-Tage dieser Woche (gleiche Rechnung wie das Widget in der App). */
export function weekRings(s: AppState, now = new Date()): WeekRing[] {
  const ws = weekStartMs(now);
  const done = s.workouts.filter((w) => !w.deletedAt && w.endedAt && w.startedAt >= ws);
  const sets = done.reduce((a, w) => a + w.exercises.reduce((b, we) => b + we.sets.filter((x) => x.type !== 'warmup').length, 0), 0);
  const today = localDate(now);
  const mondayIdx = dayNumber(localDate(new Date(ws)));
  const last = s.wallet.lastClaimDate ? dayNumber(s.wallet.lastClaimDate) : -1;
  const daysThisWeek = last >= mondayIdx && dayNumber(today) - last <= 1 ? Math.min(s.wallet.streak, last - mondayIdx + 1) : 0;
  return [
    { label: 'Trainings', v: done.length, goal: s.profile.streakTarget, color: RING_COLORS[0] },
    { label: 'Arbeitssätze', v: sets, goal: 40, color: RING_COLORS[1] },
    { label: 'Login-Tage', v: daysThisWeek, goal: 7, color: RING_COLORS[2] },
  ];
}

/** Die drei Übungen, die ihrer nächsten Stufe (relativ) am nächsten sind. */
export function nextGoals(s: AppState, ov: Overview): NextGoalItem[] {
  return s.exercises
    .map((e) => ({ e, r: ov.exercises[e.id] }))
    .filter((x) => x.r?.next && x.r.next.delta > 0)
    .sort((a, b) => a.r!.next!.delta / a.r!.best.e1rm - b.r!.next!.delta / b.r!.best.e1rm)
    .slice(0, 3)
    .map(({ e, r }) => ({
      name: e.name,
      tier: r!.tier.label,
      next: r!.next!.label,
      delta: Math.round(r!.next!.delta * 10) / 10,
      progress: Math.round(r!.tier.progress * 100) / 100,
      color: r!.tier.tier.color,
    }));
}

function localDate(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function buildWidgetSnapshot(s: AppState, now = new Date()): WidgetSnapshot {
  const ov = computeOverview(rankCtx(s));
  const overall = ov.overall;
  const info = overall ? tierFor(overall.elo) : null;
  return {
    hasRank: !!overall,
    elo: overall?.elo ?? 0,
    tier: info?.label ?? 'Noch kein Rang',
    progress: info ? Math.round(info.progress * 100) / 100 : 0,
    streak: s.wallet.streak,
    coins: s.wallet.coins,
    steps: s.steps.days[localDate(now)]?.steps ?? 0,
    goal: s.steps.goal,
    expires: s.signatureExpires ?? null,
    owned: CATALOG.filter((it) => it.kind === 'widget' && s.wallet.owned.includes(it.id)).map((it) => it.id),
    prices: Object.fromEntries(CATALOG.filter((it) => it.kind === 'widget').map((it) => [it.id, it.price])),
    rings: weekRings(s, now),
    goals: nextGoals(s, ov),
    tierColor: info?.tier.color ?? '#7b8494',
  };
}
