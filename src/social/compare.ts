/**
 * Vergleich zweier Profilkarten (Auftrag §3.3) – reine Funktionen.
 * Übungen werden über den standardsKey zugeordnet, sonst über den normalisierten Namen.
 */
import { MUSCLE_GROUPS, type MuscleGroup } from '../data/types';
import type { CardExercise, CompareMode, DualElo, FriendCard } from './types';

const DAY = 86_400_000;

export const pick = (d: DualElo | undefined, mode: CompareMode): number | null => (d ? d[mode] : null) ?? null;

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Schlüssel, unter dem eine Übung bei beiden gleich heißt */
export function exerciseKey(e: Pick<CardExercise, 'name' | 'standardsKey'>): string {
  return e.standardsKey ? `k:${e.standardsKey}` : `n:${normalizeName(e.name)}`;
}

function findMatch(e: CardExercise, list: CardExercise[]): CardExercise | undefined {
  if (e.standardsKey) {
    const byKey = list.find((x) => x.standardsKey === e.standardsKey);
    if (byKey) return byKey;
  }
  const n = normalizeName(e.name);
  return list.find((x) => normalizeName(x.name) === n);
}

export type Leader = 'me' | 'friend' | 'tie';

export interface ExerciseComparison {
  key: string;
  name: string;
  me: CardExercise;
  friend: CardExercise;
  meElo: number | null;
  friendElo: number | null;
  leader: Leader;
}

export interface Point {
  t: number;
  elo: number;
}

export type CompareScope = { kind: 'overall' } | { kind: 'group'; id: MuscleGroup | string } | { kind: 'exercise'; key: string };

export interface Comparison {
  mode: CompareMode;
  overall: { me: number | null; friend: number | null; diff: number | null };
  muscles: { id: MuscleGroup; label: string; me: number | null; friend: number | null }[];
  exercises: ExerciseComparison[];
  leadCount: { me: number; friend: number; tie: number; total: number };
  history: { me: Point[]; friend: Point[] };
  progress4w: { me: number | null; friend: number | null };
  stats: { me: FriendCard['stats']; friend: FriendCard['stats'] };
}

function leaderOf(a: number | null, b: number | null, ea: number, eb: number): Leader {
  if (a != null && b != null && a !== b) return a > b ? 'me' : 'friend';
  // gleiche Elo (z. B. beide am 2000-Deckel) oder ohne Elo: geschätztes 1RM entscheidet
  return ea > eb ? 'me' : ea < eb ? 'friend' : 'tie';
}

export function commonExercises(me: FriendCard, friend: FriendCard, mode: CompareMode): ExerciseComparison[] {
  const out: ExerciseComparison[] = [];
  const used = new Set<CardExercise>();
  for (const e of me.exercises) {
    const f = findMatch(
      e,
      friend.exercises.filter((x) => !used.has(x)),
    );
    if (!f) continue;
    used.add(f);
    const meElo = pick(e.elo, mode);
    const friendElo = pick(f.elo, mode);
    out.push({ key: exerciseKey(e), name: e.name, me: e, friend: f, meElo, friendElo, leader: leaderOf(meElo, friendElo, e.e1rm, f.e1rm) });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

function series(card: FriendCard, mode: CompareMode, scope: CompareScope, matchedFrom?: CardExercise): Point[] {
  if (scope.kind === 'overall') return card.history.map((h) => ({ t: h.t, elo: pick(h.overall, mode) })).filter((p): p is Point => p.elo != null);
  if (scope.kind === 'group') return card.history.map((h) => ({ t: h.t, elo: pick(h.muscles[scope.id], mode) })).filter((p): p is Point => p.elo != null);
  const ex = matchedFrom ? findMatch(matchedFrom, card.exercises) : card.exercises.find((e) => exerciseKey(e) === scope.key);
  return (ex?.history ?? []).map((h) => ({ t: h.t, elo: h[mode] })).filter((p): p is Point => p.elo != null);
}

/** Elo-Kurven beider für Gesamt, eine Muskelgruppe oder eine gemeinsame Übung */
export function historyFor(me: FriendCard, friend: FriendCard, mode: CompareMode, scope: CompareScope): { me: Point[]; friend: Point[] } {
  if (scope.kind !== 'exercise') return { me: series(me, mode, scope), friend: series(friend, mode, scope) };
  const mine = me.exercises.find((e) => exerciseKey(e) === scope.key) ?? friend.exercises.find((e) => exerciseKey(e) === scope.key);
  if (!mine) return { me: [], friend: [] };
  return { me: series(me, mode, scope, mine), friend: series(friend, mode, scope, mine) };
}

/** Elo-Zuwachs der letzten 4 Wochen (aus dem Wochen-Verlauf, bezogen auf den Stand der Karte) */
export function progress4w(points: Point[], asOf: number): number | null {
  if (points.length < 2) return null;
  const last = points[points.length - 1];
  const cut = Math.min(asOf, last.t) - 28 * DAY;
  let base = points[0];
  for (const p of points) if (p.t <= cut + DAY) base = p;
  if (base === last) return null;
  return last.elo - base.elo;
}

export function compareProfiles(me: FriendCard, friend: FriendCard, mode: CompareMode): Comparison {
  const exercises = commonExercises(me, friend, mode);
  const lead = { me: 0, friend: 0, tie: 0, total: exercises.length };
  for (const e of exercises) lead[e.leader]++;
  const om = pick(me.overall, mode);
  const of = pick(friend.overall, mode);
  const history = historyFor(me, friend, mode, { kind: 'overall' });
  return {
    mode,
    overall: { me: om, friend: of, diff: om != null && of != null ? om - of : null },
    muscles: MUSCLE_GROUPS.map((g) => ({ id: g.id, label: g.label, me: pick(me.muscles[g.id], mode), friend: pick(friend.muscles[g.id], mode) })),
    exercises,
    leadCount: lead,
    history,
    progress4w: { me: progress4w(history.me, me.updatedAt), friend: progress4w(history.friend, friend.updatedAt) },
    stats: { me: me.stats, friend: friend.stats },
  };
}

export interface LeaderboardRow {
  friendId: string;
  name: string;
  isMe: boolean;
  elo: number;
  rank: number;
}

/** Bestenliste unter Freunden: Gesamt-Elo oder eine Übung (per exerciseKey bzw. Name zugeordnet) */
export function leaderboard(me: FriendCard, friends: FriendCard[], mode: CompareMode, scope: { kind: 'overall' } | { kind: 'exercise'; key: string } = { kind: 'overall' }): LeaderboardRow[] {
  const ref = scope.kind === 'exercise' ? (me.exercises.find((e) => exerciseKey(e) === scope.key) ?? friends.flatMap((f) => f.exercises).find((e) => exerciseKey(e) === scope.key)) : undefined;
  const rows: Omit<LeaderboardRow, 'rank'>[] = [];
  for (const c of [me, ...friends.filter((f) => f.friendId !== me.friendId)]) {
    let elo: number | null;
    if (scope.kind === 'overall') elo = pick(c.overall, mode);
    else {
      const ex = ref ? findMatch(ref, c.exercises) : undefined;
      elo = ex ? pick(ex.elo, mode) : null;
    }
    if (elo != null) rows.push({ friendId: c.friendId, name: c.displayName, isMe: c === me, elo });
  }
  rows.sort((a, b) => b.elo - a.elo || (a.isMe ? -1 : 1));
  let rank = 0;
  let prev: number | null = null;
  return rows.map((r, i) => {
    if (r.elo !== prev) rank = i + 1;
    prev = r.elo;
    return { ...r, rank };
  });
}
