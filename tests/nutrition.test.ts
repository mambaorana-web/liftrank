import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bmrMifflinMale, clampRate, computeTargets, defaultNutritionProfile, eerBoys, etaWeeks, formulaTdee, minHealthyWeight } from '../src/nutrition/energy.ts';
import { adaptiveTdee, weightTrend } from '../src/nutrition/adaptive.ts';
import { buildIndex, levenshtein, normalize, searchFoods } from '../src/nutrition/search.ts';
import { planWeek, scaleTemplate, shoppingList, foodAllowed } from '../src/nutrition/planner.ts';
import type { Food, MealTemplate } from '../src/nutrition/types.ts';

const near = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b} (±${tol})`);
const teen = { age: 17, heightCm: 180, weightKg: 70 };
const adult = { age: 25, heightCm: 180, weightKg: 80 };

test('Formeln: Mifflin-St Jeor und IOM-EER (Referenzwerte)', () => {
  assert.equal(bmrMifflinMale(adult), 1805);
  near(eerBoys(teen, 1.06), 2765.3, 0.2);
  assert.equal(formulaTdee(teen, 1.45, 0).method, 'iom-teen');
  assert.equal(formulaTdee(adult, 1.45, 0).method, 'mifflin');
  near(formulaTdee(teen, 1.45, 3).training, (3.5 * 70 * 3) / 7, 1e-9);
});

test('Schutzgrenzen: Jugendliche höchstens 0,5 kg/Woche und ≤ 15 % Defizit', () => {
  const tdee = formulaTdee(teen, 1.45, 3).tdee;
  const r = clampRate('abnehmen', -1, teen, tdee);
  assert.ok(r.limited);
  assert.ok(r.rate >= -0.5);
  assert.ok(((-r.rate * 7700) / 7) <= tdee * 0.15 + 1e-6);
  const t = computeTargets(teen, { ...defaultNutritionProfile(), goal: 'abnehmen', rateKgPerWeek: -1 });
  assert.ok(t.kcal >= t.tdee * 0.85 - 10);
  assert.ok(t.notes.some((n) => n.includes('Eltern')));
});

test('Schutzgrenzen: Aufbau max. 0,5 kg/Woche, BMI-Untergrenze', () => {
  assert.equal(clampRate('aufbauen', 2, teen, 2800).rate, 0.5);
  near(minHealthyWeight(180), 60, 0.1);
});

test('Ziele: Makros ergeben die Kalorien, Protein nach g/kg', () => {
  const t = computeTargets(teen, { ...defaultNutritionProfile(), goal: 'aufbauen', rateKgPerWeek: 0.25, proteinPerKg: 2 });
  assert.equal(t.protein, 140);
  near(t.protein * 4 + t.fat * 9 + t.carbs * 4, t.kcal, 6);
  assert.ok(t.kcal > t.tdee);
  assert.ok(t.trainingDayKcal > t.restDayKcal);
  assert.equal(etaWeeks(70, 75, 0.25), 20);
  assert.equal(etaWeeks(70, 65, 0.25), null);
});

test('Trend & adaptiver Verbrauch mit synthetischen Daten', () => {
  // 28 Tage, 2.600 kcal Zufuhr, Gewicht sinkt 0,25 kg/Woche ⇒ Verbrauch ≈ 2.600 + 275 = 2.875
  const weights = [];
  const intake = new Map<string, number>();
  for (let i = 0; i < 35; i++) {
    const d = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
    weights.push({ date: d, kg: 72 - (0.25 / 7) * i + (i % 3 === 0 ? 0.3 : -0.1) });
    intake.set(d, 2600);
  }
  const trend = weightTrend(weights, '2026-12-05');
  assert.ok(trend.get('2026-12-05')! < 72);
  const a = adaptiveTdee(weights, intake, 2700, '2026-12-06', 2600);
  assert.ok(a.observed != null);
  near(a.observed!, 2875, 180);
  assert.ok(a.confidence > 0.9);
  const none = adaptiveTdee(weights.slice(0, 3), new Map(), 2700, '2026-12-06', 2600);
  assert.equal(none.observed, null);
  assert.equal(none.blended, 2700);
});

const F = (id: string, name: string, kcal: number, p: number, c: number, f: number, tags: Food['tags'] = [], aliases?: string[]): Food => ({
  id, name, category: 'snacks', kcal, protein: p, carbs: c, fat: f, fiber: 0, portions: [{ label: '100 g', g: 100 }], tags, aliases,
});
const foods: Food[] = [
  F('haehnchen', 'Hähnchenbrust, roh', 112, 23.6, 0, 1.6, ['laktosefrei', 'glutenfrei']),
  F('brokkoli', 'Brokkoli, gekocht', 35, 2.4, 4.4, 0.4, ['vegan', 'vegetarisch', 'laktosefrei', 'glutenfrei']),
  F('reis', 'Reis, gekocht', 130, 2.7, 28, 0.3, ['vegan', 'vegetarisch', 'laktosefrei', 'glutenfrei']),
  F('quark', 'Magerquark', 67, 12, 4, 0.3, ['vegetarisch', 'glutenfrei']),
  F('hafer', 'Haferflocken', 370, 13.5, 58.7, 7, ['vegan', 'vegetarisch', 'laktosefrei'], ['Oats']),
  F('tofu', 'Tofu natur', 120, 13, 1.5, 7, ['vegan', 'vegetarisch', 'laktosefrei', 'glutenfrei', 'soja']),
  F('banane', 'Banane', 93, 1.1, 20, 0.2, ['vegan', 'vegetarisch', 'laktosefrei', 'glutenfrei']),
  F('erdnuss', 'Erdnussbutter', 600, 25, 15, 50, ['vegan', 'vegetarisch', 'laktosefrei', 'glutenfrei', 'nuss']),
];
const fmap = new Map(foods.map((f) => [f.id, f]));

test('Suche: Umlaute, Tippfehler, Aliase, Ranking', () => {
  const idx = buildIndex(foods);
  assert.equal(normalize('Hähnchen-Brust!'), 'haehnchen brust');
  assert.equal(searchFoods(idx, 'haehnchen')[0].id, 'haehnchen');
  assert.equal(searchFoods(idx, 'hahnchen')[0].id, 'haehnchen');
  assert.equal(searchFoods(idx, 'brokoli')[0].id, 'brokkoli');
  assert.equal(searchFoods(idx, 'oats')[0].id, 'hafer');
  assert.equal(searchFoods(idx, 'reis gek')[0].id, 'reis');
  assert.equal(searchFoods(idx, 'xyzabc').length, 0);
  assert.equal(levenshtein('brokoli', 'brokkoli'), 1);
});

const T = (id: string, slots: MealTemplate['slots'], items: MealTemplate['items']): MealTemplate => ({ id, name: id, slots, items, prepMin: 10 });
const templates: MealTemplate[] = [
  T('porridge', ['fruehstueck'], [{ foodId: 'hafer', g: 70, scalable: true }, { foodId: 'banane', g: 100 }, { foodId: 'quark', g: 150, scalable: true }]),
  T('porridge-vegan', ['fruehstueck'], [{ foodId: 'hafer', g: 80, scalable: true }, { foodId: 'banane', g: 100 }, { foodId: 'erdnuss', g: 15 }]),
  T('reis-haehnchen', ['mittag', 'abend'], [{ foodId: 'reis', g: 200, scalable: true }, { foodId: 'haehnchen', g: 150, scalable: true }, { foodId: 'brokkoli', g: 150 }]),
  T('reis-tofu', ['mittag', 'abend'], [{ foodId: 'reis', g: 200, scalable: true }, { foodId: 'tofu', g: 180, scalable: true }, { foodId: 'brokkoli', g: 150 }]),
  T('quark-snack', ['snack'], [{ foodId: 'quark', g: 250, scalable: true }, { foodId: 'banane', g: 100 }]),
  T('banane-erdnuss', ['snack'], [{ foodId: 'banane', g: 120 }, { foodId: 'erdnuss', g: 20, scalable: true }]),
  T('haehnchen-pfanne', ['mittag', 'abend'], [{ foodId: 'haehnchen', g: 180, scalable: true }, { foodId: 'reis', g: 180, scalable: true }]),
  T('tofu-pfanne', ['mittag', 'abend'], [{ foodId: 'tofu', g: 200, scalable: true }, { foodId: 'reis', g: 150, scalable: true }, { foodId: 'brokkoli', g: 200 }]),
];

test('Planer: Skalierung trifft das Mahlzeitenziel', () => {
  const pm = scaleTemplate(templates[2], fmap, 700, 'mittag');
  near(pm.n.kcal, 700, 60);
  assert.ok(pm.items.every((i) => i.g % 5 === 0 || i.g === 150));
});

test('Planer: Woche – Kalorien ±5 %, Ernährungsform, Abwechslung, Reproduzierbarkeit', () => {
  const days = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-0${i + 1}`, kcal: 2800, protein: 140 }));
  const prefs = { diet: 'alles' as const, exclude: [], lactoseFree: false, glutenFree: false, mealsPerDay: 4 as const };
  const w = planWeek(templates, fmap, days, prefs, '2026-12-01');
  assert.equal(w.length, 7);
  for (const d of w) {
    assert.equal(d.meals.length, 4);
    near(d.n.kcal, 2800, 2800 * 0.05);
  }
  const again = planWeek(templates, fmap, days, prefs, '2026-12-01');
  assert.deepEqual(again.map((d) => d.meals.map((m) => m.templateId)), w.map((d) => d.meals.map((m) => m.templateId)));
  for (let i = 1; i < 7; i++) for (let k = 0; k < 4; k++) if (w[i].meals[k] && w[i - 1].meals[k]) {
    // nie zweimal hintereinander dieselbe Vorlage in derselben Mahlzeit, wenn Alternativen existieren
    const slot = w[i].meals[k].slot;
    const alternatives = templates.filter((t) => t.slots.includes(slot)).length;
    if (alternatives >= 3) assert.notEqual(w[i].meals[k].templateId, w[i - 1].meals[k].templateId);
  }
  const vegan = planWeek(templates, fmap, days, { ...prefs, diet: 'vegan' }, 'x');
  for (const d of vegan) for (const m of d.meals) for (const it of m.items) assert.ok(foodAllowed(fmap.get(it.foodId)!, { ...prefs, diet: 'vegan' }), it.foodId);
  const noNuts = planWeek(templates, fmap, days, { ...prefs, exclude: ['nuss'] }, 'y');
  for (const d of noNuts) for (const m of d.meals) assert.ok(!m.items.some((i) => i.foodId === 'erdnuss'));
  const list = shoppingList(w, fmap);
  assert.ok(list.length > 0 && list.every((x) => x.g > 0));
});

// ---- 2.0-Review: Schutzgrenzen & adaptiver Verbrauch
import { computeTargets as ct, defaultNutritionProfile as dnp, formulaTdee as ft } from '../src/nutrition/energy.ts';
import { adaptiveTdee as ad } from '../src/nutrition/adaptive.ts';

test('Untergewicht: aus „Abnehmen“ wird „Halten“', () => {
  const b = { age: 15, heightCm: 170, weightKg: 45 };
  const p = { ...dnp(), goal: 'abnehmen' as const, rateKgPerWeek: -1, targetWeightKg: 40 };
  const t = ct(b, p);
  assert.ok(t.kcal >= ft(b, p.pal, p.trainingDaysPerWeek).tdee - 15, `kein Defizit (${t.kcal})`);
  assert.match(t.notes.join(' '), /BMI/);
});

test('Zielgewicht erreicht: kein weiteres Defizit', () => {
  const b = { age: 25, heightCm: 180, weightKg: 75 };
  const t = ct(b, { ...dnp(), goal: 'abnehmen', rateKgPerWeek: -0.5, targetWeightKg: 76 });
  assert.equal(t.rateKgPerWeek, 0);
});

test('Minderjährige: auch mit niedrigem gemessenem Verbrauch nie unter 85 % der Formel', () => {
  const b = { age: 17, heightCm: 180, weightKg: 70 };
  const p = { ...dnp(), goal: 'abnehmen' as const, rateKgPerWeek: -0.5, targetWeightKg: 65 };
  const f = ft(b, p.pal, p.trainingDaysPerWeek).tdee;
  const t = ct(b, p, 1700);
  assert.ok(t.kcal >= f * 0.85 - 10, `${t.kcal} < 85 % von ${Math.round(f)}`);
  assert.ok(t.restDayKcal >= f * 0.85 - 10, 'auch der Ruhetag hält die Untergrenze');
});

test('Adaptiver Verbrauch: Regression trifft den echten Verbrauch auch bei Wiegen alle 3 Tage', () => {
  const iso = (d: number) => new Date(Date.UTC(2026, 10, 1) + d * 864e5).toISOString().slice(0, 10);
  const w: { date: string; kg: number }[] = [];
  const intake = new Map<string, number>();
  let kg = 70;
  for (let d = 0; d < 29; d++) {
    kg -= 500 / 7700;
    intake.set(iso(d), 2000);
    if (d % 3 === 0) w.push({ date: iso(d), kg });
  }
  const r = ad(w, intake, 2500, iso(29), 2000);
  assert.ok(r.observed != null && Math.abs(r.observed - 2500) < 60, `beobachtet ${r.observed}`);
  // Nur 4 Wiegungen reichen nicht
  const r2 = ad(w.filter((_, i) => i % 3 === 0), intake, 2500, iso(29), 2000);
  assert.equal(r2.observed, null);
});

// ---- 2.1: Planer mit echten Daten (data/foods, data/meals)
import { readdirSync, readFileSync } from 'node:fs';
import { planWeek as pw } from '../src/nutrition/planner.ts';
const loadDir = (d: string) => readdirSync(d).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(`${d}/${f}`, 'utf8')));

test('Echte Rezepte: Kalorien ±3 %, Protein 75–125 % – auch bei 3.800 kcal glutenfrei und 1.900 kcal vegan', () => {
  const foods = new Map<string, Food>(loadDir('data/foods').map((f: Food) => [f.id, f]));
  const meals = loadDir('data/meals') as MealTemplate[];
  for (const [kcal, protein, diet, gf] of [[3800, 170, 'alles', true], [3800, 170, 'vegan', true], [1900, 130, 'vegan', false], [3200, 144, 'vegetarisch', false]] as const) {
    const days = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-0${i + 1}`, kcal, protein }));
    const w = pw(meals, foods, days, { diet, exclude: [], lactoseFree: false, glutenFree: gf, mealsPerDay: 4 }, 'x', {});
    for (const d of w) {
      assert.ok(Math.abs(d.n.kcal - kcal) / kcal <= 0.031, `${diet}/${kcal}: ${Math.round(d.n.kcal)} kcal`);
      assert.ok(d.n.protein <= protein * 1.25 && d.n.protein >= protein * 0.75, `${diet}/${kcal}: ${Math.round(d.n.protein)} g Protein`);
      for (const m of d.meals) for (const it of m.items) assert.ok(it.g <= 450, `${it.foodId} ${it.g} g`);
    }
  }
});
