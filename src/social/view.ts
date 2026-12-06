/**
 * Einheitliche Sicht für die Profilkarte (eigene und fremde Karten sehen gleich aus).
 */
import type { Overview } from '../ranking/engine';
import { computeBadges } from './badges';
import { defaultSocial, type CardSource } from './card';
import { sanitizeEquipped } from './cosmetics';
import { pick } from './compare';
import type { CompareMode, FriendCard, ProfileCardView } from './types';

/** Eigene Karte aus dem App-Zustand + aktueller Übersicht (im eingestellten Vergleichsmodus). */
export function myCardView(src: CardSource, overview: Overview, now = Date.now()): ProfileCardView {
  const social = src.profile.social ?? defaultSocial(src.profile, now);
  const overall = overview.overall;
  const computed = computeBadges({
    workouts: src.workouts,
    bestStreak: src.wallet.bestStreak,
    bestOverall: overall ? { tierIndex: overall.tier.index, date: now } : null,
    knownDates: social.badgeDates,
    now,
  });
  const chosen = social.badges.length ? computed.filter((b) => social.badges.includes(b.id)) : computed;
  const done = src.workouts.filter((w) => !w.deletedAt && w.endedAt);
  return {
    displayName: social.displayName || 'Athlet',
    friendId: social.friendId,
    status: social.status,
    about: social.about,
    cardColors: social.cardColors,
    equipped: sanitizeEquipped(social.equipped),
    avatar: src.profile.avatar,
    customBanner: social.equipped.banner === 'custom' ? social.customBanner : undefined,
    badges: chosen.slice(0, 6),
    showcase: social.showcase
      .map((id) => {
        const ex = src.exercises.find((e) => e.id === id);
        const r = overview.exercises[id];
        if (!ex || !r) return null;
        return { name: ex.name, weight: r.best.weight, reps: r.best.reps, elo: r.elo };
      })
      .filter((x): x is NonNullable<typeof x> => x != null)
      .slice(0, 3),
    overallElo: overall?.elo ?? null,
    workouts: done.length,
    streak: src.wallet.streak,
    memberSince: social.createdAt || src.profile.createdAt || now,
    isMe: true,
  };
}

/** Karte eines Freundes – Werte im Vergleichsmodus des Betrachters */
export function friendCardView(card: FriendCard, mode: CompareMode): ProfileCardView {
  return {
    displayName: card.displayName,
    friendId: card.friendId,
    status: card.status,
    about: card.about,
    cardColors: card.cardColors,
    equipped: sanitizeEquipped(card.equipped),
    avatar: card.avatar,
    customBanner: card.customBanner,
    badges: card.badges.slice(0, 6),
    showcase: card.showcase
      .map((id) => card.exercises.find((e) => e.id === id))
      .filter((e): e is NonNullable<typeof e> => e != null)
      .map((e) => ({ name: e.name, weight: e.weight, reps: e.reps, elo: pick(e.elo, mode) }))
      .slice(0, 3),
    overallElo: pick(card.overall, mode),
    workouts: card.stats.workouts,
    streak: card.stats.streak,
    memberSince: card.stats.memberSince,
    updatedAt: card.updatedAt,
    isMe: false,
  };
}
