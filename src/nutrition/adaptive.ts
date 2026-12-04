/**
 * Gewichtstrend und adaptiver Energieverbrauch (MacroFactor-Prinzip, eigene Umsetzung).
 *  - Anzeige-Trend: exponentiell geglättet, α zeitabhängig (1 − 0,9^Tage seit letzter Wiegung) – seltenes Wiegen hinkt nicht hinterher
 *  - Beobachteter Verbrauch = Ø Zufuhr − (Steigung der Regressionsgeraden aller Wiegungen im Fenster × 7.700)
 *  - Mischung mit der Formel je nach Datenmenge, begrenzt auf 75–130 % der Formel
 */
import { KCAL_PER_KG_BODY } from './energy';

export const ALPHA = 0.1;
export const WINDOW_DAYS = 28;
/** Mindestens 8 Wiegungen über ≥ 14 Tage, sonst ist die Steigung zu unsicher. */
export const MIN_WEIGH_INS = 8;

/** Steigung (kg pro Tag) der Ausgleichsgeraden. */
export function slopePerDay(pts: { x: number; y: number }[]): number {
  const n = pts.length;
  if (n < 2) return 0;
  const mx = pts.reduce((a, p) => a + p.x, 0) / n;
  const my = pts.reduce((a, p) => a + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  return den > 0 ? num / den : 0;
}

const DAY = 86_400_000;
const toDay = (iso: string) => Math.round(Date.parse(iso + 'T12:00:00Z') / DAY);
const fromDay = (d: number) => new Date(d * DAY).toISOString().slice(0, 10);

/** Trend je Kalendertag (ab der ersten Wiegung bis `until`). */
export function weightTrend(weights: { date: string; kg: number }[], until: string): Map<string, number> {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const out = new Map<string, number>();
  if (!sorted.length) return out;
  const byDay = new Map(sorted.map((w) => [toDay(w.date), w.kg]));
  let trend = sorted[0].kg;
  let last = toDay(sorted[0].date);
  for (let d = toDay(sorted[0].date); d <= toDay(until); d++) {
    const w = byDay.get(d);
    if (w != null) {
      const a = 1 - Math.pow(1 - ALPHA, Math.max(1, d - last));
      trend = trend + a * (w - trend);
      last = d;
    }
    out.set(fromDay(d), trend);
  }
  return out;
}

export interface Adaptive {
  observed: number | null;
  blended: number;
  confidence: number; // 0–1
  loggedDays: number;
  weighIns: number;
  trendChangeKg: number | null;
  days: number;
  avgIntake: number | null;
}

export function adaptiveTdee(
  weights: { date: string; kg: number }[],
  intakeByDay: Map<string, number>,
  formula: number,
  today: string,
  kcalTarget: number,
): Adaptive {
  const end = toDay(today) - 1; // heute ist noch nicht vollständig
  const start = end - WINDOW_DAYS + 1;
  const trend = weightTrend(weights, fromDay(end));
  const inWin = weights.filter((w) => toDay(w.date) >= start && toDay(w.date) <= end);
  // Tage mit plausibel vollständigem Tagebuch (≥ 50 % des Ziels)
  const intakeDays: number[] = [];
  for (let d = start; d <= end; d++) {
    const k = intakeByDay.get(fromDay(d));
    if (k != null && k >= kcalTarget * 0.5) intakeDays.push(k);
  }
  const firstTrendDay = [...trend.keys()][0];
  const effStart = firstTrendDay ? Math.max(start, toDay(firstTrendDay)) : start;
  const days = end - effStart;
  const tStart = trend.get(fromDay(effStart));
  const tEnd = trend.get(fromDay(end));
  const base: Adaptive = { observed: null, blended: formula, confidence: 0, loggedDays: intakeDays.length, weighIns: inWin.length, trendChangeKg: tStart != null && tEnd != null ? tEnd - tStart : null, days, avgIntake: intakeDays.length ? intakeDays.reduce((a, b) => a + b, 0) / intakeDays.length : null };
  const span = inWin.length ? toDay(inWin.reduce((a, w) => (w.date > a ? w.date : a), inWin[0].date)) - toDay(inWin.reduce((a, w) => (w.date < a ? w.date : a), inWin[0].date)) : 0;
  if (days < 14 || span < 14 || intakeDays.length < 10 || inWin.length < MIN_WEIGH_INS || base.avgIntake == null) return base;
  const slope = slopePerDay(inWin.map((w) => ({ x: toDay(w.date), y: w.kg })));
  const observedRaw = base.avgIntake - slope * KCAL_PER_KG_BODY;
  const observed = Math.min(formula * 1.3, Math.max(formula * 0.75, observedRaw));
  const confidence = Math.min(1, Math.max(0, (Math.min(days + 1, intakeDays.length) - 10) / 17));
  return { ...base, observed: Math.round(observed), blended: Math.round(formula + confidence * (observed - formula)), confidence };
}
