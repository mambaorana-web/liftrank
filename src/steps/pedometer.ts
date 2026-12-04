/**
 * Schrittzähler aus Beschleunigungsdaten (DeviceMotion), für die Web-Version, solange LiftRank offen ist.
 * Die App-Store-Version liest stattdessen den echten Schrittzähler über Apple Health / Health Connect.
 *
 * Verfahren:
 *  1. Betrag der Beschleunigung inkl. Schwerkraft (lageunabhängig, Handy in Hand oder Tasche)
 *  2. Schwerkraft per langsamem gleitendem Mittel abziehen, Rauschen per schnellem Tiefpass glätten
 *  3. Schritt = Spitze über einer adaptiven Schwelle nach einem Tal, 0,25–2 s nach dem letzten Schritt
 *  4. Regelmäßigkeit: erst nach 4 Schritten im Takt wird gezählt (dann rückwirkend) – Schütteln oder
 *     einzelne Stöße zählen nicht
 */
export class StepDetector {
  private g = 0; // geschätzte Schwerkraft
  private lp = 0; // geglättetes Signal
  private init = false;
  private armed = false; // Tal gesehen → nächste Spitze darf zählen
  private peak = 1.2; // gleitende Spitzenhöhe für adaptive Schwelle
  private lastStep = -Infinity;
  private pending: number[] = []; // Zeitpunkte noch unbestätigter Schritte
  private rhythmOk = false;
  private lastT = -Infinity;
  total = 0;

  static MIN_INTERVAL = 0.25;
  static MAX_INTERVAL = 2.0;
  static CONFIRM = 4;

  /** Ein Messwert (t in Sekunden, Beschleunigung in m/s² inkl. Schwerkraft). Gibt neu gezählte Schritte zurück. */
  push(t: number, x: number, y: number, z: number): number {
    const m = Math.sqrt(x * x + y * y + z * z);
    if (!Number.isFinite(m)) return 0;
    const dt = this.init ? Math.min(0.2, Math.max(0.001, t - this.lastT)) : 0.02;
    this.lastT = t;
    if (!this.init) {
      this.g = m;
      this.init = true;
      return 0;
    }
    // zeitkonstante Filter (unabhängig von der Abtastrate des Geräts)
    this.g += (1 - Math.exp(-dt / 1.5)) * (m - this.g);
    this.lp += (1 - Math.exp(-dt / 0.06)) * (m - this.g - this.lp);
    const thr = Math.max(0.7, this.peak * 0.45);
    let added = 0;
    if (this.lp < -thr * 0.35) this.armed = true;
    if (this.armed && this.lp > thr) {
      this.armed = false;
      const gap = t - this.lastStep;
      this.peak += 0.25 * (Math.min(this.lp * 1.6, 12) - this.peak);
      this.lastStep = t;
      if (gap < StepDetector.MIN_INTERVAL) {
        // zu schnell für Schritte: Schütteln – Takt verwerfen, nichts zählen
        this.rhythmOk = false;
        this.pending = [];
        return 0;
      }
      if (gap > StepDetector.MAX_INTERVAL) {
        // Rhythmus abgerissen
        this.rhythmOk = false;
        this.pending = [t];
        return 0;
      }
      if (this.rhythmOk) {
        added = 1;
      } else {
        this.pending.push(t);
        if (this.pending.length >= StepDetector.CONFIRM) {
          this.rhythmOk = true;
          added = this.pending.length;
          this.pending = [];
        }
      }
    }
    // Stillstand: Rhythmus nach 2 s ohne Schritt zurücksetzen
    if (t - this.lastStep > StepDetector.MAX_INTERVAL && (this.rhythmOk || this.pending.length)) {
      this.rhythmOk = false;
      this.pending = [];
    }
    this.total += added;
    return added;
  }
}

/** Grobe Schätzungen für die Anzeige. */
export function stepStats(steps: number, heightCm: number | undefined, weightKg: number | undefined) {
  const stride = ((heightCm ?? 175) * 0.415) / 100; // m
  const km = (steps * stride) / 1000;
  // ~0,5 kcal pro kg und km beim Gehen (netto über dem Ruheumsatz grob 0,4–0,6)
  const kcal = km * (weightKg ?? 70) * 0.5;
  return { km, kcal };
}

/** Aufeinanderfolgende Tage mit erreichtem Ziel, bis heute bzw. gestern (heute darf noch laufen). */
export function stepStreak(days: Record<string, { steps: number }>, goal: number, today: string, shift: (d: string, n: number) => string): number {
  let d = (days[today]?.steps ?? 0) >= goal ? today : shift(today, -1);
  let n = 0;
  while ((days[d]?.steps ?? 0) >= goal && n < 3650) {
    n++;
    d = shift(d, -1);
  }
  return n;
}
