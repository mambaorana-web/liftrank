import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyClaim, claimStatus, nextMilestone, previewClaim, rewardForDay, totalForDays, weekStrip, type StreakState } from '../src/rewards/schedule.ts';
import { CATALOG } from '../src/rewards/catalog.ts';

test('Belohnungsplan: Tabelle aus dem Auftrag', () => {
  const expect: [number, number][] = [
    [1, 10], [6, 10], [7, 25], [8, 10], [14, 30], [21, 35], [28, 40], [35, 40], [42, 40], [49, 40], [50, 100],
    [51, 10], [57, 25], [64, 30], [71, 35], [78, 40], [99, 40], [100, 250], [107, 25], [150, 250], [200, 250], [363, 10], [364, 30], [365, 1000],
  ];
  for (const [d, c] of expect) assert.equal(rewardForDay(d).amount, c, `Tag ${d}`);
});

test('Belohnungsplan: Summen', () => {
  assert.equal(totalForDays(7), 85);
  assert.equal(totalForDays(28), 370);
  assert.equal(totalForDays(50), 770);
  assert.equal(totalForDays(100), 1690);
});

test('Meilenstein und Wochenleiste', () => {
  assert.equal(nextMilestone(12).day, 50);
  assert.equal(nextMilestone(50).day, 100);
  assert.equal(nextMilestone(351).day, 365);
  assert.deepEqual(weekStrip(9).map((r) => r.day), [8, 9, 10, 11, 12, 13, 14]);
  assert.equal(weekStrip(9)[6].amount, 30);
});

const base: StreakState = { streak: 0, bestStreak: 0, lastClaimDate: null, freezes: 0 };

test('Abholen: erster Tag, Folgetag, gleicher Tag', () => {
  const a = applyClaim(base, '2026-12-03')!;
  assert.equal(a.state.streak, 1);
  assert.equal(a.reward.amount, 10);
  assert.equal(claimStatus(a.state, '2026-12-03'), 'claimed');
  assert.equal(applyClaim(a.state, '2026-12-03'), null);
  const b = applyClaim(a.state, '2026-12-04')!;
  assert.equal(b.state.streak, 2);
});

test('Abholen: über Monats- und Jahresgrenze', () => {
  const s = { ...base, streak: 6, bestStreak: 6, lastClaimDate: '2026-12-31' };
  const r = applyClaim(s, '2027-01-01')!;
  assert.equal(r.state.streak, 7);
  assert.equal(r.reward.amount, 25);
});

test('Abholen: Lücke ohne Schutz setzt zurück, beste Streak bleibt', () => {
  const s = { ...base, streak: 20, bestStreak: 20, lastClaimDate: '2026-12-01' };
  const r = applyClaim(s, '2026-12-04')!;
  assert.equal(r.state.streak, 1);
  assert.equal(r.state.bestStreak, 20);
  assert.equal(r.broken, true);
});

test('Abholen: Streak-Schutz rettet verpasste Tage', () => {
  const s = { ...base, streak: 13, bestStreak: 13, lastClaimDate: '2026-12-01', freezes: 2 };
  const r = applyClaim(s, '2026-12-03')!; // 1 Tag verpasst
  assert.equal(r.state.streak, 14);
  assert.equal(r.freezesUsed, 1);
  assert.equal(r.state.freezes, 1);
  assert.equal(r.reward.amount, 30);
  const tooMany = applyClaim({ ...s, freezes: 1 }, '2026-12-05')!; // 3 Tage verpasst, nur 1 Schutz
  assert.equal(tooMany.state.streak, 1);
  assert.equal(tooMany.state.freezes, 1);
});

test('Abholen: Uhr zurückgestellt gibt nichts', () => {
  const s = { ...base, streak: 5, bestStreak: 5, lastClaimDate: '2026-12-10' };
  assert.equal(claimStatus(s, '2026-12-08'), 'clock-back');
  assert.equal(previewClaim(s, '2026-12-08'), null);
});

test('Shop: je Kategorie 3 kaufbare Artikel plus Standard, Preise > 0', () => {
  for (const k of ['theme', 'logo', 'widget'] as const) {
    const paid = CATALOG.filter((i) => i.kind === k && i.price > 0);
    assert.equal(paid.length, 3, k);
  }
  assert.equal(CATALOG.filter((i) => i.price > 0 && ['theme', 'logo', 'widget'].includes(i.kind)).reduce((a, i) => a + i.price, 0), 2550);
});
