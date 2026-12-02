/**
 * Eigene 2000-Elo-Ziele (siehe docs/DECISIONS.md „Elo 2.0“).
 *
 * Für jede Übung legt der Nutzer ein Ziel fest: „X kg × 10 Wiederholungen = 2000 Elo“.
 *  - Unterhalb des Medians der Vergleichsgruppe (0–1000): wie bisher über das Perzentil.
 *  - Oberhalb (1000–2000): progressive Kurve zwischen Median und Ziel-1RM:
 *        t   = ln(e1RM / Median) / ln(Ziel-1RM / Median)        (0 … 1)
 *        Elo = 1000 + 1000 · t^CAP_EXPONENT
 *    Exponent > 1 ⇒ jede weitere Elo-Stufe wird schwerer. Ziel erreicht ⇒ genau 2000.
 * Weniger Gewicht oder weniger Wiederholungen ⇒ kleineres e1RM ⇒ weniger Elo.
 */
import { estimate1RM } from './e1rm';
import { ANCHOR_Z } from './stats';

export const CAP_REPS = 10;
export const CAP_EXPONENT = 1.3;
/** Für Übungen ohne Vergleichsdaten: angenommener Median als Anteil des Ziel-1RM (Mittelwert der Übungen mit Daten ≈ 0,34) */
export const PSEUDO_MEDIAN_FRACTION = 0.34;
/** Streuung (σ von ln 1RM) für die angenommene Verteilung – typischer Wert der Strength-Level-Tabellen */
export const PSEUDO_SIGMA = 0.3;

/** 1RM-Last, die dem Ziel „Gewicht × 10 Wdh.“ entspricht. */
export function capE1rmFromLoad(capLoad: number): number {
  return estimate1RM(capLoad, CAP_REPS)!.e1rm;
}

export function capCurveElo(e1rm: number, medianLoad: number, capE1rm: number): number {
  if (e1rm >= capE1rm) return 2000;
  if (e1rm <= medianLoad) return 1000;
  if (capE1rm <= medianLoad) return 1000;
  const t = Math.log(e1rm / medianLoad) / Math.log(capE1rm / medianLoad);
  return 1000 + 1000 * Math.pow(t, CAP_EXPONENT);
}

/** Umkehrung: welches e1RM (Last) ist für Elo R (> 1000) nötig? */
export function capCurveInverse(r: number, medianLoad: number, capE1rm: number): number {
  if (r >= 2000) return capE1rm;
  if (r <= 1000) return medianLoad;
  if (capE1rm <= medianLoad) return capE1rm;
  const t = Math.pow((r - 1000) / 1000, 1 / CAP_EXPONENT);
  return medianLoad * Math.exp(t * Math.log(capE1rm / medianLoad));
}

/** Angenommene ln-Anker (p5…p95) für Übungen ohne Vergleichsdaten, abgeleitet aus dem Ziel. */
export function pseudoLnAnchors(capE1rm: number, ageFactor: number): number[] {
  const lnMed = Math.log(capE1rm * PSEUDO_MEDIAN_FRACTION * ageFactor);
  return ANCHOR_Z.map((z) => lnMed + PSEUDO_SIGMA * z);
}
