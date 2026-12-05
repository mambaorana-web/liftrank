import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cropRect, dayNumber, findLookback, fitSize, groupByMonth, localDate, milestoneReached, PHOTO_COINS, PHOTO_MILESTONES, photoCoinsFor, photoDays, photoFileName, photoWeekStreak, purgeable, shortId, weekStart,
} from '../src/photos/logic.ts';
import type { ProgressPhoto } from '../src/photos/types.ts';
import { crc32, createZip, readZip } from '../src/ui/zip.ts';

const DAY = 86_400_000;
let n = 0;
function ph(date: string, extra: Partial<ProgressPhoto> = {}): ProgressPhoto {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(y, m - 1, d, 18).getTime();
  return { id: `p${++n}`, date, takenAt: t, pose: 'vorne', width: 1080, height: 1440, favorite: false, createdAt: t, updatedAt: t, deletedAt: null, ...extra };
}

test('Coins: erstes Foto des Tages +5, zweites 0', () => {
  assert.equal(PHOTO_COINS, 5);
  assert.equal(photoCoinsFor({ today: '2026-12-05', photoDate: '2026-12-05', coinDates: [] }), 5);
  assert.equal(photoCoinsFor({ today: '2026-12-05', photoDate: '2026-12-05', coinDates: ['2026-12-05'] }), 0);
});

test('Coins: Löschen und neu aufnehmen bringt nichts – gebucht wird pro Datum', () => {
  // Datum steht nach dem ersten Foto in coinDates, egal ob das Foto später gelöscht wird
  const coinDates = ['2026-12-04', '2026-12-05'];
  assert.equal(photoCoinsFor({ today: '2026-12-05', photoDate: '2026-12-05', coinDates }), 0);
});

test('Coins: Mediathek – nur mit Datum heute, altes Datum nie', () => {
  assert.equal(photoCoinsFor({ today: '2026-12-05', photoDate: '2026-12-05', fromLibrary: true, coinDates: [] }), 5);
  assert.equal(photoCoinsFor({ today: '2026-12-05', photoDate: '2026-11-20', fromLibrary: true, coinDates: [] }), 0);
  assert.equal(photoCoinsFor({ today: '2026-12-05', photoDate: '2026-12-04', coinDates: [] }), 0);
});

test('Coins: Tageswechsel um Mitternacht (lokale Zeit)', () => {
  const before = localDate(new Date(2026, 11, 5, 23, 59, 30));
  const after = localDate(new Date(2026, 11, 6, 0, 0, 30));
  assert.equal(before, '2026-12-05');
  assert.equal(after, '2026-12-06');
  assert.equal(photoCoinsFor({ today: after, photoDate: after, coinDates: [before] }), 5);
});

test('Foto-Tage und „Tag n“', () => {
  const list = [ph('2026-12-01'), ph('2026-12-01', { pose: 'seite' }), ph('2026-12-03'), ph('2026-12-04', { deletedAt: Date.now() })];
  assert.deepEqual(photoDays(list), ['2026-12-01', '2026-12-03']);
  assert.equal(dayNumber(list, '2026-12-01'), 1);
  assert.equal(dayNumber(list, '2026-12-03'), 2);
  assert.equal(dayNumber(list, '2026-11-30'), 0);
});

test('Wochenbeginn ist Montag', () => {
  assert.equal(weekStart('2026-12-05'), '2026-11-30'); // Samstag → Montag
  assert.equal(weekStart('2026-11-30'), '2026-11-30');
  assert.equal(weekStart('2026-12-06'), '2026-11-30'); // Sonntag gehört zur selben Woche
});

test('Foto-Serie: Wochen mit ≥ 3 Foto-Tagen', () => {
  const now = new Date(2026, 11, 5, 12); // Sa, Woche ab 30.11.
  const prev = ['2026-11-23', '2026-11-25', '2026-11-27']; // Vorwoche 3 Tage
  const prev2 = ['2026-11-16', '2026-11-18', '2026-11-20', '2026-11-21'];
  const cur2 = ['2026-12-01', '2026-12-02']; // laufende Woche erst 2 → zählt noch nicht, bricht aber nicht
  assert.equal(photoWeekStreak([...prev, ...prev2, ...cur2].map((d) => ph(d)), now), 2);
  const cur3 = [...cur2, '2026-12-04'];
  assert.equal(photoWeekStreak([...prev, ...prev2, ...cur3].map((d) => ph(d)), now), 3);
  // Lücke: Vorwoche nur 2 → Serie 0 (bzw. 1 mit laufender Woche ≥ 3)
  assert.equal(photoWeekStreak([...prev2, '2026-11-23', '2026-11-24'].map((d) => ph(d)), now), 0);
  assert.equal(photoWeekStreak([...prev2, '2026-11-23', '2026-11-24', ...cur3].map((d) => ph(d)), now), 1);
  // mehrere Fotos am selben Tag zählen als ein Tag
  assert.equal(photoWeekStreak(['2026-11-23', '2026-11-23', '2026-11-24'].map((d) => ph(d)), now), 0);
});

test('Meilensteine: einmalig beim Überschreiten', () => {
  assert.deepEqual(PHOTO_MILESTONES.map((m) => m.days), [7, 30, 100]);
  assert.deepEqual(milestoneReached(6, 7, []), { days: 7, coins: 15 });
  assert.equal(milestoneReached(6, 7, [7]), null);
  assert.equal(milestoneReached(7, 7, []), null); // zweites Foto am 7. Tag
  assert.deepEqual(milestoneReached(29, 30, [7]), { days: 30, coins: 50 });
  assert.deepEqual(milestoneReached(99, 100, [7, 30]), { days: 100, coins: 150 });
  assert.equal(milestoneReached(100, 101, [7, 30, 100]), null);
});

test('Rückblick: gleiche Pose, ± 2 Tage, nächstes zuerst', () => {
  const list = [ph('2026-11-04'), ph('2026-11-06'), ph('2026-11-05', { pose: 'seite' }), ph('2026-11-08')];
  // 30 Tage vor 05.12. = 05.11.; vorne gibt es 04.11. und 06.11. (je 1 Tag Abstand)
  const r = findLookback(list, 'vorne', '2026-12-05', 30);
  assert.ok(r && (r.date === '2026-11-04' || r.date === '2026-11-06'));
  assert.equal(findLookback(list, 'seite', '2026-12-05', 30)?.date, '2026-11-05');
  assert.equal(findLookback(list, 'ruecken', '2026-12-05', 30), null);
  assert.equal(findLookback([ph('2026-11-01')], 'vorne', '2026-12-05', 30), null); // 4 Tage daneben
  assert.equal(findLookback([ph('2026-11-03')], 'vorne', '2026-12-05', 30)?.date, '2026-11-03'); // genau 2
  assert.equal(findLookback([ph('2026-11-05', { deletedAt: 1 })], 'vorne', '2026-12-05', 30), null);
});

test('Galerie nach Monat, neueste zuerst', () => {
  const g = groupByMonth([ph('2026-11-02'), ph('2026-12-03'), ph('2026-12-01'), ph('2026-03-01'), ph('2026-12-02', { deletedAt: 5 })]);
  assert.deepEqual(g.map((x) => x.label), ['Dezember 2026', 'November 2026', 'März 2026']);
  assert.deepEqual(g[0].photos.map((p) => p.date), ['2026-12-03', '2026-12-01']);
});

test('Zuletzt gelöscht: nach 30 Tagen endgültig', () => {
  const now = Date.UTC(2026, 11, 5);
  const list = [ph('2026-10-01', { deletedAt: now - 31 * DAY }), ph('2026-10-02', { deletedAt: now - 29 * DAY }), ph('2026-10-03')];
  assert.deepEqual(purgeable(list, now).map((p) => p.date), ['2026-10-01']);
});

test('Größen und Zuschnitt', () => {
  assert.deepEqual(fitSize(3024, 4032, 1440), { w: 1080, h: 1440 });
  assert.deepEqual(fitSize(800, 600, 1440), { w: 800, h: 600 }); // nie vergrößern
  assert.deepEqual(fitSize(4032, 3024, 360), { w: 360, h: 270 });
  // Hochformat 3:4 passt genau
  assert.deepEqual(cropRect(3024, 4032), { sx: 0, sy: 0, sw: 3024, sh: 4032 });
  // Querformat → mittiger 3:4-Ausschnitt
  assert.deepEqual(cropRect(4000, 3000), { sx: 875, sy: 0, sw: 2250, sh: 3000 });
  // sehr hohes Bild → oben/unten beschnitten
  assert.deepEqual(cropRect(1000, 3000), { sx: 0, sy: 834, sw: 1000, sh: 1333 });
  // eigener Zuschnitt, über den Rand begrenzt
  assert.deepEqual(cropRect(1000, 2000, 3 / 4, { x: 0.5, y: 0.5, w: 0.8, h: 0.8 }), { sx: 500, sy: 1000, sw: 500, sh: 1000 });
});

test('Dateinamen im Foto-Export', () => {
  assert.equal(shortId('3f2a9c1e-77aa-4b2b-9f00-123456789abc'), '3f2a9c1e');
  assert.equal(photoFileName({ date: '2026-12-05', pose: 'ruecken', id: 'abcdef123456' }), '2026-12-05_ruecken_abcdef12.jpg');
  assert.equal(photoFileName({ date: '2026-12-05', pose: 'Schulter links', id: 'x' }), '2026-12-05_schulter-links_x.jpg');
  assert.equal(photoFileName({ date: '2026-12-05', pose: 'Rücken', id: 'x' }), '2026-12-05_ruecken_x.jpg');
});

test('ZIP: CRC32 bekannter Wert', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array()), 0);
});

test('ZIP: schreiben und wieder lesen, Umlaute im Namen', () => {
  const enc = new TextEncoder();
  const files = [
    { name: 'photos.json', data: enc.encode('{"a":1}') },
    { name: '2026-12-05_rücken.jpg', data: new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3, 0xff, 0xd9]) },
    { name: 'leer.txt', data: new Uint8Array() },
  ];
  const zip = createZip(files.map((f) => ({ ...f, date: new Date(2026, 11, 5, 14, 30) })));
  // Grundstruktur: Local-Header am Anfang, End-of-Central-Directory am Ende
  assert.equal(new DataView(zip.buffer).getUint32(0, true), 0x04034b50);
  assert.equal(new DataView(zip.buffer).getUint32(zip.length - 22, true), 0x06054b50);
  const back = readZip(zip);
  assert.deepEqual(back.map((f) => f.name), files.map((f) => f.name));
  back.forEach((f, i) => assert.deepEqual([...f.data], [...files[i].data]));
});

test('ZIP: kaputte oder fremde Dateien geben verständliche Fehler', () => {
  assert.throws(() => readZip(new Uint8Array(40)), /keine gültige ZIP/);
  const zip = createZip([{ name: 'a.txt', data: new TextEncoder().encode('hallo') }]);
  const broken = zip.slice();
  broken[30 + 'a.txt'.length] ^= 0xff; // Inhalt verändern
  assert.throws(() => readZip(broken), /Prüfsumme/);
  const deflated = zip.slice();
  new DataView(deflated.buffer).setUint16(zip.length - 22 - (46 + 5) + 10, 8, true); // Methode im Verzeichnis auf Deflate
  assert.throws(() => readZip(deflated), /komprimiert/);
});
