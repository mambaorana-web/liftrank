/**
 * Statistik-Hilfsfunktionen: Normalverteilung (CDF + Inverse) und Probit-Interpolation.
 * Keine Abhängigkeiten, damit die Ranking-Engine überall (Browser, Node-Tests) läuft.
 */

/** z-Werte der Strength-Level-Stufen (≈ Perzentile 5 / 20 / 50 / 80 / 95). */
export const ANCHOR_PERCENTILES = [0.05, 0.2, 0.5, 0.8, 0.95] as const;

/** Fehlerfunktion, Abramowitz & Stegun 7.1.26 (max. Fehler ≈ 1,5e-7). */
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-ax * ax);
  return sign * y;
}

/** Standard-Normalverteilung: P(Z ≤ z). */
export function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

/** Inverse der Standard-Normalverteilung (Acklam-Algorithmus, rel. Fehler < 1,2e-9). */
export function normalInv(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q: number;
  let r: number;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}

export const ANCHOR_Z: readonly number[] = ANCHOR_PERCENTILES.map(normalInv);

/**
 * Kleinste-Quadrate-Fit ln(x) = μ + σ·z über die Anker (Log-Normal-Verteilung).
 * Wird im Build-Skript zur Dokumentation und Plausibilitätsprüfung berechnet.
 */
export function fitLogNormal(anchorsKg: readonly number[]): { mu: number; sigma: number; maxResidual: number } {
  const ln = anchorsKg.map((x) => Math.log(x));
  const n = ln.length;
  const meanZ = ANCHOR_Z.reduce((s, z) => s + z, 0) / n;
  const meanL = ln.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (ANCHOR_Z[i] - meanZ) * (ln[i] - meanL);
    sxx += (ANCHOR_Z[i] - meanZ) ** 2;
  }
  const sigma = sxy / sxx;
  const mu = meanL - sigma * meanZ;
  const maxResidual = Math.max(...ln.map((v, i) => Math.abs(v - (mu + sigma * ANCHOR_Z[i]))));
  return { mu, sigma, maxResidual };
}

/**
 * Perzentil aus ln-Ankern: stückweise lineare Interpolation im (ln x, z)-Raum.
 * Trifft jeden Anker exakt; außerhalb wird mit der Steigung des äußersten Segments extrapoliert.
 */
export function percentileFromLnAnchors(lnAnchors: readonly number[], x: number): number {
  if (!(x > 0)) return 0;
  const lx = Math.log(x);
  const n = lnAnchors.length;
  let i = 0;
  if (lx <= lnAnchors[0]) i = 0;
  else if (lx >= lnAnchors[n - 1]) i = n - 2;
  else while (i < n - 2 && lx > lnAnchors[i + 1]) i++;
  const x0 = lnAnchors[i];
  const x1 = lnAnchors[i + 1];
  const z0 = ANCHOR_Z[i];
  const z1 = ANCHOR_Z[i + 1];
  const z = z0 + ((lx - x0) * (z1 - z0)) / (x1 - x0);
  return normalCdf(z);
}

/** Umkehrung: welches Gewicht entspricht Perzentil p? */
export function weightFromLnAnchors(lnAnchors: readonly number[], p: number): number {
  const z = normalInv(Math.min(Math.max(p, 1e-6), 1 - 1e-6));
  const n = lnAnchors.length;
  let i = 0;
  if (z <= ANCHOR_Z[0]) i = 0;
  else if (z >= ANCHOR_Z[n - 1]) i = n - 2;
  else while (i < n - 2 && z > ANCHOR_Z[i + 1]) i++;
  const lx = lnAnchors[i] + ((z - ANCHOR_Z[i]) * (lnAnchors[i + 1] - lnAnchors[i])) / (ANCHOR_Z[i + 1] - ANCHOR_Z[i]);
  return Math.exp(lx);
}
