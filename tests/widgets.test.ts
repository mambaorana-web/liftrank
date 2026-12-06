import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildWidgetSnapshot } from '../src/native/widgets.ts';
import { getState } from '../src/app/store.ts';

test('Widget-Daten: leerer Zustand ergibt gültige Werte ohne Rang', () => {
  const s = getState();
  const snap = buildWidgetSnapshot({ ...s, steps: { ...s.steps, goal: 8000, days: { '2026-12-04': { steps: 4321, source: 'health' } as never } } }, new Date(2026, 11, 4, 12));
  assert.equal(snap.hasRank, false);
  assert.equal(snap.steps, 4321);
  assert.equal(snap.goal, 8000);
  assert.equal(snap.tier, 'Noch kein Rang');
  assert.doesNotThrow(() => JSON.stringify(snap));
});

test('Native iOS-Dateien: Plugin-Name, Methoden und Widget-Daten passen zur Web-Seite', () => {
  const plugin = readFileSync('native/ios/App/LiftRankNativePlugin.swift', 'utf8');
  const bridge = readFileSync('src/native/bridge.ts', 'utf8');
  assert.match(plugin, /jsName = "LiftRankNative"/);
  for (const m of ['setWidgetData', 'setAppIcon']) {
    assert.match(plugin, new RegExp(`func ${m}\\(`));
    assert.match(bridge, new RegExp(`${m}\\(`));
  }
  const widget = readFileSync('native/ios/Widget/LiftRankWidget.swift', 'utf8');
  for (const k of Object.keys(buildWidgetSnapshot(getState()))) assert.match(widget, new RegExp(`"${k}"`), `Widget liest "${k}"`);
  // alle Shop-Logos außer Klassik haben ein Symbol in beiden Größen
  const setup = readFileSync('scripts/native-setup.mjs', 'utf8');
  for (const id of ['blitz', 'krone', 'lorbeer']) {
    assert.match(setup, new RegExp(`'${id}'`));
    readFileSync(`native/ios/icons/icon-${id}@2x.png`);
    readFileSync(`native/ios/icons/icon-${id}@3x.png`);
  }
});

test('Shop-Widgets: nur gekaufte sind freigeschaltet, Ringe und Ziele sind dabei', () => {
  const s = getState();
  const none = buildWidgetSnapshot({ ...s, wallet: { ...s.wallet, owned: ['klassik'] } }, new Date(2026, 11, 4, 12));
  assert.deepEqual(none.owned, []);
  assert.deepEqual(Object.keys(none.prices).sort(), ['ringe', 'uhr', 'ziel']);
  assert.equal(none.rings.length, 3);
  assert.deepEqual(none.rings.map((r) => r.label), ['Trainings', 'Arbeitssätze', 'Login-Tage']);
  assert.ok(none.rings.every((r) => /^#[0-9a-fA-F]{6}$/.test(r.color)), 'Ringfarben als Hex (Swift liest nur #RRGGBB)');
  assert.ok(/^#[0-9a-fA-F]{6}$/.test(none.tierColor));
  const some = buildWidgetSnapshot({ ...s, wallet: { ...s.wallet, owned: ['klassik', 'uhr', 'ringe', 'krone'] } }, new Date(2026, 11, 4, 12));
  assert.deepEqual(some.owned.sort(), ['ringe', 'uhr']);
});

test('Shop-Widgets sind im iOS-Widget-Paket registriert und zeigen gesperrt einen Shop-Hinweis', () => {
  const widget = readFileSync('native/ios/Widget/LiftRankWidget.swift', 'utf8');
  for (const w of ['WatchWidget()', 'RingsWidget()', 'GoalWidget()']) assert.ok(widget.includes(w), w);
  for (const id of ['"uhr"', '"ringe"', '"ziel"']) assert.ok(widget.includes(`isOwned(${id})`), id);
  assert.match(widget, /Im Shop freischalten/);
  assert.ok(!widget.includes('Text("RANG")'), 'keine Großbuchstaben-Labels');
});

test('native-setup trägt das eigene Plugin in die packageClassList ein', () => {
  const setup = readFileSync('scripts/native-setup.mjs', 'utf8');
  assert.match(setup, /packageClassList/);
  assert.match(setup, /'LiftRankNativePlugin'/);
  assert.match(readFileSync('native/ios/App/LiftRankNativePlugin.swift', 'utf8'), /@objc\(LiftRankNativePlugin\)/);
});

test('Widget-Auswahl zeigt den echten Kaufstatus (nicht gekaufte Shop-Widgets gesperrt)', () => {
  const widget = readFileSync('native/ios/Widget/LiftRankWidget.swift', 'utf8');
  assert.match(widget, /s\.owned = LRSnapshot\.load\(\)\.owned/);
  assert.ok(!/context\.isPreview \? \.sample/.test(widget), 'Vorschau darf nicht alles freischalten');
});
