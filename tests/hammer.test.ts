import test from 'node:test';
import assert from 'node:assert/strict';
import { CAP_FACTOR, HAMMER_CAPS, HAMMER_EXERCISES, medianAt75, scaledCap } from '../src/data/hammer.ts';
import { ELO_CAPS, SEED_EQUIPMENT, SEED_EXERCISES } from '../src/data/seed.ts';
import { hasStandard } from '../src/ranking/standards.ts';

test('Hammer-Strength: eindeutige IDs, Geräte vorhanden, Referenzen existieren', () => {
  const ids = SEED_EXERCISES.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(HAMMER_EXERCISES.length >= 50);
  for (const e of HAMMER_EXERCISES) {
    assert.equal(e.section, 'hammer');
    assert.ok(SEED_EQUIPMENT.some((q) => q.id === e.equipmentId), e.id);
    if (e.standardsKey) assert.ok(hasStandard(e.standardsKey), e.standardsKey);
  }
});

test('Hammer-Strength: Ziele so anspruchsvoll wie die eigenen Ziele (Faktor zum Median)', () => {
  // eigene Ziele: Steckgewicht ≈ 2,35 × Median, Scheiben ≈ 2,8 × Median (1RM = Ziel / 0,75)
  const own = (cap: number, key: string) => cap / 0.75 / medianAt75(key)!;
  const stack = [own(ELO_CAPS['ex-fly'], 'machine_chest_fly'), own(ELO_CAPS['ex-row'], 'seated_cable_row'), own(ELO_CAPS['ex-lat'], 'lat_pulldown')];
  const plate = [own(ELO_CAPS['ex-chest-press'], 'chest_press'), own(ELO_CAPS['ex-preacher-machine'], 'machine_bicep_curl')];
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(Math.abs(avg(stack) - CAP_FACTOR.stack) < 0.1, `Steckgewicht ${avg(stack)}`);
  assert.ok(Math.abs(avg(plate) - CAP_FACTOR.plate) < 0.1, `Scheiben ${avg(plate)}`);
  for (const c of HAMMER_CAPS) {
    if (c.cap == null) continue;
    const ratio = c.cap / 0.75 / c.median!;
    assert.ok(Math.abs(ratio - CAP_FACTOR[c.kind]) / CAP_FACTOR[c.kind] < 0.06, `${c.id}: ${ratio}`);
  }
  assert.equal(scaledCap(100, 'plate'), 210);
  assert.equal(scaledCap(20, 'stack'), 35);
});
