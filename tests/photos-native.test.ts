import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PHOTO_REMINDER_IDS, photoReminderTimes } from '../src/photos/reminders.ts';
import { normalizeYtMusicUrl } from '../src/native/music.ts';

// lokale Zeit (Testprozess läuft in der Zeitzone des Rechners – alle Erwartungen werden ebenfalls lokal gebildet)
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const S = (reminder: 'aus' | 'training' | 'taeglich' | 'woechentlich', time = '19:00', weekday = 0) => ({ reminder, time, weekday });

test('Foto-Erinnerung: aus und „nach dem Training“ planen keine Mitteilung', () => {
  assert.deepEqual(photoReminderTimes(S('aus'), { hasPhotoToday: false, now: at(2026, 12, 5, 10) }), []);
  assert.deepEqual(photoReminderTimes(S('training'), { hasPhotoToday: false, now: at(2026, 12, 5, 10) }), []);
});

test('Foto-Erinnerung täglich: heute + 6 Tage, solange heute noch kein Foto und Uhrzeit kommt', () => {
  const r = photoReminderTimes(S('taeglich', '19:30'), { hasPhotoToday: false, now: at(2026, 12, 5, 10) });
  assert.equal(r.length, 7);
  assert.deepEqual(r.map((x) => x.id), [...PHOTO_REMINDER_IDS]);
  assert.deepEqual(r.map((x) => x.at), [5, 6, 7, 8, 9, 10, 11].map((d) => at(2026, 12, d, 19, 30)));
});

test('Foto-Erinnerung täglich: heute schon Foto oder Uhrzeit vorbei → ab morgen', () => {
  const expect = [6, 7, 8, 9, 10, 11, 12].map((d) => at(2026, 12, d, 19, 0));
  assert.deepEqual(photoReminderTimes(S('taeglich'), { hasPhotoToday: true, now: at(2026, 12, 5, 10) }).map((x) => x.at), expect);
  assert.deepEqual(photoReminderTimes(S('taeglich'), { hasPhotoToday: false, now: at(2026, 12, 5, 20) }).map((x) => x.at), expect);
});

test('Foto-Erinnerung täglich: über Monats- und Jahresende', () => {
  const r = photoReminderTimes(S('taeglich', '08:05'), { hasPhotoToday: true, now: at(2026, 12, 28, 9) });
  assert.deepEqual(r.map((x) => x.at), [at(2026, 12, 29, 8, 5), at(2026, 12, 30, 8, 5), at(2026, 12, 31, 8, 5), at(2027, 1, 1, 8, 5), at(2027, 1, 2, 8, 5), at(2027, 1, 3, 8, 5), at(2027, 1, 4, 8, 5)]);
  const feb = photoReminderTimes(S('taeglich'), { hasPhotoToday: true, now: at(2027, 2, 27, 9) });
  assert.equal(new Date(feb[1].at).getMonth(), 2); // 1. März
  assert.equal(new Date(feb[1].at).getDate(), 1);
});

test('Foto-Erinnerung wöchentlich: nächster passender Wochentag', () => {
  // 5.12.2026 ist ein Samstag
  assert.equal(new Date(at(2026, 12, 5)).getDay(), 6);
  const sun = photoReminderTimes(S('woechentlich', '18:00', 0), { hasPhotoToday: false, now: at(2026, 12, 5, 10) });
  assert.deepEqual(sun, [{ id: 4900, at: at(2026, 12, 6, 18) }]);
  // Samstag = heute, Uhrzeit kommt noch, noch kein Foto → heute
  assert.deepEqual(photoReminderTimes(S('woechentlich', '18:00', 6), { hasPhotoToday: false, now: at(2026, 12, 5, 10) }).map((x) => x.at), [at(2026, 12, 5, 18)]);
  // heute schon Foto → in einer Woche
  assert.deepEqual(photoReminderTimes(S('woechentlich', '18:00', 6), { hasPhotoToday: true, now: at(2026, 12, 5, 10) }).map((x) => x.at), [at(2026, 12, 12, 18)]);
  // Uhrzeit vorbei → in einer Woche
  assert.deepEqual(photoReminderTimes(S('woechentlich', '09:00', 6), { hasPhotoToday: false, now: at(2026, 12, 5, 10) }).map((x) => x.at), [at(2026, 12, 12, 9)]);
  // Freitag über den Monatswechsel
  assert.deepEqual(photoReminderTimes(S('woechentlich', '07:00', 5), { hasPhotoToday: false, now: at(2026, 12, 29, 10) }).map((x) => x.at), [at(2027, 1, 1, 7)]);
});

test('Foto-Erinnerung: kaputte Uhrzeit fällt auf 19:00 zurück', () => {
  const r = photoReminderTimes(S('taeglich', 'abc'), { hasPhotoToday: true, now: at(2026, 12, 5, 10) });
  assert.equal(new Date(r[0].at).getHours(), 19);
});

test('YouTube Music: Playlist-Links werden normalisiert', () => {
  const pl = 'https://music.youtube.com/playlist?list=PLabc123_-XY';
  assert.equal(normalizeYtMusicUrl(pl), pl);
  assert.equal(normalizeYtMusicUrl('https://music.youtube.com/playlist?list=PLabc123_-XY&si=Track123'), pl);
  assert.equal(normalizeYtMusicUrl('https://www.youtube.com/playlist?list=PLabc123_-XY&si=zz'), pl);
  assert.equal(normalizeYtMusicUrl('https://youtube.com/playlist?list=PLabc123_-XY'), pl);
  assert.equal(normalizeYtMusicUrl('https://m.youtube.com/playlist?list=PLabc123_-XY'), pl);
  assert.equal(normalizeYtMusicUrl('Hör dir meine Playlist an: https://music.youtube.com/playlist?list=PLabc123_-XY&si=x. Viel Spaß!'), pl);
  assert.equal(normalizeYtMusicUrl('  https://music.youtube.com/browse/VLPLabc123_-XY  '), pl);
  assert.equal(normalizeYtMusicUrl('(https://music.youtube.com/playlist?list=PLabc123_-XY)'), pl);
});

test('YouTube Music: Song- und youtu.be-Links', () => {
  assert.equal(normalizeYtMusicUrl('https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=RDAMVM1&si=abc'), 'https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=RDAMVM1');
  assert.equal(normalizeYtMusicUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&feature=share'), 'https://music.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(normalizeYtMusicUrl('https://youtu.be/dQw4w9WgXcQ?si=abc'), 'https://music.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(normalizeYtMusicUrl('https://youtu.be/dQw4w9WgXcQ?list=PLabc123'), 'https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=PLabc123');
});

test('YouTube Music: alles andere wird abgelehnt', () => {
  for (const bad of [
    '',
    'keine url',
    'http://music.youtube.com/playlist?list=PLabc123',
    'https://evil.com/playlist?list=PLabc123',
    'https://music.youtube.com.evil.com/playlist?list=PLabc123',
    'https://music.youtube.com/playlist',
    'https://music.youtube.com/playlist?list=<script>',
    'https://www.youtube.com/channel/UC123',
    'https://youtu.be/',
    'javascript:alert(1)',
  ]) {
    assert.equal(normalizeYtMusicUrl(bad), null, bad);
  }
});

test('Native iOS-Dateien: Face ID, Mediathek und externe Links', () => {
  const plugin = readFileSync('native/ios/App/LiftRankNativePlugin.swift', 'utf8');
  const bridge = readFileSync('src/native/bridge.ts', 'utf8');
  const setup = readFileSync('scripts/native-setup.mjs', 'utf8');
  assert.match(plugin, /^import LocalAuthentication$/m);
  assert.match(plugin, /^import Photos$/m);
  for (const m of ['authenticate', 'saveToPhotos', 'openExternal']) {
    assert.match(plugin, new RegExp(`CAPPluginMethod\\(name: "${m}", returnType: CAPPluginReturnPromise\\)`));
    assert.match(plugin, new RegExp(`@objc func ${m}\\(_ call: CAPPluginCall\\)`));
    assert.match(bridge, new RegExp(`\\.${m}\\(\\{`));
  }
  assert.match(plugin, /\.deviceOwnerAuthentication/);
  assert.match(plugin, /requestAuthorization\(for: \.addOnly\)/);
  assert.match(plugin, /\.universalLinksOnly: true/);
  assert.match(setup, /NSFaceIDUsageDescription/);
  assert.match(setup, /NSPhotoLibraryAddUsageDescription/);
  // Fotos tauchen nie in den Widget-Daten auf
  const widgets = readFileSync('src/native/widgets.ts', 'utf8');
  assert.doesNotMatch(widgets, /photo/i);
});
