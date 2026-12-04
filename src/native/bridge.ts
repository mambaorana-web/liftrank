/**
 * Brücke zur nativen App (Capacitor, App Store / Google Play). Im Browser ist alles ein No-op mit Web-Fallback.
 *
 * Capacitor stellt in der nativen App `window.Capacitor` bereit, inklusive `Capacitor.Plugins.<Name>` für jedes
 * installierte native Plugin. Deshalb muss hier kein npm-Paket gebündelt werden – die Web-Version bleibt schlank,
 * und dieselbe Datei läuft in Safari, Chrome und in der App.
 *
 * Native Funktionen (wichtig für App-Review-Richtlinie 4.2 „mehr als eine Webseite“):
 *  - Haptik über die Taptic Engine (@capacitor/haptics) – Safari kann gar nicht vibrieren
 *  - Lokale Benachrichtigung, wenn die Satzpause vorbei ist – auch bei gesperrtem Bildschirm (@capacitor/local-notifications)
 */

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => 'ios' | 'android' | 'web';
  Plugins?: Record<string, unknown>;
}

const cap = (): CapacitorGlobal | undefined => (globalThis as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;

export function isNative(): boolean {
  try {
    return !!cap()?.isNativePlatform?.();
  } catch {
    return false;
  }
}

export function platform(): 'ios' | 'android' | 'web' {
  return (isNative() && cap()?.getPlatform?.()) || 'web';
}

function plugin<T>(name: string): T | null {
  if (!isNative()) return null;
  return (cap()?.Plugins?.[name] as T | undefined) ?? null;
}

// ---------------------------------------------------------------- Haptik
interface HapticsPlugin {
  impact(o: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }): Promise<void>;
  notification(o: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }): Promise<void>;
  selectionChanged?(): Promise<void>;
}

/** true, wenn nativ ausgelöst (dann kein Web-Vibrieren nötig). */
export function nativeHaptic(kind: 'tap' | 'success' | 'warn'): boolean {
  const h = plugin<HapticsPlugin>('Haptics');
  if (!h) return false;
  const p = kind === 'tap' ? h.impact({ style: 'LIGHT' }) : h.notification({ type: kind === 'success' ? 'SUCCESS' : 'WARNING' });
  p?.catch?.(() => undefined);
  return true;
}

// ---------------------------------------------------------------- Pausen-Benachrichtigung
interface LocalNotificationsPlugin {
  checkPermissions(): Promise<{ display: 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale' }>;
  requestPermissions(): Promise<{ display: 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale' }>;
  schedule(o: { notifications: { id: number; title: string; body: string; schedule?: { at: Date; allowWhileIdle?: boolean }; sound?: string }[] }): Promise<unknown>;
  cancel(o: { notifications: { id: number }[] }): Promise<void>;
}

const REST_ID = 4711;

/** Plant (oder löscht bei null) die Benachrichtigung zum Ende der Satzpause. */
export async function scheduleRestEnd(endsAt: number | null): Promise<void> {
  const ln = plugin<LocalNotificationsPlugin>('LocalNotifications');
  if (!ln) return;
  try {
    await ln.cancel({ notifications: [{ id: REST_ID }] });
    if (endsAt == null || endsAt <= Date.now() + 1500) return;
    let perm = (await ln.checkPermissions()).display;
    if (perm === 'prompt' || perm === 'prompt-with-rationale') perm = (await ln.requestPermissions()).display;
    if (perm !== 'granted') return;
    await ln.schedule({ notifications: [{ id: REST_ID, title: 'Pause vorbei', body: 'Weiter geht’s mit dem nächsten Satz 💪', schedule: { at: new Date(endsAt), allowWhileIdle: true } }] });
  } catch {
    /* Benachrichtigungen sind ein Extra – nie das Training stören */
  }
}
