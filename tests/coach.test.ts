import { test } from 'node:test';
import assert from 'node:assert/strict';
import { perSideFor, platesFor, recovery, repRange, suggestNext, weeklySets } from '../src/training/coach.ts';
import type { Workout, WorkoutSet } from '../src/data/types.ts';

const iso = { category: 'stackMachine' as const, muscles: { bizeps: 1 }, loadType: 'stack' as const, step: 2.5 };
const comp = { category: 'smith' as const, muscles: { brust: 1, schultern: 0.5, trizeps: 0.5 }, loadType: 'smithPlates' as const, step: 2.5 };
const set = (weight: number, reps: number, type: WorkoutSet['type'] = 'work'): WorkoutSet => ({ id: Math.random().toString(), type, weight, reps, done: true });

test('Wiederholungsbereich: Grund- vs. Isolationsübung', () => {
  assert.deepEqual(repRange(iso), { lo: 8, hi: 12 });
  assert.deepEqual(repRange(comp), { lo: 6, hi: 10 });
});

test('Doppelte Progression: oben angekommen → mehr Gewicht', () => {
  const s = suggestNext(comp, [[set(40, 5, 'warmup'), set(80, 10), set(80, 10), set(80, 11)]])!;
  assert.equal(s.kind, 'mehr-gewicht');
  assert.equal(s.weight, 82.5);
  assert.equal(s.reps, 6);
});

test('Doppelte Progression: im Bereich → eine Wdh. mehr', () => {
  const s = suggestNext(iso, [[set(30, 10), set(30, 9), set(30, 8)]])!;
  assert.equal(s.kind, 'mehr-wdh');
  assert.equal(s.weight, 30);
  assert.equal(s.reps, 9);
});

test('Stagnation über drei Einheiten → Deload ~10 %', () => {
  const h = [[set(100, 7), set(100, 6)], [set(100, 7), set(100, 6)], [set(100, 7), set(100, 7)]];
  const s = suggestNext(comp, h)!;
  assert.equal(s.kind, 'deload');
  assert.equal(s.weight, 90);
});

test('Ohne abgehakte Arbeitssätze kein Vorschlag', () => {
  assert.equal(suggestNext(iso, [[set(20, 10, 'warmup')]]), null);
  assert.equal(suggestNext(iso, []), null);
});

test('Scheibenrechner', () => {
  const r = platesFor(perSideFor(comp, 100));
  assert.deepEqual(r.perSide, [25, 25]);
  const b = platesFor(perSideFor({ loadType: 'total', category: 'barbell' }, 82.5, 20));
  assert.deepEqual(b.perSide, [25, 5, 1.25]);
  assert.equal(b.rest, 0);
  assert.equal(platesFor(1).rest, 1);
});

test('Wochenvolumen: primär voll, sekundär halb; Aufwärmen zählt nicht', () => {
  const w: Workout = { id: 'w', createdAt: 0, updatedAt: 0, name: 'x', startedAt: 1000, endedAt: 2000, exercises: [{ id: 'a', exerciseId: 'bank', sets: [set(20, 10, 'warmup'), set(60, 8), set(60, 8), set(60, 8)] }] };
  const v = weeklySets([w], new Map([['bank', { muscles: { brust: 1, trizeps: 0.5, schultern: 0.3 } }]]), 0);
  assert.equal(v.brust, 3);
  assert.equal(v.trizeps, 3);
  assert.equal(v.schultern, 1.5);
});

test('Erholung steigt mit der Zeit und ist für Untrainiertes null', () => {
  const H = 3_600_000;
  const w: Workout = { id: 'w', createdAt: 0, updatedAt: 0, name: 'x', startedAt: 0, endedAt: 1, exercises: [{ id: 'a', exerciseId: 'curl', sets: [set(20, 10), set(20, 10), set(20, 10)] }] };
  const m = new Map([['curl', { muscles: { bizeps: 1 } }]]);
  const r1 = recovery([w], m, 12 * H);
  const r2 = recovery([w], m, 100 * H);
  assert.ok(r1.bizeps! > 0 && r1.bizeps! < 0.3);
  assert.equal(r2.bizeps, 1);
  assert.equal(r1.brust, null);
});

import { PROGRAMS } from '../src/training/programs.ts';
import { SEED_EXERCISES } from '../src/data/seed.ts';
import { weeklySets as ws } from '../src/training/coach.ts';

test('Programme nutzen nur vorhandene Übungen und treffen das Wochenvolumen', () => {
  const map = new Map(SEED_EXERCISES.map((e) => [e.id, e]));
  for (const p of PROGRAMS) {
    for (const d of p.days) for (const i of d.items) assert.ok(map.has(i.exerciseId), `${p.id}: ${i.exerciseId} fehlt`);
    const workouts = p.days.map((d, k) => ({ id: String(k), createdAt: 0, updatedAt: 0, name: d.name, startedAt: 1, endedAt: 2, exercises: d.items.map((i) => ({ id: i.exerciseId, exerciseId: i.exerciseId, sets: Array.from({ length: i.sets }, () => set(10, 10)) })) }));
    const v = ws(workouts, map, 0);
    for (const g of ['brust', 'ruecken', 'beine'] as const) assert.ok(v[g] >= 8, `${p.id}: ${g} nur ${v[g]} Sätze`);
  }
});

test('Wiederholungsbereich nach echter Übungsart (Brustpresse Grundübung, Hammer-Curl Isolation)', () => {
  const m = new Map(SEED_EXERCISES.map((e) => [e.id, e]));
  assert.deepEqual(repRange(m.get('ex-chest-press')!), { lo: 6, hi: 10 });
  assert.deepEqual(repRange(m.get('ex-lat')!), { lo: 6, hi: 10 });
  assert.deepEqual(repRange(m.get('ex-hammer')!), { lo: 8, hi: 12 });
  assert.deepEqual(repRange(m.get('ex-cable-curl')!), { lo: 8, hi: 12 });
});

test('Kein Fehlalarm-Deload: weniger Sätze bei mehr Wdh. pro Satz', () => {
  const s = suggestNext(comp, [[set(60, 9), set(60, 9)], [set(60, 8), set(60, 8), set(60, 8)], [set(60, 8), set(60, 8), set(60, 8)]])!;
  assert.notEqual(s.kind, 'deload');
});

test('Kein Deload, wenn das Gewicht dabei gleich bliebe', () => {
  const tiny = { ...iso, step: 2.5 };
  const h = [[set(5, 9)], [set(5, 9)], [set(5, 9)]];
  assert.notEqual(suggestNext(tiny, h)!.kind, 'deload');
});
