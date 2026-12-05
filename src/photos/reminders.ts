/**
 * Zeitplan der Foto-Erinnerungen („Mein Weg“) – reine Rechenfunktion, geplant wird in src/native/bridge.ts.
 * IDs 4900–4906 sind dafür reserviert (eine je Tag der nächsten Woche).
 */
import type { PhotoSettings } from './types';

export const PHOTO_REMINDER_IDS = [4900, 4901, 4902, 4903, 4904, 4905, 4906] as const;

function parseTime(t: string): { h: number; m: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return { h: 19, m: 0 };
  return { h: Math.min(23, Math.max(0, Number(m[1]))), m: Math.min(59, Math.max(0, Number(m[2]))) };
}

/**
 * Zeitpunkte der nächsten Erinnerungen (lokale Zeit; DST-sicher, weil jeder Tag über den Date-Konstruktor
 * mit Jahr/Monat/Tag/Stunde/Minute gebildet wird statt über „+ 24 h“).
 *  - 'aus' / 'training': keine Mitteilung (nach dem Training erinnert nur die Karte in der Zusammenfassung)
 *  - 'taeglich': je eine Mitteilung an den nächsten 7 Tagen; heute nur, wenn noch kein Foto und die Uhrzeit noch kommt
 *  - 'woechentlich': der nächste passende Wochentag; heute nur, wenn noch kein Foto und die Uhrzeit noch kommt
 */
export function photoReminderTimes(settings: Pick<PhotoSettings, 'reminder' | 'time' | 'weekday'>, opts: { hasPhotoToday: boolean; now?: number }): { id: number; at: number }[] {
  const now = opts.now ?? Date.now();
  if (settings.reminder !== 'taeglich' && settings.reminder !== 'woechentlich') return [];
  const { h, m } = parseTime(settings.time);
  const base = new Date(now);
  const at = (offset: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset, h, m, 0, 0).getTime();
  const todayOk = !opts.hasPhotoToday && at(0) > now;
  const out: { id: number; at: number }[] = [];
  if (settings.reminder === 'taeglich') {
    let i = 0;
    for (let d = todayOk ? 0 : 1; out.length < 7; d++) out.push({ id: PHOTO_REMINDER_IDS[i++], at: at(d) });
    return out;
  }
  const wd = ((Math.round(settings.weekday) % 7) + 7) % 7;
  for (let d = 0; d <= 7; d++) {
    if (d === 0 && !todayOk) continue;
    if (new Date(at(d)).getDay() === wd) return [{ id: PHOTO_REMINDER_IDS[0], at: at(d) }];
  }
  return [];
}
