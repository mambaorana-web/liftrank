/** Kleine Bausteine für Freunde & Vergleich */
import type { FriendCard, FriendEntry } from '../../social/types';

export function relTime(t: number, now = Date.now()): string {
  const m = Math.round((now - t) / 60_000);
  if (m < 2) return 'gerade eben';
  if (m < 60) return `vor ${m} Minuten`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? 'vor 1 Stunde' : `vor ${h} Stunden`;
  const d = Math.round(h / 24);
  if (d === 1) return 'gestern';
  if (d < 14) return `vor ${d} Tagen`;
  const w = Math.round(d / 7);
  if (w < 9) return `vor ${w} Wochen`;
  const mo = Math.round(d / 30);
  return mo <= 1 ? 'vor 1 Monat' : `vor ${mo} Monaten`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function friendLabel(f: FriendEntry): string {
  return f.nickname?.trim() || f.card.displayName || 'Freund';
}

/** Kleines rundes Profilbild (Bestenliste) */
export function MiniAvatar({ src, name, ring, size = 40 }: { src?: string; name: string; ring?: string; size?: number }) {
  return (
    <span className="fr-av" style={{ width: size, height: size, fontSize: size * 0.42, ['--av-ring' as string]: ring }} aria-hidden="true">
      {src ? <img src={src} alt="" draggable={false} /> : initials(name)}
    </span>
  );
}

const hex = (c: string) => /^#[0-9a-f]{6}$/i.test(c);
function dist(a: string, b: string): number {
  const p = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

/** Farben für zwei Kurven/Flächen: jeweils die erste Kartenfarbe – sind sie sich zu ähnlich, nimmt der Freund seine zweite bzw. Blau */
export function pairColors(me: FriendCard, friend: FriendCard): { me: string; friend: string } {
  const a = hex(me.cardColors[0]) ? me.cardColors[0] : '#ead7a8';
  let b = hex(friend.cardColors[0]) ? friend.cardColors[0] : '#8fb4ff';
  if (dist(a, b) < 90) b = hex(friend.cardColors[1]) && dist(a, friend.cardColors[1]) >= 90 ? friend.cardColors[1] : dist(a, '#8fb4ff') >= 90 ? '#8fb4ff' : '#ff8a6b';
  return { me: a, friend: b };
}
