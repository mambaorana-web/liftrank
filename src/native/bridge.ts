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

import type { PhotoSettings } from '../photos/types';
import { PHOTO_REMINDER_IDS, photoReminderTimes } from '../photos/reminders';

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => 'ios' | 'android' | 'web';
  Plugins?: Record<string, unknown>;
  registerPlugin?: (name: string) => unknown;
  /** Rohe Brücke, die die native App immer einspritzt */
  nativePromise?: (plugin: string, method: string, options?: unknown) => Promise<unknown>;
}

declare const __LR_SELFTEST__: boolean | undefined;

const cap = (): CapacitorGlobal | undefined => (globalThis as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
/** Von scripts/build.mjs eingebunden, sobald @capacitor/core installiert ist */
const core = (): { registerPlugin?: (name: string) => unknown } | undefined => (globalThis as unknown as { __lrCapacitor?: { registerPlugin?: (name: string) => unknown } }).__lrCapacitor;

export function isNative(): boolean {
  try {
    const c = cap();
    if (!c) return false;
    if (typeof c.isNativePlatform === 'function') return !!c.isNativePlatform();
    const p = c.getPlatform?.();
    return p === 'ios' || p === 'android' || typeof c.nativePromise === 'function';
  } catch {
    return false;
  }
}

export function platform(): 'ios' | 'android' | 'web' {
  if (!isNative()) return 'web';
  const p = cap()?.getPlatform?.();
  return p === 'ios' || p === 'android' ? p : /iPhone|iPad|iPod/.test(globalThis.navigator?.userAgent ?? '') ? 'ios' : 'android';
}

const cache = new Map<string, unknown>();
/**
 * Natives Plugin holen – in dieser Reihenfolge:
 *  1. registerPlugin aus @capacitor/core (offizieller Weg ab Capacitor 3)
 *  2. Capacitor.Plugins (falls schon registriert)
 *  3. Proxy direkt auf die rohe Brücke `Capacitor.nativePromise`
 */
function plugin<T>(name: string): T | null {
  if (!isNative()) return null;
  if (cache.has(name)) return cache.get(name) as T;
  const c = cap() as (CapacitorGlobal & { PluginHeaders?: { name: string }[] }) | undefined;
  let p: unknown = null;
  const reg = core()?.registerPlugin ?? c?.registerPlugin;
  // Ohne PluginHeader würde registerPlugin bei jedem Aufruf „not implemented“ werfen – dann direkt die rohe Brücke nehmen
  // (die native Seite kennt das Plugin trotzdem, wenn es per registerPluginInstance angemeldet wurde).
  const headers = c?.PluginHeaders;
  const hasHeader = !Array.isArray(headers) || headers.some((h) => h.name === name);
  if (reg && hasHeader) {
    try {
      p = reg(name);
    } catch {
      p = null;
    }
  }
  if (!p && c?.Plugins?.[name]) p = c.Plugins[name];
  if (!p && typeof c?.nativePromise === 'function') {
    const np = c.nativePromise;
    p = new Proxy({}, { get: (_t, method) => (typeof method === 'string' && method !== 'then' ? (o?: unknown) => np(name, method, o ?? {}) : undefined) });
  }
  cache.set(name, p);
  return p as T | null;
}

/**
 * Einmalige Start-Diagnose (nur in der nativen App): welche Plugins meldet die native Seite,
 * und antwortet unser eigenes Plugin? Capacitor leitet console.* in Debug-Builds in die Xcode-Konsole
 * weiter – der Simulator-Lauf im CI (ios-diagnose.yml) liest diese Zeile aus.
 */
export async function nativeSelfCheck(): Promise<{ headers: string[]; liftrank: string }> {
  const c = cap() as (CapacitorGlobal & { PluginHeaders?: { name: string }[] }) | undefined;
  const headers = (c?.PluginHeaders ?? []).map((h) => h.name);
  let liftrank = 'kein Plugin';
  const p = plugin<{ getAppIcon(): Promise<{ name: string }> }>('LiftRankNative');
  if (p) {
    try {
      const r = await p.getAppIcon();
      liftrank = `ok (Symbol: "${r?.name ?? ''}")`;
    } catch (e) {
      liftrank = `Fehler: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  console.info(`[LiftRank] native-check platform=${platform()} headers=${JSON.stringify(headers)} LiftRankNative=${liftrank}`);
  // Nur im CI-Simulator-Lauf (LR_SELFTEST=1): Symbolwechsel und Widget-Daten wirklich ausführen
  if (typeof __LR_SELFTEST__ !== 'undefined' && __LR_SELFTEST__ && p) {
    const n = p as unknown as { setAppIcon(o: { name: string }): Promise<unknown>; getAppIcon(): Promise<{ name: string }>; setWidgetData(o: { json: string }): Promise<unknown> };
    const step = async (label: string, f: () => Promise<unknown>) => {
      try {
        console.info(`[LiftRank] selftest ${label} → ok ${JSON.stringify(await f())}`);
      } catch (e) {
        console.info(`[LiftRank] selftest ${label} → FEHLER ${e instanceof Error ? e.message : String(e)}`);
      }
    };
    await step('setAppIcon(krone)', () => n.setAppIcon({ name: 'krone' }));
    await step('getAppIcon', () => n.getAppIcon());
    await step('setAppIcon(klassik)', () => n.setAppIcon({ name: '' }));
    await step('setWidgetData', () => n.setWidgetData({ json: '{"hasRank":true,"elo":1000,"tier":"Gold I","owned":["uhr"]}' }));
  }
  return { headers, liftrank };
}

/** Nur für Tests: Plugin-Cache leeren */
export function _resetBridge() {
  cache.clear();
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

// ---------------------------------------------------------------- Schritte (Apple Health / Health Connect)
// Plugin: @capgo/capacitor-health (iOS HealthKit + Android Health Connect, gleiche API)
interface HealthPlugin {
  isAvailable(): Promise<{ available: boolean; platform: string; reason?: string }>;
  requestAuthorization(o: { read: string[]; write: string[] }): Promise<{ readAuthorized: string[]; readDenied: string[] }>;
  queryAggregated(o: { dataType: string; startDate: string; endDate: string; bucket: 'day'; aggregation: 'sum' }): Promise<{ samples: { startDate: string; endDate: string; value: number }[] }>;
}

const health = () => plugin<HealthPlugin>('Health');

/** Gibt es in dieser (nativen) App einen Zugang zu Apple Health bzw. Health Connect? */
export async function healthAvailable(): Promise<boolean> {
  const h = health();
  if (!h) return false;
  try {
    return !!(await h.isAvailable())?.available;
  } catch {
    return false;
  }
}

/** Fragt einmalig nach Lesezugriff auf Schritte. iOS verrät aus Datenschutzgründen nicht, ob abgelehnt wurde. */
export async function requestStepAccess(): Promise<boolean> {
  const h = health();
  if (!h) return false;
  try {
    const r = await h.requestAuthorization({ read: ['steps'], write: [] });
    return !r?.readDenied?.includes('steps');
  } catch {
    return false;
  }
}

/** Tagessummen der letzten `days` Tage (inkl. heute), Schlüssel = lokales Datum JJJJ-MM-TT. */
export async function readDailySteps(days = 14, now = new Date()): Promise<Record<string, number> | null> {
  const h = health();
  if (!h) return null;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  try {
    const { samples } = await h.queryAggregated({ dataType: 'steps', startDate: start.toISOString(), endDate: now.toISOString(), bucket: 'day', aggregation: 'sum' });
    const out: Record<string, number> = {};
    for (const s of samples ?? []) {
      const d = new Date(s.startDate);
      // Mitte des Buckets nehmen, damit Zeitzonen-Grenzen nicht auf den Vortag fallen
      const mid = new Date((d.getTime() + new Date(s.endDate).getTime()) / 2);
      const key = `${mid.getFullYear()}-${String(mid.getMonth() + 1).padStart(2, '0')}-${String(mid.getDate()).padStart(2, '0')}`;
      out[key] = (out[key] ?? 0) + Math.round(s.value || 0);
    }
    return out;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- Eigenes Plugin „LiftRankNative“ (nur iOS-App): Widgets + Home-Symbol
// Swift-Quelltext: native/ios/App/LiftRankNativePlugin.swift
interface LiftRankNativePlugin {
  setWidgetData(o: { json: string }): Promise<unknown>;
  setAppIcon(o: { name: string }): Promise<{ changed: boolean }>;
  getSignature(): Promise<{ expires: number | null; created?: number }>;
  shareFile(o: { name: string; base64: string }): Promise<{ completed: boolean }>;
  authenticate(o: { reason: string }): Promise<{ ok: boolean; error?: 'cancel' | 'failed' | 'unavailable' }>;
  saveToPhotos(o: { name: string; base64: string; kind: 'image' | 'video' }): Promise<{ saved: boolean; error?: string }>;
  openExternal(o: { url: string; universalOnly: boolean }): Promise<{ opened: boolean; viaApp: boolean }>;
}

// ---------------------------------------------------------------- Externe Links (z. B. YouTube-Music-Playlist)
/**
 * Öffnet einen Link: in der iPhone-App zuerst als Universal Link (öffnet die installierte App, z. B. YouTube Music),
 * sonst in Safari. Im Browser ein neuer Tab.
 */
export async function openExternal(url: string): Promise<'app' | 'browser' | 'failed'> {
  const p = plugin<LiftRankNativePlugin>('LiftRankNative');
  if (p && platform() === 'ios') {
    try {
      const r = await p.openExternal({ url, universalOnly: true });
      return r?.opened ? (r.viaApp ? 'app' : 'browser') : 'failed';
    } catch {
      return 'failed';
    }
  }
  try {
    const w = typeof window !== 'undefined' ? window.open(url, '_blank', 'noopener') : null;
    // mit „noopener“ liefern manche Browser null zurück, obwohl der Tab aufgeht
    return w === undefined ? 'failed' : 'browser';
  } catch {
    return 'failed';
  }
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// ---------------------------------------------------------------- Fortschrittsfotos: Face ID, Mediathek
/** Face ID / Touch ID mit Code als Ausweichweg. Browser und Android: 'unavailable' (dann zeigt die UI einen Vorhang). */
export async function authenticate(reason: string): Promise<'ok' | 'cancel' | 'failed' | 'unavailable'> {
  const p = plugin<LiftRankNativePlugin>('LiftRankNative');
  if (!p || platform() !== 'ios') return 'unavailable';
  try {
    const r = await p.authenticate({ reason });
    if (r?.ok) return 'ok';
    return r?.error === 'cancel' || r?.error === 'unavailable' ? r.error : 'failed';
  } catch {
    return 'unavailable';
  }
}

/** Bild oder Video in die iPhone-Mediathek sichern (nur auf ausdrücklichen Wunsch). */
export async function saveToPhotos(name: string, bytes: Uint8Array, kind: 'image' | 'video'): Promise<boolean | 'unavailable'> {
  const p = plugin<LiftRankNativePlugin>('LiftRankNative');
  if (!p || platform() !== 'ios') return 'unavailable';
  try {
    const r = await p.saveToPhotos({ name, base64: toBase64(bytes), kind });
    return !!r?.saved;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- Fortschrittsfotos: Erinnerungen
/** Plant die Foto-Erinnerungen neu (IDs 4900–4906). Erlaubnis wird nur bei `ask` erfragt. */
export async function schedulePhotoReminders(settings: PhotoSettings, opts: { hasPhotoToday: boolean; now?: number; ask?: boolean }): Promise<'ok' | 'denied' | 'unavailable'> {
  const ln = plugin<LocalNotificationsPlugin>('LocalNotifications');
  if (!ln) return 'unavailable';
  try {
    await ln.cancel({ notifications: PHOTO_REMINDER_IDS.map((id) => ({ id })) });
    const list = photoReminderTimes(settings, opts);
    if (!list.length) return 'ok';
    let perm = (await ln.checkPermissions()).display;
    if (opts.ask && (perm === 'prompt' || perm === 'prompt-with-rationale')) perm = (await ln.requestPermissions()).display;
    if (perm !== 'granted') return 'denied';
    await ln.schedule({ notifications: list.map((r) => ({ id: r.id, title: 'Mein Weg', body: 'Zeit für dein Fortschrittsfoto 📸', schedule: { at: new Date(r.at), allowWhileIdle: true } })) });
    return 'ok';
  } catch {
    return 'unavailable';
  }
}

/** Ablauf der App-Signatur in ms (AltStore mit kostenloser Apple-ID: 7 Tage). null = Browser / unbekannt. */
export async function getSignatureExpiry(): Promise<number | null> {
  const p = plugin<LiftRankNativePlugin>('LiftRankNative');
  if (!p || platform() !== 'ios') return null;
  try {
    const r = await p.getSignature();
    return typeof r?.expires === 'number' && r.expires > 0 ? r.expires : null;
  } catch {
    return null;
  }
}

/** Datei über das iOS-Teilen-Menü weitergeben. false = nicht in der App (dann Web-Weg nehmen). */
export async function nativeShareFile(name: string, bytes: Uint8Array): Promise<boolean | 'cancelled'> {
  const p = plugin<LiftRankNativePlugin>('LiftRankNative');
  if (!p || platform() !== 'ios') return false;
  try {
    const r = await p.shareFile({ name, base64: toBase64(bytes) });
    return r?.completed ? true : 'cancelled';
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- Erinnerung vor dem Ablauf (AltStore)
const EXPIRY_IDS = [4801, 4802];
/** Zeitpunkte der Ablauf-Erinnerungen: 24 h und 3 h vorher (nur zukünftige). */
export function expiryReminderTimes(expires: number, now = Date.now()): { id: number; at: number; body: string }[] {
  return [
    { id: EXPIRY_IDS[0], at: expires - 24 * 3600_000, body: 'LiftRank läuft morgen ab. Öffne AltStore (PC an, gleiches WLAN) → Meine Apps → Refresh All. Deine Daten bleiben erhalten.' },
    { id: EXPIRY_IDS[1], at: expires - 3 * 3600_000, body: 'Noch 3 Stunden: LiftRank in AltStore erneuern, sonst startet die App erst nach dem Erneuern wieder.' },
  ].filter((r) => r.at > now + 60_000);
}

/** Plant die Ablauf-Erinnerungen neu. `ask`: Erlaubnis für Mitteilungen erfragen, falls noch nicht entschieden. */
export async function scheduleExpiryReminders(expires: number | null, ask = false): Promise<'ok' | 'denied' | 'unavailable'> {
  const ln = plugin<LocalNotificationsPlugin>('LocalNotifications');
  if (!ln) return 'unavailable';
  try {
    await ln.cancel({ notifications: EXPIRY_IDS.map((id) => ({ id })) });
    if (expires == null) return 'ok';
    let perm = (await ln.checkPermissions()).display;
    if (ask && (perm === 'prompt' || perm === 'prompt-with-rationale')) perm = (await ln.requestPermissions()).display;
    if (perm !== 'granted') return 'denied';
    const list = expiryReminderTimes(expires);
    if (list.length) await ln.schedule({ notifications: list.map((r) => ({ id: r.id, title: 'App bald erneuern', body: r.body, schedule: { at: new Date(r.at), allowWhileIdle: true } })) });
    return 'ok';
  } catch {
    return 'unavailable';
  }
}

/** Mitteilungen erlaubt? (für den Schalter im Profil) */
export async function notificationPermission(ask = false): Promise<'granted' | 'denied' | 'prompt' | 'unavailable'> {
  const ln = plugin<LocalNotificationsPlugin>('LocalNotifications');
  if (!ln) return 'unavailable';
  try {
    let perm = (await ln.checkPermissions()).display;
    if (ask && (perm === 'prompt' || perm === 'prompt-with-rationale')) perm = (await ln.requestPermissions()).display;
    return perm === 'granted' ? 'granted' : perm === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'unavailable';
  }
}

let lastWidgetJson = '';
/** Schickt die Widget-Daten an die iOS-App (App Group). Gleiche Daten werden nicht erneut gesendet. */
export function pushWidgetData(json: string): void {
  if (json === lastWidgetJson) return;
  const p = plugin<LiftRankNativePlugin>('LiftRankNative');
  if (!p || platform() !== 'ios') return;
  lastWidgetJson = json;
  p.setWidgetData({ json })?.catch?.(() => {
    lastWidgetJson = ''; // beim nächsten Mal erneut versuchen
  });
}

/** Zuordnung Shop-Logo → alternatives App-Symbol. Klassik ist das Standard-Symbol (leerer Name). */
export function iconNameFor(logo: string): string {
  return logo === 'klassik' || !/^[a-z]+$/.test(logo) ? '' : logo;
}

let lastIcon: string | null = null;
const ICON_TIMEOUT_MS = 10_000;
export type IconResult = 'changed' | 'same' | 'unavailable' | { error: string };
/** Wechselt das Home-Symbol passend zum gewählten Logo (iOS zeigt dabei einmal einen Hinweis). */
export async function setAppIcon(logo: string): Promise<IconResult> {
  const name = iconNameFor(logo);
  if (name === lastIcon) return 'same';
  const p = plugin<LiftRankNativePlugin>('LiftRankNative');
  if (!p || platform() !== 'ios') return 'unavailable';
  lastIcon = name;
  try {
    const r = await Promise.race([
      p.setAppIcon({ name }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('iOS hat nicht geantwortet (Zeitüberschreitung)')), ICON_TIMEOUT_MS)),
    ]);
    return r?.changed ? 'changed' : 'same';
  } catch (e) {
    lastIcon = null;
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/** Nur für Tests */
export function _resetNativeExtras() {
  lastWidgetJson = '';
  lastIcon = null;
}
