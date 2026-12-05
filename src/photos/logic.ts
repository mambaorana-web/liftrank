/**
 * Fortschrittsfotos – reine Rechenregeln (ohne DOM, voll getestet in tests/photos.test.ts).
 * Leitplanken: Coins belohnen das Dranbleiben (ein Foto-Tag), nie eine Veränderung am Körper.
 */
import type { PhotoPose, ProgressPhoto } from './types';

const DAY = 86_400_000;

/** Coins für das erste Foto eines Tages */
export const PHOTO_COINS = 5;
/** Einmalige Boni für Foto-Tage insgesamt */
export const PHOTO_MILESTONES = [
  { days: 7, coins: 15 },
  { days: 30, coins: 50 },
  { days: 100, coins: 150 },
] as const;
/** Tage in „Zuletzt gelöscht“, bevor ein Foto endgültig verschwindet */
export const PHOTO_TRASH_DAYS = 30;
/** Mindestzahl Foto-Tage pro Woche für die Foto-Serie */
export const PHOTO_WEEK_TARGET = 3;

export function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

const alive = (p: ProgressPhoto) => !p.deletedAt;

/**
 * Coins für ein neues Foto: nur wenn es von heute ist und heute noch nicht belohnt wurde.
 * Gebucht wird pro Datum – Löschen und neu Aufnehmen bringt am selben Tag nichts.
 * Aus der Mediathek: zählt nur mit Datum = heute (sonst ließen sich 100 Tage rückwirkend nachtragen).
 */
export function photoCoinsFor(o: { today: string; photoDate: string; fromLibrary?: boolean; coinDates: readonly string[] }): number {
  if (o.photoDate !== o.today) return 0;
  if (o.coinDates.includes(o.today)) return 0;
  return PHOTO_COINS;
}

/** Verschiedene Tage mit (nicht gelöschtem) Foto, aufsteigend */
export function photoDays(photos: readonly ProgressPhoto[]): string[] {
  return [...new Set(photos.filter(alive).map((p) => p.date))].sort();
}

/** „Tag n deines Wegs“: Anzahl Foto-Tage bis einschließlich `date` */
export function dayNumber(photos: readonly ProgressPhoto[], date: string): number {
  return photoDays(photos).filter((d) => d <= date).length;
}

/** Montag der Woche (lokal) als JJJJ-MM-TT */
export function weekStart(iso: string): string {
  const d = parseLocal(iso);
  const dow = (d.getDay() + 6) % 7; // Mo = 0
  d.setDate(d.getDate() - dow);
  return localDate(d);
}

/**
 * Foto-Serie: Wochen in Folge (Mo–So) mit mindestens 3 Foto-Tagen.
 * Die laufende Woche zählt mit, sobald sie 3 hat – sonst wird ab der Vorwoche gezählt (die Woche läuft ja noch).
 */
export function photoWeekStreak(photos: readonly ProgressPhoto[], now: Date = new Date()): number {
  const perWeek = new Map<string, number>();
  for (const d of photoDays(photos)) {
    const w = weekStart(d);
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
  }
  const cur = parseLocal(weekStart(localDate(now)));
  let streak = 0;
  if ((perWeek.get(localDate(cur)) ?? 0) >= PHOTO_WEEK_TARGET) streak++;
  const w = new Date(cur);
  for (;;) {
    w.setDate(w.getDate() - 7);
    if ((perWeek.get(localDate(w)) ?? 0) >= PHOTO_WEEK_TARGET) streak++;
    else break;
  }
  return streak;
}

/** Meilenstein, der beim Sprung von prevDays auf newDays Foto-Tage erreicht und noch nicht bezahlt wurde */
export function milestoneReached(prevDays: number, newDays: number, paid: readonly number[]): { days: number; coins: number } | null {
  for (const m of PHOTO_MILESTONES) {
    if (prevDays < m.days && newDays >= m.days && !paid.includes(m.days)) return { days: m.days, coins: m.coins };
  }
  return null;
}

/** Rückblick: Foto derselben Pose, das am nächsten an „heute − days“ liegt (höchstens ±tolerance Tage) */
export function findLookback(photos: readonly ProgressPhoto[], pose: PhotoPose, today: string, days: number, tolerance = 2): ProgressPhoto | null {
  const target = parseLocal(today).getTime() - days * DAY;
  let best: ProgressPhoto | null = null;
  let bestDiff = Infinity;
  for (const p of photos) {
    if (!alive(p) || p.pose !== pose) continue;
    const diff = Math.abs(Math.round((parseLocal(p.date).getTime() - target) / DAY));
    if (diff > tolerance) continue;
    if (diff < bestDiff || (diff === bestDiff && best && p.takenAt > best.takenAt)) {
      best = p;
      bestDiff = diff;
    }
  }
  return best;
}

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** Galerie-Gruppen nach Monat, neueste zuerst (innerhalb des Monats ebenfalls neueste zuerst) */
export function groupByMonth(photos: readonly ProgressPhoto[]): { key: string; label: string; photos: ProgressPhoto[] }[] {
  const sorted = photos.filter(alive).sort((a, b) => (a.date === b.date ? b.takenAt - a.takenAt : a.date < b.date ? 1 : -1));
  const out: { key: string; label: string; photos: ProgressPhoto[] }[] = [];
  for (const p of sorted) {
    const key = p.date.slice(0, 7);
    let g = out[out.length - 1];
    if (!g || g.key !== key) {
      const [y, m] = key.split('-').map(Number);
      g = { key, label: `${MONTHS[m - 1]} ${y}`, photos: [] };
      out.push(g);
    }
    g.photos.push(p);
  }
  return out;
}

/** Gelöschte Fotos, deren 30 Tage in „Zuletzt gelöscht“ vorbei sind */
export function purgeable(photos: readonly ProgressPhoto[], now: number = Date.now()): ProgressPhoto[] {
  return photos.filter((p) => p.deletedAt != null && now - p.deletedAt >= PHOTO_TRASH_DAYS * DAY);
}

/** Größe mit langer Kante ≤ max (nie vergrößern), ganze Pixel */
export function fitSize(w: number, h: number, max: number): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

export interface NormRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Zuschnitt in Quell-Pixeln. Ohne `crop`: größtmöglicher mittiger Ausschnitt im Seitenverhältnis `aspect` (Breite/Höhe).
 * Mit `crop` (normalisiert 0–1): wird auf das Bild begrenzt.
 */
export function cropRect(srcW: number, srcH: number, aspect = 3 / 4, crop?: NormRect | null): { sx: number; sy: number; sw: number; sh: number } {
  if (crop) {
    const x = Math.min(Math.max(crop.x, 0), 1);
    const y = Math.min(Math.max(crop.y, 0), 1);
    const w = Math.min(Math.max(crop.w, 0.01), 1 - x);
    const h = Math.min(Math.max(crop.h, 0.01), 1 - y);
    return { sx: Math.round(x * srcW), sy: Math.round(y * srcH), sw: Math.max(1, Math.round(w * srcW)), sh: Math.max(1, Math.round(h * srcH)) };
  }
  let sw = srcW;
  let sh = Math.round(srcW / aspect);
  if (sh > srcH) {
    sh = srcH;
    sw = Math.round(srcH * aspect);
  }
  return { sx: Math.round((srcW - sw) / 2), sy: Math.round((srcH - sh) / 2), sw, sh };
}

/** Kurzform der ID für Dateinamen */
export function shortId(id: string): string {
  return id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'foto';
}

/** Dateiname im Foto-Export: JJJJ-MM-TT_pose_kurzid.jpg */
export function photoFileName(p: Pick<ProgressPhoto, 'date' | 'pose' | 'id'>): string {
  const pose = p.pose.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'foto';
  return `${p.date}_${pose}_${shortId(p.id)}.jpg`;
}
