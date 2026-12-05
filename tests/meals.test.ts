import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteMeal, getState, logFood, logMeal, saveMeal } from '../src/app/store.ts';

test('Gespeicherte Mahlzeiten: speichern, eintragen, löschen', () => {
  const food = { id: 'test-hafer', name: 'Haferflocken', kcal: 370, protein: 13, carbs: 59, fat: 7, unit: 'g', custom: true } as never;
  const a = logFood('2026-12-04', 'fruehstueck', food, 80);
  const b = logFood('2026-12-04', 'fruehstueck', food, 20);
  const meal = saveMeal('  Mein Frühstück  ', [a, b]);
  assert.ok(meal);
  assert.equal(meal!.name, 'Mein Frühstück');
  assert.equal(meal!.items.length, 2);
  assert.equal(saveMeal('', [a]), null);
  assert.equal(saveMeal('Leer', []), null);
  const before = getState().nutri.log.length;
  assert.equal(logMeal('2026-12-05', 'mittag', meal!.id), 2);
  const added = getState().nutri.log.slice(before);
  assert.deepEqual(added.map((e) => [e.date, e.slot, e.g]), [['2026-12-05', 'mittag', 80], ['2026-12-05', 'mittag', 20]]);
  assert.ok(added.every((e) => e.food?.name === 'Haferflocken'), 'Schnappschuss eigener Lebensmittel bleibt erhalten');
  deleteMeal(meal!.id);
  assert.equal(getState().nutri.meals.length, 0);
  assert.equal(logMeal('2026-12-05', 'mittag', meal!.id), 0);
});
