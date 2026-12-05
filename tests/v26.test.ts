import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { forecastNext, fmtEta, linearFit } from '../src/ranking/forecast.ts';
import { expiryState } from '../src/native/expiry.ts';
import { expiryReminderTimes } from '../src/native/bridge.ts';
import { wrapLines } from '../src/ui/shareCard.ts';
import { WINDOW_DAYS } from '../src/ranking/engine.ts';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 5, 12);

test('Rangfenster: 3 Wochen', () => {
  assert.equal(WINDOW_DAYS, 21);
});

test('Prognose: lineare Ausgleichsgerade', () => {
  const { slope, intercept } = linearFit([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }]);
  assert.equal(slope, 2);
  assert.equal(intercept, 1);
});

test('Prognose: stetiger Fortschritt → Wochen bis zur nächsten Stufe', () => {
  // +1 kg pro Woche über 6 Wochen, es fehlen 4 kg → 4 Wochen
  const pts = Array.from({ length: 7 }, (_, i) => ({ date: NOW - (6 - i) * 7 * DAY, e1rm: 80 + i }));
  const f = forecastNext(pts, 4, NOW);
  assert.equal(f.kind, 'eta');
  if (f.kind !== 'eta') return;
  assert.ok(Math.abs(f.perWeek - 1) < 1e-9);
  assert.ok(Math.abs(f.weeks - 4) < 1e-9);
  assert.ok(Math.abs(f.date - (NOW + 28 * DAY)) < 1000);
});

test('Prognose: ein schlechter Tag zieht das Tempo nicht nach unten (Hüllkurve)', () => {
  const pts = [
    { date: NOW - 28 * DAY, e1rm: 80 },
    { date: NOW - 21 * DAY, e1rm: 82 },
    { date: NOW - 14 * DAY, e1rm: 60 }, // nur leichte Sätze
    { date: NOW - 7 * DAY, e1rm: 84 },
    { date: NOW, e1rm: 86 },
  ];
  const f = forecastNext(pts, 3, NOW);
  assert.equal(f.kind, 'eta');
  if (f.kind === 'eta') assert.ok(f.perWeek > 1.3 && f.perWeek < 1.7, `Tempo ${f.perWeek}`);
});

test('Prognose: zu wenig Daten, Stillstand und Rückschritt', () => {
  assert.deepEqual(forecastNext([{ date: NOW, e1rm: 80 }], 5, NOW), { kind: 'notEnough', needed: 2 });
  // drei Trainings, aber nur 4 Tage Abstand
  assert.equal(forecastNext([0, 2, 4].map((d) => ({ date: NOW - d * DAY, e1rm: 80 + d })), 5, NOW).kind, 'notEnough');
  const flat = [0, 7, 14, 21].map((d) => ({ date: NOW - d * DAY, e1rm: 80 }));
  assert.equal(forecastNext(flat, 5, NOW).kind, 'slow');
  // Daten älter als 8 Wochen zählen nicht
  const old = [70, 63, 56].map((d) => ({ date: NOW - d * DAY, e1rm: 100 - d }));
  assert.equal(forecastNext(old, 5, NOW).kind, 'notEnough');
  // über ein Jahr → kein Datum, sondern „langsam“
  const tiny = [0, 14, 28].map((d) => ({ date: NOW - d * DAY, e1rm: 80 - d * 0.02 }));
  assert.equal(forecastNext(tiny, 50, NOW).kind, 'slow');
});

test('Prognose: Zeitangaben', () => {
  assert.equal(fmtEta(0.4), 'in den nächsten Tagen');
  assert.equal(fmtEta(1.2), 'in etwa 1 Woche');
  assert.equal(fmtEta(4.6), 'in etwa 5 Wochen');
  assert.equal(fmtEta(13), 'in etwa 3 Monaten');
  assert.equal(fmtEta(4.35 * 2), 'in etwa 2 Monaten');
});

test('Ablauf: Stufen und Texte', () => {
  const H = 3_600_000;
  assert.equal(expiryState(NOW + 6 * 24 * H, NOW).level, 'ok');
  assert.equal(expiryState(NOW + 6 * 24 * H + H, NOW).label, 'noch 6 Tage');
  assert.equal(expiryState(NOW + 47 * H, NOW).level, 'soon');
  assert.equal(expiryState(NOW + 30 * H, NOW).label, 'noch 1 Tag');
  assert.equal(expiryState(NOW + 5.5 * H, NOW).level, 'urgent');
  assert.equal(expiryState(NOW + 5.5 * H, NOW).label, 'noch 5 Stunden');
  assert.equal(expiryState(NOW + 1.5 * H, NOW).label, 'noch 1 Stunde');
  assert.equal(expiryState(NOW - H, NOW).level, 'expired');
});

test('Ablauf: Erinnerungen 24 h und 3 h vorher, nur in der Zukunft', () => {
  const H = 3_600_000;
  const r = expiryReminderTimes(NOW + 7 * 24 * H, NOW);
  assert.deepEqual(r.map((x) => (NOW + 7 * 24 * H - x.at) / H), [24, 3]);
  assert.equal(expiryReminderTimes(NOW + 10 * H, NOW).length, 1);
  assert.equal(expiryReminderTimes(NOW + 2 * H, NOW).length, 0);
});

test('Teilen-Bild: Übungsname wird auf 2 Zeilen umbrochen', () => {
  const measure = (s: string) => s.length * 10;
  assert.deepEqual(wrapLines(measure, 'Latzug', 200), ['Latzug']);
  assert.deepEqual(wrapLines(measure, 'Schrägbankdrücken an der Multipresse', 200), ['Schrägbankdrücken an', 'der Multipresse']);
  const long = wrapLines(measure, 'Überkopf-Trizepsstrecken am Kabel sitzend mit V-Griff hinter dem Kopf', 200);
  assert.equal(long.length, 2);
  assert.ok(long[1].endsWith('…'));
  assert.ok(measure(long[1]) <= 200);
});

test('Native iOS-Dateien: neue Methoden für Ablauf und Teilen', () => {
  const plugin = readFileSync('native/ios/App/LiftRankNativePlugin.swift', 'utf8');
  const bridge = readFileSync('src/native/bridge.ts', 'utf8');
  for (const m of ['getSignature', 'shareFile']) {
    assert.match(plugin, new RegExp(`CAPPluginMethod\\(name: "${m}"`));
    assert.match(plugin, new RegExp(`func ${m}\\(`));
    assert.match(bridge, new RegExp(`\\.${m}\\(`));
  }
  assert.match(plugin, /ExpirationDate/);
  const widget = readFileSync('native/ios/Widget/LiftRankWidget.swift', 'utf8');
  assert.match(widget, /expiryNote/);
});
