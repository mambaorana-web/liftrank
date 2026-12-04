import { useEffect, useMemo, useState } from 'react';
import { useAppState } from '../app/store';
import { buildIndex } from './search';
import type { Food, MealTemplate } from './types';

let cache: { foods: Food[]; meals: MealTemplate[] } | null = null;
let loading: Promise<{ foods: Food[]; meals: MealTemplate[] }> | null = null;

export function loadFoodDb(): Promise<{ foods: Food[]; meals: MealTemplate[] }> {
  if (cache) return Promise.resolve(cache);
  if (!loading) {
    loading = Promise.all([fetch('./data/foods.json').then((r) => r.json()), fetch('./data/meals.json').then((r) => r.json())])
      .then(([foods, meals]) => (cache = { foods, meals }))
      .catch((e) => {
        loading = null;
        throw e;
      });
  }
  return loading;
}

// Modulweite Caches: alle Komponenten teilen sich Liste, Suchindex und Karte (statt sie je Komponente neu zu bauen)
let mergedCache: { db: unknown; custom: Food[]; foods: Food[] } | null = null;
function merged(db: { foods: Food[] } | null, custom: Food[]): Food[] {
  if (mergedCache && mergedCache.db === db && mergedCache.custom === custom) return mergedCache.foods;
  const foods = db ? [...custom, ...db.foods] : custom;
  mergedCache = { db, custom, foods };
  return foods;
}
const indexCache = new WeakMap<Food[], ReturnType<typeof buildIndex>>();
function indexFor(foods: Food[]) {
  let i = indexCache.get(foods);
  if (!i) indexCache.set(foods, (i = buildIndex(foods)));
  return i;
}
let mapCache: { foods: Food[]; key: string; map: Map<string, Food> } | null = null;
function mapFor(foods: Food[], log: { foodId: string; food?: Food | null }[], key: string): Map<string, Food> {
  if (mapCache && mapCache.foods === foods && mapCache.key === key) return mapCache.map;
  const m = new Map<string, Food>(foods.map((f) => [f.id, f]));
  for (const e of log) if (e.food && !m.has(e.foodId)) m.set(e.foodId, e.food);
  mapCache = { foods, key, map: m };
  return m;
}

/** Lebensmittel-Datenbank (offline aus dem Cache) + eigene/Online-Lebensmittel des Nutzers. */
export function useFoodDb() {
  const { nutri } = useAppState();
  const [db, setDb] = useState(cache);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!db) loadFoodDb().then(setDb).catch(() => setError('Lebensmittel konnten nicht geladen werden.'));
  }, [db]);
  const foods = useMemo(() => merged(db, nutri.custom), [db, nutri.custom]);
  const index = useMemo(() => indexFor(foods), [foods]);
  // Schnappschüsse (Online-Produkte) gehören in die Karte – Schlüssel aus den IDs, nicht nur der Anzahl
  const snapKey = nutri.log.filter((e) => e.food).map((e) => e.foodId).join('|');
  const map = useMemo(() => mapFor(foods, nutri.log, snapKey), [foods, snapKey]);
  return useMemo(() => ({ ready: !!db, error, foods, map, index, meals: db?.meals ?? [] }), [db, error, foods, map, index]);
}
