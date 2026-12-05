/** Ablauf der App-Signatur (AltStore, kostenlose Apple-ID: 7 Tage) – reine Rechenhilfen. */

const HOUR = 3_600_000;

export interface ExpiryState {
  hoursLeft: number;
  daysLeft: number;
  /** ok: > 2 Tage · soon: ≤ 2 Tage · urgent: < 24 h · expired */
  level: 'ok' | 'soon' | 'urgent' | 'expired';
  /** kurzer Text wie „noch 5 Tage“ / „noch 7 Stunden“ */
  label: string;
}

export function expiryState(expires: number, now = Date.now()): ExpiryState {
  const hoursLeft = (expires - now) / HOUR;
  const daysLeft = Math.floor(hoursLeft / 24);
  const level = hoursLeft <= 0 ? 'expired' : hoursLeft < 24 ? 'urgent' : hoursLeft <= 48 ? 'soon' : 'ok';
  const label =
    hoursLeft <= 0 ? 'abgelaufen' : hoursLeft < 1 ? 'weniger als 1 Stunde' : hoursLeft < 24 ? `noch ${Math.floor(hoursLeft)} ${Math.floor(hoursLeft) === 1 ? 'Stunde' : 'Stunden'}` : `noch ${daysLeft} ${daysLeft === 1 ? 'Tag' : 'Tage'}`;
  return { hoursLeft, daysLeft, level, label };
}

export function fmtExpiry(ms: number): string {
  return new Date(ms).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
}
