/**
 * Open Food Facts (optional, nur online): Markenprodukte per Name oder Barcode.
 * Daten: Open Database License (ODbL) – Quelle wird in der App genannt.
 */
import type { Food, FoodTag } from './types';

const BASE = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,product_name_de,brands,nutriments,serving_quantity,serving_size,ingredients_analysis_tags,allergens_tags,labels_tags,quantity,product_quantity_unit';

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_de?: string;
  brands?: string;
  serving_quantity?: number | string;
  serving_size?: string;
  quantity?: string;
  product_quantity_unit?: string;
  nutrition_data_per?: string;
  ingredients_analysis_tags?: string[];
  allergens_tags?: string[];
  labels_tags?: string[];
  nutriments?: Record<string, number | string | undefined>;
}

const num = (v: unknown): number => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : 0;
};

export function offToFood(p: OffProduct): Food | null {
  const n = p.nutriments ?? {};
  // 0 kcal ist gültig (Wasser, Light-Getränke) – nur fehlende Angaben verwerfen
  const hasKcal = n['energy-kcal_100g'] != null && n['energy-kcal_100g'] !== '';
  const hasKj = n['energy_100g'] != null && n['energy_100g'] !== '';
  if (!hasKcal && !hasKj) return null;
  const kcal = hasKcal ? num(n['energy-kcal_100g']) : num(n['energy_100g']) / 4.184;
  const name = (p.product_name_de || p.product_name || '').trim();
  if (!name || !p.code) return null;
  // Getränke: Nährwerte pro 100 ml
  const ml = /\bml\b|\bcl\b|\d\s*l\b/i.test(`${p.quantity ?? ''} ${p.serving_size ?? ''}`) || p.product_quantity_unit === 'ml';
  const tags = new Set<FoodTag>();
  const ana = p.ingredients_analysis_tags ?? [];
  if (ana.includes('en:vegan')) {
    tags.add('vegan');
    tags.add('vegetarisch');
  } else if (ana.includes('en:vegetarian')) tags.add('vegetarisch');
  const allergens = p.allergens_tags ?? [];
  if (allergens.some((a) => a.includes('nuts') || a.includes('peanuts'))) tags.add('nuss');
  if (allergens.some((a) => a.includes('soybeans'))) tags.add('soja');
  if (allergens.some((a) => a.includes('eggs'))) tags.add('ei');
  if (allergens.some((a) => a.includes('fish'))) tags.add('fisch');
  if ((p.labels_tags ?? []).some((l) => l.includes('lactose-free'))) tags.add('laktosefrei');
  if ((p.labels_tags ?? []).some((l) => l.includes('gluten-free'))) tags.add('glutenfrei');
  const serving = num(p.serving_quantity);
  return {
    id: 'off-' + p.code,
    name,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    barcode: p.code,
    category: 'snacks',
    kcal: Math.round(kcal),
    protein: num(n.proteins_100g),
    carbs: num(n.carbohydrates_100g),
    sugar: num(n.sugars_100g),
    fat: num(n.fat_100g),
    satFat: num(n['saturated-fat_100g']),
    fiber: num(n.fiber_100g),
    salt: num(n.salt_100g),
    ...(ml ? { unit: 'ml' as const } : {}),
    portions: serving > 0 ? [{ label: `1 Portion (${p.serving_size || serving + (ml ? ' ml' : ' g')})`, g: serving }] : [{ label: ml ? '100 ml' : '100 g', g: 100 }],
    tags: [...tags],
    source: 'Open Food Facts (ODbL)',
  };
}

async function getJson(url: string, ms = 6000): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export async function offByBarcode(code: string): Promise<Food | null> {
  const clean = code.replace(/\D/g, '');
  if (clean.length < 8) throw new Error('Ein Barcode hat 8 bis 14 Ziffern.');
  const data = (await getJson(`${BASE}/api/v2/product/${clean}.json?fields=${FIELDS}`)) as { status?: number; product?: OffProduct };
  if (!data || data.status !== 1 || !data.product) return null;
  return offToFood({ ...data.product, code: data.product.code ?? clean });
}

export async function offSearch(q: string): Promise<Food[]> {
  const url = `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=24&fields=${FIELDS}&lc=de&cc=de`;
  const data = (await getJson(url, 8000)) as { products?: OffProduct[] };
  return (data.products ?? []).map(offToFood).filter((f): f is Food => !!f);
}

/** Kamera-Barcode-Erkennung, wo der Browser sie anbietet (Chrome/Edge; iOS Safari derzeit nicht). */
export function barcodeScanSupported(): boolean {
  return typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;
}
