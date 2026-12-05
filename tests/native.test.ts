import { test } from 'node:test';
import assert from 'node:assert/strict';
import { _resetBridge, isNative, nativeHaptic, platform, scheduleRestEnd } from '../src/native/bridge.ts';

const g = globalThis as unknown as { Capacitor?: unknown };

test('Im Browser: keine native Brücke, Web-Fallback', async () => {
  delete g.Capacitor;
  assert.equal(isNative(), false);
  assert.equal(platform(), 'web');
  assert.equal(nativeHaptic('tap'), false);
  await scheduleRestEnd(Date.now() + 60_000); // darf nichts tun und nicht werfen
});

test('In der App: Taptic Engine und Pausen-Benachrichtigung', async () => {
  _resetBridge();
  const calls: string[] = [];
  let scheduled: { at: Date } | null = null;
  g.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => 'ios',
    Plugins: {
      Haptics: { impact: async (o: { style: string }) => void calls.push(`impact:${o.style}`), notification: async (o: { type: string }) => void calls.push(`notify:${o.type}`) },
      LocalNotifications: {
        checkPermissions: async () => ({ display: 'prompt' }),
        requestPermissions: async () => (calls.push('perm'), { display: 'granted' }),
        cancel: async () => void calls.push('cancel'),
        schedule: async (o: { notifications: { schedule: { at: Date } }[] }) => {
          scheduled = o.notifications[0].schedule;
          calls.push('schedule');
        },
      },
    },
  };
  assert.equal(isNative(), true);
  assert.equal(platform(), 'ios');
  assert.equal(nativeHaptic('tap'), true);
  assert.equal(nativeHaptic('success'), true);
  const end = Date.now() + 90_000;
  await scheduleRestEnd(end);
  assert.deepEqual(calls.slice(0, 2), ['impact:LIGHT', 'notify:SUCCESS']);
  assert.ok(calls.includes('perm') && calls.includes('schedule'));
  assert.equal(scheduled!.at.getTime(), end);
  calls.length = 0;
  await scheduleRestEnd(null);
  assert.deepEqual(calls, ['cancel']);
  delete g.Capacitor;
});

test('In der App ohne gebündeltes @capacitor/core: Plugins über die rohe Brücke (nativePromise)', async () => {
  _resetBridge();
  const calls: string[] = [];
  g.Capacitor = { getPlatform: () => 'ios', nativePromise: async (p: string, m: string, o: unknown) => (calls.push(`${p}.${m}:${JSON.stringify(o)}`), undefined) };
  assert.equal(isNative(), true);
  assert.equal(nativeHaptic('tap'), true);
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(calls, ['Haptics.impact:{"style":"LIGHT"}']);
  delete g.Capacitor;
  _resetBridge();
});

test('Mit @capacitor/core: registerPlugin wird benutzt', () => {
  _resetBridge();
  const names: string[] = [];
  (globalThis as unknown as { __lrCapacitor?: unknown }).__lrCapacitor = { registerPlugin: (n: string) => (names.push(n), { impact: async () => undefined, notification: async () => undefined }) };
  g.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android' };
  assert.equal(nativeHaptic('success'), true);
  assert.deepEqual(names, ['Haptics']);
  delete g.Capacitor;
  delete (globalThis as unknown as { __lrCapacitor?: unknown }).__lrCapacitor;
  _resetBridge();
});

test('Apple Health: Verfügbarkeit, Zugriff und Tagessummen nach lokalem Datum', async () => {
  const { healthAvailable, requestStepAccess, readDailySteps } = await import('../src/native/bridge.ts');
  _resetBridge();
  let query: { startDate: string; endDate: string } | null = null;
  g.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => 'ios',
    Plugins: {
      Health: {
        isAvailable: async () => ({ available: true, platform: 'ios' }),
        requestAuthorization: async () => ({ readAuthorized: ['steps'], readDenied: [] }),
        queryAggregated: async (o: { startDate: string; endDate: string }) => {
          query = o;
          const day = (d: number) => { const s = new Date(2026, 11, d, 0, 0, 0); const e = new Date(2026, 11, d + 1, 0, 0, 0); return { startDate: s.toISOString(), endDate: e.toISOString() }; };
          return { samples: [{ ...day(3), value: 11234.4 }, { ...day(4), value: 5012 }] };
        },
      },
    },
  };
  assert.equal(await healthAvailable(), true);
  assert.equal(await requestStepAccess(), true);
  const r = await readDailySteps(14, new Date(2026, 11, 4, 15, 0, 0));
  assert.deepEqual(r, { '2026-12-03': 11234, '2026-12-04': 5012 });
  assert.equal(new Date(query!.startDate).getDate(), 21); // 14 Tage inkl. heute → ab 21.11.
  delete g.Capacitor;
  _resetBridge();
  assert.equal(await healthAvailable(), false);
});

test('Widgets und Home-Symbol: nur in der iOS-App, ohne doppelte Aufrufe', async () => {
  const { pushWidgetData, setAppIcon, iconNameFor, _resetBridge, _resetNativeExtras } = await import('../src/native/bridge.ts');
  _resetBridge();
  _resetNativeExtras();
  assert.equal(iconNameFor('klassik'), '');
  assert.equal(iconNameFor('krone'), 'krone');
  assert.equal(iconNameFor('../evil'), '');
  const calls: string[] = [];
  g.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => 'ios',
    Plugins: {
      LiftRankNative: {
        setWidgetData: async (o: { json: string }) => { calls.push(`w:${o.json}`); },
        setAppIcon: async (o: { name: string }) => { calls.push(`i:${o.name}`); return { changed: true }; },
      },
    },
  };
  pushWidgetData('{"a":1}');
  pushWidgetData('{"a":1}');
  pushWidgetData('{"a":2}');
  setAppIcon('krone');
  setAppIcon('krone');
  setAppIcon('klassik');
  assert.deepEqual(calls, ['w:{"a":1}', 'w:{"a":2}', 'i:krone', 'i:']);
  // Android / Browser: nichts passiert
  g.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { LiftRankNative: { setWidgetData: async () => { calls.push('x'); } } } };
  _resetBridge();
  _resetNativeExtras();
  pushWidgetData('{"b":1}');
  assert.equal(calls.length, 4);
  // Fehler von iOS kommen als { error } zurück, damit die App eine Meldung zeigen kann
  g.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { LiftRankNative: { setAppIcon: async () => { throw new Error('Symbol fehlt'); } } } };
  _resetBridge();
  _resetNativeExtras();
  assert.deepEqual(await setAppIcon('lorbeer'), { error: 'Symbol fehlt' });
  delete g.Capacitor;
  _resetBridge();
  _resetNativeExtras();
});

test('Eigenes Plugin ohne PluginHeader: rohe Brücke statt registerPlugin (sonst „not implemented on ios“)', async () => {
  const g = globalThis as unknown as { Capacitor?: unknown };
  const { setAppIcon, _resetNativeExtras } = await import('../src/native/bridge.ts');
  const calls: string[] = [];
  g.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => 'ios',
    PluginHeaders: [{ name: 'Haptics' }],
    registerPlugin: () => ({ setAppIcon: async () => { throw new Error('"LiftRankNative" plugin is not implemented on ios'); } }),
    nativePromise: async (plugin: string, method: string) => { calls.push(`${plugin}.${method}`); return { changed: true }; },
  };
  _resetBridge();
  _resetNativeExtras();
  assert.equal(await setAppIcon('krone'), 'changed');
  assert.deepEqual(calls, ['LiftRankNative.setAppIcon']);
  delete g.Capacitor;
  _resetBridge();
  _resetNativeExtras();
});
