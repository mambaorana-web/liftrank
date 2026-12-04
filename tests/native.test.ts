import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNative, nativeHaptic, platform, scheduleRestEnd } from '../src/native/bridge.ts';

const g = globalThis as unknown as { Capacitor?: unknown };

test('Im Browser: keine native Brücke, Web-Fallback', async () => {
  delete g.Capacitor;
  assert.equal(isNative(), false);
  assert.equal(platform(), 'web');
  assert.equal(nativeHaptic('tap'), false);
  await scheduleRestEnd(Date.now() + 60_000); // darf nichts tun und nicht werfen
});

test('In der App: Taptic Engine und Pausen-Benachrichtigung', async () => {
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
