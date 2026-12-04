/**
 * Prüft und bündelt die Lebensmittel-Datenbank.
 *   data/foods/*.json  (Arrays von Food)   →  public/data/foods.json
 *   data/meals/*.json  (Arrays von MealTemplate) → public/data/meals.json
 * Prüfungen: Schema, eindeutige IDs, plausible Nährwerte, Energie ≈ 4·P + 4·KH + 9·F + 2·Ballaststoffe (+7·Alkohol),
 * Tags konsistent (vegan ⇒ vegetarisch, Fisch ⇒ nicht vegetarisch), Mahlzeiten verweisen nur auf existierende Lebensmittel.
 * Aufruf: npm run foods   (Exit-Code 1 bei Fehlern)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FOOD_CATEGORY_LABEL, type Food, type MealTemplate } from '../src/nutrition/types.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/** --check=<präfix>: nur Dateien mit diesem Präfix prüfen, nichts schreiben (für parallele Daten-Agenten) */
const checkOnly = process.argv.find((a) => a.startsWith('--check='))?.slice(8) ?? null;
const errors: string[] = [];
const warnings: string[] = [];
const TAGS = new Set(['vegan', 'vegetarisch', 'laktosefrei', 'glutenfrei', 'nuss', 'fisch', 'schwein', 'ei', 'soja', 'alkohol']);
const CATS = new Set(Object.keys(FOOD_CATEGORY_LABEL));

function readDir<T>(dir: string): { file: string; items: T[] }[] {
  const p = join(root, dir);
  if (!existsSync(p)) return [];
  return readdirSync(p)
    .filter((f) => f.endsWith('.json') && (!checkOnly || f.startsWith(checkOnly)))
    .sort()
    .map((f) => {
      try {
        return { file: f, items: JSON.parse(readFileSync(join(p, f), 'utf8')) as T[] };
      } catch (e) {
        errors.push(`${dir}/${f}: kein gültiges JSON (${(e as Error).message})`);
        return { file: f, items: [] };
      }
    });
}

export function checkFood(f: Food, where: string, errs: string[], warns: string[]) {
  const id = `${where} ${f.id ?? '?'}`;
  if (!f.id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id)) errs.push(`${id}: id muss kebab-case sein`);
  if (!f.name || f.name.length < 2) errs.push(`${id}: name fehlt`);
  if (!CATS.has(f.category)) errs.push(`${id}: unbekannte Kategorie "${f.category}"`);
  for (const k of ['kcal', 'protein', 'carbs', 'fat', 'fiber'] as const) {
    if (typeof f[k] !== 'number' || !Number.isFinite(f[k]) || f[k] < 0) errs.push(`${id}: ${k} fehlt oder ungültig`);
  }
  if (f.kcal > 900) errs.push(`${id}: kcal > 900 pro 100 g`);
  const mass = f.protein + f.carbs + f.fat + f.fiber;
  if (mass > 101) errs.push(`${id}: Makros + Ballaststoffe > 100 g pro 100 g (${mass.toFixed(1)})`);
  if (f.sugar != null && f.sugar > f.carbs + 0.5) errs.push(`${id}: Zucker > Kohlenhydrate`);
  if (f.satFat != null && f.satFat > f.fat + 0.5) errs.push(`${id}: gesättigte Fette > Fett`);
  const isAlc = f.tags?.includes('alkohol');
  const est = 4 * f.protein + 4 * f.carbs + 9 * f.fat + 2 * f.fiber;
  if (!isAlc && f.kcal > 15) {
    const dev = Math.abs(est - f.kcal) / f.kcal;
    if (dev > 0.15 && Math.abs(est - f.kcal) > 12) errs.push(`${id}: Energie passt nicht zu den Makros (angegeben ${f.kcal}, berechnet ${est.toFixed(0)})`);
  }
  if (!Array.isArray(f.portions) || f.portions.length === 0) errs.push(`${id}: mindestens eine Portion angeben`);
  else for (const p of f.portions) if (!p.label || !(p.g > 0)) errs.push(`${id}: Portion ungültig`);
  if (!Array.isArray(f.tags)) errs.push(`${id}: tags fehlt`);
  else {
    for (const t of f.tags) if (!TAGS.has(t)) errs.push(`${id}: unbekannter Tag "${t}"`);
    if (f.tags.includes('vegan') && !f.tags.includes('vegetarisch')) errs.push(`${id}: vegan ⇒ auch vegetarisch`);
    if (f.tags.includes('vegan') && f.tags.includes('ei')) errs.push(`${id}: vegan und ei widersprechen sich`);
    const meat = ['fleisch', 'gefluegel', 'wurst', 'fisch'].includes(f.category);
    if (meat && f.tags.includes('vegetarisch')) errs.push(`${id}: Fleisch/Fisch kann nicht vegetarisch sein`);
    if (f.category === 'fisch' && !f.tags.includes('fisch')) warns.push(`${id}: Fisch ohne Tag "fisch"`);
  }
}

const foodFiles = readDir<Food>('data/foods');
const foods: Food[] = [];
const ids = new Map<string, string>();
for (const { file, items } of foodFiles) {
  if (!Array.isArray(items)) {
    errors.push(`data/foods/${file}: muss ein Array sein`);
    continue;
  }
  for (const f of items) {
    checkFood(f, `foods/${file}`, errors, warnings);
    if (ids.has(f.id)) errors.push(`foods/${file} ${f.id}: doppelte id (auch in ${ids.get(f.id)})`);
    ids.set(f.id, file);
    foods.push(f);
  }
}
const names = new Map<string, string>();
for (const f of foods) {
  const n = f.name.toLowerCase();
  if (names.has(n)) warnings.push(`doppelter Name "${f.name}" (${f.id} / ${names.get(n)})`);
  names.set(n, f.id);
}

const mealFiles = readDir<MealTemplate>('data/meals');
const meals: MealTemplate[] = [];
const mealIds = new Set<string>();
const SLOTS = new Set(['fruehstueck', 'mittag', 'abend', 'snack']);
for (const { file, items } of mealFiles) {
  for (const m of items) {
    const where = `meals/${file} ${m.id}`;
    if (!m.id || mealIds.has(m.id)) errors.push(`${where}: id fehlt oder doppelt`);
    mealIds.add(m.id);
    if (!m.name) errors.push(`${where}: name fehlt`);
    if (!m.slots?.length || m.slots.some((s) => !SLOTS.has(s))) errors.push(`${where}: slots ungültig`);
    if (!m.items?.length) errors.push(`${where}: items fehlen`);
    for (const it of m.items ?? []) {
      if (!ids.has(it.foodId)) errors.push(`${where}: unbekanntes Lebensmittel "${it.foodId}"`);
      if (!(it.g > 0)) errors.push(`${where}: Menge ungültig bei ${it.foodId}`);
    }
    if (!(m.items ?? []).some((i) => i.scalable)) warnings.push(`${where}: keine skalierbare Zutat`);
    meals.push(m);
  }
}

const byCat: Record<string, number> = {};
for (const f of foods) byCat[f.category] = (byCat[f.category] ?? 0) + 1;

if (process.argv.includes('--quiet') === false) {
  for (const w of warnings.slice(0, 40)) console.warn('⚠ ' + w);
  if (warnings.length > 40) console.warn(`⚠ … ${warnings.length - 40} weitere Warnungen`);
}
if (errors.length) {
  for (const e of errors.slice(0, 200)) console.error('✗ ' + e);
  console.error(`\n${errors.length} Fehler – nichts geschrieben.`);
  process.exit(1);
}
if (checkOnly) {
  console.log(`✓ Prüfung bestanden: ${foods.length} Lebensmittel, ${meals.length} Mahlzeiten (Präfix "${checkOnly}").`);
  console.log('  ' + Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c}: ${n}`).join(' · '));
  process.exit(0);
}
mkdirSync(join(root, 'public/data'), { recursive: true });
writeFileSync(join(root, 'public/data/foods.json'), JSON.stringify(foods));
writeFileSync(join(root, 'public/data/meals.json'), JSON.stringify(meals));
console.log(`✓ ${foods.length} Lebensmittel in ${Object.keys(byCat).length} Kategorien, ${meals.length} Mahlzeiten-Vorlagen geschrieben.`);
console.log('  ' + Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c}: ${n}`).join(' · '));
