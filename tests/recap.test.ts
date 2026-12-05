import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMonthRecap, fmtMinutes, hasRecapData, monthName, monthRange, recapAvailable, seedFor, shiftMonth, volumeComparison, type RecapInput } from '../src/recap/logic.ts';
import { SEED_EQUIPMENT, SEED_EXERCISES } from '../src/data/seed.ts';
import type { Workout, WorkoutSet } from '../src/data/types.ts';
import type { ProgressPhoto } from '../src/photos/types.ts';

const equipment = Object.fromEntries(SEED_EQUIPMENT.map((e) => [e.id, e]));
let n = 0;
const set = (weight: number, reps: number, type: WorkoutSet['type'] = 'work'): WorkoutSet => ({ id: 's' + n++, type, weight, reps, done: true });
const workout = (y: number, m: number, d: number, items: { ex: string; sets: WorkoutSet[] }[], minutes = 60): Workout => {
  const start = new Date(y, m - 1, d, 17, 0).getTime();
  return { id: 'w' + n++, name: 'Oberkörper', startedAt: start, endedAt: start + minutes * 60_000, createdAt: start, updatedAt: start, exercises: items.map((it) => ({ id: 'we' + n++, exerciseId: it.ex, sets: it.sets })) };
};
const photo = (date: string, pose: string, id: string): ProgressPhoto => ({ id, date, takenAt: new Date(date + 'T18:00:00').getTime(), pose, width: 1080, height: 1440, favorite: false, createdAt: 0, updatedAt: 0 });

const base = (over: Partial<RecapInput> = {}): RecapInput => ({
  workouts: [],
  exercises: SEED_EXERCISES,
  equipment,
  bodyweights: [],
  profile: { bodyweightKg: 72, birthDate: '2009-05-01', comparisonMode: 'age', streakTarget: 2 },
  wallet: { history: [] },
  photos: [],
  month: '2026-11',
  now: new Date(2026, 11, 5, 12).getTime(),
  ...over,
});

test('Rückblick: Monatshilfen', () => {
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(monthName('2026-11'), 'November');
  const r = monthRange('2026-11');
  assert.equal(new Date(r.start).getDate(), 1);
  assert.equal(new Date(r.end).getMonth(), 11);
  assert.equal(seedFor('2026-11'), seedFor('2026-11'));
  assert.notEqual(seedFor('2026-11'), seedFor('2026-12'));
  assert.equal(fmtMinutes(45), '45 min');
  assert.equal(fmtMinutes(125), '2 h 5 min');
  assert.equal(fmtMinutes(180), '3 h');
});

test('Rückblick: leerer Monat ergibt keinen Rückblick', () => {
  assert.equal(buildMonthRecap(base()), null);
  // Training nur im Oktober
  assert.equal(buildMonthRecap(base({ workouts: [workout(2026, 10, 20, [{ ex: 'ex-lat', sets: [set(60, 8)] }])] })), null);
  // Monat in der Zukunft
  assert.equal(buildMonthRecap(base({ month: '2027-01' })), null);
});

test('Rückblick: Zahlen ohne Aufwärmsätze, Lieblingsübung, beste Woche, Zeit', () => {
  const workouts = [
    workout(2026, 11, 3, [{ ex: 'ex-lat', sets: [set(30, 10, 'warmup'), set(60, 8), set(60, 8)] }, { ex: 'ex-pushdown', sets: [set(25, 12)] }], 50),
    workout(2026, 11, 5, [{ ex: 'ex-lat', sets: [set(62.5, 8), set(62.5, 7)] }], 40),
    workout(2026, 11, 6, [{ ex: 'ex-pushdown', sets: [set(27.5, 10)] }], 300), // vergessen zu beenden → max. 4 h
    workout(2026, 11, 20, [{ ex: 'ex-lat', sets: [set(65, 8)] }], 30),
  ];
  const r = buildMonthRecap(base({ workouts }))!;
  assert.equal(r.workouts, 4);
  assert.equal(r.trainingDays, 4);
  assert.equal(r.sets, 7, 'Aufwärmsatz zählt nicht');
  assert.equal(r.reps, 8 + 8 + 12 + 8 + 7 + 10 + 8);
  assert.equal(r.volumeKg, Math.round(60 * 8 * 2 + 25 * 12 + 62.5 * 15 + 27.5 * 10 + 65 * 8));
  assert.equal(r.totalMinutes, 50 + 40 + 240 + 30);
  assert.equal(r.favorite?.exerciseId, 'ex-lat');
  assert.equal(r.favorite?.sets, 5);
  assert.deepEqual(r.bestWeek, { start: '2026-11-02', workouts: 3 });
  assert.equal(r.partial, false);
  assert.equal(r.monthName, 'November');
  assert.ok(r.top && r.top.elo > 0);
});

test('Rückblick: Verbesserung gegenüber dem Vormonat und Rang-Aufstiege', () => {
  const workouts = [
    workout(2026, 10, 25, [{ ex: 'ex-lat', sets: [set(55, 8)] }]),
    workout(2026, 11, 10, [{ ex: 'ex-lat', sets: [set(65, 8)] }]),
    workout(2026, 11, 12, [{ ex: 'ex-pushdown', sets: [set(20, 10)] }]),
    workout(2026, 11, 26, [{ ex: 'ex-pushdown', sets: [set(25, 10)] }]),
  ];
  const r = buildMonthRecap(base({ workouts }))!;
  assert.equal(r.improvement?.exerciseId, 'ex-pushdown', 'größter relativer Zuwachs');
  assert.equal(r.improvement?.firstTime, true);
  assert.ok(Math.abs(r.improvement!.gainPct - 0.25) < 1e-9);
  const lat = r.rankUps.find((x) => x.exerciseId === 'ex-lat');
  assert.ok(lat && lat.from && lat.steps > 0, 'Latzug ist aufgestiegen');
  const push = r.rankUps.find((x) => x.exerciseId === 'ex-pushdown');
  assert.ok(push && push.from === null, 'Pushdown neu gerankt');
  assert.ok(r.rankUpSteps >= 2);
  assert.ok(r.overall.to != null);
});

test('Rückblick: ohne Vorwerte und nur ein Training → keine Verbesserung', () => {
  const r = buildMonthRecap(base({ workouts: [workout(2026, 11, 10, [{ ex: 'ex-lat', sets: [set(70, 8)] }])] }))!;
  assert.equal(r.improvement, null);
});

test('Rückblick: Coins, Schritte, Fotos derselben Pose', () => {
  const at = (d: number) => new Date(2026, 10, d, 12).getTime();
  const r = buildMonthRecap(
    base({
      workouts: [workout(2026, 11, 2, [{ ex: 'ex-lat', sets: [set(60, 8)] }])],
      wallet: { history: [{ at: at(3), amount: 10, reason: 'Tag 3' }, { at: at(4), amount: -50, reason: 'Kauf' }, { at: new Date(2026, 9, 30).getTime(), amount: 99, reason: 'alt' }, { at: at(20), amount: 5, reason: 'Fortschrittsfoto' }] },
      steps: { goal: 8000, days: { '2026-11-01': { steps: 9000 }, '2026-11-02': { steps: 4000 }, '2026-10-31': { steps: 20000 } } },
      photos: [
        photo('2026-11-01', 'vorne', 'p1'),
        photo('2026-11-05', 'seite', 'p2'),
        photo('2026-11-15', 'vorne', 'p3'),
        photo('2026-11-28', 'vorne', 'p4'),
        { ...photo('2026-11-29', 'vorne', 'p5'), deletedAt: 1 },
        photo('2026-10-28', 'vorne', 'p0'),
      ],
    }),
  )!;
  assert.equal(r.coins, 15);
  assert.deepEqual(r.steps, { total: 13000, goalDays: 1 });
  assert.equal(r.photoDays, 4);
  assert.deepEqual(r.photoCompare, { pose: 'vorne', firstId: 'p1', lastId: 'p4' });
});

test('Rückblick: nur Fotos, kein Training, ein einzelnes Foto', () => {
  const r = buildMonthRecap(base({ photos: [photo('2026-11-09', 'vorne', 'x')] }))!;
  assert.equal(r.workouts, 0);
  assert.equal(r.volumeKg, 0);
  assert.deepEqual(r.photoCompare, { pose: 'vorne', firstId: 'x', lastId: null });
});

test('Rückblick: laufender Monat ist „bisher“, Angebot nur am 1.–14. für den Vormonat', () => {
  const w = [workout(2026, 11, 10, [{ ex: 'ex-lat', sets: [set(60, 8)] }]), workout(2026, 12, 2, [{ ex: 'ex-lat', sets: [set(62.5, 8)] }])];
  const now = new Date(2026, 11, 5, 12).getTime();
  const cur = buildMonthRecap(base({ workouts: w, month: '2026-12', now }))!;
  assert.equal(cur.partial, true);
  assert.equal(cur.workouts, 1);
  const { month: _m, ...rest } = base({ workouts: w, now });
  assert.deepEqual(recapAvailable(rest), { month: '2026-11', partial: false });
  assert.equal(recapAvailable({ ...rest, now: new Date(2026, 11, 15, 12).getTime() }), null);
  assert.equal(recapAvailable({ ...rest, workouts: [w[1]] }), null, 'Vormonat leer');
  assert.equal(hasRecapData(rest, '2026-11'), true);
  assert.equal(hasRecapData(rest, '2026-09'), false);
});

test('Rückblick: Kilo-Vergleiche', () => {
  assert.equal(volumeComparison(100), null);
  assert.equal(volumeComparison(500), 'so viel wie 2 Konzertflügel');
  assert.equal(volumeComparison(2100), 'so viel wie 1,5 Kleinwagen');
  assert.equal(volumeComparison(42_000), 'so viel wie 8,4 Elefanten');
  assert.equal(volumeComparison(5000), 'so viel wie 1 Elefant');
});
