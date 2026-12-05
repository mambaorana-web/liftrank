import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percentileToElo, eloToPercentile } from '../src/ranking/elo.ts';
import { estimate1RM, epley, brzycki } from '../src/ranking/e1rm.ts';
import { effectiveLoad, enteredWeightFor } from '../src/ranking/load.ts';
import { tierFor, TIERS } from '../src/ranking/tiers.ts';
import { anchorsFor, groupKey, AGE_FACTOR } from '../src/ranking/standards.ts';
import { percentileFromLnAnchors, weightFromLnAnchors, normalCdf, normalInv } from '../src/ranking/stats.ts';
import { computeOverview, bodyweightAt, ageAt, eloHistory, type RankContext } from '../src/ranking/engine.ts';
import { SEED_EQUIPMENT, SEED_EXERCISES } from '../src/data/seed.ts';
import { capCurveElo, capCurveInverse, CAP_EXPONENT } from '../src/ranking/cap.ts';
import type { Workout, WorkoutSet } from '../src/data/types.ts';

const near = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b} (±${tol})`);

test('Elo-Formel: Tabellenwerte aus CLAUDE.md 5.1', () => {
  near(percentileToElo(0.01), 202, 1);
  near(percentileToElo(0.05), 488, 1);
  near(percentileToElo(0.2), 759, 1);
  assert.equal(percentileToElo(0.5), 1000);
  near(percentileToElo(0.8), 1241, 1);
  near(percentileToElo(0.95), 1512, 1);
  near(percentileToElo(0.99), 1798, 1);
  assert.equal(percentileToElo(0.998), 2000);
  assert.equal(percentileToElo(0), 0 + percentileToElo(0.001)); // Untergrenze p = 0,001
  assert.ok(percentileToElo(0) >= 0);
  near(eloToPercentile(1241), 0.8, 0.001);
});

test('Normalverteilung: CDF und Inverse sind konsistent', () => {
  for (const p of [0.01, 0.05, 0.2, 0.5, 0.8, 0.95, 0.99]) near(normalCdf(normalInv(p)), p, 1e-6);
  near(normalInv(0.95), 1.6449, 1e-4);
});

test('e1RM: Formeln und Grenzen', () => {
  assert.deepEqual(estimate1RM(100, 1), { e1rm: 100, confidence: 'hoch' });
  const r5 = estimate1RM(100, 5)!;
  near(r5.e1rm, (epley(100, 5) + brzycki(100, 5)) / 2, 1e-9);
  near(r5.e1rm, 114.58, 0.01);
  assert.equal(estimate1RM(50, 12)!.confidence, 'niedrig');
  near(estimate1RM(50, 12)!.e1rm, 70, 1e-9);
  assert.equal(estimate1RM(50, 16), null);
  assert.equal(estimate1RM(0, 5), null);
});

test('loadType-Umrechnung inkl. Umkehrung', () => {
  const smith = { loadType: 'smithPlates' as const, calibrationFactor: 1 };
  assert.equal(effectiveLoad(smith, { barWeightKg: 13.6 }, 40, 70), 53.6);
  near(enteredWeightFor(smith, { barWeightKg: 13.6 }, 53.6, 70), 40, 1e-9);
  assert.equal(effectiveLoad({ loadType: 'bodyweightPlus', calibrationFactor: 1 }, undefined, 10, 70), 80);
  assert.equal(effectiveLoad({ loadType: 'assisted', calibrationFactor: 1 }, undefined, 30, 70), 40);
  assert.equal(effectiveLoad({ loadType: 'stack', calibrationFactor: 0.8 }, undefined, 50, 70), 40);
  assert.equal(effectiveLoad({ loadType: 'assisted', calibrationFactor: 1 }, undefined, 80, 70), null);
});

test('Stufen-Grenzen', () => {
  assert.equal(tierFor(0).label, 'Eisen I');
  assert.equal(tierFor(399).tier.id, 'eisen');
  assert.equal(tierFor(400).label, 'Bronze I');
  assert.equal(tierFor(1000).tier.id, 'gold');
  assert.equal(tierFor(1149).label, 'Gold III');
  assert.equal(tierFor(1150).label, 'Platin I');
  assert.equal(tierFor(2000).label, 'Legende III');
  assert.equal(tierFor(2000).nextAt, null);
  assert.equal(tierFor(1149).nextLabel, 'Platin I');
  assert.equal(tierFor(900).nextLabel, 'Gold II');
  for (let i = 1; i < TIERS.length; i++) assert.equal(TIERS[i].min, TIERS[i - 1].max + 1);
});

test('Referenzdaten: Anker treffen die Strength-Level-Werte exakt (Latzug, 75 kg)', () => {
  const a = anchorsFor('lat_pulldown', 'men_all', 75)!;
  const kg = a.ln.map((v) => Math.round(Math.exp(v)));
  assert.deepEqual(kg, [44, 61, 81, 104, 128]);
  near(percentileFromLnAnchors(a.ln, 81), 0.5, 1e-5);
  near(percentileFromLnAnchors(a.ln, 128), 0.95, 1e-5);
  near(weightFromLnAnchors(a.ln, 0.8), 104, 0.01);
});

test('Interpolation nach Körpergewicht und Randbereich', () => {
  const a72 = anchorsFor('tricep_pushdown', 'men_all', 72.5)!;
  near(Math.exp(a72.ln[2]), Math.sqrt(50 * 53), 0.01); // geometrisches Mittel in ln-Raum zwischen 70 und 75 kg
  assert.equal(anchorsFor('tricep_pushdown', 'men_all', 45)!.outOfRange, true);
  assert.equal(anchorsFor('tricep_pushdown', 'men_all', 140)!.outOfRange, false);
});

test('Altersgruppe: Anker = Erwachsene × Altersfaktor', () => {
  const all = anchorsFor('seated_cable_row', 'men_all', 70)!;
  const teen = anchorsFor('seated_cable_row', 'men_age17', 70)!;
  near(Math.exp(teen.ln[2]), Math.exp(all.ln[2]) * AGE_FACTOR, 0.01);
  assert.equal(groupKey('age', 17), 'men_age17');
  assert.equal(groupKey('age', 25), 'men_all');
  assert.equal(groupKey('all', 17), 'men_all');
});

test('Abgeleitete Schrägbank an der Multipresse liegt unter der flachen Multipresse', () => {
  const flat = anchorsFor('smith_machine_bench_press', 'men_all', 75)!;
  const inc = anchorsFor('smith_machine_incline_bench_press', 'men_all', 75)!;
  for (let i = 0; i < 5; i++) assert.ok(inc.ln[i] < flat.ln[i]);
});

// ---- Engine ----
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 2, 18);
let sid = 0;
const set = (type: WorkoutSet['type'], weight: number, reps: number, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({ id: `s${sid++}`, type, weight, reps, done: true, ...extra });
const workout = (id: string, at: number, items: [string, WorkoutSet[]][]): Workout => ({
  id,
  name: 'Test',
  createdAt: at,
  updatedAt: at,
  startedAt: at - 3600_000,
  endedAt: at,
  exercises: items.map(([exerciseId, sets], i) => ({ id: `${id}-${i}`, exerciseId, sets })),
});
const eqMap = Object.fromEntries(SEED_EQUIPMENT.map((e) => [e.id, e]));
const ctxWith = (workouts: Workout[], mode: 'age' | 'all' = 'all'): RankContext => ({
  exercises: SEED_EXERCISES,
  equipment: eqMap,
  workouts,
  bodyweights: [{ id: 'b1', createdAt: 0, updatedAt: 0, date: '2026-01-01', kg: 75 }],
  profile: { birthDate: '2009-05-01', bodyweightKg: 75 },
  mode,
  asOf: NOW,
});

test('Engine: Aufwärmsätze zählen nie', () => {
  const w = workout('w1', NOW - DAY, [['ex-lat', [set('warmup', 140, 5), set('work', 60, 8)]]]);
  const ov = computeOverview(ctxWith([w]));
  assert.equal(ov.exercises['ex-lat'].best.weight, 60);
});

test('Engine: Median-Leistung ≈ 1000 Elo, Altersvergleich ergibt höhere Elo', () => {
  // Latzug 81 kg × 1 bei 75 kg KG = Intermediate (p50)
  const w = workout('w1', NOW - DAY, [['ex-lat', [set('work', 81, 1)]]]);
  const all = computeOverview(ctxWith([w], 'all'));
  near(all.exercises['ex-lat'].elo, 1000, 1);
  const teen = computeOverview(ctxWith([w], 'age'));
  assert.ok(teen.exercises["ex-lat"].elo > all.exercises["ex-lat"].elo, `teen=${teen.exercises["ex-lat"].elo}`);
  assert.equal(teen.group, 'men_age17');
  assert.equal(teen.exercises['ex-lat'].confidence, 'mittel');
});

test('Engine: Multipresse addiert Stangengewicht', () => {
  // Abgeleiteter p50-Wert bei 75 kg: 89 × 81/92 ≈ 78,4 kg Gesamtlast → Scheiben ≈ 64,8 kg
  const w = workout('w1', NOW - DAY, [['ex-smith-incline', [set('work', 64.8, 1)]]]);
  const ov = computeOverview(ctxWith([w]));
  near(ov.exercises['ex-smith-incline'].elo, 1000, 3);
});

test('Engine: 4-Wochen-Fenster und Allzeit-Rang', () => {
  // 35 Tage alt: zählt nicht mehr für den aktuellen Rang, aber für den Allzeit-Rang
  const old = workout('w-old', NOW - 35 * DAY, [['ex-lat', [set('work', 120, 1)]]]);
  const recent = workout('w-new', NOW - DAY, [['ex-lat', [set('work', 70, 1)]]]);
  const ov = computeOverview(ctxWith([old, recent]));
  assert.equal(ov.exercises['ex-lat'].best.weight, 70);
  assert.ok(ov.exercises['ex-lat'].allTimeElo > ov.exercises['ex-lat'].elo);
});

test('Engine: einarmige Sätze und >15 Wdh. werden nicht gerankt', () => {
  const w = workout('w1', NOW - DAY, [['ex-chest-press', [set('work', 100, 5, { singleArm: true }), set('work', 60, 20), set('work', 50, 8)]]]);
  const ov = computeOverview(ctxWith([w]));
  assert.equal(ov.exercises['ex-chest-press'].best.weight, 50);
});

test('Engine: Muskelgruppen & Gesamt ohne fehlende Gruppen', () => {
  const w = workout('w1', NOW - DAY, [
    ['ex-lat', [set('work', 81, 1)]],
    ['ex-pushdown', [set('work', 53, 1)]],
  ]);
  const ov = computeOverview(ctxWith([w]));
  assert.ok(ov.groups.ruecken);
  assert.ok(ov.groups.trizeps);
  assert.equal(ov.groups.beine, undefined);
  assert.ok(ov.overall!.missing.includes('beine'));
  near(ov.overall!.elo, 1000, 15);
});

test('Engine: Abstand zur nächsten Stufe führt tatsächlich zur nächsten Stufe', () => {
  const w = workout('w1', NOW - DAY, [['ex-fly', [set('work', 70, 8)]]]);
  const r = computeOverview(ctxWith([w])).exercises['ex-fly'];
  assert.ok(r.next && r.next.delta > 0);
  const w2 = workout('w2', NOW - DAY / 2, [['ex-fly', [set('work', Math.ceil(r.next!.target1RM * 10) / 10, 1)]]]);
  const r2 = computeOverview(ctxWith([w2])).exercises['ex-fly'];
  assert.equal(r2.tier.label, r.next!.label);
});

test('Engine: Kabel-Übersetzung ≥ 2 senkt Konfidenz', () => {
  const eq = { ...eqMap, 'eq-cable': { ...eqMap['eq-cable'], cableRatio: 2 } };
  const w = workout('w1', NOW - DAY, [['ex-pushdown', [set('work', 40, 10)]]]);
  const ov = computeOverview({ ...ctxWith([w]), equipment: eq });
  assert.equal(ov.exercises['ex-pushdown'].confidence, 'niedrig');
});

test('Körpergewicht zum Zeitpunkt des Satzes, Alter', () => {
  const entries = [
    { id: 'a', createdAt: 0, updatedAt: 0, date: '2026-01-01', kg: 70 },
    { id: 'b', createdAt: 0, updatedAt: 0, date: '2026-06-01', kg: 74 },
  ];
  assert.equal(bodyweightAt(entries, 80, Date.UTC(2026, 3, 1)).kg, 70);
  assert.equal(bodyweightAt(entries, 80, Date.UTC(2026, 7, 1)).kg, 74);
  assert.equal(bodyweightAt([], undefined, NOW).known, false);
  assert.equal(ageAt('2009-05-01', NOW), 17);
});

test('Elo-Verlauf je Trainingstag', () => {
  const ws = [
    workout('w1', NOW - 10 * DAY, [['ex-lat', [set('work', 60, 8)]]]),
    workout('w2', NOW - 3 * DAY, [['ex-lat', [set('work', 65, 8)]]]),
  ];
  const h = eloHistory(ctxWith(ws), { kind: 'exercise', id: 'ex-lat' });
  assert.equal(h.length, 2);
  assert.ok(h[1].elo > h[0].elo);
});

// ---- Elo 2.0: eigene 2000-Ziele ----
test('Cap-Kurve: Median = 1000, Ziel = 2000, konvex, Umkehrung', () => {
  assert.equal(capCurveElo(80, 80, 200), 1000);
  assert.equal(capCurveElo(200, 80, 200), 2000);
  assert.equal(capCurveElo(250, 80, 200), 2000);
  const mid = 80 * Math.sqrt(200 / 80); // t = 0,5
  near(capCurveElo(mid, 80, 200), 1000 + 1000 * Math.pow(0.5, CAP_EXPONENT), 1e-9);
  assert.ok(capCurveElo(mid, 80, 200) < 1500, 'progressiv schwerer');
  near(capCurveInverse(capCurveElo(150, 80, 200), 80, 200), 150, 1e-6);
});

test('Elo 2.0: Ziel-Gewicht × 10 Wdh. = genau 2000, weniger Wdh. oder Gewicht = weniger', () => {
  const w = (weight: number, reps: number) => workout('w', NOW - DAY, [['ex-smith-incline', [set('work', weight, reps)]]]);
  const elo = (weight: number, reps: number) => computeOverview(ctxWith([w(weight, reps)], 'age')).exercises['ex-smith-incline'].elo;
  assert.equal(elo(200, 10), 2000);
  assert.ok(elo(200, 9) < 2000);
  assert.ok(elo(190, 10) < 2000);
  assert.ok(elo(200, 9) > elo(200, 8));
  assert.ok(elo(150, 10) > elo(140, 10));
});

test('Elo 2.0: Beispiel 120 kg × 8 an der Multipresse ist kein 2000 mehr', () => {
  const ws = [workout('w', NOW - DAY, [['ex-smith-incline', [set('failure', 120, 8), set('failure', 120, 8)]]])];
  const r = computeOverview(ctxWith(ws, 'age')).exercises['ex-smith-incline'];
  assert.ok(r.elo > 1300 && r.elo < 1700, `elo=${r.elo}`);
  assert.equal(r.cap?.weight, 200);
});

test('Elo 2.0: Kabel-Curls – voller Block (50) × 10 = 2000, obwohl Referenz-Elite höher liegt', () => {
  const ws = [workout('w', NOW - DAY, [['ex-cable-curl', [set('work', 50, 10)]]])];
  assert.equal(computeOverview(ctxWith(ws, 'all')).exercises['ex-cable-curl'].elo, 2000);
});

test('Elo 2.0: Übungen ohne Vergleichsdaten (Klimmzüge, Kreuzheben) werden über das Ziel gerankt', () => {
  const ws = [workout('w', NOW - DAY, [['ex-pullup', [set('work', 10, 8)]], ['ex-deadlift', [set('work', 140, 5)]]])];
  const ov = computeOverview(ctxWith(ws, 'all'));
  assert.ok(ov.exercises['ex-pullup'] && ov.exercises['ex-pullup'].scaleOnly);
  assert.equal(ov.exercises['ex-pullup'].confidence, 'niedrig');
  assert.ok(ov.exercises['ex-deadlift'].elo > 0 && ov.exercises['ex-deadlift'].elo < 2000);
  const top = computeOverview(ctxWith([workout('w2', NOW - DAY, [['ex-deadlift', [set('work', 250, 10)]]])], 'all'));
  assert.equal(top.exercises['ex-deadlift'].elo, 2000);
});

test('Elo 2.0: ohne Ziel bleibt das Perzentil-System (Beine/Core)', () => {
  const ex = SEED_EXERCISES.find((e) => e.id === 'ex-squat')!;
  assert.equal(ex.eloCapWeight, undefined);
});

test('Engine: Satz vor 3 Wochen zählt noch, vor 5 Wochen nicht mehr', () => {
  const inside = computeOverview(ctxWith([workout('w-in', NOW - 21 * DAY, [['ex-lat', [set('work', 90, 1)]]])]));
  assert.equal(inside.exercises['ex-lat'].best.weight, 90);
  const outside = computeOverview(ctxWith([workout('w-out', NOW - 35 * DAY, [['ex-lat', [set('work', 90, 1)]]])]));
  assert.ok(!outside.exercises['ex-lat'] || outside.exercises['ex-lat'].elo == null || outside.exercises['ex-lat'].best == null, 'außerhalb des Fensters kein aktueller Rang');
});
