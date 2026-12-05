/**
 * Prognose: Wann erreichst du die nächste Stufe, wenn du so weitermachst wie bisher?
 *
 * Grundlage ist der Verlauf des geschätzten 1RM (bester Satz je Training, Eingabe-Einheiten) der letzten 8 Wochen.
 * Ausreißer nach unten (schlechter Tag, nur leichte Sätze) sollen die Prognose nicht kaputt machen – deshalb wird
 * nicht jeder Wert genommen, sondern die laufende Bestleistung (Hüllkurve). Durch diese Punkte geht eine
 * Ausgleichsgerade (kleinste Quadrate); ihre Steigung ist dein Tempo in kg pro Woche.
 */

const DAY = 86_400_000;
const WEEK = 7 * DAY;

export interface ForecastPoint {
  date: number;
  e1rm: number;
}

export type Forecast =
  | { kind: 'eta'; perWeek: number; weeks: number; date: number }
  | { kind: 'slow'; perWeek: number }
  | { kind: 'notEnough'; needed: number };

export const FORECAST_LOOKBACK_DAYS = 56;
const MIN_POINTS = 3;
const MIN_SPAN_DAYS = 10;
const MAX_WEEKS = 52;

/** Steigung (pro ms) und Achsenabschnitt der Ausgleichsgeraden */
export function linearFit(pts: { x: number; y: number }[]): { slope: number; intercept: number } {
  const n = pts.length;
  const mx = pts.reduce((a, p) => a + p.x, 0) / n;
  const my = pts.reduce((a, p) => a + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  return { slope, intercept: my - slope * mx };
}

/**
 * @param points  bester e1RM je Training (beliebige Reihenfolge)
 * @param delta   fehlende kg bis zur nächsten Stufe (aus ExerciseRank.next.delta)
 */
export function forecastNext(points: ForecastPoint[], delta: number, now = Date.now()): Forecast {
  const recent = points.filter((p) => p.date <= now && p.date >= now - FORECAST_LOOKBACK_DAYS * DAY && p.e1rm > 0).sort((a, b) => a.date - b.date);
  const span = recent.length ? (recent[recent.length - 1].date - recent[0].date) / DAY : 0;
  if (recent.length < MIN_POINTS || span < MIN_SPAN_DAYS) return { kind: 'notEnough', needed: Math.max(0, MIN_POINTS - recent.length) };
  let best = 0;
  const hull = recent.map((p) => {
    best = Math.max(best, p.e1rm);
    return { x: p.date, y: best };
  });
  const perWeek = linearFit(hull).slope * WEEK;
  // unter 0,1 kg pro Woche ist das kein messbarer Trend mehr
  if (perWeek < 0.1) return { kind: 'slow', perWeek: Math.max(0, perWeek) };
  const weeks = Math.max(0, delta) / perWeek;
  if (weeks > MAX_WEEKS) return { kind: 'slow', perWeek };
  return { kind: 'eta', perWeek, weeks, date: now + weeks * WEEK };
}

/** „in etwa 3 Wochen“, „in etwa 2 Monaten“, „in den nächsten Tagen“ */
export function fmtEta(weeks: number): string {
  if (weeks < 1) return 'in den nächsten Tagen';
  if (weeks < 1.5) return 'in etwa 1 Woche';
  if (weeks < 8) return `in etwa ${Math.round(weeks)} Wochen`;
  const months = Math.round(weeks / 4.35);
  return `in etwa ${months} ${months === 1 ? 'Monat' : 'Monaten'}`;
}
